import type { GameState, Ministry, Party } from '../types'
import { GameError } from '../types'
import { NG, ST, applyDealExtras, checkDealNames, offerablePortfolios, type StrengthenOffer } from './strengthen'
import { dismissMinister, appointMinister, holdsAnyPost } from './government'
import { inCoalition, majorityInfo } from './coalition'
import { getPlayerCabinetRole } from './cabinet24'
import { P67 } from './phase67'
import { grudge, NM } from './nemesis'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp } from '../utils/misc'

/** PHASE 99 – "משא ומתן קואליציוני", Mode B: the player (a partner party leader or an MK) asks the PM for a portfolio / deputy post / committee / flagship bill. */
export type Demand = StrengthenOffer
export const isSenior = (m: Pick<Ministry, 'domainId'>) => !!m.domainId && NG.senior.domains.includes(m.domainId)
const pmOf = (s: GameState) => s.politicians.find(p => p.id === s.government.primeMinisterId)
export type PartnerRole = { kind: 'leader' | 'mk' | 'blocked'; party?: Party; inCo: boolean; reason?: string }
export function partnerRole(s: GameState): PartnerRole {
  const c = s.career; if (!s.career61 || !c || s.architect?.active) return { kind: 'blocked', inCo: false, reason: 'משא ומתן זמין רק בקריירה, מחוץ למצב ארכיטקט.' }
  const r = getPlayerCabinetRole(s); if (r.isPM) return { kind: 'blocked', inCo: true, reason: 'אתם ראש הממשלה: מנהלים את המשא ומתן מצד הממשלה.' }
  const mine = s.parties.find(p => p.leaderId === c.personId); const mem = s.members.find(m => m.id === c.personId && m.status === 'active')
  const party = mine ?? s.parties.find(p => p.id === (mem?.currentPartyId ?? c.partyId))
  if (!party) return { kind: 'blocked', inCo: false, reason: 'אין מפלגה.' }
  const inCo = inCoalition(s, party.id)
  if (mine) return { kind: 'leader', party, inCo }
  if (!inCo) return { kind: 'blocked', party, inCo, reason: 'המפלגה שלכם באופוזיציה. רק יו"ר המפלגה יכול לנהל משא ומתן להצטרפות לממשלה.' }
  return { kind: 'mk', party, inCo }
}
/** how heavy the ask is: senior ministries weigh double */
export function demandWeight(s: GameState, d: Demand): number {
  const W = NG.weights; let w = 0
  for (const id of d.ministryIds) { const m = s.government.ministries.find(x => x.id === id); w += W.ministry * (m && isSenior(m) ? NG.senior.weight : 1) }
  if (d.newMinistry) w += W.newMinistry
  for (const x of d.deputies ?? []) w += x.ministerial ? W.ministerialDeputy : W.deputy
  if (d.committee) w += W.committee; if (d.flagship) w += W.flagship; if (d.sectoral) w += NG.sectoral.weight
  return Math.round(w * 100) / 100
}
const trustWithPm = (s: GameState): number => { const pm = pmOf(s); const me = s.career?.personId; const v = pm && me ? (pm.relationships[me] ?? 0) : 0; return clamp((v + 100) / 200, 0, 1) }
const rankOf = (s: GameState): number => clamp((s.career61?.camp?.power ?? P67.camp.start) / P67.camp.ministerPower, 0, 1.2)
export function partnerChance(s: GameState, d: Demand): { p: number; label: string; factors: { label: string; d: number }[]; weight: number; kind: PartnerRole['kind'] } {
  const role = partnerRole(s); const w = demandWeight(s, d); const P = NG.partner; const f: { label: string; d: number }[] = []
  const pm = pmOf(s); const lead = s.parties.find(p => p.id === pm?.partyId)
  if (role.kind === 'leader' && role.party) {
    const diff = lead ? Math.abs(lead.positions.religion - role.party.positions.religion) + Math.abs(lead.positions.security - role.party.positions.security) : 100
    f.push({ label: 'סיכוי בסיס', d: P.base }, { label: `כוח המפלגה (${role.party.seats} מנדטים)`, d: role.party.seats * P.perSeatEntitlement }, { label: 'קרבה אידיאולוגית לרה"מ', d: (0.5 - diff / 400) * P.alignWeight * 2 })
    if (!majorityInfo(s).hasMajority) f.push({ label: 'ממשלת מיעוט זקוקה לשותפים', d: ST.minorityBonus })
    if (!role.inCo) f.push({ label: 'הצטרפות חדשה לקואליציה', d: P.joinBonus })
  } else if (role.kind === 'mk') {
    f.push({ label: 'סיכוי בסיס', d: P.mkBase }, { label: 'דרג פנימי במפלגה (כוח מחנה)', d: rankOf(s) * P.mkRankWeight }, { label: 'אמון רה"מ בכם', d: trustWithPm(s) * P.mkTrustWeight })
  }
  f.push({ label: `משקל הדרישות (${w})`, d: -w * P.perWeightPenalty })
  const p = role.kind === 'blocked' ? 0 : clamp(f.reduce((a, x) => a + x.d, 0), P.chance.min, P.chance.max)
  const label = ST.levels.reduce((l, x) => (p >= x.min ? x.label : l), ST.levels[0].label)
  return { p, label, factors: f, weight: w, kind: role.kind }
}
/** ministries the player may ask for (not the PM's own) */
export const askablePortfolios = (s: GameState) => offerablePortfolios(s).filter(m => !m.holderParty || m.holderParty !== undefined)
const isPortfolioAsk = (d: Demand) => d.ministryIds.length > 0 || !!d.newMinistry || (d.deputies ?? []).length > 0

