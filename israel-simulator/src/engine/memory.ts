import type { GameState, MemoryEntry, Politician } from '../types'

/** Political memory + deterministic character traits. No imports from other engine modules (avoids cycles). */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const at = (id: string, salt: string) => hash(id + salt) % 100

export interface Traits { ambition: number; charisma: number; negotiation: number; strategy: number; risk: number; media: number; experience: number }
export const TRAIT_LABEL: Record<keyof Traits, string> = { ambition: 'שאפתנות', charisma: 'כריזמה', negotiation: 'כושר מו"מ', strategy: 'תבונה אסטרטגית', risk: 'נטייה לסיכון', media: 'יעילות תקשורתית', experience: 'ניסיון פוליטי' }
/** FICTIONAL simulation attributes, derived deterministically from the id and the character's stats – not facts about real people. */
export function traitsOf(p: Politician): Traits {
  const c = (v: number) => Math.max(0, Math.min(100, Math.round(v)))
  const o = p.traitOverrides ?? {}; const f = (k: keyof Traits, v: number) => (o[k] !== undefined ? c(o[k]) : c(v))
  return {
    ambition: f('ambition', at(p.id, 'amb') * 0.6 + p.leadership * 0.4), charisma: f('charisma', (at(p.id, 'cha') + p.popularity) / 2), negotiation: f('negotiation', at(p.id, 'neg') * 0.7 + p.influence * 0.3),
    strategy: f('strategy', at(p.id, 'str') * 0.7 + p.leadership * 0.3), risk: f('risk', at(p.id, 'rsk')), media: f('media', (at(p.id, 'med') + p.popularity) / 2), experience: f('experience', at(p.id, 'exp') * 0.5 + p.influence * 0.5),
  }
}

/** Record something a character experienced. Same kind+other within 60 days is not recorded twice. */
export function remember(s: GameState, personId: string | null | undefined, e: Omit<MemoryEntry, 'date'>) {
  const p = personId ? s.politicians.find(x => x.id === personId) : undefined; if (!p) return
  p.memory ??= []
  const last = p.memory.find(m => m.kind === e.kind && m.otherId === e.otherId && Math.abs(Date.parse(s.currentDate) - Date.parse(m.date)) < 60 * 864e5)
  if (last) return
  p.memory.unshift({ ...e, date: s.currentDate }); if (p.memory.length > 25) p.memory.length = 25
}
/** Net grievance (+) or goodwill (−) of a character toward the government / a person. */
export const grievance = (p: Politician, otherId?: string) =>
  (p.memory ?? []).filter(m => !otherId || m.otherId === otherId).reduce((t, m) => t + (m.kind === 'denied' || m.kind === 'dismissed' || m.kind === 'criticized' || m.kind === 'betrayed' || m.kind === 'excluded' || m.kind === 'broken_promise' ? m.weight : -m.weight), 0)
