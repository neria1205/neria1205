import type { Bill, GameState, GovStance, KnessetMember } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/realism1.json'
import { alignment } from './politics'
import { getPlayerCabinetRole } from './cabinet24'
import { inCoalition } from './coalition'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp } from '../utils/misc'
import { knownNames, placeholderMk, syncSeats, partyMembers } from './members'

/** REALISM PHASE 1 – authentic Knesset mechanics: the Ministerial Committee for Legislation, free votes, pairing and the Norwegian Law. */
export const R1 = cfgRaw as unknown as {
  ministerial: { supportAlign: number; opposeAlign: number; delayMax: number; supportLean: number; opposeLean: number; compromise: { base: number; trustWeight: number; softenFactor: number; conflictCut: number; supportShare: number }; setCost: number; oppose: { sponsorSatisfaction: number; stability: number } }
  freeVote: { topics: string[]; unityHit: number; cost: number; rebelCrisisHit: number }
  pairing: { minTrust: number }
  norwegian: { unity: number; loyalty: number; returnGrievance: number; returnLoyaltyDrop: number; seniorDomains: string[] }
  dissolution: { coalitionWillingSatisfaction: number; needed: number }
}
export const STANCE_LABEL: Record<GovStance, string> = { support: 'תמיכה ממשלתית', oppose: 'התנגדות ממשלתית', delay: 'דחייה', free_vote: 'חופש הצבעה' }
const need = (s: GameState) => { const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש.', 'NO_ACTIONS'); return k }
const pmPartyOf = (s: GameState) => s.parties.find(p => p.id === s.politicians.find(x => x.id === s.government.primeMinisterId)?.partyId)

/* ───────── Ministerial Committee for Legislation ───────── */
/** private bills pass this committee before the preliminary reading; the coalition then votes the committee's line */
export const needsMinisterialReview = (b: Bill) => b.kind === 'private' && b.stage === 'proposed' && !b.x?.govStance
export function ministerialReview(s: GameState, b: Bill): GovStance {
  const M = R1.ministerial; const pmP = pmPartyOf(s)
  const al = pmP ? alignment(b.stance, pmP.positions) : 0
  const own = !!b.sponsorPartyId && inCoalition(s, b.sponsorPartyId)
  let st: GovStance = al >= M.supportAlign ? 'support' : al <= M.opposeAlign ? 'oppose' : 'delay'
  if (own && st === 'oppose') st = 'free_vote' // a coalition MK's bill is not simply rejected
  if (own && st === 'delay') st = 'support'
  if (!own && st === 'support' && b.author === 'player') st = 'free_vote'
  if (!own && b.sponsorPartyId && st === 'delay' && R1.freeVote.topics.includes(b.topic)) st = 'free_vote'
  ;(b.x ??= {}).govStance = st; b.x.govBy = 'ai'
  b.history.push({ date: s.currentDate, text: `ועדת השרים לחקיקה: ${STANCE_LABEL[st]}` })
  if (b.author === 'player' || own) logEvent(s, 'ai', 'bill', `ועדת השרים לחקיקה על "${b.title}": ${STANCE_LABEL[st]}`)
  return st
}
/** 'delay' holds the preliminary vote for up to `delayMax` rounds, then the committee decides by free vote */
export function ministerialDelay(b: Bill): boolean {
  if (b.x?.govStance !== 'delay') return false
  const n = b.x.govDelay ?? 0; if (n >= R1.ministerial.delayMax) { b.x.govStance = 'free_vote'; return false }
  b.x.govDelay = n + 1; return true
}
/** how the coalition parties lean on a private bill under the committee's line (null = the usual model) */
export function committeeLean(b: Bill): number | null {
  const g = b.x?.govStance; if (b.kind !== 'private' || !g) return null
  return g === 'support' ? R1.ministerial.supportLean : g === 'oppose' ? R1.ministerial.opposeLean : null
}
export const isFreeVote = (b: Bill) => !!b.x?.freeVote || b.x?.govStance === 'free_vote'

export function canSetGovStance(s: GameState): boolean {
  const r = getPlayerCabinetRole(s); if (r.isPM) return true
  return r.ministries.some(m => !!m.domainId && R1.norwegian.seniorDomains.includes(m.domainId))
}
export function setGovStance(s: GameState, billId: string, st: GovStance) {
  const k = need(s); const b = s.bills.find(x => x.id === billId)
  if (!b || b.kind !== 'private' || (b.stage !== 'proposed' && b.stage !== 'committee')) throw new GameError('הצעת חוק פרטית שטרם עברה קריאה טרומית בלבד.', 'BAD_BILL')
  if (!canSetGovStance(s)) throw new GameError('עמדת הממשלה נקבעת על ידי ראש הממשלה או שר בכיר (אוצר, ביטחון, חוץ, משפטים, פנים).', 'NOT_ALLOWED')
  if (b.x?.govBy === 'player' && b.x.govStance === st) throw new GameError('זו כבר עמדת הממשלה.', 'DONE')
  k.actionsLeft -= R1.ministerial.setCost; (b.x ??= {}).govStance = st; b.x.govBy = 'player'; b.x.govDelay = 0
  b.history.push({ date: s.currentDate, text: `ועדת השרים לחקיקה (בהחלטת ${s.career?.name ?? 'השחקן'}): ${STANCE_LABEL[st]}` })
  const sp = s.parties.find(p => p.id === b.sponsorPartyId)
  if (st === 'oppose' && sp && inCoalition(s, sp.id)) { sp.satisfaction = clamp(sp.satisfaction + R1.ministerial.oppose.sponsorSatisfaction); s.indicators.coalitionStability = clamp(s.indicators.coalitionStability + R1.ministerial.oppose.stability) }
  logEvent(s, 'player', 'bill', `עמדת הממשלה על "${b.title}": ${STANCE_LABEL[st]}`)
}
/** the sponsor negotiates inside the committee: a softer bill for a better stance (one attempt per bill) */
export function compromiseChance(s: GameState): number {
  const k = s.career61; const pm = pmPartyOf(s); const lead = s.politicians.find(x => x.id === s.government.primeMinisterId)
  const trust = lead && s.career?.personId ? clamp(((lead.relationships[s.career.personId] ?? 0) + 100) / 200, 0, 1) : 0.25
  void k; void pm; return clamp(R1.ministerial.compromise.base + trust * R1.ministerial.compromise.trustWeight, 0.05, 0.9)
}
export function compromiseBill(s: GameState, billId: string, rng: Rng): { ok: boolean; text: string } {
  const k = need(s); const b = s.bills.find(x => x.id === billId); const me = s.career?.personId
  if (!b || b.kind !== 'private' || b.sponsorId !== me) throw new GameError('רק היוזם/ת של הצעת חוק פרטית יכולים לנהל פשרה בוועדת השרים.', 'NOT_SPONSOR')
  if (b.stage !== 'proposed' && b.stage !== 'committee') throw new GameError('הפשרה אפשרית לפני הקריאה הטרומית.', 'BAD_STAGE')
  const g = b.x?.govStance; if (g !== 'oppose' && g !== 'delay') throw new GameError('אין צורך בפשרה: הממשלה לא מתנגדת.', 'NOT_NEEDED')
  if (b.x?.compromised) throw new GameError('כבר ניהלתם פשרה על ההצעה הזו.', 'DONE')
  const C = R1.ministerial.compromise; const p = compromiseChance(s); const r = rng.next()
  k.actionsLeft -= 1; b.x!.compromised = true
  for (const key of Object.keys(b.stance) as (keyof typeof b.stance)[]) { const v = b.stance[key]; if (typeof v === 'number') b.stance[key] = Math.round(v * C.softenFactor * 100) / 100 as never }
  if (typeof b.conflict === 'number') b.conflict = Math.max(0, b.conflict - C.conflictCut)
  const ok = r < p; const st: GovStance = ok ? (r < p * C.supportShare ? 'support' : 'free_vote') : g
  b.x!.govStance = st; b.x!.govBy = 'player'; b.x!.govDelay = 0
  const text = ok ? `ועדת השרים השתכנעה: ${STANCE_LABEL[st]} (הנוסח רוכך)` : 'הפשרה לא הספיקה: הממשלה נשארה בעמדתה, והנוסח רוכך'
  b.history.push({ date: s.currentDate, text: `פשרה בוועדת השרים: ${text}` }); logEvent(s, 'player', 'bill', `פשרה בוועדת השרים על "${b.title}": ${text}`)
  return { ok, text }
}

/* ───────── free vote ───────── */
export const canDeclareFreeVote = (s: GameState, b: Bill): boolean => R1.freeVote.topics.includes(b.topic) && getPlayerCabinetRole(s).isPM && !b.x?.freeVote && b.stage !== 'passed' && b.stage !== 'failed' && b.stage !== 'withdrawn'
export function declareFreeVote(s: GameState, billId: string) {
  const k = need(s); const b = s.bills.find(x => x.id === billId); if (!b) throw new GameError('ההצעה לא נמצאה.', 'NO_BILL')
  if (!R1.freeVote.topics.includes(b.topic)) throw new GameError('חופש הצבעה מוכרז רק בנושאי דת ומדינה וחברה.', 'BAD_TOPIC')
  if (!getPlayerCabinetRole(s).isPM) throw new GameError('חופש הצבעה מוכרז על ידי ראש הממשלה.', 'NOT_ALLOWED')
  if (b.x?.freeVote) throw new GameError('כבר הוכרז חופש הצבעה.', 'DONE')
  k.actionsLeft -= R1.freeVote.cost; (b.x ??= {}).freeVote = true
  for (const p of s.parties) if (inCoalition(s, p.id) && p.seats > 0) p.unity = clamp(p.unity - R1.freeVote.unityHit)
  b.history.push({ date: s.currentDate, text: 'ראש הממשלה הכריז על חופש הצבעה' }); logEvent(s, 'player', 'bill', `חופש הצבעה על "${b.title}" (פגיעה קלה בשיטת המשמעת: -${R1.freeVote.unityHit} אחדות)`)
}

/* ───────── pairing ───────── */
export function pairingPartner(s: GameState): KnessetMember | undefined {
  const k = s.career61; const me = s.career?.partyId; const mine = me ? inCoalition(s, me) : false
  return s.members.filter(m => m.status === 'active' && m.currentPartyId !== me && inCoalition(s, m.currentPartyId) !== mine && (k?.trust[m.id] ?? 25) >= R1.pairing.minTrust).sort((a, b) => (k?.trust[b.id] ?? 0) - (k?.trust[a.id] ?? 0) || a.id.localeCompare(b.id))[0]
}

/* ───────── Norwegian Law ───────── */
const heldMinistry = (s: GameState, id: string) => s.government.ministries.some(m => m.active && m.ministerId === id) || s.government.primeMinisterId === id
export function canNorwegian(s: GameState, personId: string): { ok: boolean; why?: string } {
  const m = s.members.find(x => x.id === personId)
  if (!m || m.status !== 'active') return { ok: false, why: 'רק חבר/ת כנסת מכהן/ת.' }
  if (s.government.primeMinisterId === personId) return { ok: false, why: 'ראש הממשלה אינו מתפטר מהכנסת לפי החוק הנורווגי.' }
  if (!s.government.ministries.some(x => x.active && x.ministerId === personId)) return { ok: false, why: 'החוק הנורווגי חל על שרים בלבד.' }
  if (partyMembers(s, m.currentPartyId).length <= 1) return { ok: false, why: 'אין מועמד/ת ברשימה שייכנס/תיכנס במקומכם.' }
  return { ok: true }
}
export function norwegianResign(s: GameState, personId: string): string {
  const c = canNorwegian(s, personId); if (!c.ok) throw new GameError(c.why ?? 'לא ניתן.', 'NOT_ALLOWED')
  const me = s.career?.personId; if (personId === me) need(s)
  const m = s.members.find(x => x.id === personId)!; const party = s.parties.find(p => p.id === m.currentPartyId)!
  const cands = s.members.filter(x => x.status === 'candidate' && x.currentPartyId === party.id).sort((a, b) => (a.listPosition ?? a.originalListPosition) - (b.listPosition ?? b.originalListPosition))
  let rep = cands[0]
  if (rep) { rep.status = 'active'; rep.entry = 'elected' }
  else { const pos = Math.max(0, ...s.members.filter(x => x.originalElectoralList === party.id).map(x => x.originalListPosition)) + 1; rep = placeholderMk(s, `mk-n-${party.id}-${pos}`, party.id, pos, knownNames(s)); s.members.push(rep) }
  rep.norwegianFor = m.id; m.status = 'resigned'; m.norwegianOut = true; m.norwegianReplacementId = rep.id
  party.unity = clamp(party.unity + R1.norwegian.unity)
  for (const x of partyMembers(s, party.id)) x.loyaltyToLeader = clamp(x.loyaltyToLeader + R1.norwegian.loyalty)
  syncSeats(s)
  if (personId === me) s.career61!.actionsLeft -= 1
  logEvent(s, personId === me ? 'player' : 'ai', 'coalition', `${m.fullName} התפטר/ה מהכנסת לפי החוק הנורווגי ונשאר/ה שר/ה; ${rep.fullName} נכנס/ת לכנסת`)
  return rep.fullName
}
/** a Norwegian minister who loses the cabinet post returns to the Knesset and displaces the replacement, who turns into a hostile rival */
export function norwegianTick(s: GameState) {
  let changed = false
  for (const m of s.members) {
    if (!m.norwegianOut || heldMinistry(s, m.id)) continue
    const rep = s.members.find(x => x.id === m.norwegianReplacementId)
    m.status = 'active'; m.norwegianOut = false; m.norwegianReplacementId = undefined; changed = true
    if (rep && rep.status === 'active') {
      rep.status = 'replaced'; rep.norwegianFor = undefined
      const pol = s.politicians.find(x => x.id === rep.id)
      if (pol) { pol.loyalty = clamp(pol.loyalty - R1.norwegian.returnLoyaltyDrop); pol.relationships[m.id] = Math.min(pol.relationships[m.id] ?? 0, -60) }
      remember(s, rep.id, { kind: 'betrayed', otherId: m.id, text: `נאלצ/ה לפנות את מושבה בכנסת לשר/ה ${m.fullName} שחזר/ה`, weight: R1.norwegian.returnGrievance })
      logEvent(s, 'system', 'coalition', `${m.fullName} חזר/ה לכנסת אחרי שעזב/ה את הממשלה; ${rep.fullName} הוצא/ה מהכנסת ועוינ/ת כעת`)
    } else logEvent(s, 'system', 'coalition', `${m.fullName} חזר/ה לכנסת`)
  }
  if (changed) syncSeats(s)
}
