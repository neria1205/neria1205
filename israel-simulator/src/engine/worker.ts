/// <reference lib="webworker" />
import { runWeeks } from './runWeeks'
import type { GameState } from '../types'

export interface TickRequest { state: GameState; weeks: number }
export type TickResponse = { ok: true; state: GameState; weeks: number } | { ok: false; error: string }

/** Worker entry only: nothing in the main bundle may import this file (it assigns self.onmessage). */
self.onmessage = (e: MessageEvent<TickRequest>) => {
  try { const r = runWeeks(e.data.state, e.data.weeks); (self as unknown as Worker).postMessage({ ok: true, ...r } satisfies TickResponse) }
  catch (err) { (self as unknown as Worker).postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) } satisfies TickResponse) }
}
