import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { ensureCommittees } from '../src/engine/parliament'
import { motionStances, votersOf, committedFor } from '../src/engine/govstance'
import { inCoalition } from '../src/engine/coalition'
import { makeSpecial } from '../src/engine/special61'
import type { GameState } from '../src/types'

const start = (): GameState => {
  const g = newDefaultGame('p51', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction' && !g.government.coalitionPartyIds.includes(x.id)).sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id } as never).world
}
describe('strategic consent', () => {
  it('opposite-ends parties are refused for a constructive government but can back dissolution', () => {
    const w = start(); const opp = w.parties.filter(p => p.seats > 0 && !inCoalition(w, p.id) && p.kind !== 'faction')
    const alt = opp[0]; const far = opp.find(p => p.id !== alt.id)!
    alt.spectrum = 10; far.spectrum = 90; far.popularity = far.seats / 1.2; far.satisfaction = 20
    const cr = motionStances(w, 'constructive', alt.id).find(r => r.id === far.id)!; expect(cr.stance).toBe('refused'); expect(cr.reason).toMatch(/פער אידיאולוגי/)
    const dr = motionStances(w, 'dissolve', alt.id); expect(dr.find(r => r.id === far.id)!.stance).toBe('backed'); expect(dr.find(r => r.id === alt.id)!.stance).toBe('backed')
    expect(votersOf(w, dr).votingFor).toEqual(expect.arrayContaining([alt.id, far.id]))
  })
  it('changing the alternative PM re-evaluates stances; recruiting a persuadable party commits it', () => {
    const w = start(); const opp = w.parties.filter(p => p.seats > 0 && !inCoalition(w, p.id) && p.kind !== 'faction')
    const a = opp[0]; const b = opp[1]; a.spectrum = 10; b.spectrum = 90
    const mid = opp[2]; mid.spectrum = 30
    expect(motionStances(w, 'constructive', a.id).find(r => r.id === mid.id)!.stance).not.toBe('refused')
    expect(motionStances(w, 'constructive', b.id).find(r => r.id === mid.id)!.stance).toBe('refused')
    mid.spectrum = 40; const row = motionStances(w, 'constructive', a.id).find(r => r.id === mid.id)!
    if (row.stance === 'persuadable') { w.career!.influence = 100; let cur = w; for (let i = 0; i < 12 && !committedFor(cur, 'constructive', a.id).includes(mid.id); i++) { cur.career61!.actionsLeft = 5; cur = applyAction(cur, { type: 'CAREER61_GOVRECRUIT', motion: 'constructive', altId: a.id, partyId: mid.id } as never).world }
      expect(committedFor(cur, 'constructive', a.id)).toContain(mid.id) }
  })
})
describe('committees', () => {
  it('no MK starts on more than 3 permanent committees; ministers and deputies on 0; leaders at most 1', () => {
    const w = start(); w.committees = []; ensureCommittees(w); const n = new Map<string, number>()
    for (const c of w.committees) for (const id of c.memberIds) n.set(id, (n.get(id) ?? 0) + 1)
    const posts = new Set([w.government.primeMinisterId, ...w.government.ministries.flatMap(m => [m.ministerId, ...(m.deputyIds ?? [])])])
    const leaders = new Set(w.parties.map(p => p.leaderId))
    for (const [id, c] of n) { expect(c).toBeLessThanOrEqual(3); if (posts.has(id)) throw new Error('minister seated ' + id); if (leaders.has(id)) expect(c).toBeLessThanOrEqual(1) }
    expect(w.committees.some(c => c.memberIds.length > 0)).toBe(true)
  })
  it('special committee actions resolve without "הוועדה לא נמצאה" even before standing committees exist', () => {
    const w = start(); w.committees = []; const cm = makeSpecial(w, 'ועדת בדיקה', 'economy', 'fast', 'initiative')
    expect(w.committees.length).toBeGreaterThan(1); expect(w.committees.find(c => c.id === cm.id)).toBeTruthy()
    const reg = w.committees.find(c => !c.special)!
    expect(() => applyAction(w, { type: 'CAREER61_CMT', act: 'join', committeeId: reg.id } as never)).not.toThrow(/הוועדה לא נמצאה/)
  })
})
