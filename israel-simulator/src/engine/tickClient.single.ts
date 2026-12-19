import type { GameState } from '../types'
import { runWeeksChunked } from './tickClient.chunked'

/** Single-file build: no separate worker file (it could not be inlined); the fast-forward runs in async chunks so the UI stays responsive. */
export const advanceWeeks = (state: GameState, weeks: number): Promise<{ state: GameState; weeks: number }> => runWeeksChunked(state, weeks)
