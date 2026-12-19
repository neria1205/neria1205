import { z } from 'zod'
import { loadNarrativeSettings } from '../narrative/store'
import type { FetchLike } from '../narrative/anthropic'
import type { NarrativeSettings } from '../narrative/types'
import { RULES } from '../narrative/prompts'
import { SAFE_NOTE } from '../engine/safety'
import chat from '../../prompts/chat.md?raw'
import type { ChatContext } from './context'

/** Direct browser → provider call with the player's own key (D2/D21). The reply schema is validated; anything else falls back to the template. */
export const ChatReplySchema = z.object({
  reply: z.string().min(3).max(800),
  suggest: z.enum(['alliance', 'support', 'none']).optional(),
  memories: z.array(z.object({ kind: z.enum(['personal', 'political', 'relationship', 'strategic']), text: z.string().min(4).max(300), importance: z.number().min(1).max(5) })).max(3).default([]),
})
export type ChatReply = z.infer<typeof ChatReplySchema>
const URL = 'https://api.anthropic.com/v1/messages'

export async function llmReply(ctx: ChatContext, o: { settings?: NarrativeSettings; fetchImpl?: FetchLike } = {}): Promise<ChatReply | null> {
  const st = o.settings ?? await loadNarrativeSettings()
  if (!st.enabled || !st.apiKey) return null
  const doFetch: FetchLike = o.fetchImpl ?? ((u, i) => fetch(u, i) as never)
  const system = `${chat}\n\n${RULES}${ctx.card.real ? `\n${SAFE_NOTE}` : ''}`
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await doFetch(URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': st.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: st.model, max_tokens: 500, system, messages: [{ role: 'user', content: `הקשר (JSON):\n${JSON.stringify(ctx)}` }] }),
      })
      if (!res.ok) return null // provider errors are not retried (rate limits, bad key)
      const j = (await res.json()) as { content?: { type: string; text?: string }[] }
      const raw = (j.content ?? []).map(c => (c.type === 'text' ? c.text ?? '' : '')).join(''); const m = raw.match(/\{[\s\S]*\}/)
      if (!m) continue
      return ChatReplySchema.parse(JSON.parse(m[0]))
    } catch { /* invalid output → one retry, then template */ }
  }
  return null
}
