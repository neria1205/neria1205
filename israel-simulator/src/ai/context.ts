import type { GameState } from '../types'
import { AI, retrieveMemories } from '../engine/aichat'
import { characterCard } from './character'
import { sanitizePlayerLine } from '../narrative/guard'

/** Builds the small context the model sees: card + relevant memories + summary + last turns. Hard budget, never the whole state. */
export interface ChatContext {
  card: { name: string; party: string; role: string; voice: string; redLines: string[]; trust: number; traits: string[]; real: boolean; ideology: string; wants: string[] }
  meeting?: { intent: string; outcome: string }
  memories: string[]; summary: string; recent: string[]; playerLine: string; date: string
}
export function buildChatContext(s: GameState, charId: string, line: string, meeting?: { intent: string; outcome: string }): ChatContext | null {
  const c = characterCard(s, charId); if (!c) return null
  const san = sanitizePlayerLine(line); const playerLine = san.ok ? san.text : ''
  const convo = s.ai?.convos[charId]
  return {
    card: { name: c.name, party: c.party, role: c.role, voice: c.voice, redLines: c.redLines.slice(0, 3), trust: c.trust, traits: c.traits, real: c.real, ideology: c.ideology, wants: c.wants },
    meeting,
    memories: [...retrieveMemories(s, charId, playerLine).map(m => m.text), ...c.engineMemories].slice(0, AI.retrieve),
    summary: (convo?.summary ?? '').slice(-AI.summaryMax),
    recent: (convo?.turns ?? []).slice(-AI.recentTurnsInContext).map(t => `${t.role === 'player' ? 'שחקן' : c.name}: ${t.text.slice(0, 200)}`),
    playerLine, date: s.currentDate,
  }
}
