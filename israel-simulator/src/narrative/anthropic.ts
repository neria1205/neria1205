import type { z } from 'zod'
import type { NarrativeContext, NarrativeKind, NarrativeProvider, NarrativeSettings } from './types'
import { PROMPTS, RULES } from './prompts'
import { SAFE_NOTE } from '../engine/safety'
import { AI } from '../engine/aichat'
import { callStructured, type FetchLike } from './api'
import { noteTruncated } from '../ai/usage'

export type { FetchLike }

/** Direct browser → Anthropic call with the user's own key (docs/DECISIONS.md D2). The key never enters the world state or saves. */
export class AnthropicProvider implements NarrativeProvider {
  readonly id = 'anthropic' as const
  constructor(private cfg: Pick<NarrativeSettings, 'apiKey' | 'model'>, private doFetch?: FetchLike) {}
  /** structured output via tool use; one retry only on a schema error (never on network / 4xx); the caller then falls back to a template */
  async generate<T>(kind: NarrativeKind, context: NarrativeContext, schema: z.ZodType<T>): Promise<T> {
    const system = `${PROMPTS[kind]}\n\n${RULES}${context.realPerson ? `\n${SAFE_NOTE}` : ''}`
    const r = await callStructured({ apiKey: this.cfg.apiKey, model: this.cfg.model, system, user: `הקשר (JSON):\n${JSON.stringify(context)}`, maxTokens: AI.narrativeMaxTokens, tool: { name: 'write_text', description: 'החזרת הטקסט המבוקש במבנה המוגדר', schema }, schema, fetchImpl: this.doFetch, onTruncated: noteTruncated })
    if (!r.ok) throw new Error(r.error.kind)
    return r.value
  }
}
