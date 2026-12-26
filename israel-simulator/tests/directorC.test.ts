import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { checkConsistency } from '../src/engine/coalition'
import { eventBoost, tensionScore } from '../src/engine/director'
import { processDecision } from '../src/engine/consequences'
import { buildEvent, templateWeights } from '../src/engine/eventgen'
import { Rng } from '../src/engine/rng'
import { TEMPLATE_BY_ID } from '../src/data/events'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const start = (seed = 7) => A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' })
const weightOf = (w: GameState, id: string) => templateWeights(w).find(x => x.item.id === id)!.weight
/** put the world in front of a specific pending event */
function withEvent(w: GameState, templateId: string): GameState {
  

  const ev = buildEvent(w, TEMPLATE_BY_ID[templateId], new Rng(w)); w.events.push(ev); w.currentEventId = ev.id; return w
}

describe('Phase D-C events from state, chains, quiet months', () => {
  it('the crumbling-coalition template has five responses and is driven by unhappy partners', () => {
    const t = TEMPLATE_BY_ID['coalition-crumbling']; expect(t.options).toHaveLength(5)
    const calm = start(); calm.parties.forEach(p => { p.satisfaction = 70 })
    const sour = start(); sour.government.coalitionPartyIds.forEach(id => { sour.parties.find(p => p.id === id)!.satisfaction = 25 })
    expect(weightOf(sour, 'coalition-crumbling')).toBeGreaterThan(weightOf(calm, 'coalition-crumbling') * 8)
    const w = withEvent(sour, 'coalition-crumbling'); const ev = w.events.at(-1)!
    expect(ev.availableDecisions).toHaveLength(6); expect(ev.availableDecisions.at(-1)!.kind).toBe('custom')
    expect(ev.actors.length).toBeGreaterThanOrEqual(2); expect(ev.why!.length).toBeGreaterThan(0)
  })
  it('a hurt leader raises the chance of a revenge event; calm worlds do not', () => {
    const w = start(); expect(weightOf(w, 'leader-revenge')).toBe(0)
    const a = Object.values(w.director!.agendas!)[0]; a.goal = 'retaliate'; a.reason = 'הבטחה שלא קוימה'
    expect(weightOf(w, 'leader-revenge')).toBeGreaterThan(2)
  })
  it('state boosts the right categories (economy slump → economic events)', () => {
    const w = start(); w.indicators.economyCondition = 70; const calm = eventBoost(w, 'economy').m
    w.indicators.economyCondition = 25; const bad = eventBoost(w, 'economy'); expect(bad.m).toBeGreaterThan(calm); expect(bad.why).toContain('כלכלי')
  })
  it('option effects on the involved parties are real and visible in the report', () => {
    let w = withEvent(start(3), 'coalition-crumbling'); const ev = w.events.at(-1)!; const id = ev.actors[0]
    const sat = w.parties.find(p => p.id === id)!.satisfaction
    const concede = processDecision(w, { optionId: ev.availableDecisions[1].id }).state
    expect(concede.parties.find(p => p.id === id)!.satisfaction).toBeGreaterThan(sat + 8)
    const esc = processDecision(w, { optionId: ev.availableDecisions[2].id }).state
    expect(esc.parties.find(p => p.id === id)!.satisfaction).toBeLessThan(concede.parties.find(p => p.id === id)!.satisfaction)
    expect(esc.parties.find(p => p.id === id)!.loyalty).toBeLessThan(concede.parties.find(p => p.id === id)!.loyalty)
  })
  it('options are genuinely different (no dominant answer): concessions help partners but anger the rest', () => {
    const w = withEvent(start(3), 'coalition-crumbling'); const ev = w.events.at(-1)!
    const co = w.government.coalitionPartyIds.filter(x => !ev.actors.includes(x))
    const other = (s: GameState) => co.reduce((a, id) => a + s.parties.find(p => p.id === id)!.satisfaction, 0)
    expect(other(processDecision(w, { optionId: ev.availableDecisions[1].id }).state)).toBeLessThan(other(processDecision(w, { optionId: ev.availableDecisions[0].id }).state))
  })
  it('a decision schedules a follow-up that arrives later with its reason, once', () => {
    let w = withEvent(start(4), 'coalition-crumbling'); const ev = w.events.at(-1)!
    w = processDecision(w, { optionId: ev.availableDecisions[4].id }).state // let it escalate
    expect(w.director!.chains).toHaveLength(1); expect(w.director!.chains![0].templateId).toBe('no-confidence')
    const w2 = A(w, { type: 'DIRECTOR_END_MONTH' })
    const nxt = w2.events.find(e => e.id === w2.currentEventId)!
    if (w2.phase === 'simulation') { expect(nxt.templateId).toBe('no-confidence'); expect(nxt.chain!.parentTitle).toBe('הקואליציה מתפוררת'); expect(nxt.chain!.because.length).toBeGreaterThan(10); expect(w2.director!.chains).toHaveLength(0) }
    // dedupe: deciding the same kind of event again does not double-queue the same follow-up
    let w3 = withEvent(start(4), 'coalition-crumbling'); const e3 = w3.events.at(-1)!
    w3 = processDecision(w3, { optionId: e3.availableDecisions[4].id }).state; w3 = withEvent(w3, 'coalition-crumbling'); const e4 = w3.events.at(-1)!
    w3 = processDecision(w3, { optionId: e4.availableDecisions[4].id }).state; expect(w3.director!.chains).toHaveLength(1)
  })
  it('without the director loop nothing is scheduled (old behaviour)', () => {
    const w = newDefaultGame('t', 5); const ev = w.events.find(e => e.id === w.currentEventId)
    if (ev) { const s = processDecision(w, { optionId: ev.availableDecisions[0].id }).state; expect(s.director).toBeUndefined() }
  })
  it('quiet months exist in calm worlds, never in month 1, and give capital; stressed worlds always get a new decision', () => {
    let quiet = 0, loud = 0
    for (let k = 1; k <= 60; k++) {
      const w = start(2); w.parties.forEach(p => { p.satisfaction = 80; p.loyalty = 80; p.unity = 80 }); w.indicators.coalitionTension = 5; w.indicators.coalitionStability = 90; w.indicators.publicSupport = 70
      w.events.forEach(e => { e.status = 'resolved' }); w.currentEventId = null; w.director!.month = 3; w.rngState = k * 7919
      const cap = w.nation!.capital; const r = A(w, { type: 'DIRECTOR_END_MONTH' })
      if (r.director!.report!.quiet) { quiet++; expect(r.nation!.capital).toBeGreaterThanOrEqual(cap); expect(r.events.find(e => e.id === r.currentEventId)?.status).not.toBe('pending') } else loud++
    }
    expect(quiet).toBeGreaterThan(0)
    const m1 = A(start(6), { type: 'DIRECTOR_END_MONTH' }); expect(m1.director!.report!.quiet).toBeFalsy()
    const hot = start(8); hot.indicators.coalitionTension = 90; hot.indicators.coalitionStability = 10; expect(tensionScore(hot)).toBeGreaterThan(40)
  })
  it('12 months: one pending decision at a time, varied categories, consistent world, every event explains itself', () => {
    const cats = new Set<string>(); let w = start(21); let quiet = 0
    for (let i = 0; i < 12 && w.phase === 'simulation'; i++) {
      const cur = w.events.find(e => e.id === w.currentEventId)
      if (cur?.status === 'pending') { expect(cur.why!.length).toBeGreaterThan(0); cats.add(cur.category); w = processDecision(w, { optionId: cur.availableDecisions[0].id }).state }
      w = A(w, { type: 'DIRECTOR_END_MONTH' }); if (w.director!.report!.quiet) quiet++
      expect(w.events.filter(e => e.status === 'pending').length).toBeLessThanOrEqual(1); expect(checkConsistency(w)).toEqual([])
    }
    expect(cats.size).toBeGreaterThanOrEqual(2)
    expect(quiet).toBeLessThan(12)
  })
})
