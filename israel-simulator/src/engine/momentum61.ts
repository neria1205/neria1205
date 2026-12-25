import type { GameState } from '../types'
import cfgRaw from '../../config/momentum61.json'
import { aiAggression } from './pools61'
import { momentum } from './focus61'
import { logEvent } from './log'
import { clamp, round1 } from '../utils/misc'

export const MS = cfgRaw as { every: number; upFunds: number; upBonusActions: number; upInfluence: number; downReputation: number; downUnity: number }
/** Called once per month turn (after the month counter advanced): 3 positive months in a row pay off, 3 negative months leak and shake the faction. */
export function streakMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c) return
  const d = momentum(s).dir; const cur = k.streak ?? 0
  k.streak = d === 'up' ? Math.max(0, cur) + 1 : d === 'down' ? Math.min(0, cur) - 1 : 0
  const ag = aiAggression(s)
  if (ag > 1 && k.streak >= 2) { c.reputation = round1(clamp(c.reputation - (ag - 1) * 3)); logEvent(s, 'ai', 'rival', 'יריבים מזהים בכם איום: דליפה והתקפה פומבית נגדכם, וחסימת יוזמות בוועדה') }
  if (k.streak > 0 && k.streak % MS.every === 0) {
    k.funds += MS.upFunds; c.influence = round1(clamp(c.influence + MS.upInfluence)); k.actionsLeft = Math.min(k.actionsMax + MS.upBonusActions, k.actionsLeft + MS.upBonusActions)
    logEvent(s, 'system', 'momentum', `${k.streak} חודשים רצופים של מומנטום חיובי: מימון נוסף ועלייה בהשפעה`)
  } else if (k.streak < 0 && -k.streak % MS.every === 0) {
    c.reputation = round1(clamp(c.reputation + MS.downReputation)); const p = s.parties.find(x => x.id === c.partyId); if (p) p.unity = clamp(p.unity + MS.downUnity)
    logEvent(s, 'system', 'momentum', `${-k.streak} חודשים רצופים של ירידה: דליפות נגדכם ואי-שקט בסיעה`)
  }
}
