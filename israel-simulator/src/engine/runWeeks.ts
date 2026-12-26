import { applyAction } from './actions'
import type { GameState } from '../types'

/** Runs N weekly ticks. Stops early when the phase leaves 'simulation'. Pure: safe to import anywhere (the worker entry is separate). */
export function runWeeks(state: GameState, weeks: number): { state: GameState; weeks: number } {
  let w = state; let n = 0
  for (; n < weeks; n++) {
    if (w.phase !== 'simulation') break
    w = applyAction(w, { type: 'ADVANCE_WEEK' }).world
  }
  return { state: w, weeks: n }
}
