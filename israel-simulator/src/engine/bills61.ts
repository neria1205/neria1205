import { plenumClosed } from './calendar61'
import { billBoost } from './field61'
import { markTask, bioNote } from './tasks61'
import type { Bill, BillTopic, Effect, EffectKey, GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/career61.json'
import { advanceBillNow, proposeBill } from './parliament'
import { assertRipe, seatPlayer } from './committee61'
import { conflictOf } from './judicial'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import { KN, assertQuota, assertSittingMk, canGovernmentBill } from './knesset61'

/** Phase 61-C: the bill wizard, the free plenum vote and moving a player's bill forward. */
export const BILL = (cfgRaw as unknown as { bill: { topicAxis: Record<BillTopic, 'security' | 'economy' | 'religion' | 'judiciary'>; topicEffect: Record<BillTopic, string>; effectPerPosition: number; costMax: number; withdrawAfterMonths: number; titleMaxLen: number } }).bill

export interface BillDraft { topic: BillTopic; title: string; content?: string; position: number; cost: number; /** government bill (minister / PM only) */ government?: boolean; /** repeal / amend an enacted law */ ref?: { id: string; mode: 'repeal' | 'amend' } }

/** Shown live in the wizard: what the bill will look like to the engine. */
export function previewBill(s: GameState, d: BillDraft) {
  const axis = BILL.topicAxis[d.topic]; const stance = { [axis]: clamp(Math.round(d.position), -100, 100) }
  return { stance, conflict: conflictOf(s, { topic: d.topic, stance }) }
}

export function writeBill(s: GameState, d: BillDraft): Bill {
  const k = s.career61; const c = s.career; if (k && c) assertSittingMk(s)
  if (!k || !c?.personId) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק חבר/ת כנסת מכהן/ת יכול/ה להגיש הצעת חוק.', 'NOT_MK')
  const gov = !!d.government; if (gov && !canGovernmentBill(s)) throw new GameError('הצעת חוק ממשלתית מוגשת רק על ידי שר או ראש הממשלה.', 'NOT_EXEC')
  const title = d.title.trim(); if (title.length < 6 || title.length > BILL.titleMaxLen) throw new GameError(`כותרת ההצעה: 6–${BILL.titleMaxLen} תווים.`, 'BAD_TITLE')
  if (s.bills.some(b => b.author === 'player' && !['passed', 'failed', 'withdrawn'].includes(b.stage) && b.title === title)) throw new GameError('כבר הגשתם הצעה בשם הזה.', 'DUP_BILL')
  if (!gov) assertQuota(s)
  const cost = round1(clamp(d.cost, 0, BILL.costMax)); const { stance, conflict } = previewBill(s, d)
  const b = proposeBill(s, { topic: d.topic, title, sponsorId: c.personId, kind: gov ? 'government' : 'private' }); if (!gov) k.billsSubmittedThisMonth = (k.billsSubmittedThisMonth ?? 0) + 1; markTask(s, 'law'); bioNote(s, `הגשת הצעת חוק: ${title}.`)
  const mag = Math.min(3, Math.abs(d.position) * BILL.effectPerPosition)
  const effects: Effect[] = [{ key: BILL.topicEffect[d.topic] as EffectKey, delta: round1(mag), reason: 'מטרת ההצעה' }]
  if (cost > 0) effects.push({ key: 'deficit', delta: cost, reason: 'עלות ההצעה' })
  Object.assign(b, { stance, effects, cost, author: 'player' as const, content: d.content?.trim().slice(0, 400) || undefined, conflict: conflict.score, mode: 'player' as const })
  if (gov) b.fieldBoost = KN.government.boost
  if (d.ref) { const ref = s.bills.find(x => x.id === d.ref!.id && x.stage === 'passed'); if (!ref) throw new GameError('אפשר לבטל או לתקן רק חוק שהתקבל.', 'NOT_LAW'); (b.x ??= {}).amends = { id: ref.id, title: ref.title, mode: d.ref.mode } }
  const fb = billBoost(s, d.topic); if (fb) { b.fieldBoost = fb; b.history.push({ date: s.currentDate, text: 'עצומה ציבורית בנושא מחזקת את התמיכה בהצעה' }) }
  b.history.push({ date: s.currentDate, text: `נוסחה על ידי ${c.name}. הצבעה רק כשתחליטו להעלות אותה.` })
  c.activity = round1(Math.min(100, c.activity + 6)); c.recognition = round1(Math.min(100, c.recognition + 0.8)) // drafting is free; bringing the bill to a vote costs the action
  logEvent(s, 'player', 'bill', `הוגשה הצעת חוק: ${title}`)
  return b
}

/** Free (0 actions): decide how the player votes on a bill. */
export function declareVote(s: GameState, billId: string, vote: 'for' | 'against' | 'abstain') {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId); if (!b || ['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('אין הצבעה פתוחה על ההצעה הזו.', 'NO_BILL')
  if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק ח"כ מכהן מצביע במליאה.', 'NOT_MK')
  if (k.playerVotes?.[billId]?.[b.stage]) throw new GameError('כבר הצבעתם בשלב הקריאה הזה. אפשר להצביע שוב כשההצעה תעבור לשלב הבא.', 'ALREADY_VOTED')
  k.votes[billId] = vote; (k.playerVotes ??= {}); for (const id of Object.keys(k.playerVotes)) if (!s.bills.some(x => x.id === id && !['passed', 'failed', 'withdrawn'].includes(x.stage))) delete k.playerVotes[id]
  k.playerVotes[billId] = { ...(k.playerVotes[billId] ?? {}), [b.stage]: vote }; markTask(s, 'law')
}

/** 1 action: bring the player's own bill to its next stage (committee → final, or a plenum vote). */
export function stepBill(s: GameState, billId: string) {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId && x.author === 'player'); if (!b) throw new GameError('זו לא הצעה שלכם.', 'NOT_YOURS')
  if (['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('ההצעה כבר הסתיימה.', 'DONE')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (b.stage === 'committee') assertRipe(s, b)
  if ((b.stage === 'proposed' || b.stage === 'final') && plenumClosed(s, b)) throw new GameError('הכנסת בפגרה: קריאה במליאה אפשרית רק אחרי חזרת המליאה או במושב מיוחד. ועדות ממשיכות לעבוד.', 'RECESS')
  k.actionsLeft -= 1; markTask(s, 'law')
  const before = b.stage; advanceBillNow(s, billId, new Rng(s))
  if (b.stage === 'committee' && before === 'proposed') seatPlayer(s, b)
  if (b.stage === 'passed') bioNote(s, `החוק שלכם "${b.title}" התקבל בכנסת.`)
  logEvent(s, 'player', 'bill', `${b.title}: ${before === b.stage && b.stage === 'committee' ? 'עברה לקריאה שנייה' : b.stage === 'passed' ? 'התקבלה!' : b.stage === 'failed' ? 'נדחתה' : 'התקדמה'}`)
}

/** Phase 66 - 1 action: filibuster someone else's bill; it will not move for the rest of this month. */
export function filibusterBill(s: GameState, billId: string) {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId); if (!b || ['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('אין הצעה פעילה.', 'NO_BILL')
  if (b.author === 'player') throw new GameError('לא עושים פיליבסטר להצעה שלכם. פשוט אל תעלו אותה להצבעה.', 'OWN_BILL')
  if (!s.members.some(m => m.id === s.career?.personId && m.status === 'active')) throw new GameError('רק ח"כ מכהן יכול לפיליבסטר.', 'NOT_MK')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (k.stalled?.[billId]) throw new GameError('ההצעה כבר בפיליבסטר החודש.', 'ALREADY')
  k.actionsLeft -= 1; k.stalled = { ...(k.stalled ?? {}), [billId]: b.mode ?? 'auto' }
  b.mode = 'player'; b.filibuster = true
  b.history.push({ date: s.currentDate, text: `${s.career?.name ?? 'ח"כ'} מקיים/ת פיליבסטר. ההצעה לא תתקדם החודש.` })
  logEvent(s, 'player', 'bill', `פיליבסטר: ${b.title}`)
}
/** End of month: stalled bills return to their normal mode. */
export function releaseStalled(s: GameState) {
  const k = s.career61; if (!k?.stalled) return
  for (const [id, mode] of Object.entries(k.stalled)) { const b = s.bills.find(x => x.id === id); if (b) { b.mode = mode as 'auto' | 'player'; b.filibuster = false } }
  delete k.stalled
}

/** Phase 66 - free: rewrite your own bill until it passes (title, text, stance, cost). Recomputes effects and the court-risk preview. */
export function editBill(s: GameState, billId: string, d: BillDraft) {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId && x.author === 'player'); if (!b) throw new GameError('זו לא הצעה שלכם.', 'NOT_YOURS')
  if (['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('אי אפשר לערוך הצעה שהסתיימה.', 'DONE')
  const title = d.title.trim(); if (title.length < 6 || title.length > BILL.titleMaxLen) throw new GameError(`כותרת ההצעה: 6–${BILL.titleMaxLen} תווים.`, 'BAD_TITLE')
  const cost = round1(clamp(d.cost, 0, BILL.costMax)); const { stance, conflict } = previewBill(s, d)
  const mag = Math.min(3, Math.abs(d.position) * BILL.effectPerPosition)
  const effects: Effect[] = [{ key: BILL.topicEffect[d.topic] as EffectKey, delta: round1(mag), reason: 'מטרת ההצעה' }]
  if (cost > 0) effects.push({ key: 'deficit', delta: cost, reason: 'עלות ההצעה' })
  Object.assign(b, { title, topic: d.topic, stance, effects, cost, content: d.content?.trim().slice(0, 400) || undefined, conflict: conflict.score })
  b.history.push({ date: s.currentDate, text: 'הנוסח עודכן.' })
}
