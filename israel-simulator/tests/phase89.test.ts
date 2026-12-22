import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { BASE_CONTACTS, MEDIA_OUTLETS, contactsOf, archivedOf, contactsMonth, replaceContactWithFictionalSuccessor, runMunicipalElections, isMunicipalYear } from '../src/engine/contactsRoster'
import { allyMonth } from '../src/engine/allies'
import { crmRel } from '../src/engine/phase67'
import type { GameState } from '../src/types'

const begin = (seed = 31): GameState => {
  const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const count = (s: GameState, cat: string) => contactsOf(s).filter(c => c.cat === cat).length
describe('phase 89: expanded roster', () => {
  it('category counts and outlets', () => {
    const s = begin()
    expect(['mayor', 'journalist', 'donor', 'business', 'union_civic', 'influencer'].map(c => count(s, c))).toEqual([25, 40, 14, 14, 14, 13])
    expect(MEDIA_OUTLETS).toHaveLength(17); expect(new Set(MEDIA_OUTLETS.map(o => o.kind))).toEqual(new Set(['tv', 'paper', 'radio', 'sectoral']))
    expect(BASE_CONTACTS.filter(c => c.cat === 'journalist').every(c => MEDIA_OUTLETS.some(o => o.id === c.outletId))).toBe(true)
  })
  it('real people: flagged, neutral, role-based; fictional ones are not real; unique ids and names; no clash with any MK', () => {
    const s = begin(); const names = new Set<string>(); for (const c of BASE_CONTACTS) { expect(names.has(c.name)).toBe(false); names.add(c.name); expect(c.real).toBe(c.isRealPerson); if (c.real) expect(c.lean).toBe(50) }
    expect(new Set(BASE_CONTACTS.map(c => c.id)).size).toBe(BASE_CONTACTS.length)
    for (const m of s.members) expect(names.has(m.fullName)).toBe(false)
    expect(BASE_CONTACTS.filter(c => c.cat === 'mayor').every(c => c.regionId && c.city)).toBe(true)
  })
  it('recruiting a fictional contact removes it and inserts a fictional successor with news', () => {
    const s = begin(); const old = contactsOf(s).find(c => c.cat === 'donor')!
    const n = replaceContactWithFictionalSuccessor(s, old.id, 'entered_politics')!
    const live = contactsOf(s); expect(live.some(c => c.id === old.id)).toBe(false); expect(live.some(c => c.id === n.id)).toBe(true)
    expect(n.isRealPerson).toBe(false); expect(n.cat).toBe('donor'); expect(n.sector).toBe(old.sector)
    expect(crmRel(s, n.id)).toBeGreaterThanOrEqual(20); expect(crmRel(s, n.id)).toBeLessThanOrEqual(30)
    expect(s.news[0].headline).toContain(old.name); expect(s.news[0].headline).toContain(n.name)
    expect(archivedOf(s).find(c => c.id === old.id)!.status).toBe('entered_politics'); expect(count(s, 'donor')).toBe(14)
  })
  it('a real journalist who becomes an MK is replaced in the same outlet slot', () => {
    const s = begin(); const j = contactsOf(s).find(c => c.name === 'עמית סגל')!
    s.members[0].fullName = j.name // simulate: the contact now sits in the Knesset
    contactsMonth(s)
    expect(contactsOf(s).some(c => c.name === 'עמית סגל')).toBe(false)
    const succ = contactsOf(s).find(c => c.cat === 'journalist' && c.outletId === j.outletId && !c.isRealPerson)!; expect(succ.outletName).toBe('חדשות 12'); expect(count(s, 'journalist')).toBe(40)
  })
  it('municipal cycle: 2028 retires Huldai and Yahav, others roll, headline; repeats in 2032', () => {
    expect([2027, 2028, 2030, 2032, 2036].map(isMunicipalYear)).toEqual([false, true, false, true, true])
    const s = begin(); s.currentDate = '2028-10-05'; const before = contactsOf(s).filter(c => c.cat === 'mayor').map(c => c.name)
    contactsMonth(s)
    const live = contactsOf(s).filter(c => c.cat === 'mayor'); expect(live).toHaveLength(25)
    expect(live.some(c => c.name === 'רון חולדאי' || c.name === 'יונה יהב')).toBe(false)
    const fresh = live.filter(c => !before.includes(c.name)); expect(fresh.length).toBeGreaterThanOrEqual(2); expect(fresh.length).toBeLessThan(25); expect(fresh.every(c => !c.isRealPerson && c.status === 'active')).toBe(true)
    expect(fresh.some(c => c.city === 'תל אביב-יפו') && fresh.some(c => c.city === 'חיפה')).toBe(true)
    expect(s.news[0].headline).toMatch(/^בחירות מוניציפליות 2028: חילופי ראשי עיר ב/)
    const again = contactsOf(s).length; contactsMonth(s); expect(contactsOf(s).length).toBe(again); expect(s.news.filter(n => n.headline.startsWith('בחירות מוניציפליות 2028')).length).toBe(1)
    s.currentDate = '2032-10-12'; contactsMonth(s)
    expect(s.news[0].headline).toMatch(/בחירות מוניציפליות 2032/); expect(contactsOf(s).filter(c => c.cat === 'mayor')).toHaveLength(25)
  })
  it('deterministic: same world gives same successors', () => {
    const run = () => { const s = begin(); s.currentDate = '2028-10-05'; runMunicipalElections(s, 2028); return contactsOf(s).filter(c => c.cat === 'mayor').map(c => c.name).join('|') }
    expect(run()).toBe(run())
  })
  it('trusted mayors in a region give passive map support', () => {
    const s = begin(); const m = contactsOf(s).find(c => c.cat === 'mayor' && c.regionId === 'south')!
    s.career61!.crm!.rel[m.id] = 60; allyMonth(s); expect(s.career61!.regionBonus!.south).toBeGreaterThan(0)
  })
})
