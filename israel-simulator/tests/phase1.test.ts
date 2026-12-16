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
