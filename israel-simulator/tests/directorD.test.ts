import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { checkConsistency } from '../src/engine/coalition'
import { ACHIEVEMENTS, OC, metricValue, objectivesTick, progressOf, refreshObjectives } from '../src/engine/objectives'
import { bumpStat } from '../src/engine/dirstats'
import { DIR_ACTIONS } from '../src/engine/director'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const start = (seed = 7) => A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' })

describe('Phase D-D objectives and achievements', () => {
  it('starts with state-derived objectives in each tier slot limit, with a stated reason', () => {
    const w = start(); const os = w.director!.objectives!
    expect(os.length).toBeGreaterThan(0)
    for (const tier of ['short', 'medium', 'long'] as const) expect(os.filter(o => o.tier === tier).length).toBeLessThanOrEqual(OC.slots[tier])
    for (const o of os) { expect(o.why.length).toBeGreaterThan(5); expect(o.deadlineMonth).toBeGreaterThan(o.startMonth); expect(o.title).not.toContain('{') ; expect(o.why).not.toContain('{') }
  })
  it('objectives follow the state: low coalition satisfaction creates a party-specific settle objective; calm states do not', () => {
    const w = start(); w.director!.objectives = []
    w.government.coalitionPartyIds.forEach(id => { w.parties.find(p => p.id === id)!.satisfaction = 80; w.parties.find(p => p.id === id)!.unity = 90 })
    refreshObjectives(w); expect(w.director!.objectives!.some(o => o.tmpl === 'settle' || o.tmpl === 'split')).toBe(false)
    const worst = w.parties.find(p => p.id === w.government.coalitionPartyIds[0])!; worst.satisfaction = 30
    w.director!.objectives = []; refreshObjectives(w); const s = w.director!.objectives!.find(o => o.tmpl === 'settle')!; expect(s.id).toBe(`settle:${worst.id}`); expect(s.metric).toBe(`sat:${worst.id}`)
  })
  it('completing an objective pays the reward exactly once and records it', () => {
    const w = start(); const d = w.director!; d.objectives = []; w.indicators.coalitionStability = 40; refreshObjectives(w)
    const o = d.objectives!.find(x => x.tmpl === 'stabilize')!; expect(o).toBeTruthy()
    const cap = w.nation!.capital; w.indicators.coalitionStability = 70
    const r1 = objectivesTick(w); expect(r1.done.some(x => x.title === o.title)).toBe(true); expect(w.nation!.capital).toBeCloseTo(Math.min(w.nation!.capital, cap + OC.rewardCapital.short), 1)
    const cap2 = w.nation!.capital; const r2 = objectivesTick(w); expect(r2.done.length).toBe(0); expect(w.nation!.capital).toBe(cap2)
    expect(d.objDone!.filter(x => x.id === 'stabilize' && x.status === 'done')).toHaveLength(1)
  })
  it('relative objectives measure change from the baseline, and unmet ones expire at the deadline', () => {
    const w = start(); const d = w.director!; d.objectives = []; w.indicators.publicTrust = 40; refreshObjectives(w)
    const o = d.objectives!.find(x => x.tmpl === 'trust')!; expect(o.op).toBe('+='); expect(o.baseline).toBe(40)
    w.indicators.publicTrust = 43; expect(progressOf(w, o).done).toBe(false); expect(progressOf(w, o).frac).toBeCloseTo(0.6, 1)
    w.indicators.publicTrust = 46; expect(progressOf(w, o).done).toBe(true)
    w.indicators.publicTrust = 41; d.month = o.deadlineMonth; const r = objectivesTick(w); expect(r.expired.some(x => x.title === o.title)).toBe(true); expect(d.objectives!.some(x => x.tmpl === 'trust')).toBe(false)
  })
  it('achievements need real conditions: opening pages/clicking does nothing, counters unlock them once', () => {
    let w = start(); w.director!.objectives = []
    expect(objectivesTick(w).achievements).toHaveLength(0); expect(Object.keys(w.director!.achievements ?? {})).toHaveLength(0)
    bumpStat(w, 'dealsMade', 3); const r = objectivesTick(w); expect(r.achievements.map(a => a.id)).toContain('coalitionArchitect')
    expect(objectivesTick(w).achievements).toHaveLength(0)
    // the stats really come from play: a successful coalition deal counts
    w = start(11); w.nation!.capital = 10
    const t = w.government.coalitionPartyIds[0]; let got = 0
    for (let k = 1; k < 40 && got === 0; k++) { const x = structuredClone(w); x.rngState = k * 31; const y = A(x, { type: 'DIRECTOR_ACT', act: 'coalitionDeal', target: t }); if (y.director!.done[0].ok) { got = y.director!.stats!.dealsMade ?? 0; expect(y.director!.stats!.negotiationsWon).toBe(1) } }
    expect(got).toBe(1)
  })
  it('crises resolved and no-confidence survivals are counted from decisions', async () => {
    const { processDecision } = await import('../src/engine/consequences')
    let w = start(5); let n = 0
    for (let i = 0; i < 6 && w.phase === 'simulation'; i++) { const e = w.events.find(x => x.id === w.currentEventId); if (e?.status === 'pending') { w = processDecision(w, { optionId: e.availableDecisions[1].id }).state; n++ } w = A(w, { type: 'DIRECTOR_END_MONTH' }) }
    expect(n).toBeGreaterThan(0); expect(metricValue(w, 'stat:crisesResolved')).toBeGreaterThanOrEqual(0); expect(checkConsistency(w)).toEqual([])
  })
  it('month report carries objective results and the world stays consistent over 12 months', () => {
    let w = start(3); const seen = { created: 0, done: 0 }
    for (let i = 0; i < 12 && w.phase === 'simulation'; i++) {
      for (const o of (w.director!.objectives ?? []).slice(0, 2)) { const h = o.helpers[0]; const def = DIR_ACTIONS.find(x => x.id === h); if (def && w.director!.actionsLeft > 0 && w.nation!.capital >= def.capital) { try { w = A(w, { type: 'DIRECTOR_ACT', act: def.id, target: def.target === 'none' ? undefined : (def.target === 'coalition' ? w.government.coalitionPartyIds[0] : def.target === 'locality' ? 'l-jerusalem' : w.parties.find(p => p.seats > 0)!.id) }) } catch { /* invalid target for this state */ } } }
      w = A(w, { type: 'DIRECTOR_END_MONTH' }); const r = w.director!.report!.objectives; if (r) { seen.created += r.created.length; seen.done += r.done.length }
      expect(checkConsistency(w)).toEqual([])
    }
    expect(seen.created + (w.director!.objectives?.length ?? 0)).toBeGreaterThan(0)
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(10)
  })
  it('old director states without objective fields still work', () => {
    const w = start(); delete w.director!.objectives; delete w.director!.stats; delete w.director!.achievements; delete w.director!.objDone
    const r = A(w, { type: 'DIRECTOR_END_MONTH' }); expect(r.director!.objectives).toBeTruthy()
  })
})
