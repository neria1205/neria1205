import { z } from 'zod'
import { loadNarrativeSettings } from '../narrative/store'
import { callStructured, type FetchLike } from '../narrative/api'
import { AI } from '../engine/aichat'
import { noteTruncated } from './usage'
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

export async function llmReply(ctx: ChatContext, o: { settings?: NarrativeSettings; fetchImpl?: FetchLike } = {}): Promise<ChatReply | null> {
  const st = o.settings ?? await loadNarrativeSettings()
  if (!st.enabled || !st.apiKey) return null
  const system = `${chat}\n\n${RULES}${ctx.card.real ? `\n${SAFE_NOTE}` : ''}${ctx.nemesis ? '\nהדמות היא יריב/ה מושבע/ת של השחקן: הזכר/י במפורש טינה אחת לפחות מתוך nemesis.grudges, בטון עוין ומאופק, בלי איומים ובלי תוכן אישי או פוגעני.' : ''}`
  // tool use gives structured JSON; one retry only on a schema error; network / provider errors fall back to the template at once
  const r = await callStructured({ apiKey: st.apiKey, model: st.model, system, user: `הקשר (JSON):\n${JSON.stringify(ctx)}`, maxTokens: AI.chatMaxTokens, tool: { name: 'reply', description: 'תשובת הדמות, הצעת מהלך ולכל היותר 3 זיכרונות', schema: ChatReplySchema }, schema: ChatReplySchema, fetchImpl: o.fetchImpl, onTruncated: noteTruncated })
  return r.ok ? r.value : null
}
