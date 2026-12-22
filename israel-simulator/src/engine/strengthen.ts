import type { BillTopic, Committee, GameState, Ministry, Party } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/strengthen.json'
import { grudge, NM } from './nemesis'
import { addAgreement, appointMinister, createMinistry, dismissMinister, holdsAnyPost } from './government'
import { TEMPLATES, openBills, proposeBill, TOPIC_LABEL } from './parliament'
import { specialCommittees } from './special61'
import { SP } from './lobby'
import { isSafe } from './safety'
import { partyMembers } from './members'
import { uid } from '../utils/misc'
import { getPlayerCabinetRole } from './cabinet24'
import { inCoalition, isExternal, majorityInfo } from './coalition'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import NG_RAW from '../../config/negotiation.json'
export const NG = NG_RAW as unknown as { senior: { domains: string[]; extraBonus: number; pmPenalty: number; weight: number }; sectoral: { bonus: number; deficit: number; trust: number; pmPenalty: number; weight: number }; weights: Record<string, number>; partner: { base: number; perSeatEntitlement: number; perWeightPenalty: number; alignWeight: number; mkRankWeight: number; mkTrustWeight: number; mkBase: number; joinBonus: number; chance: { min: number; max: number }; counterMin: number; counterWeightCut: number }; mandateDays: number; minorityMinSeats: number; recs: { rounds: number; aiJoinPerRound: number; abstainDistance: number; rotationMaxScale: number; holderRounds: number } }
import { clamp } from '../utils/misc'

/** Phase 82: strengthening the coalition during the government's term — offer a party seats at the cabinet table. */
export const ST = cfgRaw as unknown as {
  base: number; alignWeight: number; portfolioBonus: number; maxPortfolios: number; minorityBonus: number; reassignPenalty: number; displacedSatisfactionPenalty: number
  newMinistry: { bonus: number; deficit: number; trust: number; nameMax: number; pmPenalty: number; presets: string[] }; deputy: { bonus: number; max: number; pmPenalty: number }; ministerialDeputy: { bonus: number; trust: number; friction: number; pmPenalty: number }
  committee: { bonus: number; nameMax: number; memberCount: number; pmPenalty: number; presets: string[] }; flagship: { bonus: number; pmPenalty: number; templates: number; alignWeight: number }
  chance: { min: number; max: number }; pm: { base: number; majorityBonus: number; perPmPortfolioPenalty: number; perPortfolioPenalty: number }; levels: { min: number; label: string }[]
}
const level = (p: number) => ST.levels.reduce((l, x) => (p >= x.min ? x.label : l), ST.levels[0].label)
const pmOf = (s: GameState) => s.politicians.find(p => p.id === s.government.primeMinisterId)

