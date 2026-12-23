import cfgRaw from '../../config/phase3.json'
import type { GameState, NewsItem } from '../types'

export const P3 = cfgRaw as { front: { windowDays: number; minSeverity: string; subHeadlines: number; openDelayMs: number } }
const RANK: Record<string, number> = { low: 0, moderate: 1, medium: 1, high: 2, critical: 3 }
export interface FrontPage { lead: NewsItem; subs: NewsItem[]; kicker: string }
const KICKER: Record<NewsItem['category'], string> = { politics: 'פוליטיקה', security: 'ביטחון', economy: 'כלכלה', society: 'חברה', foreign: 'חוץ' }
/** The big story of the moment: the newest high-severity headline within the window (ties: more severe first), plus up to two others. Display only. */
export function frontPage(g: GameState): FrontPage | null {
  const now = Date.parse(g.currentDate); const win = P3.front.windowDays * 864e5; const min = RANK[P3.front.minSeverity] ?? 2
  const recent = g.news.filter(n => now - Date.parse(n.date) <= win && now >= Date.parse(n.date) - 864e5)
  const cand = recent.filter(n => (RANK[n.severity] ?? 0) >= min); if (!cand.length) return null
  const lead = [...cand].sort((a, b) => (RANK[b.severity] ?? 0) - (RANK[a.severity] ?? 0) || b.date.localeCompare(a.date) || a.id.localeCompare(b.id))[0]
  const subs = recent.filter(n => n.id !== lead.id && (RANK[n.severity] ?? 0) >= 1).slice(0, P3.front.subHeadlines)
  return { lead, subs, kicker: KICKER[lead.category] ?? 'פוליטיקה' }
}
