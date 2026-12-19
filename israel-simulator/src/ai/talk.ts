import { useGame } from '../store/gameStore'
import { converse } from './converse'
import { limitReached, loadUsage, recordUsage } from './usage'
import { loadNarrativeSettings } from '../narrative/store'

/** One spoken line to an MK (used inside a meeting). The reply is recorded with the AI_CHAT action; it never changes game state by itself. */
export async function talk(charId: string, text: string, meeting?: { intent: string; outcome: string }): Promise<{ ok: true; reply: string; source: 'llm' | 'template' } | { ok: false; reason: string }> {
  const { game, apply } = useGame.getState()
  const capped = limitReached(await loadUsage())
  const out = await converse(game, charId, text, { ...(capped ? { settings: { ...(await loadNarrativeSettings()), enabled: false } } : {}), meeting })
  if (!out.ok) { await recordUsage('blocked'); return out }
  await recordUsage(out.source)
  const done = apply({ type: 'AI_CHAT', op: 'turn', charId, player: out.player, reply: out.reply, source: out.source, memories: out.memories, promise: out.promise, suggest: out.suggest })
  return done ? { ok: true, reply: out.reply, source: out.source } : { ok: false, reason: 'לא ניתן לרשום את השיחה.' }
}
