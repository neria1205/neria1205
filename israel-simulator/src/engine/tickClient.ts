import type { GameState } from '../types'
import type { TickRequest, TickResponse } from './worker'
import { runWeeksChunked } from './tickClient.chunked'

/** Fast-forward in a real Web Worker; falls back to chunked async execution if workers are unavailable. */
export function advanceWeeks(state: GameState, weeks: number): Promise<{ state: GameState; weeks: number }> {
  if (typeof Worker === 'undefined') return runWeeksChunked(state, weeks)
  return new Promise((resolve) => {
    let w: Worker
    try { w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) } catch { resolve(runWeeksChunked(state, weeks)); return }
    w.onmessage = (e: MessageEvent<TickResponse>) => { w.terminate(); e.data.ok ? resolve({ state: e.data.state, weeks: e.data.weeks }) : resolve(runWeeksChunked(state, weeks)) }
    w.onerror = () => { w.terminate(); resolve(runWeeksChunked(state, weeks)) }
    w.postMessage({ state, weeks } satisfies TickRequest)
  })
}
