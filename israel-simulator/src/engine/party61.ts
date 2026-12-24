import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/party61.json'
import { partyAccess } from './access'
import { governanceOf } from './realism2'
import { campOf } from './phase67'
import { isSittingMk } from './knesset61'
import { leaderParty, listState } from './partylist'
import { logEvent } from './log'
import { clamp, round1 } from '../utils/misc'
import { Rng } from './rng'

/** Party-area status model: no party / non-MK member / sitting MK / party leader (also with seats === 0), list-slot estimate and rank-tiered internal actions. */
export const P61 = cfgRaw as unknown as {
  slot: { base: number; perPower: number; perRecognition: number; maxBonus: number; realistic: number; borderline: number; top: number }
  rank: { midPower: number; seniorPower: number }
  challenge: { base: number; powerWeight: number; campWeight: number; min: number; max: number; winUnity: number; winInfluence: number; failUnity: number; failInfluence: number; failReputation: number }
  voteDeal: { headlineChance: number; headlineReputation: number }
  discipline: { pushDown: number; sanctionLoyalty: number; sanctionUnity: number; sanctionInfluence: number; reconcileInfluence: number; reconcileLoyalty: number }
  acts: Record<string, { tier: 'entry' | 'mid' | 'senior'; method?: 'primaries' | 'chair'; mk?: boolean; slot?: number; recognition?: number; funds?: number; influence?: number; camp?: number; unity?: number; integrity?: number; reputation?: number }>
}
export type PartyStatus = 'none' | 'member' | 'mk' | 'leader'
export type Tier = 'entry' | 'mid' | 'senior'
export type BadgeKind = 'real' | 'border' | 'unreal'
export const ACT_LABEL: Record<string, string> = {
  census: 'מפקד מתפקדים', branch: 'חוג בית בסניף', activists: 'פגישה עם פעילים', video: 'סרטון קמפיין או כתבה אוהדת', meet_chair: 'פגישה עם היו"ר והוועדה',
  vote_deal: 'דיל מתפקדים', forum: 'פורום פנימי', messaging: 'הצעת מסרים למפלגה', free_vote: 'בקשת חופש הצבעה', promo: 'דרישת קידום (יו"ר ועדה או סגן שר)',
  demand_slot: 'דרישה למקום שמור בצמרת הרשימה', bloc_lobby: 'שכנוע בלוק טכני', challenge: 'התמודדות על ראשות המפלגה', speech: 'נאום בכנס מפלגה',
}
export const ACT_BLURB: Record<string, string> = {
  census: 'גיוס מתפקדים חדשים לפני הפריימריז. עולה כסף קטן.', branch: 'אירוח בסניף מקומי. מגדיל הכרה בקרב הפעילים.', activists: 'הכרת הפעילים והשגת תמיכה במחנה.', video: 'חשיפה תקשורתית שמזיזה אותך למעלה ברשימה.',
  meet_chair: 'מציגים את התרומה שלכם ליו"ר ולוועדה שמסדרת את הרשימה.', vote_deal: 'עסקת מתפקדים בין קבוצות. מזיזה מקום, אבל מסכנת יושרה וכותרת רעה.', forum: 'כינוס בכירים פנימי שמחזק את כוח המחנה.', messaging: 'הצעת קו מסרים שמחזקת את מעמדך.',
  free_vote: 'מבקשים לא להיות כבולים להחלטת הסיעה בהצבעה הקרובה.', promo: 'דורשים תפקיד בכיר בכנסת או בממשלה לפי הכוח שלכם.',
  demand_slot: 'דרישה ליו"ר לשריין לכם מקום בצמרת. מזיזה הרבה, פוגעת באחדות.', bloc_lobby: 'עבודה מול מפלגות קטנות כדי לחבר גוש טכני שמבטיח לכם מקום.', challenge: 'מרד ביו"ר המכהן. סיכוי תלוי בכוח הפנימי ובגודל המחנה.', speech: 'נאום בכנס המפלגה. מעלה הכרה והשפעה.',
}