/** apply a granted package: the player's party joins, the player takes the first post, the rest goes to the party's senior members */
function grant(s: GameState, role: PartnerRole, d: Demand): { ok: boolean; changes: string[] } {
  const party = role.party!; const me = s.career!.personId!; const g = s.government; const changes: string[] = []
  const meP = s.politicians.find(p => p.id === me); const used = new Set<string>()
  if (!g.coalitionPartyIds.includes(party.id)) { g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== party.id); g.coalitionPartyIds.push(party.id); party.status = 'supportive'; changes.push(`${party.shortName} הצטרפה לקואליציה`) }
  const others = () => s.politicians.filter(x => x.partyId === party.id && !holdsAnyPost(s, x.id) && !used.has(x.id) && x.id !== me).sort((a, b) => b.influence - a.influence || a.id.localeCompare(b.id))
  for (const id of d.ministryIds) {
    const mi = g.ministries.find(x => x.id === id && x.active); if (!mi) continue
    const who = !holdsAnyPost(s, me) && !used.has(me) ? me : others()[0]?.id; if (!who) continue
    try { if (mi.ministerId) { grudge(s, mi.ministerId, 'dismissed', `פיטרת אותי מתפקיד שר ${mi.name}`, NM.grudges.dismissed); dismissMinister(s, mi.id) }; appointMinister(s, mi.id, who); used.add(who); changes.push(`${mi.name}: ${s.politicians.find(p => p.id === who)?.name ?? ''}`) } catch { /* ineligible */ }
  }
  const extras: Demand = { ...d, ministryIds: [] }
  applyDealExtras(s, party, extras, changes, used, meP && !holdsAnyPost(s, me) ? me : undefined)
  if (changes.length) remember(s, pmOf(s)?.id ?? null, { kind: 'supported', text: 'הסכם קואליציוני עם השחקן', weight: 0.4 })
  return { ok: getPlayerCabinetRole(s).ministries.length > 0 || s.government.ministries.some(m => m.deputyIds.includes(me)), changes }
}
export type PartnerResult = { status: 'accepted' | 'counter' | 'rejected'; text: string; counter?: Demand }
/** the PM's counter-offer: drop the heaviest asks until the package is lighter; a refused ministry becomes a deputy post in it */
export function counterOf(s: GameState, d: Demand): Demand {
  const target = demandWeight(s, d) * NG.partner.counterWeightCut; const c: Demand = { ...d, ministryIds: [...d.ministryIds], deputies: [...(d.deputies ?? [])] }
  const heavy = () => demandWeight(s, c) > target
  if (c.sectoral && heavy()) c.sectoral = undefined
  if (c.flagship && heavy()) c.flagship = undefined
  if (c.committee && heavy()) c.committee = undefined
  if (c.newMinistry && heavy()) c.newMinistry = undefined
  while (c.ministryIds.length && heavy()) { const id = [...c.ministryIds].sort((a, b) => Number(isSenior(s.government.ministries.find(m => m.id === b)!)) - Number(isSenior(s.government.ministries.find(m => m.id === a)!)))[0]; c.ministryIds = c.ministryIds.filter(x => x !== id); if (!c.deputies!.some(x => x.ministryId === id)) c.deputies!.push({ ministryId: id, ministerial: true }) }
  c.deputies = c.deputies!.slice(0, ST.deputy.max)
  return c
}
export const describeDemand = (s: GameState, d: Demand): string => {
  const nm = (id: string) => s.government.ministries.find(m => m.id === id)?.name ?? id; const parts: string[] = []
  if (d.ministryIds.length) parts.push(d.ministryIds.map(nm).join(' ו')); if (d.newMinistry) parts.push(`תיק חדש: ${d.newMinistry}`)
  for (const x of d.deputies ?? []) parts.push(`${x.ministerial ? 'סגן שר במעמד שר' : 'סגן שר'} ב${nm(x.ministryId)}`)
  if (d.committee) parts.push(`ועדה: ${d.committee}`); if (d.flagship) parts.push('חוק דגל'); if (d.sectoral) parts.push('תקציב מגזרי')
  return parts.join(', ') || 'ללא תמורות'
}
function remember2(s: GameState, r: PartnerResult): PartnerResult { const k = s.career61!; (k.neg ??= {}).last = { status: r.status, text: r.text, month: k.month }; return r }
export const partnerRequest = (s: GameState, d: Demand): PartnerResult => remember2(s, partnerRequest0(s, d))
/** while another leader holds the mandate the talks are paid from the formation round's actions, not the month's */
const holderStage = (s: GameState) => { const e = s.career61?.election; return e?.recs?.stage === 'holder' && s.phase === 'formation' ? e : undefined }
const actionsLeftNow = (s: GameState) => holderStage(s)?.actionsLeft ?? s.career61!.actionsLeft
const spendAction = (s: GameState) => { const e = holderStage(s); if (e) e.actionsLeft -= 1; else s.career61!.actionsLeft -= 1 }
function partnerRequest0(s: GameState, d: Demand): PartnerResult {
  const role = partnerRole(s); if (role.kind === 'blocked') throw new GameError(role.reason ?? 'אי אפשר לנהל משא ומתן.', 'NO_ACCESS')
  const k = s.career61!; if (actionsLeftNow(s) <= 0) throw new GameError(holderStage(s) ? 'נגמרו הפעולות בסבב. סיימו את הסבב כדי להמשיך.' : 'נגמרו הפעולות החודש.', 'NO_ACTIONS')
  if (!isPortfolioAsk(d)) throw new GameError('בחרו לפחות תיק, תיק חדש או סגן שר.', 'EMPTY')
  if (role.kind === 'mk' && (d.ministryIds.length + (d.newMinistry ? 1 : 0)) > 1) throw new GameError('ח"כ מן השורה יכול לבקש תיק אחד.', 'TOO_MUCH')
  checkDealNames(s, d); const ids = d.ministryIds; if (ids.some(id => !s.government.ministries.some(m => m.id === id && m.active && m.ministerId !== s.government.primeMinisterId))) throw new GameError('תיק לא זמין.', 'BAD_TARGET')
  const c = partnerChance(s, d); const rng = new Rng(s); spendAction(s); const neg = (k.neg ??= {}); delete neg.counter
  if (rng.next() < c.p) { const r = grant(s, role, d); if (r.ok) { logEvent(s, 'player', 'coalition', `רה"מ הסכים: ${r.changes.join(' · ')}`); return { status: 'accepted', text: `רה"מ הסכים לדרישות. ${r.changes.join(' · ')}.` } } }
  else if (c.p >= NG.partner.counterMin) {
    const cd = counterOf(s, d); if (isPortfolioAsk(cd)) { neg.counter = { demand: cd, text: `רה"מ מוכן להציע: ${describeDemand(s, cd)}.`, month: k.month }
      logEvent(s, 'player', 'coalition', `רה"מ הציע הצעה נגדית: ${describeDemand(s, cd)}`); return { status: 'counter', text: neg.counter.text, counter: cd } }
  }
  const need = role.kind === 'mk' ? 'חזקו את מעמדכם במפלגה (כוח מחנה) והשיגו אמון אצל רה"מ' : 'הגדילו את כוח המפלגה או הקטינו את הדרישות'
  logEvent(s, 'player', 'coalition', 'רה"מ דחה את דרישות המשא ומתן'); return { status: 'rejected', text: `רה"מ דחה: הדרישות כבדות מדי ביחס לכוחכם. ${need}.` }
}
export const partnerAccept = (s: GameState): PartnerResult => remember2(s, partnerAccept0(s))
function partnerAccept0(s: GameState): PartnerResult {
  const role = partnerRole(s); const k = s.career61; const cd = k?.neg?.counter; if (role.kind === 'blocked' || !k || !cd) throw new GameError('אין הצעה נגדית פתוחה.', 'NO_COUNTER')
  const r = grant(s, role, cd.demand); delete k.neg!.counter
  if (!r.ok) throw new GameError('לא ניתן היה למנות אתכם לתפקיד.', 'INELIGIBLE')
  logEvent(s, 'player', 'coalition', `קיבלתם את ההצעה הנגדית: ${r.changes.join(' · ')}`); return { status: 'accepted', text: `ההסכם נחתם. ${r.changes.join(' · ')}.` }
}
export const partnerWalk = (s: GameState): string => { const t = partnerWalk0(s); remember2(s, { status: 'rejected', text: t }); return t }
function partnerWalk0(s: GameState): string {
  const k = s.career61; if (!k?.neg?.counter) throw new GameError('אין הצעה נגדית פתוחה.', 'NO_COUNTER'); delete k.neg.counter
  const role = partnerRole(s); const txt = role.kind === 'leader' && !role.inCo ? 'דחיתם את ההצעה והמפלגה נשארת באופוזיציה.' : 'דחיתם את ההצעה הנגדית.'
  logEvent(s, 'player', 'coalition', txt); return txt
}
/** an AI party got the mandate after an election/collapse: the player is told and may negotiate (Mode B) */
export function noteAiMandate(s: GameState, partyId: string, reason: string) {
  const k = s.career61; if (!k) return; const p = s.parties.find(x => x.id === partyId); if (!p) return
  const neg = (k.neg ??= {}); neg.mandate = { partyId, date: s.currentDate, days: NG.mandateDays, reason }
  s.news.unshift({ id: `news-mandate-${s.currentDate}-${partyId}`, date: s.currentDate, headline: `הנשיא הטיל את המנדט להרכבת ממשלה על ${p.hebrewName}`, summary: `${reason}. אפשר לפתוח משא ומתן קואליציוני ולבקש תיק.`, category: 'politics', severity: 'moderate', partyIds: [partyId], outlet: 'הכנסת (בדיוני)' } as GameState['news'][number])
  logEvent(s, 'system', 'formation', `הטלת המנדט על ${p.hebrewName}`)
}
