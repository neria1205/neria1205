import type { z } from 'zod'
import type { NarrativeContext, NarrativeKind, NarrativeProvider, NarrativeSettings } from './types'
import { PROMPTS, RULES } from './prompts'
import { SAFE_NOTE } from '../engine/safety'

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>
const URL = 'https://api.anthropic.com/v1/messages'

/** Direct browser → Anthropic call with the user's own key (docs/DECISIONS.md D2). The key never enters the world state or saves. */
export class AnthropicProvider implements NarrativeProvider {
  readonly id = 'anthropic' as const
  constructor(private cfg: Pick<NarrativeSettings, 'apiKey' | 'model'>, private doFetch: FetchLike = (u, i) => fetch(u, i) as never) {}
  private async ask(kind: NarrativeKind, context: NarrativeContext): Promise<string> {
    const system = `${PROMPTS[kind]}\n\n${RULES}${context.realPerson ? `\n${SAFE_NOTE}` : ''}`
    const res = await this.doFetch(URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': this.cfg.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: this.cfg.model, max_tokens: 500, system, messages: [{ role: 'user', content: `הקשר (JSON):\n${JSON.stringify(context)}` }] }),
    })
    if (!res.ok) throw new Error(`שגיאת ספק (${res.status})`)
    const j = (await res.json()) as { content?: { type: string; text?: string }[] }
    return (j.content ?? []).map(c => (c.type === 'text' ? c.text ?? '' : '')).join('')
  }
  /** parse + validate; one retry on invalid output, then the caller falls back to a template */
  async generate<T>(kind: NarrativeKind, context: NarrativeContext, schema: z.ZodType<T>): Promise<T> {
    let last: unknown
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw = await this.ask(kind, context); const m = raw.match(/\{[\s\S]*\}/); if (!m) throw new Error('אין JSON בתשובה')
        return schema.parse(JSON.parse(m[0]))
      } catch (e) { last = e }
    }
    throw last instanceof Error ? last : new Error('נכשל')
  }
}
