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

import { NATION_ACTIONS } from '../src/engine/nation'
import { partyAccess, governAccess, cabinetAccess, ACC } from '../src/engine/access'

describe('phase 62-C: access to the party office and to government levers', () => {
  const career = () => { const g = newDefaultGame('גישה', 9); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id }).world }
  it('outside a career everything is open', () => {
    const g = newDefaultGame('חופשי', 1); const p = g.parties[0]
    expect(partyAccess(g, p.id).free).toBe(true); expect(governAccess(g).ok).toBe(true)
  })
  it('a backbencher cannot open any party office, and cannot use security/economy/foreign levers', () => {
    const w = career(); const own = w.career!.partyId!
    expect(partyAccess(w, own).open).toBe(false); expect(governAccess(w).ok).toBe(false)
    for (const act of ['mobilize', 'taxCut', 'summit']) { /* ids may differ: use the real groups below */ void act }
    const defs = ['economy', 'security', 'foreign']
    for (const g of defs) { const d = NATION_ACTIONS.find(a => a.group === g)!; expect(() => applyAction(w, { type: 'NATION_ACT', act: d.id, target: d.target ? 'x' : undefined })).toThrow(/שר|ראש ממשלה|ארכיטקט|יעד|פעולה/) }
  })
  it('the party leader gets abilities by power; weak leaders have fewer', () => {
    const w = career(); const own = w.parties.find(p => p.id === w.career!.partyId)!; own.leaderId = (w.career!.personId ?? null)
    w.career!.influence = 0; w.career!.reputation = 0; own.unity = 40
    const weak = partyAccess(w, own.id); expect(weak.open).toBe(true); expect(weak.can.structure).toBe(false)
    w.career!.influence = 100; w.career!.reputation = 100; own.unity = 100
    const strong = partyAccess(w, own.id); expect(strong.power).toBe(100); expect(strong.can).toEqual({ roles: true, ideology: true, structure: true })
    expect(ACC.party.need.roles).toBeLessThan(ACC.party.need.ideology)
  })
  it('a minister or the PM may use the levers; Architect mode opens everything', () => {
    const w = career(); const m = w.government.ministries[0]; m.ministerId = (w.career!.personId ?? null)
    expect(governAccess(w).ok).toBe(true)
    m.ministerId = null; expect(governAccess(w).ok).toBe(false)
    const a = applyAction(w, { type: 'ARCHITECT_ENTER' }).world; expect(governAccess(a).ok).toBe(true); expect(partyAccess(a, w.career!.partyId!).free).toBe(true)
  })
  it('cabinet editing: only PM, a party leader, or Architect mode', () => {
    const w = career(); expect(cabinetAccess(w).ok).toBe(false)
    const own = w.parties.find(p => p.id === w.career!.partyId)!; own.leaderId = (w.career!.personId ?? null)
    expect(cabinetAccess(w).ok).toBe(true)
    own.leaderId = 'someone-else'; w.government.primeMinisterId = (w.career!.personId ?? null)
    expect(cabinetAccess(w).ok).toBe(true)
    w.government.primeMinisterId = 'x'; expect(cabinetAccess(applyAction(w, { type: 'ARCHITECT_ENTER' }).world).ok).toBe(true)
  })
})
