import type { GameState, CabProposal } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/extras61.json'
import { cabOf, cabinetVote, domainById, fx, isPM, leanOf, spend, whipOf } from './cabinet24'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

const LV = (cfgRaw as unknown as { live: { rounds: number; dealFunds: number; persuadeBase: number; persuadeInfluence: number; persuadeAgainstPenalty: number; pressureSat: number; pressureStability: number; dealSat: number; lobbyChance: number; closeSat: number } }).live
export type Stance = 'for' | 'against' | 'abstain'
export interface LiveSeat { line: string; ministryId: string; ministryName: string; ministerId: string; name: string; partyId: string | null; party: string; color: string; stance: Stance }
const LINES: Record<Stance, string[]> = { for: ['יש לי הסתייגויות קטנות, אבל אני בעד.', 'התוכנית הזו נכונה למשרד שלי.', 'אתמוך, ואני מצפה לתמיכה בחזרה.'], against: ['אני לא יכול לתמוך בנוסח הזה.', 'הציבור שלי לא יסלח לי על זה.', 'צריך לחזור לשולחן עם תוכנית אחרת.'], abstain: ['אני עוד שוקל את ההשלכות.', 'אשמע את שאר השרים לפני שאכריע.', 'יש לי שאלות לגבי העלות.'] }
const lineOf = (stance: Stance, ministerId: string, round: number) => { let h = 7; for (const ch of `${ministerId}|${stance}|${round}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return LINES[stance][h % LINES[stance].length] }
const need = (s: GameState) => { if (!s.career61 || !s.career) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (!isPM(s)) throw new GameError('ישיבת קבינט חיה מנוהלת על ידי ראש הממשלה.', 'NOT_PM'); return { k: s.career61, c: s.career } }
const propOf = (s: GameState) => { const l = cabOf(s).live; return l ? cabOf(s).proposals.find(p => p.id === l.propId && p.status === 'pending') : undefined }
export const liveOf = (s: GameState) => (propOf(s) ? cabOf(s).live : undefined)
const ready = (s: GameState, p: CabProposal) => !!p.ai || p.month < cabOf(s).month

/** the table: every active minister with a current stance (default lean until the player moves them) */
export function liveSeats(s: GameState): LiveSeat[] {
  const l = liveOf(s); const p = propOf(s); if (!l || !p) return []
  return s.government.ministries.filter(m => m.active && m.ministerId).map(m => {
    const mp = s.politicians.find(x => x.id === m.ministerId)!; const party = s.parties.find(x => x.id === mp?.partyId)
    return { line: lineOf(l.stances[m.id] ?? leanOf(s, p, m.ministerId!), m.ministerId!, l.round), ministryId: m.id, ministryName: m.name, ministerId: m.ministerId!, name: mp?.name ?? '', partyId: party?.id ?? null, party: party?.shortName ?? 'ללא סיעה', color: party?.color ?? '#64748b', stance: l.stances[m.id] ?? leanOf(s, p, m.ministerId!) }
  }).filter(x => x.name)
}
export function liveCount(s: GameState) { const seats = liveSeats(s); return { for: seats.filter(x => x.stance === 'for').length, against: seats.filter(x => x.stance === 'against').length, abstain: seats.filter(x => x.stance === 'abstain').length } }
export const liveWouldPass = (s: GameState) => { const c = liveCount(s); return c.for > c.against }

export function liveOpen(s: GameState, propId: string) {
  need(s); const c = cabOf(s); const p = c.proposals.find(x => x.id === propId && x.status === 'pending'); if (!p) throw new GameError('אין הצעה כזו בסדר היום.', 'NO_PROP')
  if (!ready(s, p)) throw new GameError('ההצעה תעלה לסדר היום בחודש הבא.', 'NOT_YET'); if (c.live && propOf(s)) throw new GameError('ישיבה חיה כבר מתקיימת.', 'ALREADY')
  spend(s); c.live = { propId, round: 1, moved: false, stances: {}, notes: [`נפתחה ישיבה על "${p.title}". לפניכם ${LV.rounds} סבבים.`] }
  logEvent(s, 'player', 'cabinet', `ישיבת קבינט חיה נפתחה: ${p.title}`)
}
export type Move = 'persuade' | 'deal' | 'pressure'
export function liveMove(s: GameState, ministryId: string, how: Move) {
  const { k, c: car } = need(s); const l = liveOf(s); if (!l) throw new GameError('אין ישיבה חיה פתוחה.', 'NO_LIVE'); if (l.moved) throw new GameError('בסבב אחד אפשר להזיז שר אחד. עברו לסבב הבא.', 'MOVED')
  const seat = liveSeats(s).find(x => x.ministryId === ministryId); if (!seat) throw new GameError('השר לא נמצא סביב השולחן.', 'NO_SEAT'); if (seat.stance === 'for') throw new GameError('השר כבר תומך.', 'ALREADY_FOR')
  const party = s.parties.find(x => x.id === seat.partyId); const rng = new Rng(s)
  let to: Stance = seat.stance; let note = ''
  if (how === 'persuade') {
    const p = clamp(LV.persuadeBase + car.influence * LV.persuadeInfluence - (seat.stance === 'against' ? LV.persuadeAgainstPenalty : 0), 0.05, 0.95)
    if (rng.chance(p)) { to = 'for'; note = `${seat.name} השתכנע/ה בשיחה בשולחן` } else note = `${seat.name} לא השתכנע/ה`
  } else if (how === 'deal') {
    if (k.funds < LV.dealFunds) throw new GameError('אין מספיק כספי קואליציה לעסקה.', 'NO_FUNDS')
    k.funds -= LV.dealFunds; to = seat.stance === 'against' ? 'abstain' : 'for'; if (party) party.satisfaction = clamp(party.satisfaction + LV.dealSat); note = `${seat.name} קיבל/ה עסקה ${to === 'for' ? 'ותומך/ת' : 'ונמנע/ת'}`
  } else {
    to = 'for'; if (party) party.satisfaction = clamp(party.satisfaction + LV.pressureSat); fx(s, 'coalitionStability', LV.pressureStability, 'לחץ בישיבת קבינט'); note = `${seat.name} נכנע/ת ללחץ והצביע/ה בעד, אך המפלגה כועסת`
  }
  l.stances[ministryId] = to; l.moved = true; l.notes.unshift(note); logEvent(s, 'player', 'cabinet', note)
}
export function liveNext(s: GameState) {
  need(s); const l = liveOf(s); if (!l) throw new GameError('אין ישיבה חיה פתוחה.', 'NO_LIVE'); if (l.round >= LV.rounds) throw new GameError('זה הסבב האחרון. אפשר להכריע.', 'LAST_ROUND')
  const rng = new Rng(s); const seats = liveSeats(s); const opp = seats.filter(x => x.stance === 'against')
  if (opp.length) { const un = seats.filter(x => x.stance === 'abstain'); if (un.length && rng.chance(LV.lobbyChance)) { const t = un[rng.int(0, un.length - 1)]; l.stances[t.ministryId] = 'against'; l.notes.unshift(`המתנגדים גייסו את ${t.name} לצידם`) } }
  l.round += 1; l.moved = false; l.notes.unshift(`סבב ${l.round} נפתח`)
}
export function liveClose(s: GameState) {
  need(s); const l = liveOf(s); const p = propOf(s); if (!l || !p) throw new GameError('אין ישיבה חיה פתוחה.', 'NO_LIVE')
  const cnt = liveCount(s); const approve = cnt.for > cnt.against
  // supporters of a proposal that passes against a minister's party are remembered by that party
  cabinetVote(s, p.id, approve); cabOf(s).live = undefined
  const party = s.parties.find(x => x.id === s.career?.partyId); if (party && approve) party.satisfaction = round1(clamp(party.satisfaction + LV.closeSat))
  logEvent(s, 'player', 'cabinet', `ישיבת הקבינט הוכרעה: בעד ${cnt.for}, נגד ${cnt.against}, נמנעים ${cnt.abstain}. ${approve ? 'אושרה' : 'נדחתה'}`)
}
export const defaultWhip = (s: GameState, p: CabProposal) => whipOf(s, p)
void domainById
