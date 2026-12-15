import { describe, it, expect } from 'vitest'
import { newGame } from '../src/engine/init'
import { confirmElection } from '../src/engine/campaign'
import { analyzeGovernment, intlReact, ensureIntl } from '../src/engine/context'
import { setPrimeMinister } from '../src/engine/government'
import { INTL_ACTORS, CONTEXT_GROUPS } from '../src/data/context'
import { templateWeights } from '../src/engine/eventgen'

function game(coalition: string[], external: string[] = []) {
  const g = newGame('c', 5); confirmElection(g, Object.fromEntries(g.parties.map(p => [p.id, p.seats])))
  setPrimeMinister(g, 'p-eisenkot'); g.government.coalitionPartyIds = coalition; g.government.externalSupportPartyIds = external; return g
}
const grp = (p: ReturnType<typeof analyzeGovernment>, id: string) => p.groupReactions.find(x => x.groupId === id)!

describe('government context engine', () => {
  it('covers all 15 public groups with bounded values', () => {
    const p = analyzeGovernment(game(['likud', 'shas', 'utj', 'otzma', 'rzp', 'beiteinu', 'beyachad']))
    expect(p.groupReactions.length).toBe(CONTEXT_GROUPS.length); expect(CONTEXT_GROUPS.length).toBe(15)
    for (const r of p.groupReactions) { expect(r.approval).toBeGreaterThanOrEqual(5); expect(r.approval).toBeLessThanOrEqual(95); expect(r.concern.length).toBeGreaterThan(0) }
  })
  it('right-wing religious government: pleased haredi/religious voters, unhappy left & secular', () => {
    const p = analyzeGovernment(game(['likud', 'shas', 'utj', 'otzma', 'rzp', 'beiteinu', 'beyachad']))
    expect(p.labels.join()).toContain('ימנית-דתית'); expect(p.includesHaredi).toBe(true)
    expect(grp(p, 'haredi').approval).toBeGreaterThan(grp(p, 'left').approval); expect(grp(p, 'natReligious').approval).toBeGreaterThan(grp(p, 'secularG').approval)
  })
  it('national unity government: mixed reactions (left angry at right partners, centre welcomes)', () => {
    const p = analyzeGovernment(game(['likud', 'yashar', 'beyachad', 'democrats', 'beiteinu']))
    expect(p.labels).toContain('ממשלת אחדות לאומית')
    expect(grp(p, 'left').concern).toContain('פשרות'); expect(grp(p, 'center').concern).toContain('שיתוף פעולה')
    const approvals = p.groupReactions.map(r => r.approval); expect(Math.max(...approvals) - Math.min(...approvals)).toBeGreaterThan(10)
  })
  it('distinguishes Arab party external support, coalition membership and none', () => {
    const base = ['yashar', 'beyachad', 'democrats', 'beiteinu']
    const none = analyzeGovernment(game(base)); const ext = analyzeGovernment(game(base, ['raam'])); const inn = analyzeGovernment(game([...base, 'raam']))
    expect([none.hasArabSupport, ext.hasArabSupport, inn.hasArabSupport]).toEqual(['none', 'external', 'coalition'])
    expect(grp(ext, 'right').concern).toContain('תמיכה ערבית'); expect(grp(inn, 'right').approval).toBeLessThan(grp(ext, 'right').approval)
    expect(grp(ext, 'arabG').approval).toBeGreaterThan(grp(none, 'arabG').approval)
  })
  it('minority government is flagged and has its own notes', () => {
    const p = analyzeGovernment(game(['likud', 'shas', 'utj'], ['raam']))
    expect(p.minority).toBe(true); expect(p.labels).toContain('ממשלת מיעוט'); expect(p.notes.join(' ')).toContain('תמיכה חיצונית')
  })
  it('center-left with haredi participation raises secular concern', () => {
    const p = analyzeGovernment(game(['yashar', 'beyachad', 'democrats', 'utj', 'shas']))
    expect(p.includesHaredi).toBe(true); expect(p.notes.join(' ')).toContain('גיוס'); expect(grp(p, 'secularG').concern).toContain('שותפות חרדית')
  })
})

describe('international reactions', () => {
  it('differ by actor: hawkish move pleases some, displeases others; relations bounded', () => {
    const g = game(['likud'])
    ensureIntl(g); const before = { ...Object.fromEntries(Object.entries(g.intl).map(([k, v]) => [k, v.relations])) }
    const r = intlReact(g, { security: 90 }, 'פעולה צבאית נרחבת')
    expect(r.length).toBeGreaterThan(3)
    const us = r.find(x => x.actorId === 'us')!; const un = r.find(x => x.actorId === 'un')!
    expect(us.delta).toBeGreaterThan(0); expect(un.delta).toBeLessThan(0)
    for (const d of INTL_ACTORS) { expect(g.intl[d.id].relations).toBeGreaterThanOrEqual(0); expect(g.intl[d.id].relations).toBeLessThanOrEqual(100) }
    expect(g.intl.us.relations).toBeGreaterThan(before.us)
    const j = intlReact(g, { judiciary: 85 }, 'רפורמה משפטית'); expect(j.find(x => x.actorId === 'eu')!.delta).toBeLessThan(0)
  })
})

describe('context-driven events', () => {
  it('appear only when the government composition calls for them', () => {
    const w = (g: ReturnType<typeof game>, id: string) => templateWeights(g).find(x => x.item.id === id)!.weight
    const rightRel = game(['likud', 'shas', 'utj', 'otzma', 'rzp', 'beiteinu', 'beyachad'])
    expect(w(rightRel, 'ctx-haredi-conscription')).toBeGreaterThan(0); expect(w(rightRel, 'ctx-external-arab-support')).toBe(0)
    const ext = game(['yashar', 'beyachad', 'democrats', 'beiteinu', 'likud', 'rzp'], ['raam'])
    expect(w(ext, 'ctx-external-arab-support')).toBeGreaterThan(0); expect(w(ext, 'ctx-haredi-conscription')).toBe(0)
  })
})
