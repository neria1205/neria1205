import type { GameState } from '../types'
import { runWeeks } from './runWeeks'

/** Chunked main-thread run: yields to the event loop between chunks so the UI stays responsive (fallback when no Worker). */
export async function runWeeksChunked(state: GameState, weeks: number, chunk = 2): Promise<{ state: GameState; weeks: number }> {
  let s = state; let done = 0
  while (done < weeks) {
    const r = runWeeks(s, Math.min(chunk, weeks - done)); s = r.state; done += r.weeks
    if (r.weeks < Math.min(chunk, weeks - done + r.weeks)) break  // phase left 'simulation'
    await new Promise<void>(res => setTimeout(res, 0))
  }
  return { state: s, weeks: done }
}
