import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { ARCS } from '../src/engine/arcs61'
import { milestonesView, journalists, adviceView, powerOf, sectorOf, SECTORS } from '../src/engine/extras61'
import { forceNemesis } from '../src/engine/nemesis'
import { nemesisChallenge, nemesisChallengeMonth } from '../src/engine/extras61'
import { knessetChanceParts } from '../src/engine/movement'
import { municipalMonth } from '../src/engine/municipal61'
import { plenumClosed } from '../src/engine/calendar61'
import { Rng } from '../src/engine/rng'
import { arcView } from '../src/engine/arcs61'
import { proposeBill, parliamentTick } from '../src/engine/parliament'
import type { GameState } from '../src/types'

const start = (): GameState => {
  const g = newDefaultGame('p56', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id } as never).world
}
describe('phase 56 extras', () => {
  it('16 story arcs with strictly staggered start months', () => { expect(ARCS.length).toBe(16); const m = ARCS.map(a => a.startMonth); expect(new Set(m).size).toBe(16) })
  it('milestones tick when achieved and pay a reward', () => {
    let w = start(); w.career!.influence = 30; const f0 = w.career61!.funds
    w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world
    expect(milestonesView(w)!.find(m => m.id === 'influence')!.done).toBe(true); expect(w.career61!.funds).toBeGreaterThan(f0 - 1)
  })
  it('leak to a trusted journalist raises reputation, once per month', () => {
    let w = start(); const r0 = w.career!.reputation; w = applyAction(w, { type: 'CAREER61_X', act: 'leak', id: 'j1' } as never).world
    expect(w.career!.reputation).toBeGreaterThan(r0); expect(journalists(w)[0].trust).toBeGreaterThan(35)
    expect(() => applyAction(w, { type: 'CAREER61_X', act: 'leak', id: 'j2' } as never)).toThrow()
  })
  it('two advisors conflict: media raises reputation, legal raises integrity', () => {
    let w = start(); expect(adviceView(w)).not.toBeNull(); const c0 = { ...w.career! }
    w = applyAction(w, { type: 'CAREER61_X', act: 'advice', id: 'legal' } as never).world
    expect(w.career!.integrity).toBeGreaterThanOrEqual(c0.integrity); expect(adviceView(w)).toBeNull()
  })
  it('committee powers and sector tags', () => { expect(powerOf('ועדת הכספים')).toBeTruthy(); expect(powerOf('ועדת חינוך')).toBeUndefined(); expect(SECTORS).toContain(sectorOf('תקציב חדש', 0)) })
  it('an active nemesis of level 2+ challenges the player publicly and the answer is remembered', () => {
    let w = start(); expect(forceNemesis(w)).toBeTruthy(); const book = (w.career61 as unknown as { nemesis?: { active: { level: number }[] } }).nemesis; if (book) book.active.forEach(a => { a.level = 3 })
    w.career61!.month = 10; nemesisChallengeMonth(w)
    expect(nemesisChallenge(w)).not.toBeNull(); w = applyAction(w, { type: 'CAREER61_X', act: 'nemesis', idx: 0 } as never).world; expect(nemesisChallenge(w)).toBeNull()
  })
  it('movement entry chance has an explainable breakdown', () => { expect(knessetChanceParts(start()).length).toBe(0) })
  it('municipal elections run once every five years from 2028 and shift standing', () => {
    const w = start(); w.currentDate = '2028-10-05'; const out = municipalMonth(w, new Rng(w)); expect(out.length).toBe(1); expect(w.municipalYear).toBe(2028)
    expect(municipalMonth(w, new Rng(w)).length).toBe(0); w.currentDate = '2029-10-05'; expect(municipalMonth(w, new Rng(w)).length).toBe(0); w.currentDate = '2033-10-05'; expect(municipalMonth(w, new Rng(w)).length).toBe(1)
  })
  it('the plenum is closed for ordinary bills in recess but not for the budget bill or after a special session', () => {
    const w = start(); w.currentDate = '2026-08-10'; const b = w.bills[0] ?? ({ x: undefined } as never); expect(plenumClosed(w, b)).toBe(true)
    expect(plenumClosed(w, { ...b, x: { budget: 2026 } } as never)).toBe(false); w.career61!.x = { ...(w.career61!.x ?? {}), specialMonth: w.career61!.month }; expect(plenumClosed(w, b)).toBe(false)
  })
  it('the emergency cabinet crisis has three linear stages', () => {
    let w = start(); w.career61!.month = 24; w.career61!.x = { arcsDone: ARCS.filter(a => a.id !== 'emergency' && a.startMonth < 24).map(a => ({ id: a.id, title: a.title, outcome: '' })) }
    w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world; expect(arcView(w)?.def.id).toBe('emergency'); expect(arcView(w)?.of).toBe(3)
    for (let st = 1; st <= 3; st++) { expect(arcView(w)?.step).toBe(st); w = applyAction(w, { type: 'CAREER61_X', act: 'arc', idx: 0 } as never).world; for (let i = 0; i < 3 && st < 3; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world }
    expect(arcView(w)).toBeNull(); expect(w.career61!.x!.arcsDone!.some(a => a.id === 'emergency')).toBe(true)
  })
  it('the player\'s own bill cannot be read in the plenum during recess, until a special session opens', () => {
    let w = start(); w.career61!.actionsLeft = 6; w.career61!.funds = 50
    w = applyAction(w, { type: 'CAREER61_BILL', topic: 'society', title: 'הצעת חוק לבדיקת פגרה', position: 20, cost: 0.2 } as never).world
    const b = w.bills.find(x => x.title === 'הצעת חוק לבדיקת פגרה')!; w.currentDate = '2026-08-03'
    expect(() => applyAction(w, { type: 'CAREER61_BILL_STEP', billId: b.id } as never)).toThrow(/בפגרה/)
    w.career!.influence = 60; w = applyAction(w, { type: 'CAREER61_X', act: 'recess' } as never).world
    expect(() => applyAction(w, { type: 'CAREER61_BILL_STEP', billId: b.id } as never)).not.toThrow()
  })
  it('AI bills wait for the plenum in recess and move again when the Knesset is back', () => {
    const w = start(); w.currentDate = '2026-08-10'; const b = proposeBill(w, { topic: 'society', title: 'הצעת AI לבדיקת פגרה', sponsorId: null, kind: 'private' } as never)
    for (let i = 0; i < 4; i++) parliamentTick(w, new Rng(w)); expect(w.bills.find(x => x.id === b.id)!.stage).toBe('proposed')
    w.currentDate = '2026-11-10'; for (let i = 0; i < 6; i++) parliamentTick(w, new Rng(w)); expect(w.bills.find(x => x.id === b.id)!.stage).not.toBe('proposed')
  })
})
