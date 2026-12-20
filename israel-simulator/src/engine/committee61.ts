import type { Bill, GameState, KnessetMember } from '../types'
import { bioMod, BIO } from './biographyTraits'
import { GameError } from '../types'
import cfgRaw from '../../config/committee61.json'
import cfg61 from '../../config/career61.json'
import { committeeFor, ensureCommittees, projectVote } from './parliament'
import { logEvent } from './log'
import { aidePersuadeBonus, coRipe } from './law61'
import { clamp, round1 } from '../utils/misc'

/** Phase 69 — the committee stage of the player's own bill: ripeness 0..needed, hearings with fictional invitees, persuading committee members. */
export interface Invitee { id: string; name: string; lean: number }
export const CM = cfgRaw as unknown as {
  needed: number; initBase: number; memberBonus: number; supportWeight: number; monthly: number
  persuade: { base: number; trustWeight: number; max: number; againstFactor: number }
  hearing: { base: number; alignWeight: number; perInvitee: number; max: number; maxInvitees: number }
  invitees: Record<'security' | 'economy' | 'religion' | 'judiciary', Invitee[]>
}
const axisOf = (b: Bill) => (cfg61 as unknown as { bill: { topicAxis: Record<string, 'security' | 'economy' | 'religion' | 'judiciary'> } }).bill.topicAxis[b.topic]
export const inviteesFor = (b: Bill): Invitee[] => CM.invitees[axisOf(b)] ?? []
const trust = (s: GameState, id: string) => s.career61?.trust[id] ?? 25

export const committeeOf = (s: GameState, b: Bill) => { ensureCommittees(s); return s.committees.find(c => c.id === b.committeeId) ?? committeeFor(s, b.topic) }
export function committeeMembers(s: GameState, b: Bill): KnessetMember[] {
  const c = committeeOf(s, b); return (c?.memberIds ?? []).map(id => s.members.find(m => m.id === id)).filter((m): m is KnessetMember => !!m && m.status === 'active')
}
/** The MK's expected vote on this bill (party line / personal model). */
export function memberForecast(s: GameState, b: Bill, id: string): 'for' | 'against' | 'abstain' {
  return projectVote(s, b).members.find(m => m.memberId === id)?.vote ?? 'abstain'
}

/** Lazy init (also covers saves from before this phase). The player sits on the committee of their own bill. */
export function ensureCommitteeState(s: GameState, b: Bill) {
  if (b.committee) return b.committee
  const c = committeeOf(s, b); const me = s.career?.personId ?? null
  const isMember = !!(c && me && c.memberIds.includes(me))
  const t = projectVote(s, b); const share = t.for / Math.max(1, t.for + t.against)
  const ripe = round1(clamp(CM.initBase + (isMember ? CM.memberBonus : 0) + (b.x?.co ? coRipe() : 0) + (share - 0.5) * CM.supportWeight, 0, CM.needed - 1))
  b.committee = { ripe, won: [], invited: [], hearings: 0 }
  return b.committee
}
/** Called when the player's bill reaches committee: seat the player on the relevant committee. */
export function seatPlayer(s: GameState, b: Bill) {
  const me = s.career?.personId; const c = committeeOf(s, b)
  if (me && c && !c.memberIds.includes(me) && s.members.some(m => m.id === me && m.status === 'active')) { c.memberIds.push(me); logEvent(s, 'system', 'bill', `${s.career?.name ?? 'השחקן'} הצטרף/ה ל${c.name} בגלל ההצעה ${b.title}`) }
  ensureCommitteeState(s, b)
}
export const missingRipe = (s: GameState, b: Bill) => Math.max(0, round1(CM.needed - ensureCommitteeState(s, b).ripe))
export const monthsAlone = (s: GameState, b: Bill) => Math.ceil(missingRipe(s, b) / CM.monthly)

