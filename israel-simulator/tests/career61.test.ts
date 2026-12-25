import { getActionBudget } from '../src/engine/pools61'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { withYou, availableActions61, C61, publicTrust } from '../src/engine/career61'
import { checkConsistency } from '../src/engine/coalition'
import { validateState } from '../src/engine/validate'

const begin = (opening: 'backbench' | 'founder' | 'activist' = 'backbench', difficulty: 'easy' | 'normal' | 'hard' = 'normal', background: 'law' | 'business' = 'law') => {
  const g = newDefaultGame('t', 11)
  const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening, background, difficulty, partyId: party.id }).world
}

describe('phase 61-A: monthly career loop', () => {
  it('backbench opening: the player is the last name on an existing list, seats stay at 120', () => {
    const w = begin()
    const c = w.career!
    const mk = w.members.find(m => m.id === c.personId)!
    expect(mk.status).toBe('active'); expect(c.subStage).toBe('2.1')
    expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(120)
    expect(w.career61!.actionsLeft).toBe(C61.difficulty.normal.actionsPerMonth)
    expect(() => checkConsistency(w)).not.toThrow()
  })
  it('founder / activist openings and bad input', () => {
    const f = begin('founder'); expect(f.parties.some(p => p.leaderId === f.career!.personId && p.id === f.career!.partyId)).toBe(true)
    expect(begin('activist').career!.subStage).toBe('1.1')
    expect(() => applyAction(newDefaultGame('t', 1), { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal' })).toThrow()
  })
  it('background changes starting stats and funds; difficulty changes the action budget', () => {
    const a = begin('backbench', 'normal', 'business'), b = begin('backbench', 'normal', 'law')
    expect(a.career61!.funds).toBeGreaterThan(b.career61!.funds)
    expect(begin('backbench', 'easy').career61!.actionsMax).toBeGreaterThan(begin('backbench', 'hard').career61!.actionsMax - 1)
  })
  it('action budget: spending, refusing at 0, refilling after end of month', () => {
    let w = begin(); const max = w.career61!.actionsMax
    const ally = w.members.find(m => m.status === 'active' && m.id !== w.career!.personId && m.currentPartyId !== w.career!.partyId)!
    const b = getActionBudget(w); expect(b.totalLeft).toBe(max)
    for (let i = 0; i < b.routineLeft; i++) w = applyAction(w, { type: 'CAREER61_ACT', act: 'talk', targetId: ally.id }).world
    expect(() => applyAction(w, { type: 'CAREER61_ACT', act: 'talk', targetId: ally.id })).toThrow(/השוטפות/) // the routine pool is empty, strategic moves remain
    expect(w.career61!.actionsLeft).toBe(b.strategicLeft); w.career61!.actionsLeft = 0; w.career61!.strategicActionsLeft = 0; w.career61!.routineActionsLeft = 0
    expect(() => applyAction(w, { type: 'CAREER61_ACT', act: 'talk', targetId: ally.id })).toThrow()
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.career61!.actionsLeft).toBe(max); expect(w.career61!.month).toBe(1)
    expect(w.career61!.report!.cards.length).toBeGreaterThan(2)
  })
  it('the 61 counter rises with trust', () => {
    let w = begin(); const before = withYou(w)
    expect(before.count).toBeGreaterThan(0); expect(before.missing).toBe(61 - before.count)
    const ally = w.members.find(m => m.status === 'active' && m.currentPartyId !== w.career!.partyId)!
    for (let i = 0; i < 5; i++) { w.career61!.actionsLeft = 3; w = applyAction(w, { type: 'CAREER61_ACT', act: 'talk', targetId: ally.id }).world }
    expect(withYou(w).count).toBeGreaterThan(before.count)
    expect(publicTrust(w)).toBeGreaterThan(0)
  })
  it('a month advances ~4 weeks and is deterministic', () => {
    const w = begin(); const d0 = w.currentDate
    const a = applyAction(w, { type: 'CAREER61_END_MONTH' }).world, b = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    const key = (x: typeof a) => JSON.stringify([x.currentDate, x.rngState, x.indicators, x.career, x.career61, x.parties.map(p => [p.id, p.seats, p.popularity])]).replace(/bill-[a-z0-9]+/g, 'bill')
    expect(key(a)).toBe(key(b))
    expect(a.currentDate > d0).toBe(true)
    expect(Math.round((Date.parse(a.currentDate) - Date.parse(d0)) / 864e5)).toBeGreaterThanOrEqual(24)
  })
  it('12 months of play keep the world consistent; saves validate', () => {
    let w = begin()
    for (let m = 0; m < 12; m++) {
      const acts = availableActions61(w).filter(a => !a.blocked && a.kind !== 'talk' && a.kind !== 'career' || a.kind === 'background')
      if (acts[0]) w = applyAction(w, { type: 'CAREER61_ACT', act: acts[0].id }).world
      w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    }
    expect(w.career61!.month).toBe(12); expect(w.career61!.reports.length).toBe(12)
    expect(() => checkConsistency(w)).not.toThrow()
    expect(validateState(JSON.parse(JSON.stringify(w))).career61!.month).toBe(12)
  })
})
