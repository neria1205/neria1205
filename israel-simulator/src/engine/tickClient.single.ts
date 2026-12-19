import type { GameState } from '../types'
import { runWeeks } from './worker'

/** Single-file build: no separate worker file (it could not be inlined), the fast-forward runs on the main thread. */
export function advanceWeeks(state: GameState, weeks: number): Promise<{ state: GameState; weeks: number }> {
  return Promise.resolve(runWeeks(state, weeks))
}
