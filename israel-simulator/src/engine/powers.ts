import type { GameState } from '../types'
import { getPlayerCabinetRole } from './cabinet24'
import { GameError } from '../types'

/** What the player may do directly. In a career (player mode) an MK or an activist cannot set economic/security policy, replace committee chairs
 *  or force a vote; only the office-holder can (or anyone, inside Architect mode). Games without a career keep the old open controls. */
export type Power = 'economy' | 'security' | 'committees' | 'bills'
const OWNER: Record<Power, string[]> = { economy: ['fin', 'economy'], security: ['defense'], committees: [], bills: [] }
export const POWER_NOTE: Record<Power, string> = {
  economy: 'מדיניות כלכלית נקבעת על ידי שר האוצר או ראש הממשלה. כדי להשפיע עליה בלי התפקיד – כנסו למצב ארכיטקט.',
  security: 'מדיניות ביטחון נקבעת על ידי שר הביטחון או ראש הממשלה. כדי להשפיע עליה בלי התפקיד – כנסו למצב ארכיטקט.',
  committees: 'יו"ר ועדה נקבע בהסכמות הכנסת ולא בהחלטה של חבר כנסת בודד. כדי לשנות זאת – כנסו למצב ארכיטקט.',
  bills: 'אי אפשר להעביר או להפיל הצעות חוק בלחיצה. הדרך היא הליך החקיקה, או מצב ארכיטקט.',
}
export function mayDirect(s: GameState, p: Power): boolean {
  if (!s.career61 || !s.career || s.architect?.active) return true
  const role = getPlayerCabinetRole(s)
  if (role.isPM) return p === 'economy' || p === 'security'
  return role.ministries.some(m => OWNER[p].includes(m.domainId ?? ''))
}
export function assertDirect(s: GameState, p: Power) { if (!mayDirect(s, p)) throw new GameError(POWER_NOTE[p], 'NOT_YOURS') }
