import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { majorityInfo } from '../src/engine/coalition'
import { P1, diffMetrics, metricsOf, pendingTick, recommendations, repairCoalition, scheduleConsequence, starterMissions, missionsVisible } from '../src/engine/phase1'
import type { GameState } from '../src/types'

const start = (seed = 5): GameState => {
  const g = newDefaultGame('p1', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}

describe('phase 1: delayed consequences', () => {
  it('has 8-10+ wired decisions, each with a delay window and a referencing summary', () => {
    expect(P1.consequences.length).toBeGreaterThanOrEqual(8)
    expect(new Set(P1.consequences.map(c => c.id)).size).toBe(P1.consequences.length)
    for (const c of P1.consequences) { expect(c.delay[0]).toBeGreaterThanOrEqual(2); expect(c.delay[1]).toBeLessThanOrEqual(6); expect(c.summary).toContain('{n}') }
  })
  it('a decision schedules a follow-up 2-6 months out that fires with its real effects and a log line', () => {
    const w = start(); const m0 = w.career61!.month
    scheduleConsequence(w, 'NATION_ACT:reform')
    expect(w.pendingConsequences).toHaveLength(1)
    const p = w.pendingConsequences![0]; expect(p.triggerMonth - m0).toBeGreaterThanOrEqual(2); expect(p.triggerMonth - m0).toBeLessThanOrEqual(6)
    expect(p.summary).not.toContain('{n}'); expect(p.summary).toMatch(/לפני \d חודשים/)
    expect(pendingTick(w)).toHaveLength(0) // not yet due
    const gdp = w.economy.gdpGrowth; const rep = w.career!.reputation
    w.career61!.month = p.triggerMonth
    const fired = pendingTick(w)
    expect(fired.map(x => x.sourceEventId)).toEqual(['reform']); expect(w.pendingConsequences).toHaveLength(0)
    expect(w.economy.gdpGrowth).not.toBe(gdp); expect(w.career!.reputation).not.toBe(rep)
    expect(w.log.some(e => e.text.includes(p.title))).toBe(true)
  })
  it('does not stack the same follow-up twice and is deterministic', () => {
    const a = start(); const b = start(); scheduleConsequence(a, 'NATION_ACT:taxCut'); scheduleConsequence(a, 'NATION_ACT:taxCut'); scheduleConsequence(b, 'NATION_ACT:taxCut')
    expect(a.pendingConsequences).toHaveLength(1); expect(a.pendingConsequences![0].triggerMonth).toBe(b.pendingConsequences![0].triggerMonth)
  })
})

describe('phase 1: results, missions, recommendations', () => {
  it('diffs the metrics a decision changed (and ignores noise)', () => {
    const w = start(); const a = metricsOf(w); const w2 = JSON.parse(JSON.stringify(w)) as GameState
    w2.career61!.funds += 20; w2.economy.inflation += 0.5; w2.parties.find(p => p.id === w2.career!.partyId)!.unity -= 4
    const rows = diffMetrics(a, metricsOf(w2), w2); const by = Object.fromEntries(rows.map(r => [r.label, r.delta]))
    expect(by['קופה']).toBe(20); expect(by['אינפלציה']).toBe(0.5); expect(by['אחדות המפלגה']).toBe(-4)
    expect(diffMetrics(a, a, w)).toEqual([])
  })
  it('starter missions tick themselves off and the tracker leaves after the first months', () => {
    const w = start(); expect(starterMissions(w).find(m => m.id === 'month')!.done).toBe(false); expect(missionsVisible(w)).toBe(true)
    w.career61!.month = 2; expect(starterMissions(w).find(m => m.id === 'month')!.done).toBe(true)
    w.career61!.month = P1.missions.showMonths + 1; expect(missionsVisible(w)).toBe(false)
  })
  it('recommends from the live state: a pending message first, then no PM-only coalition advice for an MK', () => {
    const w = start(); const co = w.government.coalitionPartyIds
    w.government.coalitionPartyIds = co.slice(0, 1)
    w.career61!.decision = { id: 'd1', triggerType: 'mk_vote_trade', senderName: 'בדיקה', title: 'פנייה' } as never
    const r = recommendations(w); expect(r.length).toBeGreaterThan(0); expect(r.length).toBeLessThanOrEqual(P1.recs.max)
    expect(r[0].id).toBe('decision'); expect(r.some(x => x.id === 'coalition')).toBe(false) /* a regular MK is not asked to fix the coalition */
    for (const x of r) expect(x.reason.length).toBeGreaterThan(5)
  })
})

describe('phase 1: coalition repair', () => {
  it('the AI prime minister recruits partners after a party leaves, instead of staying a minority', () => {
    const w = newDefaultGame('rep', 3); const g = w.government
    const dropped = g.coalitionPartyIds.slice(-2); g.coalitionPartyIds = g.coalitionPartyIds.slice(0, -2)
    const before = majorityInfo(w).paper
    const msgs = repairCoalition(w); const after = majorityInfo(w)
    expect(dropped.length).toBe(2); expect(before).toBeLessThan(61)
    expect(msgs.length).toBeGreaterThan(0)
    expect(after.paper + (after.paper < 61 ? after.externalSeats : 0)).toBeGreaterThan(before)
    expect(g.minorityAccepted).toBe(after.paper + after.externalSeats < 61)
  })
  it('a departure that would topple a majority is damped', () => { expect(P1.coalitionRepair.departureDamp).toBeLessThan(1) })
})
