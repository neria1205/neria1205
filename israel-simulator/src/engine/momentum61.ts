import type { GameState } from '../types'
import cfgRaw from '../../config/momentum61.json'
import { aiAggression, grantRoutine } from './pools61'
import phase3 from '../../config/publicrecord3.json'
import { momentum } from './focus61'
import { logEvent } from './log'
import { clamp, round1, uid } from '../utils/misc'

const MM = phase3.momentum
export const MS = cfgRaw as { every: number; upFunds: number; upBonusActions: number; upInfluence: number; downReputation: number; downUnity: number }
/** Called once per month turn (after the month counter advanced): 3 positive months in a row pay off, 3 negative months leak and shake the faction. */
export function streakMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c) return
  const d = momentum(s).dir; const cur = k.streak ?? 0
  k.streak = d === 'up' ? Math.max(0, cur) + 1 : d === 'down' ? Math.min(0, cur) - 1 : 0
  const ag = aiAggression(s)
  if (ag > 1 && k.streak >= 2) { c.reputation = round1(clamp(c.reputation - (ag - 1) * 3)); logEvent(s, 'ai', 'rival', 'יריבים מזהים בכם איום: דליפה והתקפה פומבית נגדכם, וחסימת יוזמות בוועדה') }
  if (k.streak > 0 && k.streak % MS.every === 0) {
    k.funds += MS.upFunds; c.influence = round1(clamp(c.influence + MS.upInfluence)); 
    logEvent(s, 'system', 'momentum', `${k.streak} חודשים רצופים של מומנטום חיובי: מימון נוסף ועלייה בהשפעה`)
  } else if (k.streak < 0 && -k.streak % MS.every === 0) {
    c.reputation = round1(clamp(c.reputation + MS.downReputation)); const p = s.parties.find(x => x.id === c.partyId); if (p) p.unity = clamp(p.unity + MS.downUnity)
    logEvent(s, 'system', 'momentum', `${-k.streak} חודשים רצופים של ירידה: דליפות נגדכם ואי-שקט בסיעה`)
  }
  activeMomentum(s, d)
}
/** Phase 3B: the active momentum effect. momentumStreak climbs while the trend is up (down: falls) and decays toward 0 when flat.
 *  +3 = surge (one extra routine action this month and a small trust tailwind), -3 = slump (internal pressure and a news note). */
function activeMomentum(s: GameState, dir: 'up' | 'flat' | 'down') {
  const k = s.career61!; const c = s.career!; const cur = k.momentumStreak ?? 0
  const next = dir === 'up' ? (cur <= 0 ? 1 : cur + 1) : dir === 'down' ? (cur >= 0 ? -1 : cur - 1) : cur > 0 ? cur - 1 : cur < 0 ? cur + 1 : 0
  const prev = k.activeMomentumEffect ?? null; k.momentumStreak = next
  if (dir === 'flat') { k.activeMomentumEffect = null; return }
  if (next >= MM.surgeAt) {
    k.activeMomentumEffect = 'surge'; grantRoutine(s, MM.surgeRoutineBonus); s.indicators.publicTrust = round1(clamp(s.indicators.publicTrust + MM.surgeTrust, 0, 100))
    if (prev !== 'surge') logEvent(s, 'system', 'momentum', `מומנטום חיובי ${next} חודשים: פעולה שוטפת נוספת החודש ורוח גבית באמון הציבור`)
  } else if (next <= MM.slumpAt) {
    k.activeMomentumEffect = 'slump'; const p = s.parties.find(x => x.id === c.partyId); if (p) p.unity = clamp(p.unity + MM.slumpUnity); s.indicators.publicTrust = round1(clamp(s.indicators.publicTrust + MM.slumpTrust, 0, 100))
    if (prev !== 'slump') { logEvent(s, 'system', 'momentum', `ירידה ${-next} חודשים ברצף: לחץ פנימי בסיעה ושחיקה באמון`); s.news.unshift({ id: uid('news'), date: s.currentDate, headline: 'לחץ פנימי: הסקרים נחלשים והסיעה אי-שקטה', summary: 'חודשים רצופים של ירידה מעוררים ביקורת פנימית על ההנהגה.', category: 'politics', severity: 'low', partyIds: c.partyId ? [c.partyId] : [], outlet: 'הערכת מצב (בדיוני)' }) }
  } else k.activeMomentumEffect = null
}
