import type { Bill, GameState } from '../types'
import { GameError } from '../types'
import cfg from '../../config/budget.json'
import { holdVote, openBills, projectVote, proposeBill } from './parliament'
import { mayDirect } from './powers'
import { worldRules } from './rules'
import { logEvent } from './log'
import { aiSettle, makePlan, rollBlocks } from './realism3'
import { Rng } from './rng'

/** PHASE 98 – the annual State Budget Law. A cycle opens each December: a government bill "חוק תקציב המדינה {year}" appears in the Knesset's open bills.
 *  A player-run government (PM / finance minister) submits it from the desk; AI governments submit it themselves before the deadline.
 *  The Knesset dissolves over the budget ONLY if the vote really fails. */
const BC = cfg as unknown as { titlePrefix: string; majority: number; aiMinStability: number; aiSubmitMonthsBeforeDeadline: number; externalSupportCounts: boolean }
export const budgetBill = (s: GameState): Bill | undefined => openBills(s).find(b => b.x?.budget !== undefined)
/** the player's government runs the budget (they are PM or hold the finance portfolio) – otherwise the AI government handles it */
export const playerRunsBudget = (s: GameState): boolean => !!s.career61 && !!s.career && mayDirect(s, 'economy')
/** seats the government can count on: coalition parties (+ external support) */
export function loyalVotes(s: GameState): number {
  const co = new Set(s.government.coalitionPartyIds); const ext = new Set(BC.externalSupportCounts ? s.government.externalSupportPartyIds : [])
  return s.parties.filter(p => co.has(p.id) || ext.has(p.id)).reduce((n, p) => n + p.seats, 0)
}
export const budgetYear = (s: GameState): number => { const d = new Date(s.currentDate); return d.getUTCFullYear() + (d.getUTCMonth() === 11 ? 1 : 0) }
/** create the cycle's bill (idempotent) */
export function openBudgetBill(s: GameState): Bill {
  const ex = budgetBill(s); if (ex) return ex
  const year = budgetYear(s); if (s.economy.budgetPlan?.year !== year) s.economy.budgetPlan = makePlan(s, year); const b = proposeBill(s, { topic: 'economy', sponsorId: s.government.primeMinisterId, kind: 'government', title: `${BC.titlePrefix} ${year}` })
  b.stage = 'final'; b.mode = 'player'; b.stance = {}; b.effects = []; b.cost = 0; b.filibuster = false; b.x = { ...(b.x ?? {}), budget: year }
  b.history.push({ date: s.currentDate, text: 'הוגשה לקריאה שנייה ושלישית. נדרש רוב של 61 חברי כנסת' })
  s.news.unshift({ id: `news-budget-${year}`, date: s.currentDate, headline: `נפתח מחזור התקציב: ${b.title}`, summary: 'הממשלה צריכה להעביר את התקציב במועד, אחרת הכנסת תתפזר.', category: 'economy', severity: 'moderate', partyIds: [], outlet: 'הכנסת (בדיוני)' } as GameState['news'][number])
  return b
}
/** what the vote would be if it were held now (for the preview on the card) */
export function budgetOutlook(s: GameState): { loyal: number; forecastFor: number; forecastAgainst: number; passes: boolean } {
  const b = budgetBill(s); const loyal = loyalVotes(s)
  if (!b) return { loyal, forecastFor: 0, forecastAgainst: 0, passes: loyal >= BC.majority }
  const t = projectVote(s, b); return { loyal, forecastFor: t.for, forecastAgainst: t.against, passes: t.passes || loyal >= BC.majority }
}
/** hold the budget vote now. Passes with a majority of the coalition (≥61 loyal seats) or when the opposition's abstentions let for > against. */
export function submitBudget(s: GameState, rng: Rng, by: 'player' | 'ai' | 'deadline' = 'player') {
  if (s.phase !== 'simulation') throw new GameError('הגשת התקציב אפשרית בשלב הסימולציה.', 'WRONG_PHASE')
  if (s.economy.budgetApproved) throw new GameError('התקציב כבר אושר.', 'ALREADY_APPROVED')
  if (by === 'player' && !playerRunsBudget(s) && !s.architect?.active) throw new GameError('רק ראש הממשלה או שר האוצר מגישים את התקציב.', 'NOT_YOURS')
  const b = openBudgetBill(s); if (by !== 'player') aiSettle(s); rollBlocks(s, rng); const t = projectVote(s, b); const forced = loyalVotes(s) >= BC.majority && !t.passes && (by === 'player' || s.indicators.coalitionStability >= BC.aiMinStability) ? true : undefined
  holdVote(s, b.id, rng, forced)
  logEvent(s, by === 'player' ? 'player' : 'ai', 'bill', `${b.title}: ${b.stage === 'passed' ? 'אושר בכנסת' : 'נפל בהצבעה'}`)
}
/** legacy direct approval (Economy page / sim bot): close the bill as passed without a vote */
export function closeBudgetBill(s: GameState) { const b = budgetBill(s); if (b) { b.stage = 'passed'; b.history.push({ date: s.currentDate, text: 'אושר בהחלטת ממשלה' }) } }
/** monthly step, after the overdue counter moved: open the cycle, let AI governments submit, force the vote at the deadline. A failed vote sets `budgetFailed` (turn.ts dissolves). */
export function budgetTick(s: GameState, rng: Rng, lines: string[]) {
  if (s.phase !== 'simulation' || s.economy.budgetApproved) return
  openBudgetBill(s); const deadline = worldRules(s).budgetDeadlineMonths; const od = s.economy.budgetOverdueMonths
  const ai = !playerRunsBudget(s)
  if (!(ai ? od >= Math.max(1, deadline - BC.aiSubmitMonthsBeforeDeadline) : od >= deadline)) return
  try { submitBudget(s, rng, ai ? 'ai' : 'deadline') } catch { return }
  lines.push(s.economy.budgetApproved ? 'הכנסת אישרה את חוק התקציב.' : 'חוק התקציב נפל בהצבעה.')
}
