import { describe, it, expect } from 'vitest'
import 'fake-indexeddb/auto'
import { newDefaultGame } from '../src/engine/scenario38'
import { advanceTurn } from '../src/engine/turn'
import { applyAction } from '../src/engine/actions'
import { pauseReason, DEFAULT_AUTOPAUSE } from '../src/components/TimeControls'
import { summarize } from '../src/store/persistence'
import { processDecision } from '../src/engine/consequences'
import rules from '../config/rules.json'

describe('time controls: auto-pause', () => {
  it('stops on a pending event, ignores quiet turns, honours the switches', () => {
    let w = newDefaultGame('t', 3); let stopped = 0
    for (let i = 0; i < 40 && w.phase === 'simulation'; i++) {
      const pend = w.events.find(e => e.id === w.currentEventId)?.status === 'pending'
      if (pend) { w = processDecision(w, { optionId: w.events.find(e => e.id === w.currentEventId)!.availableDecisions[0].id }).state }
      if (w.phase !== 'simulation') break
      const r = advanceTurn(w, { force: true }); const why = pauseReason(w, r.state, DEFAULT_AUTOPAUSE)
      if (why) { stopped++; expect(pauseReason(w, r.state, { event: false, severe: false, collapse: false, election: false, offer: false })).toBeNull() }
      w = r.state
    }
    expect(stopped).toBeGreaterThan(0)
  })
  it('reports an election campaign', () => {
    const a = newDefaultGame('t', 1); const b = structuredClone(a); b.phase = 'campaign'
    expect(pauseReason(a, b, DEFAULT_AUTOPAUSE)).toMatch(/בחירות/); expect(pauseReason(a, b, { ...DEFAULT_AUTOPAUSE, election: false, collapse: false })).toBeNull()
  })
})
describe('new game options and saves', () => {
  it('career start and architect start work from a fresh world; save summary shows the career', () => {
    const c = applyAction(newDefaultGame('t', 1), { type: 'CAREER_START', name: 'דנה' }).world
    expect(c.career?.tier).toBe(1); expect(summarize(c).career).toMatch(/דנה/)
    expect(applyAction(newDefaultGame('t', 1), { type: 'ARCHITECT_ENTER' }).world.architect?.active).toBe(true)
    expect(summarize(newDefaultGame('t', 1)).career).toBeUndefined()
  })
})
describe('no-confidence grace period (balance)', () => {
  it('is configured', () => { expect(rules.noConfidenceGraceMonths).toBeGreaterThan(0); expect(rules.noConfidenceGraceFactor).toBeLessThan(1) })
})
