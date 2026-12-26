import type { GameState } from '../types'
import { W1219 } from '../data/world1219'
import { ensureNation } from './nation'
import { round1 } from '../utils/misc'
import { logEvent } from './log'

/** Fiscal / macro baseline of the opening world (19.12.2026). Assumptions from the user-supplied briefing, verified:false. */
export function applyWorld1219(s: GameState) {
  const f = W1219.fiscal
  Object.assign(s.economy, f.economy)
  s.fiscal = { interestRate: f.interestRate, defenseBudgetBn: f.defenseBudgetBn, ratings: { ...f.ratings }, budgetMode: f.budgetMode, submitBy: f.submitBy, approveBy: f.approveBy, dissolveOn: f.dissolveOn }
  const n = ensureNation(s)
  for (const [id, fx] of Object.entries(W1219.foreignBoost)) { const r = n.foreign[id]; if (r) for (const [k, v] of Object.entries(fx)) (r as unknown as Record<string, number>)[k] = round1(Math.min(100, (r as unknown as Record<string, number>)[k] + v)) }
  logEvent(s, 'system', 'scenario', `נטען מצב הפתיחה נכון ל-${W1219.asOf} (תדריך המשתמש, לא אומת)`)
}

/** Month 1 content for a career: the five opening headlines and the six live storylines (deterministic ids). */
export function seedWorld1219Career(s: GameState, outlet: string) {
  const k = s.career61; if (!k || !s.fiscal) return
  for (let i = W1219.openingNews.length - 1; i >= 0; i--) { const n = W1219.openingNews[i]; if (!s.news.some(x => x.id === `news-open-w${i}`)) s.news.unshift({ id: `news-open-w${i}`, date: n.date, headline: n.headline, summary: n.summary, category: n.category, severity: n.severity, partyIds: [], outlet }) }
  k.brewing = k.brewing ?? []
  for (const b of W1219.liveBrews) if (!k.brewing.some(x => x.tplId === b.id)) k.brewing.unshift({ id: `brew-${b.id}`, tplId: b.id, title: b.title, blurb: b.blurb, kind: b.kind, startMonth: k.month, eruptMonth: k.month + b.eruptIn, intervened: false, live: true })
}