export const partyOf = (s: GameState) => s.parties.find(p => p.id === s.career?.partyId)
export function partyStatus(s: GameState): PartyStatus {
  const c = s.career; if (!s.career61 || !c) return 'mk'
  if (!c.partyId) return 'none'
  if (leaderParty(s) && partyAccess(s, c.partyId).leader) return 'leader'
  return isSittingMk(s) ? 'mk' : 'member'
}
export function roleLabel(s: GameState): string {
  const st = partyStatus(s); const p = partyOf(s); const f = s.career61?.gender === 'f'
  if (st === 'leader') return p && p.seats === 0 ? 'יו״ר המפלגה (חוץ-פרלמנטרית)' : 'יו״ר המפלגה'
  if (st === 'mk') return 'ח״כ בסיעה'
  if (st === 'member') return f ? 'חברת מפלגה' : 'חבר מפלגה'
  return 'ללא מפלגה'
}
const rec = (s: GameState) => s.career?.recognition ?? 0
export const projectedSeats = (s: GameState): number => { const p = partyOf(s); if (!p) return 0; return p.seats > 0 ? p.seats : Math.max(1, Math.round(p.popularity * 1.2)) }
export function internalPower(s: GameState): number { const c = s.career; return c?.partyId ? partyAccess(s, c.partyId).power : 0 }
export function listSlot(s: GameState): { slot: number; seats: number; badge: BadgeKind } {
  const k = s.career61; const c = s.career; const sl = P61.slot; const seats = projectedSeats(s)
  const me = c ? s.members.find(m => m.id === c.personId) : undefined
  const bonus = Math.min(sl.maxBonus, internalPower(s) * sl.perPower + rec(s) * sl.perRecognition)
  const est = me?.listPosition ?? Math.round(sl.base - bonus)
  const slot = Math.max(1, Math.round(est - (k?.partyRank?.slotGain ?? 0)))
  return { slot, seats, badge: slot <= seats * sl.realistic ? 'real' : slot <= seats * sl.borderline ? 'border' : 'unreal' }
}
export const BADGE_LABEL: Record<BadgeKind, string> = { real: 'ריאלי', border: 'גבולי', unreal: 'לא ריאלי' }
export const listMethodOf = (s: GameState): 'primaries' | 'chair' => {
  const c = s.career; const lp = leaderParty(s)
  if (lp && s.career61) return listState(s).method === 'primaries' ? 'primaries' : 'chair'
  const p = partyOf(s); if (c?.partyId && s.career61?.camp?.listMethod === 'primaries') return 'primaries'
  return p && governanceOf(p) === 'primaries' ? 'primaries' : 'chair'
}
export interface ActRow { id: string; tier: Tier; label: string; blurb: string; need: string | null; done: boolean }
const midOk = (s: GameState) => internalPower(s) >= P61.rank.midPower || listSlot(s).slot <= projectedSeats(s) / 2
const seniorOk = (s: GameState) => internalPower(s) >= P61.rank.seniorPower || listSlot(s).slot <= P61.slot.top
export const tierNeed = (s: GameState, t: Tier): string | null => t === 'entry' ? null : t === 'mid' ? (midOk(s) ? null : `נדרש כוח פנימי ${P61.rank.midPower} או מקום בחצי העליון של הרשימה`) : (seniorOk(s) ? null : `נדרש כוח פנימי ${P61.rank.seniorPower} או מקום בחמישייה הראשונה`)
export function actRows(s: GameState): ActRow[] {
  const method = listMethodOf(s); const mk = isSittingMk(s); const st = partyStatus(s); const k = s.career61; const month = k?.month ?? 0
  const ids = Object.keys(P61.acts).filter(id => { const a = P61.acts[id]; if (a.mk && !mk) return false; if (a.method && a.method !== method) return false; if (id === 'challenge' && st === 'leader') return false; if ((id === 'demand_slot' || id === 'bloc_lobby') && st === 'leader') return false; return true })
  if (mk) ids.unshift('speech')
  return ids.map(id => { const a = P61.acts[id] ?? { tier: 'entry' as Tier }
    const need = tierNeed(s, a.tier)
    return { id, tier: a.tier, label: ACT_LABEL[id], blurb: ACT_BLURB[id], need, done: (k?.partyRank?.done[id] ?? -1) === month } })
}
const grab = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }
export function partyAct(s: GameState, a: { act: string; memberId?: string }) {
  const { k, c } = grab(s); const me = partyOf(s); const st = partyStatus(s)
  if (st === 'none' || !me) throw new GameError('אינכם חברים במפלגה.', 'NO_PARTY')
  const rank = (k.partyRank ??= { slotGain: 0, done: {} })
  if (a.act === 'sanction' || a.act === 'reconcile') {
    if (st !== 'leader') throw new GameError('רק יו"ר המפלגה מפעיל משמעת סיעתית.', 'NOT_LEADER')
    if (me.seats <= 0) throw new GameError('זמין לאחר כניסת המפלגה לכנסת.', 'NO_SEATS')
    const m = s.members.find(x => x.id === a.memberId && x.currentPartyId === me.id && x.status === 'active'); if (!m || m.id === c.personId) throw new GameError('בחרו ח"כ מורד בסיעה.', 'NO_TARGET')
    if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
    const D = P61.discipline; k.actionsLeft -= 1
    if (a.act === 'sanction') { m.loyaltyToLeader = clamp(m.loyaltyToLeader + D.sanctionLoyalty); if (m.listPosition !== undefined) m.listPosition += D.pushDown; me.unity = clamp(me.unity + D.sanctionUnity); c.influence = round1(clamp(c.influence + D.sanctionInfluence)); logEvent(s, 'player', 'party', `הוטלה משמעת סיעתית על ${m.fullName}`) }
    else { m.loyaltyToLeader = clamp(m.loyaltyToLeader + D.reconcileLoyalty); c.influence = round1(clamp(c.influence + D.reconcileInfluence)); logEvent(s, 'player', 'party', `שיחת פיוס עם ${m.fullName}`) }
    return
  }
  const def = P61.acts[a.act]; if (!def && a.act !== 'speech') throw new GameError('פעולה לא מוכרת.', 'BAD_ACT')
  const row = actRows(s).find(r => r.id === a.act); if (!row) throw new GameError('הפעולה אינה זמינה בתפקידכם.', 'LOCKED')
  if (row.need) throw new GameError(row.need, 'LOCKED')
  if (row.done) throw new GameError('כבר ביצעתם פעולה זו החודש.', 'ALREADY')
  const d = def ?? { tier: 'entry' as Tier, recognition: 1, influence: 0.5 }
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (d.funds && k.funds < d.funds) throw new GameError(`אין מספיק כסף (נדרש ${d.funds}K).`, 'NO_FUNDS')
  k.actionsLeft -= 1; rank.done[a.act] = k.month
  if (a.act === 'challenge') {
    const C = P61.challenge; const ch = clamp(C.base + internalPower(s) * C.powerWeight + campOf(s).power * C.campWeight, C.min, C.max)
    if (new Rng(s).chance(ch / 100)) { me.leaderId = c.personId ?? null; me.unity = clamp(me.unity + C.winUnity); c.influence = round1(clamp(c.influence + C.winInfluence)); logEvent(s, 'player', 'party', `${me.hebrewName}: ניצחתם בהתמודדות על ראשות המפלגה`) }
    else { me.unity = clamp(me.unity + C.failUnity); c.influence = round1(clamp(c.influence + C.failInfluence)); c.reputation = round1(clamp(c.reputation + C.failReputation)); logEvent(s, 'player', 'party', `${me.hebrewName}: ההתמודדות על הראשות נכשלה`) }
    return
  }
  if (d.funds) k.funds = Math.max(0, k.funds - d.funds)
  if (d.slot) rank.slotGain += d.slot
  if (d.recognition) c.recognition = round1(clamp(c.recognition + d.recognition))
  if (d.influence) c.influence = round1(clamp(c.influence + d.influence))
  if (d.reputation) c.reputation = round1(clamp(c.reputation + d.reputation))
  if (d.integrity) c.integrity = round1(clamp(c.integrity + d.integrity))
  if (d.unity) me.unity = clamp(me.unity + d.unity)
  if (d.camp) { const cp = campOf(s); cp.power = round1(clamp(cp.power + d.camp)) }
  if (a.act === 'vote_deal') { if (new Rng(s).chance(P61.voteDeal.headlineChance)) c.reputation = round1(clamp(c.reputation + P61.voteDeal.headlineReputation)) }
  logEvent(s, 'player', 'party', `${ACT_LABEL[a.act] ?? a.act}: ${me.hebrewName}`)
}
/** MKs of the leader's party with weak loyalty: candidates for discipline or reconciliation. */
export const rebels = (s: GameState) => { const lp = leaderParty(s); return lp && lp.seats > 0 ? s.members.filter(m => m.status === 'active' && m.currentPartyId === lp.id && m.id !== s.career?.personId && m.loyaltyToLeader < 45).sort((a, b) => a.loyaltyToLeader - b.loyaltyToLeader).slice(0, 4) : [] }
