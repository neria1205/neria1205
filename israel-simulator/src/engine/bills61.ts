import type { Bill, BillTopic, Effect, EffectKey, GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/career61.json'
import { advanceBillNow, proposeBill } from './parliament'
import { conflictOf } from './judicial'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 61-C: the bill wizard, the free plenum vote and moving a player's bill forward. */
export const BILL = (cfgRaw as unknown as { bill: { topicAxis: Record<BillTopic, 'security' | 'economy' | 'religion' | 'judiciary'>; topicEffect: Record<BillTopic, string>; effectPerPosition: number; costMax: number; withdrawAfterMonths: number; titleMaxLen: number } }).bill

export interface BillDraft { topic: BillTopic; title: string; content?: string; position: number; cost: number }

/** Shown live in the wizard: what the bill will look like to the engine. */
export function previewBill(s: GameState, d: BillDraft) {
  const axis = BILL.topicAxis[d.topic]; const stance = { [axis]: clamp(Math.round(d.position), -100, 100) }
  return { stance, conflict: conflictOf(s, { topic: d.topic, stance }) }
}

export function writeBill(s: GameState, d: BillDraft): Bill {
  const k = s.career61; const c = s.career; if (!k || !c?.personId) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק חבר/ת כנסת מכהן/ת יכול/ה להגיש הצעת חוק.', 'NOT_MK')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const title = d.title.trim(); if (title.length < 6 || title.length > BILL.titleMaxLen) throw new GameError(`כותרת ההצעה: 6–${BILL.titleMaxLen} תווים.`, 'BAD_TITLE')
  if (s.bills.some(b => b.author === 'player' && !['passed', 'failed', 'withdrawn'].includes(b.stage) && b.title === title)) throw new GameError('כבר הגשתם הצעה בשם הזה.', 'DUP_BILL')
  const cost = round1(clamp(d.cost, 0, BILL.costMax)); const { stance, conflict } = previewBill(s, d)
  const b = proposeBill(s, { topic: d.topic, title, sponsorId: c.personId, kind: 'private' })
  const mag = Math.min(3, Math.abs(d.position) * BILL.effectPerPosition)
  const effects: Effect[] = [{ key: BILL.topicEffect[d.topic] as EffectKey, delta: round1(mag), reason: 'מטרת ההצעה' }]
  if (cost > 0) effects.push({ key: 'deficit', delta: cost, reason: 'עלות ההצעה' })
  Object.assign(b, { stance, effects, cost, author: 'player' as const, content: d.content?.trim().slice(0, 400) || undefined, conflict: conflict.score, mode: 'player' as const })
  b.history.push({ date: s.currentDate, text: `נוסחה על ידי ${c.name}. הצבעה רק כשתחליטו להעלות אותה.` })
  k.actionsLeft -= 1; c.activity = round1(Math.min(100, c.activity + 6)); c.recognition = round1(Math.min(100, c.recognition + 0.8))
  logEvent(s, 'player', 'bill', `הוגשה הצעת חוק: ${title}`)
  return b
}

/** Free (0 actions): decide how the player votes on a bill. */
export function declareVote(s: GameState, billId: string, vote: 'for' | 'against' | 'abstain') {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId); if (!b || ['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('אין הצבעה פתוחה על ההצעה הזו.', 'NO_BILL')
  if (!s.members.some(m => m.id === c.personId && m.status === 'active')) throw new GameError('רק ח"כ מכהן מצביע במליאה.', 'NOT_MK')
  k.votes[billId] = vote
}

/** 1 action: bring the player's own bill to its next stage (committee → final, or a plenum vote). */
export function stepBill(s: GameState, billId: string) {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId && x.author === 'player'); if (!b) throw new GameError('זו לא הצעה שלכם.', 'NOT_YOURS')
  if (['passed', 'failed', 'withdrawn'].includes(b.stage)) throw new GameError('ההצעה כבר הסתיימה.', 'DONE')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  k.actionsLeft -= 1
  const before = b.stage; advanceBillNow(s, billId, new Rng(s))
  logEvent(s, 'player', 'bill', `${b.title}: ${before === b.stage && b.stage === 'committee' ? 'עברה לקריאה שנייה' : b.stage === 'passed' ? 'התקבלה!' : b.stage === 'failed' ? 'נדחתה' : 'התקדמה'}`)
}
