import type { GameState } from '../types'
import { pollPoint } from './campaign'

/** Monthly snapshot for the news hub trends (polls, group opinion, macro KPIs). Display only; additive optional state. */
export function recordNewsSnap(s: GameState) {
  const k = s.career61; if (!k) return
  let seats: Record<string, number> = {}
  try { seats = pollPoint(s).seats } catch { /* no poll available */ }
  const e = s.economy; const f = s.fiscal
  const h = (k.newsHist ??= [])
  const snap = { month: k.month, seats, groups: { ...s.publicOpinion.groups }, eco: { infl: e.inflation, unemp: e.unemployment, deficit: e.deficit, rate: f?.interestRate ?? 0 } }
  if (h.length && h[h.length - 1].month === snap.month) h[h.length - 1] = snap; else h.push(snap)
  if (h.length > 24) h.shift()
}
