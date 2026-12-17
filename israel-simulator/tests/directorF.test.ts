import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { directorOpsOf, hasEditorOverride } from '../src/engine/dirstats'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const start = () => A(newDefaultGame('t', 7), { type: 'DIRECTOR_START' })
const op = (w: GameState, o: object) => A(w, { type: 'ARCHITECT_OP', operation: o })
const arch = (w: GameState) => A(w, { type: 'ARCHITECT_ENTER' })
const leave = (w: GameState) => A(w, { type: 'ARCHITECT_EXIT', resume: true })
const withObjective = (w: GameState) => { // an objective that is already satisfied, so only the editor rule can stop it from closing
  const d = w.director!; d.objectives = [{ id: 'x', tmpl: 'stabilize', tier: 'short', title: 'בדיקה', why: 'בדיקה', metric: 'ind:publicTrust', op: '>=', target: 1, baseline: 0, startMonth: d.month, deadlineMonth: d.month + 3, helpers: [] }]
  return w
}

describe('Phase D-F editor operations are marked and do not count as play', () => {
  it('a fresh month has no editor operations; architect operations are listed with their kind', () => {
    let w = start(); expect(directorOpsOf(w)).toEqual([]); expect(hasEditorOverride(w)).toBe(false)
    w = arch(w); w = op(w, { op: 'setIndicator', key: 'publicTrust', value: 80 }); w = op(w, { op: 'injectEvent', kind: 'protest', intensity: 1, durationMonths: 3 })
    const ops = directorOpsOf(w); expect(ops.map(o => o.kind)).toEqual(['override', 'inject']); expect(ops[0].text).toContain('setIndicator'); expect(hasEditorOverride(w)).toBe(true)
  })
  it('an injection alone does not hold objectives, a direct override does', () => {
    let w = arch(withObjective(start())); w = op(w, { op: 'injectEvent', kind: 'protest', intensity: 1, durationMonths: 3 }); w = leave(w)
    expect(hasEditorOverride(w)).toBe(false)
  })
  it('a month with a direct override closes no objective and pays nothing; progress is kept and it closes in the next clean month', () => {
    let w = arch(withObjective(start())); w.nation!.capital = 3; w = op(w, { op: 'setIndicator', key: 'publicTrust', value: 80 }); w = leave(w)
    const cap = w.nation!.capital; w = A(w, { type: 'DIRECTOR_END_MONTH' })
    expect(w.director!.report!.directorOps!.some(o => o.kind === 'override')).toBe(true); expect(w.director!.report!.objectives!.held).toMatch(/פעולת במאי/)
    expect(w.director!.objectives!.some(o => o.id === 'x')).toBe(true); expect(w.director!.report!.objectives!.done).toEqual([]); expect(w.nation!.capital).toBeLessThanOrEqual(cap + 1.5) // only quiet-month capital possible
    expect(w.director!.objDone!.some(o => o.title === 'בדיקה')).toBe(false)
    const w2 = A(w, { type: 'DIRECTOR_END_MONTH' })
    expect(w2.director!.report!.directorOps).toEqual([]); expect(w2.director!.report!.objectives!.held).toBeUndefined()
    expect(w2.director!.objDone!.some(o => o.title === 'בדיקה' && o.status === 'done')).toBe(true)
  })
  it('achievements are not unlocked in a held month, but are in the next clean one', () => {
    let w = arch(start()); w.director!.stats = { crisesResolved: 99 }; w = op(w, { op: 'setIndicator', key: 'publicTrust', value: 60 }); w = leave(w)
    w = A(w, { type: 'DIRECTOR_END_MONTH' }); expect(w.director!.achievements?.crisisManager).toBeUndefined()
    w = A(w, { type: 'DIRECTOR_END_MONTH' }); expect(w.director!.achievements?.crisisManager).toBeTruthy()
  })
  it('a goal reached in a held month does not expire at its deadline', () => {
    let w = arch(withObjective(start())); w.director!.objectives![0].deadlineMonth = w.director!.month; w = op(w, { op: 'setIndicator', key: 'publicTrust', value: 80 }); w = leave(w)
    w = A(w, { type: 'DIRECTOR_END_MONTH' }); const o = w.director!.objectives!.find(x => x.id === 'x'); expect(o).toBeTruthy(); expect(o!.deadlineMonth).toBeGreaterThan(w.director!.month - 1)
    expect(w.director!.objDone!.some(x => x.title === 'בדיקה' && x.status === 'expired')).toBe(false)
  })
  it('editor operations are tagged architect in the log and never bump play counters', () => {
    let w = arch(start()); const before = JSON.stringify(w.director!.stats ?? {}); w = op(w, { op: 'setIndicator', key: 'publicTrust', value: 80 })
    expect(w.log.some(e => e.source === 'architect' && e.kind === 'override')).toBe(true); expect(JSON.stringify(w.director!.stats ?? {})).toBe(before)
  })
})
