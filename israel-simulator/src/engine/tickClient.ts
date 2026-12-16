import type { GameState } from '../types'
import type { TickResponse } from './worker'
import { runWeeks } from './worker'

/** Fast-forward in a Web Worker; falls back to the main thread if workers are unavailable. */
export function advanceWeeks(state: GameState, weeks: number): Promise<{ state: GameState; weeks: number }> {
  if (typeof Worker === 'undefined') return Promise.resolve(runWeeks(state, weeks))
  return new Promise((resolve) => {
    let w: Worker
    try { w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) } catch { resolve(runWeeks(state, weeks)); return }
    w.onmessage = (e: MessageEvent<TickResponse>) => { w.terminate(); e.data.ok ? resolve({ state: e.data.state, weeks: e.data.weeks }) : resolve(runWeeks(state, weeks)) }
    w.onerror = () => { w.terminate(); resolve(runWeeks(state, weeks)) }
    w.postMessage({ state, weeks })
  })
}
