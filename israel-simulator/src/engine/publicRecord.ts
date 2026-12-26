import type { GameState, PublicRecordEntry, PublicRecordKind } from '../types'
import cfg from '../../config/publicrecord3.json'
import { uid } from '../utils/misc'

export const PR = cfg.record as { cap: number; dedupDays: number; weights: Record<string, number> }
const day = (d: string) => Date.parse(d)

/** Record a public moment of the player. Same category + title within 60 days is not stored twice; the book is capped at 20 entries (lowest weight, then oldest, drops first). */
export function recordPublicMoment(s: GameState, e: Omit<PublicRecordEntry, 'id' | 'date'> & { date?: string }): PublicRecordEntry | undefined {
  const date = e.date ?? s.currentDate; const book = (s.publicRecord ??= [])
  if (book.some(x => x.category === e.category && x.title === e.title && Math.abs(day(date) - day(x.date)) < PR.dedupDays * 864e5)) return undefined
  const entry: PublicRecordEntry = { id: uid('pr'), kind: e.kind, category: e.category, title: e.title, quote: e.quote, date, weight: e.weight, ...(e.usedInDebate ? { usedInDebate: true } : {}) }
  book.unshift(entry)
  while (book.length > PR.cap) { let drop = book.length - 1; for (let i = book.length - 1; i >= 0; i--) if (book[i].weight < book[drop].weight) drop = i; book.splice(drop, 1) }
  return entry
}
export const getPublicRecord = (s: GameState): PublicRecordEntry[] => s.publicRecord ?? []
const top = (s: GameState, kind: PublicRecordKind, limit: number) => getPublicRecord(s).filter(e => e.kind === kind).sort((a, b) => b.weight - a.weight || day(b.date) - day(a.date)).slice(0, limit)
export const getTopScars = (s: GameState, limit = 3) => top(s, 'scar', limit)
export const getTopAchievements = (s: GameState, limit = 3) => top(s, 'achievement', limit)
export function removePublicMoment(s: GameState, id: string): boolean { const n = (s.publicRecord ?? []).length; s.publicRecord = (s.publicRecord ?? []).filter(e => e.id !== id); return s.publicRecord.length < n }
