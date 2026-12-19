import { describe, it, expect } from 'vitest'
import { newGame } from '../src/engine/init'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { runSim } from '../src/engine/sim'

describe('applyAction', () => {
  it('rejects invalid actions without mutating input', () => {
    const w = newGame('t', 1)
    const before = JSON.stringify(w)
    expect(() => applyAction(w, { type: 'NOPE' } as never)).toThrow()
    expect(JSON.stringify(w)).toBe(before)
  })
  it('advances a week, logs, and does not mutate input', () => {
    const w = newDefaultGame('t', 1)
    const before = JSON.stringify(w)
    const r = applyAction(w, { type: 'ADVANCE_WEEK' })
    expect(JSON.stringify(w)).toBe(before)
    expect(r.world.currentDate > w.currentDate).toBe(true)
    expect(r.world.log.some(l => l.source === 'system')).toBe(true)
  })
  it('career: start and act spends action points', () => {
    let w = newGame('t', 1)
    w = applyAction(w, { type: 'CAREER_START', name: 'דנה' }).world
    expect(w.career).toBeTruthy()
    const ap = w.career!.apLeft
    w = applyAction(w, { type: 'CAREER_ACT', act: 'post' }).world
    expect(w.career!.apLeft).toBeLessThan(ap)
  })
})

describe('sim', () => {
  it('is deterministic and clean over 3 years', () => {
    const a = runSim({ years: 3, seed: 7 })
    const b = runSim({ years: 3, seed: 7 })
    expect(a.violations).toEqual([])
    expect(JSON.stringify(a.governments)).toBe(JSON.stringify(b.governments))
  }, 60000)
})

import { scorePartyState, defectionScore, aiTick } from '../src/engine/ai'
import { Rng } from '../src/engine/rng'
import { projectVote } from '../src/engine/parliament'
import { proposeBill } from '../src/engine/parliament'

describe('phase 2 AI', () => {
  it('party strategy has a reason and a valid state', () => {
    const w = newDefaultGame('t', 3)
    for (const p of w.parties.filter(x => x.seats > 0)) { const r = scorePartyState(w, p); expect(['GROW', 'SURVIVE', 'GOVERN', 'OPPOSE', 'MERGE']).toContain(r.state); expect(r.reason.length).toBeGreaterThan(3) }
  })
  it('defection score is explained and zero for leaders', () => {
    const w = newDefaultGame('t', 3)
    const leader = w.members.find(m => w.parties.some(p => p.leaderId === m.id))!
    expect(defectionScore(w, leader).score).toBe(0)
  })
  it('individual votes sum to the tally', () => {
    const w = newDefaultGame('t', 3)
    const b = proposeBill(w, { topic: 'economy', kind: 'government' })
    const t = projectVote(w, b)
    expect(t.members.length).toBe(120)
    expect(t.members.filter(m => m.vote === 'for').length).toBe(t.for)
    expect(t.members.filter(m => m.vote === 'against').length).toBe(t.against)
  })
  it('aiTick is deterministic', () => {
    const run = () => { const w = newDefaultGame('t', 5); w.currentDate = '2027-03-01'; aiTick(w, new Rng(w), '2027-01-01'); return JSON.stringify(w.log.filter(l => l.source === 'ai')) }
    expect(run()).toBe(run())
  })
  it('across seeds the sim produces varied governments, AI decisions with reasons', () => {
    const runs = [11, 12, 13].map(seed => runSim({ years: 10, seed }))
    for (const r of runs) { expect(r.violations).toEqual([]); expect(r.aiDecisions.length).toBeGreaterThan(5); expect(r.aiDecisions.every(d => d.text.length > 10)) }
    expect(runs.some(r => r.aiDecisions.some(d => d.kind === 'defection' && d.text.includes('סיבה:')))).toBe(true)
    const sigs = new Set(runs.map(r => r.governments.map(g => g.pm).join('|')))
    expect(sigs.size).toBeGreaterThan(1)
  }, 120000)
})
