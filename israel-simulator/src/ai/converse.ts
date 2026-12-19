import type { GameState } from '../types'
import { blocked, isSafe } from '../engine/safety'
import { characterCard } from './character'
import { sanitizePlayerLine } from '../narrative/guard'
import type { FetchLike } from '../narrative/anthropic'
import type { NarrativeSettings } from '../narrative/types'
import type { MemoryInput } from '../engine/aichat'
import { buildChatContext } from './context'
import { llmReply } from './llm'
import { detectPromise, extractMemories, templateReply } from './template'

export interface Converse { ok: true; reply: string; source: 'llm' | 'template'; player: string; memories: MemoryInput[]; promise?: string; suggest?: 'alliance' | 'support' | 'none' }
export interface ConverseFail { ok: false; reason: string }

/** One exchange. Pure with respect to the game: returns data; the UI records it with the AI_CHAT action. */
export async function converse(s: GameState, charId: string, line: string, o: { settings?: NarrativeSettings; fetchImpl?: FetchLike; meeting?: { intent: string; outcome: string } } = {}): Promise<Converse | ConverseFail> {
  const san = sanitizePlayerLine(line); if (!san.ok) return { ok: false, reason: san.reason }
  if (san.text.length < 2) return { ok: false, reason: 'כתבו משהו.' }
  if (!isSafe(san.text, s)) return { ok: false, reason: 'השורה אינה עומדת בכללי הבטיחות על אנשים אמיתיים. נסחו אחרת.' }
  const ctx = buildChatContext(s, charId, san.text, o.meeting); if (!ctx) return { ok: false, reason: 'הדמות אינה קיימת.' }
  const count = s.ai?.convos[charId]?.count ?? 0
  const promise = detectPromise(san.text) // only the PLAYER's own words can create a promise – never the model's
  let out = await llmReply(ctx, o)
  // a reply voiced by a REAL person is first-person: the blocklist applies even when the name itself isn't written
  const realSpeaker = characterCard(s, charId)?.real ?? false
  if (out && realSpeaker && blocked([out.reply, ...out.memories.map(m => m.text)].join('\n')).length) out = null
  if (out && !isSafe([out.reply, ...out.memories.map(m => m.text)].join('\n'), s)) out = null
  if (out) return { ok: true, reply: out.reply, source: 'llm', player: san.text, memories: out.memories, promise, suggest: out.suggest }
  const reply = templateReply(ctx, count)
  return { ok: true, reply: isSafe(reply, s) ? reply : 'המשחק סאטירי ובדיוני.', source: 'template', player: san.text, memories: extractMemories(san.text, ctx.card.name), promise }
}
