import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { checkConsistency } from '../src/engine/coalition'
import { buildBriefing, chanceOf, DC, DIR_ACTIONS, targetsOf } from '../src/engine/director'
import { remember } from '../src/engine/memory'
import { migrate } from '../src/engine/validate'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const start = (seed = 7) => A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' })
const strip = (s: GameState) => JSON.stringify(s.director?.done.map(d => [d.act, d.target, d.ok, d.changes])) + JSON.stringify(s.parties.map(p => [p.id, p.satisfaction, p.loyalty, p.unity, p.popularity]))
const firstTarget = (w: GameState, id: string) => { const d = DIR_ACTIONS.find(x => x.id === id)!; return targetsOf(w, d)[0]?.id }

describe('Phase D-A director loop', () => {
  it('starts month 1 with a configurable budget and a real pending crisis', () => {
    const w = start()
    expect(w.director!.month).toBe(1); expect(w.director!.actionsLeft).toBe(DC.actionsPerMonth); expect(DC.actionsPerMonth).toBe(5)
    const ev = w.events.find(e => e.id === w.currentEventId)!
    expect(ev.status).toBe('pending'); expect(ev.availableDecisions.length).toBeGreaterThan(1)
    expect(buildBriefing(w).urgent.some(u => u.kind === 'event')).toBe(true)
  })
  it('opt-in only: an old state without a director still advances weeks and uses nation acts freely', () => {
    const w = newDefaultGame('t', 3); expect(w.director).toBeUndefined()
    const w2 = A(w, { type: 'ADVANCE_WEEK' }); expect(w2.currentTurn).toBe(w.currentTurn + 1)
    expect(migrate(JSON.parse(JSON.stringify(w))).director).toBeUndefined()
  })
  it('an action spends the budget, changes real state and is deterministic', () => {
    const w = start(); const t = firstTarget(w, 'meetLeader')
    const a = A(w, { type: 'DIRECTOR_ACT', act: 'meetLeader', target: t }); const b = A(w, { type: 'DIRECTOR_ACT', act: 'meetLeader', target: t })
    expect(a.director!.actionsLeft).toBe(DC.actionsPerMonth - 1); expect(a.director!.done[0].changes.length).toBeGreaterThan(0)
    expect(strip(a)).toBe(strip(b)); expect(strip(a)).not.toBe(strip(w))
  })
  it('rejects invalid targets, unknown acts, and spending beyond the budget', () => {
    let w = start()
    expect(() => A(w, { type: 'DIRECTOR_ACT', act: 'meetLeader', target: 'nope' })).toThrow()
    expect(() => A(w, { type: 'DIRECTOR_ACT', act: 'zzz' })).toThrow()
    for (let i = 0; i < DC.actionsPerMonth; i++) w = A(w, { type: 'DIRECTOR_ACT', act: 'pressConf' })
    expect(w.director!.actionsLeft).toBe(0)
    expect(() => A(w, { type: 'DIRECTOR_ACT', act: 'pressConf' })).toThrow(/נגמרו הפעולות/)
  })
  it('capital is a second cost: an expensive action fails without it', () => {
    const w = start(); w.nation!.capital = 0
    expect(() => A(w, { type: 'DIRECTOR_ACT', act: 'coalitionDeal', target: firstTarget(w, 'coalitionDeal') })).toThrow(/הון פוליטי/)
  })
  it('chance is explainable: grievance lowers it, repeating lowers it, factors sum to the shown value', () => {
    const w = start(); const def = DIR_ACTIONS.find(x => x.id === 'meetLeader')!; const t = firstTarget(w, 'meetLeader')
    const c0 = chanceOf(w, def, t); const leader = w.politicians.find(p => p.id === w.parties.find(x => x.id === t)!.leaderId)!
    remember(w, leader.id, { kind: 'denied', text: 'x', weight: 5 })
    const c1 = chanceOf(w, def, t); expect(c1.p!).toBeLessThan(c0.p!); expect(c1.factors.some(f => f.d < 0)).toBe(true)
    expect(Math.abs(c0.factors.reduce((a, f) => a + f.d, 0) - c0.p!)).toBeLessThan(0.02)
    const w2 = A(w, { type: 'DIRECTOR_ACT', act: 'meetLeader', target: t }); expect(chanceOf(w2, def, t).p!).toBeLessThan(chanceOf(w, def, t).p!)
  })
  it('ending the month runs exactly N weekly ticks once, resets the budget and produces a report', () => {
    let w = start(); const t0 = w.currentTurn
    w = A(w, { type: 'DIRECTOR_ACT', act: 'pressConf' }); w = A(w, { type: 'DIRECTOR_ACT', act: 'mediate' })
    const w2 = A(w, { type: 'DIRECTOR_END_MONTH' })
    expect(w2.currentTurn).toBe(t0 + DC.ticksPerMonth); expect(w2.director!.month).toBe(2); expect(w2.director!.actionsLeft).toBe(DC.actionsPerMonth); expect(w2.director!.done).toHaveLength(0)
    const r = w2.director!.report!; expect(r.month).toBe(1); expect(r.actions).toHaveLength(2); expect(r.headline.length).toBeGreaterThan(3); expect(w2.director!.reports).toHaveLength(1)
    expect(checkConsistency(w2)).toEqual([])
  })
  it('only the last tick of a month raises a decision event (no event flood)', () => {
    let w = start(); w = A(w, { type: 'DIRECTOR_END_MONTH' })
    expect(w.events.filter(e => e.status === 'pending').length).toBeLessThanOrEqual(1)
  })
  it('nation acts draw on the monthly budget while the loop is active', () => {
    const w = start(); const w2 = A(w, { type: 'NATION_ACT', act: 'cabinet' })
    expect(w2.director!.actionsLeft).toBe(DC.actionsPerMonth - 1)
  })
  it('three connected months: memory persists, reports chain, the world stays consistent', () => {
    let w = start(11)
    const seenMem: string[] = []
    for (let m = 1; m <= 3; m++) {
      const b = buildBriefing(w)
      expect(b.national).toHaveLength(6)
      const picks = b.opportunities.slice(0, 2)
      for (const o of picks) w = A(w, { type: 'DIRECTOR_ACT', act: o.act, target: o.target })
      w = A(w, { type: 'DIRECTOR_ACT', act: 'meetLeader', target: firstTarget(w, 'meetLeader') })
      w = A(w, { type: 'DIRECTOR_END_MONTH' })
      seenMem.push(...w.director!.report!.relations)
      expect(w.director!.report!.month).toBe(m)
      if (w.phase !== 'simulation') break
    }
    expect(w.director!.reports.length).toBeGreaterThanOrEqual(1)
    expect(checkConsistency(w)).toEqual([])
    expect(seenMem.length).toBeGreaterThan(0) // actions left remembered relationship changes
  })
  it('briefing opportunities only suggest real catalog actions with valid targets', () => {
    for (const seed of [1, 2, 3]) {
      const w = start(seed); w.parties.forEach(p => { if (w.government.coalitionPartyIds.includes(p.id)) p.satisfaction = 20 })
      for (const o of buildBriefing(w).opportunities) { const d = DIR_ACTIONS.find(x => x.id === o.act); expect(d).toBeTruthy(); if (o.target) expect(targetsOf(w, d!).some(t => t.id === o.target)).toBe(true) }
    }
  })
})
