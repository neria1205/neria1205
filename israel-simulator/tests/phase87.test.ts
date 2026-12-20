import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { parseBiographyTraits, bioMod } from '../src/engine/biographyTraits'
import { realMkRoster } from '../src/engine/realmk'
import type { GameState } from '../src/types'

const ids = (t: { id: string }[]) => t.map(x => x.id)
const start = (o: { why?: string; age?: string; city?: string; opening?: 'backbench' | 'founder' | 'activist'; newParty?: { name?: string; orientation?: string } }): GameState => {
  const g = newDefaultGame('t', 5); const party = g.parties.filter(p => p.seats > 0 && p.kind !== 'faction')[3].id
  return applyAction(g, { type: 'CAREER61_START', name: 'נועם לוי', opening: o.opening ?? 'backbench', partyId: (o.opening ?? 'backbench') === 'founder' ? undefined : party, background: 'law', difficulty: 'normal', gender: 'm', bio: { why: o.why ?? '', age: o.age ?? '', city: o.city ?? '' }, ...(o.newParty ? { newParty: o.newParty } : {}) }).world
}
describe('phase 87: biography parser', () => {
  it('empty bio gives no traits', () => expect(parseBiographyTraits({ bioText: '' })).toEqual([]))
  it('young student (age 24)', () => expect(ids(parseBiographyTraits({ bioText: 'סטודנט למשפטים', age: 24 }))).toEqual(['young_outsider', 'legal_parliamentary']))
  it('combat officer + former mayor (age 46)', () => { const t = ids(parseBiographyTraits({ bioText: 'קצין מילואים וראש עיר לשעבר', age: 46 })); expect(t).toContain('combat_veteran'); expect(t).toContain('former_senior_official'); expect(t).not.toContain('young_outsider') })
  it('high-tech founder', () => expect(ids(parseBiographyTraits({ bioText: 'יזם הייטק', age: 35 }))).toEqual(['tech_economy']))
  it('age >= 58 is a veteran statesman, periphery city is grassroots', () => { expect(ids(parseBiographyTraits({ bioText: '', age: 60 }))).toEqual(['veteran_statesman']); expect(ids(parseBiographyTraits({ bioText: '', city: 'באר שבע' }))).toEqual(['grassroots_periphery']) })
  it('caps at 4 traits and is deterministic', () => { const o = { bioText: 'לוחם יזם עיתונאי עורך דין ראש עיר צעיר מחיפה', age: 25, city: 'חיפה' }; const a = parseBiographyTraits(o); expect(a.length).toBe(4); expect(parseBiographyTraits(o)).toEqual(a) })
})
describe('phase 87: traits in the game', () => {
  it('stored on the career, modifies the opening and adds a personal headline', () => {
    const plain = start({}); const s = start({ why: 'לוחם וקצין מילואים, יזם הייטק', age: '30' })
    expect(ids(s.career61!.bioTraits!)).toEqual(['combat_veteran', 'tech_economy'])
    expect(s.career61!.funds).toBeGreaterThan(plain.career61!.funds)
    expect(s.career!.reputation).toBeGreaterThan(plain.career!.reputation)
    expect(s.news.some(n => n.id === 'news-open-bio' && n.headline.includes('נועם לוי'))).toBe(true)
    expect(bioMod(s, 'securitySpeechBonus')).toBeCloseTo(0.15)
  })
  it('young player gets the "too young" headline', () => { const s = start({ why: 'סטודנט', age: '24' }); expect(s.news.some(n => n.id === 'news-open-young')).toBe(true) })
  it('same input twice gives the same world', () => { const a = start({ why: 'לוחם', age: '40' }); const b = start({ why: 'לוחם', age: '40' }); expect(JSON.stringify(a.career61!.bioTraits)).toBe(JSON.stringify(b.career61!.bioTraits)); expect(a.career!.influence).toBe(b.career!.influence) })
  it('real MKs never get biography traits', () => {
    const g = newDefaultGame('t', 5); const r = realMkRoster(g)[0]
    const s = applyAction(g, { type: 'CAREER61_START', name: r.name, opening: 'realMk', personId: r.id, background: 'law', difficulty: 'normal', bio: { why: 'לוחם' } }).world
    expect(s.career61!.bioTraits).toBeUndefined()
  })
  it('founder: custom party name and orientation', () => {
    const s = start({ opening: 'founder', newParty: { name: 'דרך חדשה', orientation: 'right' } }); const p = s.parties.find(x => x.id === s.career!.partyId)!
    expect(p.hebrewName).toBe('דרך חדשה'); expect(p.spectrum).toBe(90)
  })
  it('meetings show a biography factor for a young player facing a veteran leader', () => {
    let s = start({ why: 'סטודנט', age: '24' })
    const bill = s.bills.find(b => ['proposed', 'committee', 'final'].includes(b.stage))!
    const leaderId = s.parties.find(p => p.seats > 0 && p.leaderId && s.members.some(m => m.id === p.leaderId && m.status === 'active'))!.leaderId!
    s = applyAction(s, { type: 'CAREER61_MEET', targetId: leaderId, intent: 'support', billId: bill.id }).world
    expect(s.career61!.lastMeeting!.factors.some(f => f.label.includes('רקע אישי'))).toBe(true)
  })
  it('architect/bio edit recomputes traits', () => {
    let s = start({ why: '', age: '' }); expect(s.career61!.bioTraits).toBeUndefined()
    s = applyAction(s, { type: 'CAREER61_BIO', bio: { why: 'עורך דין', age: '', city: '', family: '', education: '', job: '' } }).world
    expect(ids(s.career61!.bioTraits!)).toEqual(['legal_parliamentary'])
  })
})
