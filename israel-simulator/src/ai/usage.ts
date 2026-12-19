import { kvGet, kvPut } from '../narrative/store'
import { AI } from '../engine/aichat'

/** Device-local usage counter (never in a save). Keeps a daily cap on model calls so a long session can't run up cost unnoticed. */
export interface Usage { day: string; llm: number; template: number; blocked: number; total: number; truncated?: number }
const KEY = 'ai-usage'
export const today = (d = new Date()) => d.toISOString().slice(0, 10)
export async function loadUsage(day = today()): Promise<Usage> {
  const u = await kvGet<Usage>(KEY)
  return u && u.day === day ? u : { day, llm: 0, template: 0, blocked: 0, total: u?.total ?? 0 }
}
export const limitReached = (u: Usage) => AI.dailyLlmLimit > 0 && u.llm >= AI.dailyLlmLimit
export async function recordUsage(kind: 'llm' | 'template' | 'blocked'): Promise<Usage> {
  const u = await loadUsage(); u[kind]++; u.total++; await kvPut(KEY, u); return u
}
/** stop_reason "max_tokens": logged (no key, no content) and counted device-locally so the limit can be raised if it happens. */
export function noteTruncated(): void {
  console.warn('[ai] stop_reason=max_tokens: reply truncated')
  void loadUsage().then(u => { u.truncated = (u.truncated ?? 0) + 1; return kvPut(KEY, u) })
}