const own = (s: GameState, billId: string) => {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId && x.author === 'player'); if (!b) throw new GameError('זו לא הצעה שלכם.', 'NOT_YOURS')
  if (b.stage !== 'committee') throw new GameError('ההצעה לא נמצאת בוועדה.', 'NOT_IN_COMMITTEE')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  return { k, b }
}
export const addRipe = (s: GameState, b: Bill, d: number) => { const st = ensureCommitteeState(s, b); st.ripe = round1(clamp(st.ripe + d, 0, CM.needed)) }

/** 1 action: invite up to two representatives, hear them and ask each one question. A supportive invitee ripens the bill more. */
export function holdHearing(s: GameState, billId: string, inviteeIds: string[]) {
  const { k, b } = own(s, billId); const ids = [...new Set(inviteeIds)].slice(0, CM.hearing.maxInvitees)
  if (!ids.length) throw new GameError('בחרו לפחות מוזמן/ת אחד/ת.', 'NO_INVITEE')
  const pool = inviteesFor(b); const picked = ids.map(id => pool.find(x => x.id === id)).filter((x): x is Invitee => !!x)
  if (picked.length !== ids.length) throw new GameError('מוזמן לא מוכר.', 'BAD_INVITEE')
  const st = ensureCommitteeState(s, b); if (ids.some(i => st.invited.includes(i))) throw new GameError('כבר שמעתם את המוזמן/ת הזה בדיון קודם.', 'DUP_INVITEE')
  const axis = axisOf(b); const stance = (b.stance as Record<string, number>)[axis] ?? 0
  const gain = Math.min(CM.hearing.max, picked.reduce((a, i) => a + CM.hearing.perInvitee + CM.hearing.alignWeight * ((Math.sign(stance || 1) * i.lean) / 100), CM.hearing.base))
  k.actionsLeft -= 1; addRipe(s, b, Math.max(2, gain)); st.hearings += 1; st.invited.push(...ids)
  logEvent(s, 'player', 'bill', `דיון בוועדה על ${b.title}: ${picked.map(x => x.name).join(', ')}`)
}
/** 1 action: lobby one committee member. Trust and a friendly forecast count; a member who is against by line counts half. */
export function persuadeMember(s: GameState, billId: string, mkId: string) {
  const { k, b } = own(s, billId); const st = ensureCommitteeState(s, b)
  if (!committeeMembers(s, b).some(m => m.id === mkId)) throw new GameError('זה לא חבר/ת הוועדה.', 'NOT_MEMBER')
  if (st.won.includes(mkId)) throw new GameError('כבר שכנעתם אותו/ה בהצעה הזו.', 'DONE')
  const f = memberForecast(s, b, mkId); const raw = Math.min(CM.persuade.max, CM.persuade.base + trust(s, mkId) * CM.persuade.trustWeight) * (1 + bioMod(s, 'committeeInfluence') * BIO.committee.persuadePerCommitteePoint) + bioMod(s, 'legislationPassBonus') * BIO.committee.ripePerLegislationPoint
  k.actionsLeft -= 1; st.won.push(mkId); addRipe(s, b, round1((f === 'against' ? raw * CM.persuade.againstFactor : raw) + aidePersuadeBonus(b)))
  logEvent(s, 'player', 'bill', `שכנוע חבר/ת ועדה לגבי ${b.title}`)
}
/** Month end: committees move on their own, slowly. */
export function committeeMonth(s: GameState) {
  for (const b of s.bills) if (b.author === 'player' && b.stage === 'committee' && b.committee) addRipe(s, b, CM.monthly)
}
/** Gate used by stepBill. */
export function assertRipe(s: GameState, b: Bill) {
  const miss = missingRipe(s, b)
  if (miss > 0) throw new GameError(`הוועדה עוד לא בשלה: חסרות ${miss} נקודות בשלות (צריך ${CM.needed}). קיימו דיון בוועדה או שכנעו חברי ועדה.`, 'NOT_RIPE')
}
