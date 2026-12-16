/// <reference lib="webworker" />
import { applyAction } from './actions'
import type { GameState } from '../types'

export interface TickRequest { state: GameState; weeks: number }
export type TickResponse = { ok: true; state: GameState; weeks: number } | { ok: false; error: string }

/** Runs N weekly ticks off the UI thread. Stops early when the phase leaves 'simulation'. */
export function runWeeks(state: GameState, weeks: number): { state: GameState; weeks: number } {
  let w = state; let n = 0
  for (; n < weeks; n++) {
    if (w.phase !== 'simulation') break
    w = applyAction(w, { type: 'ADVANCE_WEEK' }).world
  }
  return { state: w, weeks: n }
}

self.onmessage = (e: MessageEvent<TickRequest>) => {
  try { const r = runWeeks(e.data.state, e.data.weeks); (self as unknown as Worker).postMessage({ ok: true, ...r } satisfies TickResponse) }
  catch (err) { (self as unknown as Worker).postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) } satisfies TickResponse) }
}
