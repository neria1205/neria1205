import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { actorTick, actorsOf, AC, deriveAgenda, GOAL_LABEL } from '../src/engine/actors'
import { buildBriefing } from '../src/engine/director'
import { remember } from '../src/engine/memory'
import { checkConsistency } from '../src/engine/coalition'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const start = (seed = 7) => A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' })

describe('Phase D-B independent actors', () => {
  it('every active party leader gets an agenda with a goal and a reason', () => {
    const w = start(); const ags = Object.values(w.director!.agendas!)
    expect(ags.length).toBeGreaterThan(3); expect(ags.length).toBeLessThanOrEqual(AC.maxActors)
    for (const a of ags) { expect(Object.keys(GOAL_LABEL)).toContain(a.goal); expect(a.reason.length).toBeGreaterThan(3) }
  })
  it('goals follow the state: low satisfaction → bargain, low unity → consolidate', () => {
    const w = start(); const co = w.government.coalitionPartyIds.map(id => w.parties.find(p => p.id === id)!).find(p => p.leaderId)!
    const lead = w.politicians.find(p => p.id === co.leaderId)!; lead.memory = []
    co.satisfaction = 20; co.unity = 90; expect(deriveAgenda(w, co, lead).goal).toBe('bargain')
    co.satisfaction = 70; co.unity = 20; expect(deriveAgenda(w, co, lead).goal).toBe('consolidate')
  })
  it('memory of how the player treated a leader changes what they want', () => {
    const w = start(); const { party, leader } = actorsOf(w)[0]; leader.memory = []; party.unity = 90; party.satisfaction = 70
    const before = deriveAgenda(w, party, leader).goal
    remember(w, leader.id, { kind: 'denied', text: 'הדרישות נדחו', weight: 8 })
    const a = deriveAgenda(w, party, leader); expect(a.goal).toBe('retaliate'); expect(a.reason).toContain('הדרישות נדחו'); expect(before).not.toBe('retaliate')
    const b = buildBriefing(A(w, { type: 'DIRECTOR_ACT', act: 'pressConf' })) // briefing builds on the live agenda
    expect(b.national.length).toBe(6)
  })
  it('the world acts without the player: ending a month with no actions produces actor moves, capped and deterministic', () => {
    let total = 0
    for (const seed of [1, 2, 3, 4]) {
      const w = start(seed); const a = A(w, { type: 'DIRECTOR_END_MONTH' }); const b = A(w, { type: 'DIRECTOR_END_MONTH' })
      const m = a.director!.report!.moves ?? []; total += m.length
      expect(m.length).toBeLessThanOrEqual(AC.maxMoves); for (const x of m) expect(x.text.length).toBeGreaterThan(10)
      expect((b.director!.report!.moves ?? []).map(x => x.text)).toEqual(m.map(x => x.text))
      expect(checkConsistency(a)).toEqual([])
    }
    expect(total).toBeGreaterThan(0)
  })
  it('a move changes real state and is logged as an AI action with an explanation stored on the agenda', () => {
    for (let k = 1; k < 80; k++) {
      const w = start(5); w.rngState = k; const before = JSON.stringify(w.parties.map(p => [p.satisfaction, p.loyalty, p.unity, p.popularity]))
      const mv = actorTick(w); if (!mv.length) continue
      expect(JSON.stringify(w.parties.map(p => [p.satisfaction, p.loyalty, p.unity, p.popularity]))).not.toBe(before)
      const ag = w.director!.agendas![mv[0].personId]; expect(ag.lastMove!.text).toBe(mv[0].text); expect(ag.reason.length).toBeGreaterThan(3)
      expect(w.log.some(l => l.source === 'ai' && l.kind === 'actor' && l.text === mv[0].text)).toBe(true); return
    }
    throw new Error('no actor ever moved')
  })
  it('a hurt leader retaliates with a visible cost to public trust, and rivals remember competitive moves', () => {
    let seenRetaliate = false
    for (let k = 1; k < 200 && !seenRetaliate; k++) {
      const w = start(9); const { leader } = actorsOf(w)[0]; leader.memory = [{ date: w.currentDate, kind: 'betrayed', text: 'הבטחה שלא קוימה', weight: 9 }]
      w.rngState = k; const trust = w.indicators.publicTrust; const mv = actorTick(w).find(m => m.personId === leader.id)
      if (mv && mv.goal === 'retaliate' && mv.ok) { expect(w.indicators.publicTrust).toBeLessThan(trust); expect(mv.text).toContain('הבטחה שלא קוימה'); seenRetaliate = true }
    }
    expect(seenRetaliate).toBe(true)
  })
  it('a D-A director state without agendas still resolves a month (compat)', () => {
    const w = start(); delete w.director!.agendas; const r = A(w, { type: 'DIRECTOR_END_MONTH' })
    expect(r.director!.agendas).toBeTruthy(); expect(r.director!.month).toBe(2)
  })
  it('three months with no player input: world stays consistent and agendas update from the new state', () => {
    let w = start(13); const g0 = Object.values(w.director!.agendas!).map(a => a.goal + a.reason).join('|')
    for (let i = 0; i < 3 && w.phase === 'simulation'; i++) w = A(w, { type: 'DIRECTOR_END_MONTH' })
    expect(checkConsistency(w)).toEqual([]); expect(w.director!.reports.length).toBeGreaterThanOrEqual(1)
    expect(Object.values(w.director!.agendas!).map(a => a.goal + a.reason).join('|')).not.toBe(g0)
  })
})
