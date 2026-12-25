/** Phase 3: pure, deterministic read-only helpers for the month screen: focus card, momentum, headline risks, inbox messages. No state changes. */
import type { GameState } from '../types'
import cfg from '../../config/focus.json'
import { publicTrust } from './career61'
import { taskDone } from './tasks61'
import { nationOf } from './nation'

export const FOCUS = cfg
export type Tone = 'ok' | 'warn' | 'bad' | 'info'
export interface Momentum { dir: 'up' | 'flat' | 'down'; delta: number }
export interface Focus { id: string; title: string; sub: string; to: string; tone: Tone }
export interface RiskChip { id: string; label: string; tone: Tone }
export interface Msg { id: string; from: string; text: string; tone: Tone; to?: string }

export function momentum(g: GameState): Momentum {
  const k = g.career61; if (!k) return { dir: 'flat', delta: 0 }
  const h = k.popHistory ?? []; const now = publicTrust(g)
  const past = h.length ? h[Math.max(0, h.length - cfg.momentum.lookbackMonths)].trust : now
  const delta = now - past
  return { dir: delta >= cfg.momentum.upAt ? 'up' : delta <= cfg.momentum.downAt ? 'down' : 'flat', delta }
}

const overdue = (g: GameState) => (g.career61?.pledges ?? []).filter(p => p.status === 'open' && p.dir === 'mine' && p.dueDate < g.currentDate)

export function headlineRisks(g: GameState): RiskChip[] {
  const k = g.career61, c = g.career; if (!k || !c) return []
  const out: RiskChip[] = []
  if (c.integrity < cfg.risk.integrityBelow) out.push({ id: 'integrity', label: 'יושרה נמוכה', tone: 'bad' })
  if (publicTrust(g) < cfg.risk.trustBelow) out.push({ id: 'trust', label: 'אמון ציבורי נמוך', tone: 'bad' })
  if (k.month > 0 && c.reputation < cfg.risk.reputationBelow) out.push({ id: 'rep', label: 'מוניטין בירידה', tone: 'warn' })
  if (k.funds < cfg.risk.fundsBelow) out.push({ id: 'funds', label: 'חוב בקופה', tone: 'warn' })
  if (k.pledges.filter(p => p.status === 'broken').length >= cfg.risk.brokenPledges) out.push({ id: 'broken', label: 'הבטחה שהופרה', tone: 'bad' })
  if (overdue(g).length >= cfg.risk.overduePledges) out.push({ id: 'overdue', label: 'הבטחה באיחור', tone: 'warn' })
  return out
}

export function monthFocus(g: GameState): Focus {
  const k = g.career61!
  if (k.decision && !k.ending) return { id: 'decision', title: 'החלטה ממתינה', sub: k.decision.senderName ? `${k.decision.senderName}: ${k.decision.title ?? 'פנייה'}` : 'פנייה שדורשת תשובה', to: '#decision', tone: 'warn' }
  const od = overdue(g); if (od.length) return { id: 'overdue', title: 'הבטחה שמתקרבת לאיחור', sub: od[0].text, to: 'm-ach', tone: 'bad' }
  const undone = (['meet', 'law', 'post'] as const).find(t => !taskDone(g, t) && k.actionsLeft > 0)
  if (undone) return undone === 'meet' ? { id: 'meet', title: 'לקבוע פגישה', sub: 'חבר/ת כנסת או פעיל/ת מפלגה: פעולה אחת', to: 'm-public', tone: 'info' }
    : undone === 'law' ? { id: 'law', title: 'לקדם חוק או הצבעה', sub: 'הצעה, ניסוח או הצבעה', to: 'm-bills', tone: 'info' }
    : { id: 'post', title: 'להעלות פוסט', sub: 'חינם בחודש הזה. מביא עוקבים ותמיכה', to: 'm-public', tone: 'info' }
  if (k.actionsLeft === 0) return { id: 'end', title: 'נגמרו הפעולות', sub: 'אפשר לסיים את החודש ולקבל את מהדורת הסיכום', to: '', tone: 'ok' }
  return { id: 'free', title: 'חודש פתוח', sub: `${k.actionsLeft} פעולות פנויות: שטח, מפלגה או ראיון`, to: 'm-field', tone: 'ok' }
}

export function inboxMessages(g: GameState): Msg[] {
  const k = g.career61; if (!k) return []
  const out: Msg[] = []
  for (const a of nationOf(g).advisors) if (a.status === 'active' && a.advice) out.push({ id: `adv-${a.id}`, from: a.name, text: a.advice.text, tone: 'info', to: 'm-staff' })
  const nm = (id: string) => g.politicians.find(p => p.id === id)?.name ?? 'חבר/ת כנסת'
  for (const p of k.pledges.filter(x => x.status === 'open').slice(0, 4)) out.push({ id: `pl-${p.id}`, from: nm(p.memberId), text: p.dir === 'theirs' ? `מזכיר/ה: ${p.text}` : `מחכה ממך: ${p.text}`, tone: p.dir === 'mine' && p.dueDate < g.currentDate ? 'bad' : 'warn', to: 'm-ach' })
  return out.slice(0, cfg.messages.max)
}

/** Phase 3B read-only: direction, the trailing delta, the stored streak and the active effect, with a Hebrew label for the HUD */
export function getMomentumState(g: GameState): { dir: 'up' | 'flat' | 'down'; delta: number; streak: number; effect: 'surge' | 'slump' | null; label: string } {
  const m = momentum(g); const k = g.career61; const effect = k?.activeMomentumEffect ?? null
  return { dir: m.dir, delta: m.delta, streak: k?.momentumStreak ?? 0, effect, label: effect === 'surge' ? 'גל חיובי' : effect === 'slump' ? 'משבר מומנטום' : m.dir === 'up' ? 'מגמת עלייה' : m.dir === 'down' ? 'מגמת ירידה' : 'יציב' }
}
