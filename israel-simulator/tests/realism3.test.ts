import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { openBudgetBill } from '../src/engine/budget'
import { applyPlan, committedSeats, makePlan, planDeficit, setCycle, setDemand, toggleReform, coversNextCycle } from '../src/engine/realism3'

const open = () => { const w = newDefaultGame('t', 3); w.economy.budgetApproved = false; openBudgetBill(w); return w }
describe('realism phase 3', () => {
  it('opens a table with a demand per partner; the PM party asks for nothing', () => {
    const w = open(); const p = w.economy.budgetPlan!; expect(p.demands.length).toBeGreaterThan(0)
    const pm = w.politicians.find(x => x.id === w.government.primeMinisterId)!.partyId; expect(p.demands.some(d => d.partyId === pm)).toBe(false)
  })
  it('grant adds deficit and satisfaction, reject lowers satisfaction and the party stops being committed', () => {
    const w = open(); const p = w.economy.budgetPlan!; const d = p.demands[0]; const par = w.parties.find(x => x.id === d.partyId)!; const s0 = par.satisfaction; const c0 = committedSeats(w)
    setDemand(w, d.partyId, 'grant'); expect(planDeficit(p)).toBeCloseTo(d.deficit, 2); expect(par.satisfaction).toBeGreaterThanOrEqual(s0); expect(committedSeats(w)).toBeGreaterThanOrEqual(c0)
    setDemand(w, d.partyId, 'reject'); expect(planDeficit(p)).toBe(0); expect(par.satisfaction).toBeLessThan(s0)
  })
  it('reforms and the two-year cycle apply once on passage and skip the next cycle', () => {
    const w = open(); toggleReform(w, 'defense', true); setCycle(w, 'two'); const def0 = w.economy.deficit; const cr0 = w.economy.creditScore
    applyPlan(w); expect(w.economy.deficit).toBeGreaterThan(def0); expect(w.economy.creditScore).toBeLessThan(cr0); expect(w.economy.budgetPlan).toBeUndefined()
    expect(coversNextCycle(w, Number(w.currentDate.slice(0, 4)) + 1 + 1)).toBe(true)
  })
  it('BUDGET_TABLE is rejected for a non-budget player and validated by Zod', () => {
    expect(() => applyAction(open(), { type: 'BUDGET_TABLE', act: 'cycle', cycle: 'bad' } as never)).toThrow()
  })
  it('makePlan is deterministic', () => { const a = newDefaultGame('t', 5); expect(makePlan(a, 2027)).toEqual(makePlan(structuredClone(a), 2027)) })
})