/** who may open the talks: the PM, a minister, or the chair of a coalition party (final say stays with the PM). Architect mode edits the coalition directly instead. */
export function canNegotiate(s: GameState): { ok: boolean; isPM: boolean } {
  if (!s.career61 || !s.career || s.architect?.active) return { ok: false, isPM: false }
  const role = getPlayerCabinetRole(s); const mine = s.parties.find(p => p.leaderId === s.career!.personId)
  return { ok: role.isPM || role.ministries.length > 0 || (!!mine && inCoalition(s, mine.id)), isPM: role.isPM }
}
export const strengthenTargets = (s: GameState): Party[] => {
  const pmParty = pmOf(s)?.partyId
  return s.parties.filter(p => p.seats > 0 && p.kind !== 'faction' && !inCoalition(s, p.id) && p.id !== pmParty).sort((a, b) => b.seats - a.seats)
}
/** cabinet seats that can be offered: vacant ones, or held by someone other than the PM (those are reassigned) */
export function offerablePortfolios(s: GameState): (Ministry & { holder: string | null; holderParty: string | null })[] {
  const pm = s.government.primeMinisterId
  return s.government.ministries.filter(m => m.active && m.ministerId !== pm).map(m => { const h = s.politicians.find(p => p.id === m.ministerId); return { ...m, holder: h?.name ?? null, holderParty: h?.partyId ?? null } })
}
/** A coalition deal: cabinet seats, a new portfolio, deputies (plain / with ministerial status), a new Knesset committee, a flagship bill. */
export interface StrengthenOffer { ministryIds: string[]; newMinistry?: string; deputies?: { ministryId: string; ministerial: boolean }[]; committee?: string; sectoral?: boolean; flagship?: { billId?: string; topic?: BillTopic; template?: number } }
const norm = (o: StrengthenOffer | string[]): StrengthenOffer => { const x = Array.isArray(o) ? { ministryIds: o } : o; return { ...x, ministryIds: [...new Set(x.ministryIds)].slice(0, ST.maxPortfolios), newMinistry: x.newMinistry?.trim() || undefined, committee: x.committee?.trim() || undefined, sectoral: !!x.sectoral || undefined, deputies: (x.deputies ?? []).filter((d, i, a) => a.findIndex(y => y.ministryId === d.ministryId) === i).slice(0, ST.deputy.max) } }
const alignOf = (st: Partial<Record<string, number>>, party: Party) => Object.entries(st).reduce((a, [k, v]) => a + (v ?? 0) * ((party.positions as unknown as Record<string, number>)[k] ?? 0), 0)
/** flagship options: the party's own open bills first, then the templates that best match its positions (deterministic) */
export function flagshipOptions(s: GameState, partyId: string) {
  const party = s.parties.find(p => p.id === partyId); if (!party) return { bills: [], templates: [] }
  const bills = openBills(s).filter(b => b.sponsorPartyId === partyId || (b.sponsorPartyId !== null && alignOf(b.stance as Record<string, number>, party) > 0)).slice(0, 3).map(b => ({ billId: b.id, title: b.title }))
  const byTopic = new Map<string, number>(); const all = TEMPLATES.map(t => { const i = byTopic.get(t.topic) ?? 0; byTopic.set(t.topic, i + 1); return { t, local: i } })
  const templates = all.map(x => ({ topic: x.t.topic as BillTopic, template: x.local, title: x.t.title, score: alignOf(x.t.stance as Record<string, number>, party) })).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'he')).slice(0, ST.flagship.templates)
  return { bills, templates }
}
export const canNewCommittee = (s: GameState) => specialCommittees(s).length < SP.committee.maxSpecial
export function strengthenChance(s: GameState, partyId: string, offerIn: StrengthenOffer | string[]) {
  const offer = norm(offerIn); const ministryIds = offer.ministryIds
  const tg = s.parties.find(p => p.id === partyId); if (!tg) throw new GameError('המפלגה לא נמצאה.', 'BAD_TARGET')
  const ids = [...new Set(ministryIds)].slice(0, ST.maxPortfolios); const offerable = offerablePortfolios(s); const picked = ids.map(id => offerable.find(m => m.id === id)).filter(Boolean) as ReturnType<typeof offerablePortfolios>
  const lead = s.parties.find(p => p.id === pmOf(s)?.partyId)
  const diff = lead ? Math.abs(lead.positions.religion - tg.positions.religion) + Math.abs(lead.positions.security - tg.positions.security) : 100
  const f: { label: string; d: number }[] = [{ label: 'סיכוי בסיס', d: ST.base }, { label: 'קרבה אידיאולוגית', d: (0.5 - diff / 400) * ST.alignWeight * 2 }]
  if (picked.length) f.push({ label: `תיקים שהוצעו (${picked.length})`, d: picked.length * ST.portfolioBonus })
  const tradeoffs: { label: string; tone: 'ok' | 'warn' | 'bad' }[] = []
  const senior = picked.filter(m => m.domainId && NG.senior.domains.includes(m.domainId)).length
  if (senior) { f.push({ label: `תיקים בכירים (${senior})`, d: senior * NG.senior.extraBonus }); tradeoffs.push({ label: `תיק בכיר (${senior}) · רה"מ פחות מוכן/ה לוותר`, tone: 'warn' }) }
  const re = picked.filter(m => m.ministerId).length; if (re) f.push({ label: `תיקים שמועברים מהמחזיק/ה (${re})`, d: -re * ST.reassignPenalty })
  let pmExtra = senior * NG.senior.pmPenalty
  if (offer.sectoral) { f.push({ label: 'תקציב מגזרי', d: NG.sectoral.bonus }); pmExtra += NG.sectoral.pmPenalty; tradeoffs.push({ label: `תקציב מגזרי · גירעון +${NG.sectoral.deficit} · אמון −${NG.sectoral.trust}`, tone: 'warn' }) }
  if (offer.newMinistry) { f.push({ label: 'תיק חדש בממשלה', d: ST.newMinistry.bonus }); pmExtra += ST.newMinistry.pmPenalty; tradeoffs.push({ label: `ניפוח הממשלה · אמון −${ST.newMinistry.trust} · גירעון +${ST.newMinistry.deficit}`, tone: 'bad' }) }
  const dep = (offer.deputies ?? []).filter(d => offerable.some(m => m.id === d.ministryId) || s.government.ministries.some(m => m.id === d.ministryId && m.active))
  const plain = dep.filter(d => !d.ministerial).length, mind = dep.filter(d => d.ministerial).length
  if (plain) { f.push({ label: `סגני שרים (${plain})`, d: plain * ST.deputy.bonus }); pmExtra += plain * ST.deputy.pmPenalty; tradeoffs.push({ label: 'סגן שר · חיכוך קואליציוני מזערי', tone: 'ok' }) }
  if (mind) { f.push({ label: `סגן שר במעמד שר (${mind})`, d: mind * ST.ministerialDeputy.bonus }); pmExtra += mind * ST.ministerialDeputy.pmPenalty; tradeoffs.push({ label: `מעמד שר · אמון −${ST.ministerialDeputy.trust} · מתח קואליציוני`, tone: 'warn' }) }
  if (offer.committee) { f.push({ label: 'ועדה חדשה בכנסת', d: ST.committee.bonus }); pmExtra += ST.committee.pmPenalty; tradeoffs.push({ label: 'ועדה בראשות המפלגה · ללא אובדן תיק', tone: 'ok' }) }
  if (offer.flagship) { f.push({ label: 'התחייבות לחוק דגל', d: ST.flagship.bonus }); pmExtra += ST.flagship.pmPenalty; tradeoffs.push({ label: 'התחייבות קואליציונית · הפרה תפגע בנאמנות', tone: 'warn' }) }
  if (re) tradeoffs.push({ label: `העברת תיקים ממחזיקים (${re}) · שביעות רצון −${ST.displacedSatisfactionPenalty}`, tone: 'warn' })
  const before = majorityInfo(s); if (!before.hasMajority) f.push({ label: 'קואליציית מיעוט זקוקה לשותפים', d: ST.minorityBonus })
  const p = clamp(f.reduce((a, x) => a + x.d, 0), ST.chance.min, ST.chance.max)
  const after = before.paper + tg.seats; const gate = ST.pm
  const pmP = clamp(gate.base + (!before.hasMajority && after >= 61 ? gate.majorityBonus : 0) - picked.filter(m => m.holderParty === lead?.id).length * gate.perPmPortfolioPenalty - picked.length * gate.perPortfolioPenalty - pmExtra, ST.chance.min, ST.chance.max)
  return { p, label: level(p), tradeoffs, factors: f, offer, seats: tg.seats, paperAfter: after, majorityAfter: after >= 61, pmApproval: pmP, pmLabel: level(pmP), picked }
}
/** the non-cabinet parts of a deal (new ministry, deputies, a new committee, a flagship bill, a sectoral budget) – shared by mid-term talks, government formation and partner requests */
export function applyDealExtras(s: GameState, tg: Party, o: StrengthenOffer, changes: string[], used: Set<string> = new Set(), forcedCand?: string) {
  const g = s.government; const k = s.career61
  const cands = () => s.politicians.filter(x => x.partyId === tg.id && !holdsAnyPost(s, x.id) && !used.has(x.id)).sort((a, b) => (forcedCand ? (a.id === forcedCand ? -1 : 0) - (b.id === forcedCand ? -1 : 0) : 0) || b.influence - a.influence || a.id.localeCompare(b.id))
  if (o.newMinistry) {
    const nm = createMinistry(s, o.newMinistry); const cand = cands()[0]
    if (cand) { try { appointMinister(s, nm.id, cand.id); used.add(cand.id) } catch { /* stays vacant */ } }
    s.economy.deficit = Math.round((s.economy.deficit + ST.newMinistry.deficit) * 100) / 100; s.indicators.publicTrust = clamp(s.indicators.publicTrust - ST.newMinistry.trust)
    addAgreement(s, { category: 'authority', text: `${tg.shortName}: ${nm.name} (משרד חדש)`, partyId: tg.id }).fulfilled = true; changes.push(`משרד חדש: ${nm.name}`)
  }
  for (const d of o.deputies ?? []) {
    const mi = g.ministries.find(m => m.id === d.ministryId && m.active); const cand = cands()[0]; if (!mi || !cand) continue
    mi.deputyIds.push(cand.id); used.add(cand.id)
    if (d.ministerial) {
      mi.ministerialDeputyIds = [...(mi.ministerialDeputyIds ?? []), cand.id]; s.indicators.publicTrust = clamp(s.indicators.publicTrust - ST.ministerialDeputy.trust)
      for (const q of s.parties) if (g.coalitionPartyIds.includes(q.id) && q.id !== tg.id) q.satisfaction = clamp(q.satisfaction - ST.ministerialDeputy.friction)
    }
    cand.history.push({ date: s.currentDate, text: `מונה/תה ${d.ministerial ? 'לסגן/ית שר במעמד שר' : 'לסגן/ית שר'} ב${mi.name}` })
    addAgreement(s, { category: 'authority', text: `${tg.shortName}: ${d.ministerial ? 'סגן שר במעמד שר' : 'סגן שר'} ב${mi.name}`, partyId: tg.id }).fulfilled = true; changes.push(`${d.ministerial ? 'סגן שר במעמד שר' : 'סגן שר'} ב${mi.name}: ${cand.name}`)
  }
  if (o.committee) {
    const mem = partyMembers(s, tg.id).sort((a, b) => b.politicalInfluence - a.politicalInfluence || a.id.localeCompare(b.id)); const chair = mem[0]
    const others = s.members.filter(m => m.status === 'active' && m.id !== chair?.id).sort((a, b) => (a.currentPartyId === tg.id ? -1 : 0) - (b.currentPartyId === tg.id ? -1 : 0) || a.id.localeCompare(b.id)).slice(0, ST.committee.memberCount - 1).map(m => m.id)
    const cm: Committee = { id: uid('cm'), name: o.committee, topic: null, chairId: chair?.id ?? null, memberIds: chair ? [chair.id, ...others] : others, special: { focus: 'oversight', month: k?.month ?? 0, via: 'coalition' } }
    s.committees.push(cm); addAgreement(s, { category: 'authority', text: `${tg.shortName}: הקמת ${cm.name}`, partyId: tg.id }).fulfilled = true; changes.push(`ועדה חדשה: ${cm.name}`)
  }
  if (o.flagship) {
    let bill = o.flagship.billId ? s.bills.find(b => b.id === o.flagship!.billId) : undefined
    if (!bill && o.flagship.topic) { const lead = s.politicians.find(x => x.id === tg.leaderId) ?? cands()[0]; bill = proposeBill(s, { topic: o.flagship.topic, sponsorId: lead?.id ?? null, kind: 'private', template: o.flagship.template ?? 0 }) }
    if (bill) { bill.x = { ...(bill.x ?? {}), deal: { partyId: tg.id } }; addAgreement(s, { category: 'legislation', text: `${tg.shortName}: קידום ${bill.title}`, partyId: tg.id, tag: `flagship-${bill.id}` }); changes.push(`חוק דגל: ${bill.title}`) }
  }
  if (o.sectoral) {
    s.economy.deficit = Math.round((s.economy.deficit + NG.sectoral.deficit) * 100) / 100; s.indicators.publicTrust = clamp(s.indicators.publicTrust - NG.sectoral.trust)
    addAgreement(s, { category: 'promise', text: `${tg.shortName}: תקציב מגזרי`, partyId: tg.id, tag: 'sectoral' }); changes.push('תקציב מגזרי')
  }
}
/** Seated: the offer is made, the PM gate is rolled (unless the player is the PM), then the party rolls. On success it joins and the offered seats pass to its senior members. */
export function strengthenCoalition(s: GameState, partyId: string, offerIn: StrengthenOffer | string[]) {
  const who = canNegotiate(s); if (!who.ok) throw new GameError('משא ומתן קואליציוני פתוח לראש הממשלה, לשר או ליו"ר מפלגה בקואליציה.', 'NO_ACCESS')
  const k = s.career61!; if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש.', 'NO_ACTIONS')
  if (!strengthenTargets(s).some(p => p.id === partyId)) throw new GameError('המפלגה אינה זמינה למשא ומתן.', 'BAD_TARGET')
  const o = norm(offerIn)
  if (o.newMinistry) { if (o.newMinistry.length < 3 || o.newMinistry.length > ST.newMinistry.nameMax || !isSafe(o.newMinistry, s)) throw new GameError('שם המשרד אינו תקין.', 'BAD_NAME'); if (s.government.ministries.some(m => m.active && m.name === o.newMinistry)) throw new GameError('כבר קיים משרד בשם הזה.', 'DUP') }
  if (o.committee) { if (o.committee.length < 3 || o.committee.length > ST.committee.nameMax || !isSafe(o.committee, s)) throw new GameError('שם הוועדה אינו תקין.', 'BAD_NAME'); if (s.committees.some(x => x.name === o.committee)) throw new GameError('כבר יש ועדה בשם הזה.', 'DUP'); if (!canNewCommittee(s)) throw new GameError('הגעתם למספר הוועדות המיוחדות המרבי.', 'FULL') }
  const tg = s.parties.find(p => p.id === partyId)!; const c = strengthenChance(s, partyId, o); const rng = new Rng(s)
  k.actionsLeft -= 1
  if (!who.isPM && rng.next() >= c.pmApproval) { logEvent(s, 'player', 'coalition', `משא ומתן עם ${tg.shortName}: ראש הממשלה לא אישר`); return { joined: false, text: 'ראש הממשלה לא אישר את ההצעה. הפעולה נוצלה.' } }
  if (rng.next() >= c.p) { remember(s, tg.leaderId, { kind: 'denied', text: 'הצעה לחיזוק הקואליציה נדחתה', weight: 0.3 }); tg.reasonLog.unshift({ date: s.currentDate, text: 'דחתה הצעה להצטרף לקואליציה' }); logEvent(s, 'player', 'coalition', `${tg.shortName} דחתה הצעה להצטרף לקואליציה`); return { joined: false, text: `${tg.shortName} דחתה את ההצעה.` } }
  const g = s.government; g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== tg.id); if (!g.coalitionPartyIds.includes(tg.id)) g.coalitionPartyIds.push(tg.id); tg.status = 'supportive'
  const changes: string[] = []; const used = new Set<string>()
  const cands = () => s.politicians.filter(x => x.partyId === tg.id && !holdsAnyPost(s, x.id) && !used.has(x.id)).sort((a, b) => b.influence - a.influence || a.id.localeCompare(b.id))
  for (const mi of c.picked) {
    const cand = cands()[0]; if (!cand) continue; const prevParty = s.parties.find(p => p.id === mi.holderParty)
    try {
      if (mi.ministerId) { grudge(s, mi.ministerId, 'dismissed', `פיטרת אותי מתפקיד שר ${mi.name}`, NM.grudges.dismissed); dismissMinister(s, mi.id) }
      appointMinister(s, mi.id, cand.id); used.add(cand.id); changes.push(`${mi.name}: ${cand.name}`)
      addAgreement(s, { category: 'authority', text: `${tg.shortName}: ${mi.name}`, partyId: tg.id }).fulfilled = true
      if (prevParty && prevParty.id !== tg.id) prevParty.satisfaction = clamp(prevParty.satisfaction - ST.displacedSatisfactionPenalty)
    } catch { /* ineligible: seat stays as it was */ }
  }
  applyDealExtras(s, tg, o, changes, used)
  remember(s, tg.leaderId, { kind: 'promoted', text: 'הצטרפה לקואליציה', weight: 0.5 })
  tg.reasonLog.unshift({ date: s.currentDate, text: 'הצטרפה לקואליציה' }); void isExternal; void TOPIC_LABEL
  logEvent(s, 'player', 'coalition', `${tg.shortName} הצטרפה לקואליציה (${changes.join(', ') || 'ללא תמורות'}). קואליציה: ${majorityInfo(s).paper} מנדטים`)
  return { joined: true, text: `${tg.shortName} הצטרפה לקואליציה${changes.length ? `: ${changes.join(' · ')}` : ''}.` }
}

/** name/uniqueness checks for the free-text parts of a deal (shared with formation) */
export function checkDealNames(s: GameState, o: StrengthenOffer) {
  if (o.newMinistry) { if (o.newMinistry.length < 3 || o.newMinistry.length > ST.newMinistry.nameMax || !isSafe(o.newMinistry, s)) throw new GameError('שם המשרד אינו תקין.', 'BAD_NAME'); if (s.government.ministries.some(m => m.active && m.name === o.newMinistry)) throw new GameError('כבר יש משרד בשם הזה.', 'BAD_NAME') }
  if (o.committee) { if (o.committee.length < 3 || o.committee.length > ST.committee.nameMax || !isSafe(o.committee, s)) throw new GameError('שם הוועדה אינו תקין.', 'BAD_NAME'); if (s.committees.some(x => x.name === o.committee)) throw new GameError('כבר יש ועדה בשם הזה.', 'BAD_NAME') }
}
