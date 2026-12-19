import type { GameState } from '../types'
import { isSafe } from '../engine/safety'
import { AnthropicProvider, type FetchLike } from './anthropic'
import { TemplateProvider } from './template'
import { cacheGet, cachePut, loadNarrativeSettings } from './store'
import { capContext } from './guard'
import { SCHEMAS, type NarrativeContext, type NarrativeKind, type NarrativeSettings } from './types'

export * from './types'
const template = new TemplateProvider()
const mem = new Map<string, Narrated>()
export interface Narrated { text: string; source: 'llm' | 'template' }

/** stable FNV-1a hash of (kind, context) – the cache key */
export function hashKey(kind: string, ctx: unknown): string {
  const s = kind + JSON.stringify(ctx, Object.keys(ctx as object).sort()); let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(36) + s.length.toString(36)
}
const flat = (out: unknown): string => { const o = out as { text?: string; lines?: { speaker: string; text: string }[] }; return o.text ?? (o.lines ?? []).map(l => `${l.speaker}: ${l.text}`).join('\n') }

export interface NarrateOpts { settings?: NarrativeSettings; fetchImpl?: FetchLike }
/**
 * Narrative text for `kind`. Template text offline / when disabled / on any failure; LLM text when enabled and valid and safe.
 * Output never changes the world. Cache key = hash(kind, context).
 */
export async function narrate(kind: NarrativeKind, ctx0: NarrativeContext, state: Pick<GameState, 'members' | 'politicians'>, o: NarrateOpts = {}): Promise<Narrated> {
  const ctx = capContext(ctx0)
  const settings = o.settings ?? await loadNarrativeSettings()
  const llm = settings.enabled && !!settings.apiKey
  const key = (llm ? 'llm:' : 'tpl:') + hashKey(kind, ctx)
  const hit = mem.get(key); if (hit) return hit
  const stored = await cacheGet(key) as Narrated | undefined; if (stored && stored.text) { mem.set(key, stored); return stored }
  const schema = SCHEMAS[kind] as import('zod').ZodType<unknown>
  let res: Narrated | null = null
  if (llm) {
    try {
      const out = await new AnthropicProvider(settings, o.fetchImpl).generate(kind, ctx, schema); const text = flat(out)
      if (isSafe(text, state)) res = { text, source: 'llm' }
    } catch { /* fall back to the template */ }
  }
  if (!res) { const text = flat(await template.generate(kind, ctx, schema)); res = { text: isSafe(text, state) ? text : 'המשחק סאטירי ובדיוני.', source: 'template' } }
  mem.set(key, res); if (res.source === 'llm') await cachePut(key, res)
  return res
}
export const clearNarrativeMemory = () => mem.clear()

/** Context builders: only the relevant slice. */
export function eventContext(s: GameState, ev: { title: string; background: string; development: string; actors: string[] }): NarrativeContext {
  const names = ev.actors.map(a => s.parties.find(p => p.id === a)?.shortName ?? a)
  return { title: ev.title, background: ev.background.slice(0, 300), development: ev.development.slice(0, 300), actors: names, date: s.currentDate, realPerson: false }
}
