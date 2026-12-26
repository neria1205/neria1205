import type { Bill, BillTopic, Committee, GameState, KnessetMember } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/knesset61.json'
import libRaw from '../../config/billLibrary.json'
import { STAGE_ORDER } from './career'
import { getPlayerCabinetRole } from './cabinet24'
import { inCoalition } from './coalition'
import { proposeBill, projectVote, ensureCommittees } from './parliament'
import { previewBill } from './bills61'
import { addRipe, ensureCommitteeState } from './committee61'
import { markTask } from './tasks61'
import { logEvent } from './log'
import { clamp, round1 } from '../utils/misc'

/** Knesset rules pass (תקנון הכנסת): who may legislate and how often, joining bills, citizen channels, committee seats and powers. All numbers: config/knesset61.json. */
export const KN = cfgRaw as unknown as {
  quota: { junior: { stages: string[]; limit: number }; advanced: { stages: string[]; limit: number }; seniorLimit: number; unlimitedStages: string[]; unlimitedPartySeats: number; seniorPortfolios: string[] }
  join: { cost: number; boostAligned: number; boostCross: number; trustAuthor: number; reputationCross: number; baseFriction: number; alignedSpectrum: number }
  government: { boost: number }; amend: { repealPosition: number; amendPosition: number }
  citizen: { cost: number; mkMinTrust: number; adoptTrustCost: number; adoptRecognition: number; commentRecognition: number; commentReputation: number; commentBoost: number; commentModerate: number; hearingRecognition: number; hearingChairTrust: number }
  committee: { size: number; classified: string[]; join: { cost: number }; swap: { cost: number; minInfluence: number }; substitute: { cost: number }
    prepare: { cost: number; ripe: number; boost: number }; oversight: { cost: number; recognition: number; influence: number; reputationOpp: number; ministerPartySatisfaction: number }
    regulation: { cost: number; approveSatisfaction: number; approveInfluence: number; blockSatisfaction: number; blockInfluence: number } }
}
export interface LibBill { id: string; title: string; content: string; topic: BillTopic; position: number; cost: number }
export interface LibCategory { id: string; label: string; topic: BillTopic; bills: LibBill[] }
export const BILL_LIBRARY = (libRaw as unknown as { categories: LibCategory[] }).categories

const rank = (s: GameState) => (s.career ? STAGE_ORDER.indexOf(s.career.subStage) : 99)
/** A sitting MK: Tier 2/3 (stage 2.1 or higher). No career at all (free/Architect mode) counts as sitting. */
export const isSittingMk = (s: GameState): boolean => !s.career || rank(s) >= STAGE_ORDER.indexOf('2.1')
/** Ministers, deputy ministers and the PM may not sit as permanent committee members. */
export const barredFromCommittees = (s: GameState): boolean => { const r = getPlayerCabinetRole(s); return r.isPM || r.ministries.length > 0 || s.career?.subStage === '2.3' }

export const myParty = (s: GameState) => s.parties.find(p => p.id === s.career?.partyId)
export function billQuota(s: GameState): { limit: number | null; used: number; left: number | null } {
  const used = s.career61?.billsSubmittedThisMonth ?? 0; const c = s.career; const Q = KN.quota
  if (!c) return { limit: null, used, left: null }
  const st = c.subStage; const p = myParty(s)
  const bigLeader = !!p && p.leaderId === c.personId && p.seats >= Q.unlimitedPartySeats && inCoalition(s, p.id)
  if (Q.unlimitedStages.includes(st) || bigLeader) return { limit: null, used, left: null }
  let limit = Q.junior.stages.includes(st) ? Q.junior.limit : Q.advanced.stages.includes(st) ? Q.advanced.limit : Q.junior.limit
  if (Q.advanced.stages.includes(st)) {
    const role = getPlayerCabinetRole(s); ensureCommittees(s)
    const chairs = s.committees.some(x => x.chairId === c.personId && !x.special)
    const senior = role.ministries.some(m => Q.seniorPortfolios.some(w => m.name.includes(w)))
    if (chairs || senior) limit = Q.seniorLimit
  }
  return { limit, used, left: Math.max(0, limit - used) }
}
export function assertQuota(s: GameState) {
  const q = billQuota(s); if (q.left !== null && q.left <= 0) throw new GameError(`מכסת החקיקה החודשית נוצלה (${q.used}/${q.limit}). אפשר להגיש הצעה פרטית נוספת בחודש הבא.`, 'BILL_QUOTA')
}
export function assertSittingMk(s: GameState) {
  if (!isSittingMk(s)) throw new GameError('על פי תקנון הכנסת, רק ח"כים, הממשלה או ועדות יכולים להגיש הצעות חוק. אפשר לפעול דרך ח"כ, הערות לתזכיר, דיון בוועדה או לובינג.', 'CITIZEN_NO_BILL')
}

