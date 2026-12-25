import type { AnnualAspiration, GameState } from '../types'
import { GameError } from '../types'
import cfg from '../../config/emergency5.json'
import { logEvent } from './log'
import { recordPublicMoment } from './publicRecord'
import { publicTrust } from './career61'
import { clamp, round1 } from '../utils/misc'

export const AS5 = cfg.aspiration
type Tpl = { id: string; title: string; description: string; targetType: AnnualAspiration['targetType']; targetValue: number }
export type AspirationRole = 'citizen' | 'mk' | 'opposition' | 'minister' | 'pm'

export function aspirationRole(s: GameState): AspirationRole {
  const id = s.career?.personId; const g = s.government
  if (id && g.primeMinisterId === id) return 'pm'
  if (id && g.ministries.some(m => m.active && m.ministerId === id)) return 'minister'
  const m = s.members.find(x => x.id === id); if (!m || m.status !== 'active') return 'citizen'
  const p = s.parties.find(x => x.id === m.currentPartyId)
  if (p && p.leaderId === id && !g.coalitionPartyIds.includes(p.id)) return 'opposition'
  return 'mk'
}
/** three role-appropriate aspirations (Hebrew) */
export function getAvailableAspirations(s: GameState): Omit<AnnualAspiration, 'baselineValue' | 'progress' | 'startMonth' | 'dueMonth' | 'status'>[] {
  return (AS5.templates as Record<AspirationRole, Tpl[]>)[aspirationRole(s)].map(t => ({ ...t }))
}
const myBills = (s: GameState) => (s.enactedLaws ?? []).filter(l => s.bills.find(b => b.id === l.billId)?.sponsorId === s.career?.personId).length
const holdsMinistry = (s: GameState) => { const id = s.career?.personId; return !!id && (s.government.primeMinisterId === id || s.government.ministries.some(m => m.active && m.ministerId === id)) }
/** the live measure behind each target type (progress = this minus the baseline, except reach_ministry which is 0/1) */
export function measureAspiration(s: GameState, t: AnnualAspiration['targetType']): number {
  const k = s.career61
  switch (t) {
    case 'pass_bills': return myBills(s)
    case 'reach_ministry': return holdsMinistry(s) ? 1 : 0
    case 'recruit_contacts': return Object.keys(k?.crm?.recruited ?? {}).length
    case 'break_coalition': return -s.government.coalitionPartyIds.length
    case 'grow_trust': return publicTrust(s)
    case 'pass_budget': return s.economy.budgetCoversUntil ?? 0
  }
}
export function pickAspiration(s: GameState, aspirationId: string): AnnualAspiration {
  const k = s.career61; if (!k || !s.career) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (s.annualAspiration?.status === 'active') throw new GameError('כבר בחרתם שאיפה לשנה הזו.', 'ASPIRATION_ACTIVE')
  const t = getAvailableAspirations(s).find(x => x.id === aspirationId); if (!t) throw new GameError('שאיפה לא מוכרת לתפקיד הנוכחי.', 'NO_TARGET')
  const a: AnnualAspiration = { ...t, baselineValue: measureAspiration(s, t.targetType), progress: 0, startMonth: k.month, dueMonth: k.month + AS5.months, status: 'active' }
  s.annualAspiration = a; logEvent(s, 'player', 'aspiration', `שאיפה לשנה: ${a.title} (${a.description})`); return a
}
/** monthly rollover: refresh progress from live state; reward on completion, close cleanly as missed at the deadline */
export function updateAspirationProgress(s: GameState) {
  const a = s.annualAspiration; const k = s.career61; const c = s.career; if (!a || a.status !== 'active' || !k || !c) return
  const raw = measureAspiration(s, a.targetType)
  a.progress = a.targetType === 'reach_ministry' ? raw : a.targetType === 'pass_budget' ? (raw > a.baselineValue ? 1 : 0) : Math.max(0, round1(raw - a.baselineValue))
  if (a.progress >= a.targetValue) {
    a.status = 'completed'; c.influence = round1(clamp(c.influence + AS5.influence, 0, 100)); c.reputation = round1(clamp(c.reputation + AS5.reputation, 0, 100))
    recordPublicMoment(s, { kind: 'achievement', category: 'annual_aspiration', title: `שאיפה שהושגה: ${a.title}`, quote: `${c.name} הציב/ה יעד לשנה ועמד/ה בו: ${a.description}`, weight: 2 })
    logEvent(s, 'player', 'aspiration', `השאיפה הושגה: ${a.title}`)
  } else if (k.month >= a.dueMonth) {
    a.status = 'missed'; c.reputation = round1(clamp(c.reputation + AS5.missedReputation, 0, 100)); logEvent(s, 'player', 'aspiration', `השאיפה לא הושגה בזמן: ${a.title}. אפשר לבחור שאיפה חדשה`)
  }
}
