import { SCHEMA_VERSION } from '../src/engine/init'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { careerTick, availableActions, blockedReason, refresh, careerOnElection } from '../src/engine/career'
import { runSim } from '../src/engine/sim'
import { checkConsistency } from '../src/engine/coalition'

const start = () => applyAction(newDefaultGame('t', 9), { type: 'CAREER_START', name: 'דנה' }).world

describe('career state machine', () => {
  it('tier 1 gates are earned by stats, not by time', () => {
    let w = start()
    careerTick(w, 40)                       // time alone does nothing
    expect(w.career!.subStage).toBe('1.1')
    w.career!.recognition = 80; w.career!.network = 20
    careerTick(w, 1); expect(w.career!.subStage).toBe('1.2')
  })
  it('joining a party creates a player character; influence opens 1.3', () => {
    let w = start(); w.career!.recognition = 80; w.career!.network = 20; careerTick(w, 1)
    const party = w.parties.find(p => p.seats > 5)!
    expect(() => applyAction(w, { type: 'CAREER_ACT', act: 'joinParty' })).toThrow()
    w = applyAction(w, { type: 'CAREER_ACT', act: 'joinParty', partyId: party.id }).world
    expect(w.career!.partyId).toBe(party.id); expect(w.politicians.some(p => p.id === w.career!.personId && p.source === 'player')).toBe(true)
    w.career!.influence = 70; careerTick(w, 1); expect(w.career!.subStage).toBe('1.3')
    expect(checkConsistency(w)).toEqual([])
  })
  it('actions are limited by stage, AP and preconditions', () => {
    const w = start()
    expect(blockedReason(w, 'runCouncil')).toContain('לא זמינה')
    expect(availableActions(w).every(a => ['post', 'demo', 'ngo', 'oped', 'joinMovement', 'joinParty', 'retire'].includes(a.id))).toBe(true)
    expect(() => applyAction(w, { type: 'CAREER_ACT', act: 'speech' })).toThrow()
  })
  it('a candidate whose list slot is outside the seats falls back to 1.4 (and can fail)', () => {
    const w = start(); const c = w.career!
    const party = w.parties.find(p => p.seats > 0)!
    Object.assign(c, { subStage: '1.5', tier: 1, partyId: party.id, personId: 'x', influence: 0, recognition: 0, closeness: 0, listOffer: true })
    careerOnElection(w); expect(c.subStage).toBe('1.4'); expect(c.listOffer).toBe(false); expect(c.fails).toBeGreaterThan(0)
  })
  it('a candidate inside the seats is elected and becomes an MK (2.1)', () => {
    const w = newDefaultGame('t', 9); const w2 = applyAction(w, { type: 'CAREER_START', name: 'דנה' }).world; const c = w2.career!
    const party = w2.parties.sort((a, b) => b.seats - a.seats)[0]
    const pol = { id: 'p-me', name: 'דנה', partyId: party.id, position: '', ambitions: '', loyalty: 60, popularity: 50, influence: 50, leadership: 50, personality: '', relationships: {}, rivalries: [], positions: { ...party.positions }, redLines: [], history: [], source: 'player' as const }
    w2.politicians.push(pol)
    Object.assign(c, { subStage: '1.5', tier: 1, partyId: party.id, personId: 'p-me', influence: 100, recognition: 100, closeness: 100, listOffer: true })
    careerOnElection(w2); expect(c.subStage).toBe('2.1')
    expect(w2.members.some(m => m.id === 'p-me' && m.status === 'active')).toBe(true)
    expect(w2.parties.reduce((t, p) => t + p.seats, 0)).toBe(120); expect(checkConsistency(w2)).toEqual([])
    // losing the seat drops the player back, history stays
    w2.members.find(m => m.id === 'p-me')!.status = 'replaced'; refresh(w2)
    expect(c.subStage).toBe('1.4'); expect(c.history.length).toBeGreaterThan(1)
  })
  it('retiring ends the career with a legacy evaluation', () => {
    let w = start(); w = applyAction(w, { type: 'CAREER_ACT', act: 'retire' }).world
    expect(w.career!.legacy?.text).toContain('שיא הקריירה')
    expect(() => applyAction(w, { type: 'CAREER_ACT', act: 'post' })).toThrow()
  })
})

describe('test bot player', () => {
  it('reaches PM in some seeds and fails in others, deterministically', () => {
    const win = runSim({ years: 12, seed: 19, bot: true }); const lose = runSim({ years: 12, seed: 2, bot: true })
    expect(win.violations).toEqual([]); expect(lose.violations).toEqual([])
    expect(win.career!.becamePM).toBe(true)
    expect(lose.career!.becamePM).toBe(false)
    const again = runSim({ years: 12, seed: 19, bot: true })
    expect(again.career!.stages).toEqual(win.career!.stages)
  }, 240000)
})

import { migrate } from '../src/engine/validate'
describe('migration 6 → 7', () => {
  it('fills the new career fields of a phase-1 save', () => {
    const old = { schemaVersion: 6, career: { name: 'x', tier: 1, subStage: '1.2', recognition: 5, network: 1, integrity: 80, apLeft: 4, weeks: 3, history: [] } }
    const m = migrate(old as never) as { schemaVersion: number; career: Record<string, unknown> }
    expect(m.schemaVersion).toBe(SCHEMA_VERSION); expect(m.career.influence).toBe(0); expect(m.career.cooldowns).toEqual({}); expect(m.career.peak).toBe('1.2')
  })
})