const need = (s: GameState) => { const k = s.career61; if (!k || !s.career) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); return k }
const spend = (k: NonNullable<GameState['career61']>, n: number) => { if (k.actionsLeft < n) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS'); k.actionsLeft -= n }

/* ───────── joining other MKs' bills ───────── */
export type JoinTag = 'aligned' | 'cross'
export function joinTag(s: GameState, b: Bill): JoinTag {
  const mine = myParty(s); const sp = s.parties.find(p => p.id === b.sponsorPartyId)
  if (!mine || !sp) return b.kind === 'government' ? (inCoalition(s, mine?.id ?? '') ? 'aligned' : 'cross') : 'cross'
  const sameBloc = inCoalition(s, mine.id) === inCoalition(s, sp.id)
  return sameBloc && Math.abs(mine.spectrum - sp.spectrum) <= KN.join.alignedSpectrum ? 'aligned' : 'cross'
}
export const joinable = (s: GameState, b: Bill): boolean => {
  const me = s.career?.personId; if (!me || b.author === 'player' || b.sponsorId === me) return false
  return (b.stage === 'proposed' || b.stage === 'committee') && b.kind === 'private' && !(b.x?.joined ?? []).some(j => j.id === me)
}
export function joinBill(s: GameState, billId: string) {
  const k = need(s); const c = s.career!; assertSittingMk(s)
  const b = s.bills.find(x => x.id === billId); if (!b) throw new GameError('ההצעה לא נמצאה.', 'NO_BILL')
  if (!joinable(s, b)) throw new GameError('אי אפשר להצטרף להצעה הזו.', 'CANT_JOIN')
  const tag = joinTag(s, b); const m = s.members.find(x => x.id === c.personId && x.status === 'active'); if (!m) throw new GameError('רק ח"כ מכהן יכול להצטרף כיוזם שותף.', 'NOT_MK')
  spend(k, KN.join.cost)
  ;(b.x ??= {}).joined = [...(b.x.joined ?? []), { id: m.id, name: m.fullName, cross: tag === 'cross' }]
  b.fieldBoost = round1(((b.fieldBoost ?? 0) + (tag === 'cross' ? KN.join.boostCross : KN.join.boostAligned)) * 100) / 100
  if (b.sponsorId) k.trust[b.sponsorId] = clamp((k.trust[b.sponsorId] ?? 25) + KN.join.trustAuthor, 0, 100)
  let note = ''
  if (tag === 'cross') {
    c.reputation = round1(clamp(c.reputation + KN.join.reputationCross))
    const t = projectVote(s, b).byParty.find(r => r.partyId === c.partyId); const mine = myParty(s)
    if (t && mine && t.against > t.for) { mine.satisfaction = round1(clamp(mine.satisfaction - KN.join.baseFriction)); note = ' (חיכוך קל עם הסיעה)' }
  }
  markTask(s, 'law'); b.history.push({ date: s.currentDate, text: `${m.fullName} הצטרף/ה כיוזם/ת שותף/ה (${tag === 'cross' ? 'חוצה מחנות' : 'במחנה'})` })
  logEvent(s, 'player', 'bill', `הצטרפות כיוזם שותף להצעה ${b.title}${note}`)
}

/* ───────── repeal / amend and government bills ───────── */
export const repealable = (s: GameState) => s.enactedLaws?.slice().reverse() ?? []
export function amendDraft(s: GameState, lawBillId: string, mode: 'repeal' | 'amend') {
  const b = s.bills.find(x => x.id === lawBillId && x.stage === 'passed'); if (!b) throw new GameError('אפשר לבטל או לתקן רק חוק שהתקבל.', 'NOT_LAW')
  const axis = Object.keys(b.stance)[0]; const cur = (b.stance as Record<string, number>)[axis] ?? 30; const sign = cur >= 0 ? -1 : 1
  return { topic: b.topic, title: `${mode === 'repeal' ? 'ביטול' : 'תיקון'}: ${b.title}`.slice(0, 80), position: sign * (mode === 'repeal' ? KN.amend.repealPosition : KN.amend.amendPosition), cost: 0, ref: { id: b.id, title: b.title, mode } }
}
export const canGovernmentBill = (s: GameState) => { const r = getPlayerCabinetRole(s); return r.isPM || r.ministries.length > 0 }

/* ───────── citizen channels (outside the Knesset) ───────── */
export const adoptCandidates = (s: GameState): KnessetMember[] => { const k = s.career61; return s.members.filter(m => m.status === 'active' && (k?.trust[m.id] ?? 25) >= KN.citizen.mkMinTrust).sort((a, b) => (k?.trust[b.id] ?? 0) - (k?.trust[a.id] ?? 0)).slice(0, 8) }
const fits = (s: GameState, m: KnessetMember, position: number) => { const p = s.parties.find(x => x.id === m.currentPartyId); if (!p) return false; return Math.sign(position || 1) === Math.sign((p.spectrum - 50) || 1) || Math.abs(position) < 20 }
export const commentable = (s: GameState): Bill[] => s.bills.filter(b => b.kind === 'government' && (b.stage === 'proposed' || b.stage === 'committee') && !b.x?.commented)
export const isClassified = (c: Committee) => KN.committee.classified.some(w => c.name.includes(w))
export const openHearings = (s: GameState): Committee[] => { ensureCommittees(s); return s.committees.filter(c => !c.special && !isClassified(c)) }
export function citizenChannel(s: GameState, a: { act: 'adopt' | 'comment' | 'hearing'; mkId?: string; libId?: string; billId?: string; committeeId?: string }) {
  const k = need(s); const c = s.career!
  if (isSittingMk(s)) throw new GameError('הערוצים האלה פתוחים רק למי שמחוץ לכנסת.', 'NOT_CITIZEN')
  spend(k, KN.citizen.cost)
  if (a.act === 'adopt') {
    const m = s.members.find(x => x.id === a.mkId && x.status === 'active'); const lib = BILL_LIBRARY.flatMap(x => x.bills).find(x => x.id === a.libId)
    if (!m || !lib) throw new GameError('בחרו ח"כ והצעת חוק.', 'BAD_ARGS')
    if ((k.trust[m.id] ?? 25) < KN.citizen.mkMinTrust) throw new GameError(`${m.fullName} עוד לא סומך/ת עליכם מספיק (נדרש אמון ${KN.citizen.mkMinTrust}).`, 'LOW_TRUST')
    if (!fits(s, m, lib.position)) throw new GameError(`${m.fullName} לא ימשיך/תמשיך עם הצעה שמנוגדת לקו של הסיעה.`, 'NO_FIT')
    const draft = { topic: lib.topic, title: lib.title, position: lib.position, cost: lib.cost }
    const b = proposeBill(s, { topic: lib.topic, title: lib.title, sponsorId: m.id, kind: 'private' }); const { stance, conflict } = previewBill(s, draft)
    Object.assign(b, { stance, cost: lib.cost, content: lib.content, conflict: conflict.score })
    k.trust[m.id] = clamp((k.trust[m.id] ?? 25) - KN.citizen.adoptTrustCost, 0, 100); c.recognition = round1(clamp(c.recognition + KN.citizen.adoptRecognition))
    b.history.push({ date: s.currentDate, text: `הוגשה ביוזמת ${m.fullName} לבקשת ${c.name}` }); logEvent(s, 'player', 'bill', `${m.fullName} אימצ/ה את היוזמה: ${lib.title}`)
  } else if (a.act === 'comment') {
    const b = commentable(s).find(x => x.id === a.billId); if (!b) throw new GameError('אין תזכיר פתוח להערות.', 'NO_DRAFT')
    ;(b.x ??= {}).commented = true; b.fieldBoost = round1(((b.fieldBoost ?? 0) + KN.citizen.commentBoost) * 100) / 100
    for (const key of Object.keys(b.stance) as (keyof typeof b.stance)[]) { const v = b.stance[key] as number; if (v) (b.stance as Record<string, number>)[key] = v > 0 ? Math.max(0, v - KN.citizen.commentModerate) : Math.min(0, v + KN.citizen.commentModerate) }
    c.recognition = round1(clamp(c.recognition + KN.citizen.commentRecognition)); c.reputation = round1(clamp(c.reputation + KN.citizen.commentReputation))
    b.history.push({ date: s.currentDate, text: `${c.name} הגיש/ה הערות ציבור לתזכיר` }); logEvent(s, 'player', 'bill', `הערות ציבור לתזכיר ${b.title}`)
  } else {
    const cm = openHearings(s).find(x => x.id === a.committeeId); if (!cm) throw new GameError('הדיון הזה אינו פתוח לציבור.', 'CLOSED')
    const log = k.citizen && k.citizen.month === k.month ? k.citizen : (k.citizen = { month: k.month, hearings: [] })
    if (log.hearings.includes(cm.id)) throw new GameError('כבר השתתפתם בדיון של הוועדה הזו החודש.', 'DONE')
    log.hearings.push(cm.id); c.recognition = round1(clamp(c.recognition + KN.citizen.hearingRecognition))
    if (cm.chairId) k.trust[cm.chairId] = clamp((k.trust[cm.chairId] ?? 25) + KN.citizen.hearingChairTrust, 0, 100)
    logEvent(s, 'player', 'bill', `השתתפות בדיון פתוח ב${cm.name}`)
  }
  markTask(s, 'law')
}

/* ───────── committee rules ───────── */
export const partyQuota = (s: GameState, partyId: string): number => { const p = s.parties.find(x => x.id === partyId); return p && p.seats > 0 ? Math.max(1, Math.round(KN.committee.size * p.seats / 120)) : 0 }
export const partySeatsUsed = (s: GameState, c: Committee, partyId: string): number => c.memberIds.filter(id => s.members.find(m => m.id === id)?.currentPartyId === partyId).length
export const isPermanentMember = (s: GameState, c: Committee) => !!s.career?.personId && c.memberIds.includes(s.career.personId)
export const hasSubstitute = (s: GameState, c: Committee) => (s.career61?.substitutes ?? []).some(x => x.committeeId === c.id && x.month === s.career61!.month)
/** Any sitting MK may attend and speak, except in a classified committee (permanent members only). */
export const canSpeak = (s: GameState, c: Committee) => isSittingMk(s) && (!isClassified(c) || isPermanentMember(s, c))
/** Voting: permanent members only, or the faction's temporary substitute for that month's vote. Ministers never sit permanently. */
export const canVote = (s: GameState, c: Committee) => isSittingMk(s) && ((isPermanentMember(s, c) && !barredFromCommittees(s)) || hasSubstitute(s, c))
export function committeeAct(s: GameState, a: { act: 'join' | 'swap' | 'substitute' | 'prepare' | 'oversight' | 'regulation'; committeeId: string; billId?: string; ministryId?: string; choice?: 'approve' | 'block' }) {
  const k = need(s); const c = s.career!; assertSittingMk(s); ensureCommittees(s)
  const cm = s.committees.find(x => x.id === a.committeeId); if (!cm) throw new GameError('הוועדה לא נמצאה.', 'NO_COMMITTEE')
  const me = c.personId!; const p = myParty(s)
  if ((a.act === 'join' || a.act === 'swap') && barredFromCommittees(s)) throw new GameError('שרים וסגני שרים מנועים מלכהן כחברי ועדה קבועים לפי תקנון הכנסת.', 'MINISTER_BARRED')
  if (a.act === 'join') {
    if (cm.memberIds.includes(me)) throw new GameError('כבר חברים בוועדה.', 'DONE'); if (!p) throw new GameError('אין סיעה.', 'NO_PARTY')
    if (partySeatsUsed(s, cm, p.id) >= partyQuota(s, p.id)) throw new GameError('אין מושב פנוי לסיעה בוועדה. אפשר לבקש החלפה או ממלא מקום להצבעה.', 'NO_SLOT')
    spend(k, KN.committee.join.cost); cm.memberIds.push(me); logEvent(s, 'player', 'bill', `הצטרפות לוועדה ${cm.name} דרך יו"ר הסיעה`)
  } else if (a.act === 'swap') {
    if (cm.memberIds.includes(me)) throw new GameError('כבר חברים בוועדה.', 'DONE'); if (!p) throw new GameError('אין סיעה.', 'NO_PARTY')
    if (c.influence < KN.committee.swap.minInfluence) throw new GameError(`החלפה דורשת השפעה ${KN.committee.swap.minInfluence} לפחות.`, 'LOW_INFLUENCE')
    const out = cm.memberIds.map(id => s.members.find(m => m.id === id)).filter((m): m is KnessetMember => !!m && m.currentPartyId === p.id && m.id !== cm.chairId).sort((x, y) => x.politicalInfluence - y.politicalInfluence)[0]
    if (!out) throw new GameError('אין חבר סיעה להחלפה בוועדה.', 'NO_SWAP')
    spend(k, KN.committee.swap.cost); cm.memberIds = cm.memberIds.filter(id => id !== out.id).concat(me); logEvent(s, 'player', 'bill', `${out.fullName} הוחלף/ה בוועדה ${cm.name} לבקשת ${c.name}`)
  } else if (a.act === 'substitute') {
    if (isPermanentMember(s, cm)) throw new GameError('אתם חברים קבועים בוועדה.', 'DONE'); if (isClassified(cm)) throw new GameError('דיון חסוי - לחברי ועדה קבועים בלבד.', 'CLASSIFIED')
    if (hasSubstitute(s, cm)) throw new GameError('כבר קיבלתם מקום ממלא מקום החודש.', 'DONE')
    spend(k, KN.committee.substitute.cost); (k.substitutes ??= []).push({ committeeId: cm.id, month: k.month }); k.substitutes = k.substitutes.filter(x => x.month === k.month)
    logEvent(s, 'player', 'bill', `ממלא/ת מקום סיעתי להצבעה ב${cm.name}`)
  } else {
    if (!canVote(s, cm)) throw new GameError('סמכות ועדה פתוחה רק לחברים קבועים (או לממלא מקום בהצבעה).', 'NO_RIGHT')
    if (a.act === 'prepare') {
      const b = s.bills.find(x => x.id === a.billId && x.stage === 'committee' && (x.committeeId === cm.id || x.author === 'player')); if (!b) throw new GameError('אין הצעה בוועדה לניסוח.', 'NO_BILL')
      spend(k, KN.committee.prepare.cost)
      if (b.author === 'player') { ensureCommitteeState(s, b); addRipe(s, b, KN.committee.prepare.ripe) } else b.fieldBoost = round1(((b.fieldBoost ?? 0) + KN.committee.prepare.boost) * 100) / 100
      b.history.push({ date: s.currentDate, text: `${c.name} ניסח/ה והסדיר/ה סעיפים בוועדה` }); logEvent(s, 'player', 'bill', `הכנת סעיפים להצעה ${b.title}`)
    } else if (a.act === 'oversight') {
      const mn = s.government.ministries.find(x => x.id === a.ministryId && x.active && x.ministerId); if (!mn) throw new GameError('בחרו משרד לפיקוח.', 'NO_MINISTRY')
      const mp = s.politicians.find(x => x.id === mn.ministerId); const mparty = s.parties.find(x => x.id === mp?.partyId); const O = KN.committee.oversight
      spend(k, O.cost); c.recognition = round1(clamp(c.recognition + O.recognition)); c.influence = round1(clamp(c.influence + O.influence))
      if (mparty) { mparty.satisfaction = round1(clamp(mparty.satisfaction + O.ministerPartySatisfaction)); if (p && !inCoalition(s, p.id)) c.reputation = round1(clamp(c.reputation + O.reputationOpp)) }
      logEvent(s, 'player', 'bill', `דיון פיקוח ב${cm.name}: זימון ${mp?.name ?? 'השר'} (${mn.name})`)
    } else {
      const mn = s.government.ministries.find(x => x.id === a.ministryId && x.active && x.ministerId); if (!mn || !a.choice) throw new GameError('בחרו משרד והחלטה.', 'BAD_ARGS')
      const mp = s.politicians.find(x => x.id === mn.ministerId); const mparty = s.parties.find(x => x.id === mp?.partyId); const R = KN.committee.regulation
      spend(k, R.cost)
      if (mparty) mparty.satisfaction = round1(clamp(mparty.satisfaction + (a.choice === 'approve' ? R.approveSatisfaction : R.blockSatisfaction)))
      c.influence = round1(clamp(c.influence + (a.choice === 'approve' ? R.approveInfluence : R.blockInfluence)))
      logEvent(s, 'player', 'bill', `${a.choice === 'approve' ? 'אישור' : 'חסימת'} תקנות והעברות תקציביות של ${mn.name} ב${cm.name}`)
    }
  }
  markTask(s, 'law')
}
export const monthlyReset = (s: GameState) => { const k = s.career61; if (!k) return; k.billsSubmittedThisMonth = 0; if (k.substitutes) k.substitutes = [] }
