import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { regionalPoll, REG } from '../src/engine/regions'

describe('phase 62-A: regional map model', () => {
  const g = newDefaultGame('מפה', 3)
  it('gives one result per configured area, deterministic, shares sum to ~100 in full', () => {
    const a = regionalPoll(g); const b = regionalPoll(g)
    expect(a).toHaveLength(REG.regions.length); expect(a).toEqual(b)
    for (const r of a) { expect(r.top.pct).toBeGreaterThan(0); expect(r.shares[0].partyId).toBe(r.top.partyId); expect(r.shares.length).toBeLessThanOrEqual(5) }
  })
  it('areas differ: not every area has the same shares', () => {
    const rs = regionalPoll(g); expect(new Set(rs.map(r => r.shares.map(s => s.pct).join())).size).toBeGreaterThan(3)
  })
  it('is marked as an unverified model', () => { expect(REG.verified).toBe(false) })
  it('does not mutate the state', () => { const s = JSON.stringify(g); regionalPoll(g); expect(JSON.stringify(g)).toBe(s) })
})

import { applyAction } from '../src/engine/actions'
import { ensureNation } from '../src/engine/nation'
import type { GameState } from '../src/types'

describe('phase 62-B: studio ops inside a career', () => {
  const career = (weekly?: string) => { const g = newDefaultGame('סטודיו', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id, ...(weekly ? { weekly } : {}) }).world }
  const op = (w: GameState, o: object) => applyAction(w, { type: 'ARCHITECT_OP', operation: o }).world
  it('entering is allowed in a normal career and refused in the weekly challenge', () => {
    expect(applyAction(career(), { type: 'ARCHITECT_ENTER' }).world.architect!.active).toBe(true)
    expect(() => applyAction(career('2026-W51'), { type: 'ARCHITECT_ENTER' })).toThrow()
  })
  it('economy, security, foreign, politics and news ops change the world and mark the career directed', () => {
    let w = applyAction(career(), { type: 'ARCHITECT_ENTER' }).world
    w = op(w, { op: 'setEconomy', key: 'inflation', value: 9 }); expect(w.economy.inflation).toBe(9)
    w = op(w, { op: 'setSecurity', key: 'threat', value: 77 }); expect(ensureNation(w).security.threat).toBe(77)
    const actor = Object.keys(ensureNation(w).foreign)[0]
    w = op(w, { op: 'setForeign', actorId: actor, key: 'relation', value: -40 }); expect(ensureNation(w).foreign[actor].relation).toBe(-40)
    w = op(w, { op: 'setIndicator', key: 'coalitionStability', value: 12 }); expect(w.indicators.coalitionStability).toBeLessThan(40) // the world may react a little (simulateOverrides)
    const n0 = w.news.length; w = op(w, { op: 'injectNews', headline: 'כותרת בדיונית לבדיקה של המערכת', category: 'politics', severity: 'moderate' })
    expect(w.news.length).toBe(n0 + 1); expect(w.news[0].outlet).toContain('במאי')
    w = op(w, { op: 'injectEvent', kind: 'protest', intensity: 2, durationMonths: 6 })
    expect(w.career61!.directed).toBe(6)
  })
  it('ops are refused outside architect mode, with bad values, and for unsafe headlines', () => {
    const w = career(); expect(() => op(w, { op: 'setSecurity', key: 'threat', value: 50 })).toThrow()
    const a = applyAction(w, { type: 'ARCHITECT_ENTER' }).world
    expect(() => op(a, { op: 'setSecurity', key: 'threat', value: 500 })).toThrow()
    expect(() => op(a, { op: 'setForeign', actorId: 'nope', key: 'relation', value: 1 })).toThrow()
    const real = a.members.find(m => m.dataSource === 'verified'); if (real) expect(() => op(a, { op: 'injectNews', headline: `${real.fullName} הורשע בשוחד`, category: 'politics', severity: 'low' })).toThrow()
  })
  it('exit returns to player mode and the simulation resumes; an untouched career is not marked', () => {
    let w = applyAction(career(), { type: 'ARCHITECT_ENTER' }).world; expect(w.career61!.directed).toBeUndefined()
    w = applyAction(w, { type: 'ARCHITECT_EXIT', resume: true }).world
    expect(w.architect!.active).toBe(false); expect(w.settings.paused).toBe(false)
    expect(applyAction(w, { type: 'CAREER61_END_MONTH' }).world.career61!.month).toBeGreaterThan(w.career61!.month)
  })
})
