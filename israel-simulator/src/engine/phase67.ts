import { governanceOf, R2 } from './realism2'
import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/phase67.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'
import { trustOf } from './career61'
import { W1219 } from '../data/world1219'
import { BASE_CONTACTS, contactsOf, contactById, replaceContactWithFictionalSuccessor, contactsMonth, type Contact } from './contactsRoster'
export type { Contact }
import c61Raw from '../../config/contacts61.json'
import { ensureNation } from './nation'
import { allyMonth, trustMult } from './allies'
import { movementMonth } from './movement'
import { recruitContactToParty } from './recruit'
import { leaderParty } from './partylist'

/** Phase 67: intra-party camp, external contacts CRM, simmering storylines, promise delegation. Fictional figures only. */
export const C61 = c61Raw as unknown as { recruit: { trust: number; capital: number; support: number; ally: number; recommendLow: number; recommendHigh: number; noCats: string[]; fx: Record<string, number> }; histMax: number }
export interface BrewTpl { id: string; title: string; blurb: string; kind: 'crisis' | 'chance'; act: string; erupt: Record<string, number>; defuse: Record<string, number> }
export const P67 = cfgRaw as unknown as {
  camp: { start: number; rallyCostFunds: number; rallyGain: [number, number]; rallyTrust: number; rallyMks: number; decayPerMonth: number; floor: number; alignTrust: number; ministerPower: number; ultimatumAligned: number; ultimatumPower: number; ultimatumPowerLoss: number; ultimatumFailLoss: number; ultimatumInfluence: number; listStep: [number, number]; listNeed: number; listBonusPerMonth: number }
  crm: { callsPerMonth: number; startRel: number; callGain: number; meetGain: number; meetNetwork: number; favorNeed: number; decay: number; floor: number }
  pledge: { delegatePenaltyFactor: number; roles: string[] }
  brewing: { max: number; spawnChance: number; durMin: number; durMax: number; keep: number }
  contactCats: Record<string, string>; favor: Record<string, Record<string, number>>; contacts: Contact[]; brewTemplates: BrewTpl[]
}
const need = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }
const spend = (s: GameState) => { const { k } = need(s); if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS'); k.actionsLeft -= 1 }
function applyFx(s: GameState, fx: Record<string, number>) {
  const c = s.career!; const k = s.career61!
  for (const [key, v] of Object.entries(fx)) {
    if (key === 'funds') k.funds = Math.max(0, k.funds + Math.round(v))
    else if (key in s.indicators) (s.indicators as unknown as Record<string, number>)[key] = clamp((s.indicators as unknown as Record<string, number>)[key] + v)
    else { const kk = key as 'network' | 'recognition' | 'reputation' | 'localStanding' | 'integrity' | 'influence'; c[kk] = round1(clamp(c[kk] + v)) }
  }
}

/* ── camp ── */
export function campOf(s: GameState) { const k = s.career61!; return k.camp ?? (k.camp = { power: P67.camp.start, rallies: 0, ultimatums: 0, listProgress: 0 }) }
export function alignedMks(s: GameState): string[] {
  const c = s.career; if (!c?.partyId) return []
  return s.members.filter(m => m.status === 'active' && m.currentPartyId === c.partyId && m.id !== c.personId && trustOf(s, m.id) >= P67.camp.alignTrust).map(m => m.id)
}
export function campAction(s: GameState, a: { act: 'rally' | 'ultimatum' | 'listCampaign'; method?: 'primaries' | 'committee' }) {
  const { k, c } = need(s); const camp = campOf(s); const rng = new Rng(s)
  if (a.act === 'rally') {
    if (k.funds < P67.camp.rallyCostFunds) throw new GameError(`כינוס מחנה עולה ₪${P67.camp.rallyCostFunds}K.`, 'NO_FUNDS')
    spend(s); k.funds -= P67.camp.rallyCostFunds
    const gain = round1(rng.range(P67.camp.rallyGain[0], P67.camp.rallyGain[1]) * (governanceOf(s.parties.find(x => x.id === c.partyId) ?? { id: '' }) === 'primaries' ? R2.governance.primaries.rallyBoost : 1)); camp.power = round1(clamp(camp.power + gain)); camp.rallies += 1
    const pool = s.members.filter(m => m.status === 'active' && m.currentPartyId === c.partyId && m.id !== c.personId).sort((x, y) => trustOf(s, y.id) - trustOf(s, x.id))
    for (const m of pool.slice(0, P67.camp.rallyMks)) k.trust[m.id] = clamp((k.trust[m.id] ?? trustOf(s, m.id)) + P67.camp.rallyTrust)
    logEvent(s, 'player', 'camp', `כונס המחנה: כוח מיקוח +${gain}`)
  } else if (a.act === 'ultimatum') {
    if (alignedMks(s).length < P67.camp.ultimatumAligned) throw new GameError(`אולטימטום דורש לפחות ${P67.camp.ultimatumAligned} חברי כנסת מהמחנה.`, 'LOCKED')
    spend(s); camp.ultimatums += 1
    if (camp.power >= P67.camp.ultimatumPower) { camp.power = round1(Math.max(P67.camp.floor, camp.power - P67.camp.ultimatumPowerLoss)); applyFx(s, { influence: P67.camp.ultimatumInfluence, reputation: 1 }); logEvent(s, 'player', 'camp', 'האולטימטום הפנימי הצליח: ההנהגה נענתה') }
    else { camp.power = round1(Math.max(P67.camp.floor, camp.power - P67.camp.ultimatumFailLoss)); applyFx(s, { influence: -1 }); logEvent(s, 'player', 'camp', 'האולטימטום הפנימי נכשל: המחנה חלש מדי') }
  } else {
    if (!a.method) throw new GameError('בחרו שיטה.', 'BAD_METHOD')
    if ((camp.listMethod ?? 'committee') === a.method) throw new GameError('זו כבר השיטה הנוכחית.', 'SAME')
    spend(s); camp.listTarget = a.method
    camp.listProgress = round1((camp.listProgress ?? 0) + rng.range(P67.camp.listStep[0], P67.camp.listStep[1]) + camp.power * 0.2)
    if (camp.listProgress >= P67.camp.listNeed) { camp.listMethod = a.method; camp.listProgress = 0; delete camp.listTarget; logEvent(s, 'player', 'camp', `שיטת בחירת הרשימה שונתה: ${a.method === 'primaries' ? 'פריימריז' : 'ועדה מסדרת'}`) }
    else logEvent(s, 'player', 'camp', `קמפיין לשינוי שיטת הרשימה: ${Math.round(camp.listProgress)}%`)
  }
}
export function campMonth(s: GameState) {
  const k = s.career61; if (!k?.camp) return
  k.camp.power = round1(Math.max(P67.camp.floor, k.camp.power - P67.camp.decayPerMonth))
  const c = s.career; if (c && k.camp.listMethod === 'primaries') c.recognition = round1(clamp(c.recognition + P67.camp.listBonusPerMonth))
  if (c && k.camp.listMethod === 'committee') c.network = round1(clamp(c.network + P67.camp.listBonusPerMonth))
}

/* ── CRM ── */
/** the authored roster; the live list (minus archived, plus successors) is contactsOf(s) */
export const ALL_CONTACTS: Contact[] = BASE_CONTACTS
export const contactOf = (s: GameState, id: string) => contactById(s, id)
export function crmOf(s: GameState) { const k = s.career61!; return k.crm ?? (k.crm = { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }) }
const note = (s: GameState, id: string, t: 'call' | 'meet' | 'recruit', d: number) => { const st = crmOf(s); const h = ((st.hist ??= {})[id] ??= []); h.unshift({ m: s.career61!.month, t, d }); h.length = Math.min(h.length, C61.histMax) }
/** has the player ever met this contact in person (needed for recruitment) */
export const hasMet = (s: GameState, id: string) => s.career61?.crm?.met?.[id] !== undefined
/** deterministic "recommended this week": the single non-real contact closest below the recruitment threshold */
export function recommendedId(s: GameState): string | undefined {
  const r = C61.recruit; const pool = contactsOf(s).filter(c => !c.real).map(c => ({ id: c.id, rel: crmRel(s, c.id) })).filter(x => x.rel >= r.recommendLow && x.rel < r.recommendHigh && !s.career61?.crm?.recruited?.[x.id]).sort((a, b) => b.rel - a.rel || a.id.localeCompare(b.id))
  return pool[0]?.id
}
export type RecruitState = 'real' | 'notLeader' | 'done' | 'needMeet' | 'needTrust' | 'ready'
export function recruitState(s: GameState, id: string): RecruitState {
  const ct = contactOf(s, id); if (!ct || ct.real || C61.recruit.noCats.includes(ct.cat)) return 'real'
  if (s.career61?.crm?.recruited?.[id] !== undefined) return 'done'
  if (!leaderParty(s)) return 'notLeader'
  if (!hasMet(s, id)) return 'needMeet'
  if (crmRel(s, id) < C61.recruit.trust) return 'needTrust'
  return 'ready'
}
export function recruitAction(s: GameState, a: { contactId: string }) {
  const { k } = need(s); const ct = contactOf(s, a.contactId); if (!ct) throw new GameError('איש קשר לא מוכר.', 'NO_TARGET')
  const st = recruitState(s, ct.id); const r = C61.recruit
  if (st === 'real') throw new GameError('אי אפשר לגייס איש קשר זה.', 'NO_RECRUIT')
  if (st === 'done') throw new GameError('כבר שוריין ברשימה.', 'ALREADY')
  if (st === 'notLeader') throw new GameError('גיוס נפתח כשעומדים בראש מפלגה.', 'NOT_LEADER')
  if (st === 'needMeet') throw new GameError('נדרשת פגישה אישית לפני גיוס.', 'NEED_MEET')
  if (st === 'needTrust') throw new GameError(`נדרש אמון ${r.trust}+ לגיוס.`, 'NEED_TRUST')
  const n = ensureNation(s); if (n.capital < r.capital) throw new GameError(`אין מספיק הון פוליטי (נדרש ${r.capital}).`, 'NO_CAPITAL')
  spend(s); n.capital = round1(n.capital - r.capital)
  const crm = crmOf(s); recruitContactToParty(s, ct.id, leaderParty(s)!.id, crmRel(s, ct.id)) // first onto the list…
  ;(crm.recruited ??= {})[ct.id] = k.month; applyFx(s, r.fx); note(s, ct.id, 'recruit', 0)
  logEvent(s, 'player', 'crm', `${ct.name} שוריין/ה ברשימת המפלגה`)
  replaceContactWithFictionalSuccessor(s, ct.id, 'entered_politics') // …then the recruit leaves the contact list; a fictional successor takes the slot
}
export const crmRel = (s: GameState, id: string) => s.career61?.crm?.rel[id] ?? P67.crm.startRel
export function callsLeft(s: GameState) { const k = s.career61!; const st = s.career61?.crm; return P67.crm.callsPerMonth - (st && st.callsMonth === k.month ? st.callsUsed : 0) }
export function crmAction(s: GameState, a: { contactId: string; act: 'call' | 'meet' }) {
  const { k, c } = need(s); const ct = contactOf(s, a.contactId); if (!ct) throw new GameError('איש קשר לא מוכר.', 'NO_TARGET')
  const st = crmOf(s); if (st.callsMonth !== k.month) { st.callsMonth = k.month; st.callsUsed = 0 }
  const rng = new Rng(s); const p = s.parties.find(x => x.id === c.partyId); const fit = p ? clamp(1 - Math.abs(p.spectrum - ct.lean) / 100, 0, 1) : 0.5
  const before = crmRel(s, ct.id)
  if (a.act === 'call') {
    if (st.callsUsed >= P67.crm.callsPerMonth) throw new GameError('נגמרו שיחות הטלפון החינמיות החודש.', 'NO_CALLS')
    st.callsUsed += 1; st.rel[ct.id] = clamp(before + Math.round(P67.crm.callGain * (0.6 + 0.8 * fit) * rng.range(0.85, 1.15) * trustMult(ct.cat)))
    note(s, ct.id, 'call', st.rel[ct.id] - before)
    logEvent(s, 'player', 'crm', `שיחת טלפון עם ${ct.name}: יחסים ${before}→${st.rel[ct.id]}`)
  } else {
    if (st.lastMeet[ct.id] === k.month) throw new GameError('כבר נפגשתם החודש.', 'ALREADY')
    spend(s); st.lastMeet[ct.id] = k.month; (st.met ??= {})[ct.id] ??= k.month; st.rel[ct.id] = clamp(before + Math.round(P67.crm.meetGain * (0.6 + 0.8 * fit) * rng.range(0.85, 1.15) * trustMult(ct.cat)))
    c.network = round1(clamp(c.network + P67.crm.meetNetwork))
    let fav = ''
    if (st.rel[ct.id] >= P67.crm.favorNeed && before < P67.crm.favorNeed) { applyFx(s, P67.favor[ct.cat] ?? {}); fav = ' · טובת הנאה ראשונה' }
    note(s, ct.id, 'meet', st.rel[ct.id] - before)
    logEvent(s, 'player', 'crm', `פגישה עם ${ct.name}: יחסים ${before}→${st.rel[ct.id]}${fav}`)
  }
}
export function crmMonth(s: GameState) {
  const st = s.career61?.crm; if (!st) return
  for (const id of Object.keys(st.rel)) st.rel[id] = clamp(Math.max(P67.crm.floor, st.rel[id] - P67.crm.decay))
}

/* ── pledges: delegate follow-up to staff ── */
export function delegatablePledge(s: GameState): string | null {
  const adv = s.nation?.advisors.find(x => x.status === 'active' && P67.pledge.roles.includes(x.role)); return adv ? adv.role : null
}
export function delegatePledge(s: GameState, id: string) {
  const { k } = need(s); const pl = k.pledges.find(x => x.id === id); if (!pl || pl.status !== 'open' || pl.dir !== 'mine') throw new GameError('אין הבטחה פתוחה כזו.', 'NO_PLEDGE')
  const role = delegatablePledge(s); if (!role) throw new GameError('צריך דובר, אסטרטג או יועץ קמפיין מגויס.', 'NO_STAFF')
  pl.delegated = role; logEvent(s, 'player', 'promise', `המעקב אחר ההבטחה "${pl.text}" הועבר לצוות`)
}

/* ── brewing storylines ── */
export function brewOf(s: GameState) { const k = s.career61!; return k.brewing ?? (k.brewing = []) }
export const brewTpl = (id: string): BrewTpl | undefined => P67.brewTemplates.find(x => x.id === id) ?? W1219.liveBrews.find(x => x.id === id)
export function brewAction(s: GameState, id: string) {
  const { k } = need(s); const b = brewOf(s).find(x => x.id === id); if (!b || b.done) throw new GameError('אין סיפור פתוח כזה.', 'NO_BREW')
  if (b.intervened) throw new GameError('כבר התערבתם.', 'ALREADY')
  spend(s); b.intervened = true; logEvent(s, 'player', 'brewing', `התערבות: ${b.title}`)
  void k
}
export function brewMonth(s: GameState) {
  const k = s.career61; if (!k) return; const list = brewOf(s); const rng = new Rng({ rngState: ((s.rngState ^ Math.imul(k.month + 1, 7919)) >>> 0) || 1 } as GameState) // side stream: never consumes the world's rng
  for (const b of list) {
    if (b.done || b.eruptMonth > k.month) continue
    const t = brewTpl(b.tplId); b.done = b.intervened ? 'defused' : 'erupted'
    if (t) { applyFx(s, b.intervened ? t.defuse : t.erupt); s.news.unshift({ id: uid('news'), date: s.currentDate, headline: b.intervened ? `${b.title}: ההתערבות הועילה` : t.kind === 'crisis' ? `${b.title}: פרצה לכותרות` : `${b.title}: ההזדמנות התממשה`, summary: 'סיפור מתבשל (בדיוני).', category: 'politics', severity: 'moderate', partyIds: [], outlet: 'המשחק' }) }
    logEvent(s, 'ai', 'brewing', `${b.title}: ${b.done === 'defused' ? 'נוטרל/ה' : 'התפרצה'}`)
  }
  const active = list.filter(b => !b.done && !b.live) // the scripted "live" storylines never block random ones
  if (active.length < P67.brewing.max && (active.length === 0 || rng.chance(P67.brewing.spawnChance))) {
    const free = P67.brewTemplates.filter(t => !list.some(b => !b.done && b.tplId === t.id)); const t = rng.pick(free)
    list.push({ id: `brew-${k.month}-${t.id}`, tplId: t.id, title: t.title, blurb: t.blurb, kind: t.kind, startMonth: k.month, eruptMonth: k.month + rng.int(P67.brewing.durMin, P67.brewing.durMax), intervened: false })
  }
  while (list.length > P67.brewing.keep + P67.brewing.max) { const i = list.findIndex(b => b.done); if (i < 0) break; list.splice(i, 1) }
}
export function phase67Month(s: GameState) { campMonth(s); crmMonth(s); brewMonth(s); contactsMonth(s); allyMonth(s); movementMonth(s) }
