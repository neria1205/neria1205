/** Phase 1: system cohesion. Pure helpers (results diff, starter missions, "what now?" recommendations), delayed consequences and the AI coalition repair. */
import cfgRaw from '../../config/phase1.json'
import type { GameState, PendingConsequence } from '../types'
import { logEvent } from './log'
import { applyEffect } from './economy'
import { applyFx } from './delayed'
import { majorityInfo, coalitionParties } from './coalition'
import { publicTrust } from './career61'
import { taskDone } from './tasks61'
import { contactById } from './contactsRoster'
import { clocksOf } from './clocks'
import { round1, clamp } from '../utils/misc'
import { getPlayerCabinetRole } from './cabinet24'
import type { EffectKey } from '../types'

export const P1 = cfgRaw as unknown as {
  results: { minDelta: number; maxRows: number; autoHideMs: number; majorActions: string[] }; missions: { showMonths: number }
  recs: { max: number; lowUnity: number; lowFunds: number; electionMonths: number; manyActions: number }
  coalitionRepair: { maxDistance: number; departureDamp: number; minSeats: number }
  consequences: { id: string; on: string; delay: [number, number]; title: string; summary: string; effects: { key: string; delta: number }[]; career?: Record<string, number> }[]
}
export const monthNo = (s: GameState) => s.career61?.month ?? Math.floor(s.currentTurn / 4)

/* ───────── results of a decision ───────── */
export interface Metrics { [k: string]: number }
const LABEL: Record<string, string> = { poll: 'סקר המפלגה', seats: 'מושבי הקואליציה', trust: 'אמון הציבור', unity: 'אחדות המפלגה', funds: 'קופה', rep: 'מוניטין', infl: 'השפעה', gdp: 'צמיחה', inflation: 'אינפלציה', unemployment: 'אבטלה', col: 'יוקר המחיה' }
export function metricsOf(s: GameState): Metrics {
  const m: Metrics = {}; const own = s.parties.find(p => p.id === s.career?.partyId)
  if (own) { m.poll = own.popularity; m.unity = own.unity }
  m.seats = majorityInfo(s).paper
  if (s.career61 && s.career) { m.trust = publicTrust(s); m.funds = s.career61.funds; m.rep = s.career.reputation; m.infl = s.career.influence }
  m.gdp = s.economy.gdpGrowth; m.inflation = s.economy.inflation; m.unemployment = s.economy.unemployment; m.col = s.economy.costOfLiving
  for (const [id, v] of Object.entries(s.career61?.crm?.rel ?? {})) m[`rel:${id}`] = v
  return m
}
export interface ResultRow { label: string; delta: number; unit?: string }
export function diffMetrics(a: Metrics, b: Metrics, s: GameState): ResultRow[] {
  const rows: ResultRow[] = []
  for (const k of Object.keys(LABEL)) if (k in a && k in b) { const d = round1(b[k] - a[k]); if (Math.abs(d) >= P1.results.minDelta) rows.push({ label: LABEL[k], delta: d, unit: k === 'funds' ? '₪K' : k === 'poll' || k === 'gdp' || k === 'inflation' || k === 'unemployment' ? '%' : undefined }) }
  const rel = Object.keys(b).filter(k => k.startsWith('rel:') && k in a && Math.abs(b[k] - a[k]) >= 1).sort((x, y) => Math.abs(b[y] - a[y]) - Math.abs(b[x] - a[x])).slice(0, 2)
  for (const k of rel) rows.push({ label: `קשר: ${contactById(s, k.slice(4))?.name ?? 'איש קשר'}`, delta: round1(b[k] - a[k]) })
  return rows.slice(0, P1.results.maxRows)
}

/* ───────── starter missions ───────── */
export interface Mission { id: string; label: string; done: boolean; to: string }
export function starterMissions(s: GameState): Mission[] {
  const k = s.career61; if (!k) return []
  const spoke = Object.keys(k.crm?.met ?? {}).length > 0 || Object.keys(k.meets ?? {}).length > 0 || taskDone(s, 'meet')
  const bond = k.pledges.length > 0 || Object.keys(k.pairs ?? {}).length > 0 || (k.camp?.rallies ?? 0) > 0 || !!k.list?.merged?.length
  const move = taskDone(s, 'law') || s.bills.some(b => b.author === 'player') || k.voteLog.length > 0
  return [
    { id: 'talk', label: 'דבר עם דמות מפתח', done: spoke, to: 'm-public' },
    { id: 'bond', label: 'חזק ברית או קואליציה', done: bond, to: 'm-party' },
    { id: 'move', label: 'קדם הצעת חוק או מהלך פוליטי', done: move, to: 'm-bills' },
    { id: 'month', label: 'סיים את החודש הראשון', done: k.month >= 1, to: '' },
  ]
}
export const missionsVisible = (s: GameState) => !!s.career61 && s.career61.month <= P1.missions.showMonths && !starterMissions(s).every(m => m.done)

/* ───────── "what now?" ───────── */
/** The coalition crisis a PRIME MINISTER faces: fewer than 61 seats even counting outside support. Never shown to a regular MK. */
export function minorityCrisis(s: GameState): { paper: number; external: number } | null {
  if (!s.career61 || !s.career || s.phase !== 'simulation' || !s.government.coalitionPartyIds.length) return null
  if (!getPlayerCabinetRole(s).isPM) return null
  const m = majorityInfo(s); return m.minority && m.paper + m.externalSeats < P1.coalitionRepair.minSeats ? { paper: m.paper, external: m.externalSeats } : null
}
/** A PM whose minority coalition is covered by outside support: a calm one-line note instead of an alarm. */
export function minorityCovered(s: GameState): boolean {
  if (!s.career61 || !s.career || s.phase !== 'simulation' || !s.government.coalitionPartyIds.length || !getPlayerCabinetRole(s).isPM) return false
  const m = majorityInfo(s); return m.minority && m.paper + m.externalSeats >= P1.coalitionRepair.minSeats
}
export type RecId = 'decision' | 'coalition' | 'pledge' | 'election' | 'unity' | 'funds' | 'actions'
export interface Rec { id: RecId; title: string; reason: string; to: string; tone: 'ok' | 'warn' | 'bad' | 'info' }
export function recommendations(s: GameState): Rec[] {
  const k = s.career61; const c = s.career; if (!k || !c || c.legacy) return []
  const out: Rec[] = []; const R = P1.recs
  if (k.decision && !k.ending) out.push({ id: 'decision', title: 'פנייה ממתינה', reason: `${k.decision.senderName ?? 'דמות'}: ${k.decision.title ?? 'פנייה שדורשת תשובה'}`, to: '#decision', tone: 'warn' })
  const mj = majorityInfo(s)
  if (getPlayerCabinetRole(s).isPM && mj.minority && s.government.coalitionPartyIds.length && !minorityCrisis(s)) out.push({ id: 'coalition', title: 'ממשלת מיעוט', reason: `לקואליציה ${mj.paper} מנדטים, ועוד ${mj.externalSeats} תמיכה מבחוץ`, to: 'coalition', tone: 'warn' })
  const od = k.pledges.filter(p => p.status === 'open' && p.dir === 'mine' && p.dueDate < s.currentDate)[0]
  if (od) out.push({ id: 'pledge', title: 'הבטחה באיחור', reason: od.text, to: 'm-ach', tone: 'bad' })
  const me = s.parties.find(p => p.id === c.partyId)
  const term = clocksOf(s).find(x => x.kind === 'term'); const mte = term ? term.remaining : null
  if (mte !== null && mte <= R.electionMonths) out.push({ id: 'election', title: 'בחירות מתקרבות', reason: `עוד ${mte <= 1 ? 'פחות מחודש' : `${mte} חודשים`} לבחירות: זמן לחזק את המחנה והרשימה`, to: 'm-party', tone: 'warn' })
  if (me && me.unity < R.lowUnity) out.push({ id: 'unity', title: 'אחדות המפלגה נמוכה', reason: `האחדות ירדה ל-${Math.round(me.unity)}: כנס את המחנה`, to: 'm-party', tone: 'warn' })
  if (k.funds < R.lowFunds) out.push({ id: 'funds', title: 'הקופה כמעט ריקה', reason: `נשארו ₪${Math.round(k.funds)}K: תרומות ופגישות עם תורמים`, to: 'm-public', tone: 'warn' })
  if (k.actionsLeft >= R.manyActions && !missionsVisible(s)) out.push({ id: 'actions', title: 'פעולות פנויות', reason: `נותרו ${k.actionsLeft} פעולות החודש`, to: 'm-field', tone: 'info' })
  return out.slice(0, R.max)
}

/* ───────── delayed consequences ───────── */
const hash = (t: string) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h }
/** schedule the follow-up (if any) of a just-applied player decision; key = "TYPE:act" or "TYPE:trigger:choice" */
export function scheduleConsequence(s: GameState, key: string) {
  const def = P1.consequences.find(x => x.on === key); if (!def) return
  const now = monthNo(s); const [lo, hi] = def.delay; const delay = lo + (hash(`${def.id}|${now}|${s.seed ?? 0}`) % (hi - lo + 1))
  const list = (s.pendingConsequences ??= [])
  if (list.some(p => p.sourceEventId === def.id && p.triggerMonth > now)) return // one open follow-up per decision type
  list.push({ id: `pc-${def.id}-${now}`, triggerMonth: now + delay, sourceEventId: def.id, choiceId: key, title: def.title, summary: def.summary.replace('{n}', String(delay)), effects: def.effects, career: def.career })
}
/** monthly: fire what is due, apply its real effects, and announce it */
export function pendingTick(s: GameState): PendingConsequence[] {
  const list = s.pendingConsequences; if (!list?.length) return []
  const now = monthNo(s); const due = list.filter(p => p.triggerMonth <= now); if (!due.length) return []
  s.pendingConsequences = list.filter(p => p.triggerMonth > now)
  for (const p of due) {
    for (const e of p.effects) applyEffect(s, { key: e.key as EffectKey, delta: e.delta, reason: p.title })
    if (p.career && s.career61 && s.career) applyFx(s, p.career)
    logEvent(s, 'system', 'consequence', `${p.title}: ${p.summary}`)
    s.news.unshift({ id: `news-${p.id}`, date: s.currentDate, headline: p.title, summary: p.summary, category: 'politics', severity: 'high', partyIds: [], outlet: 'כל המדיה (בדיוני)' })
  }
  return due
}

/* ───────── AI coalition repair ───────── */
/** After a party leaves a coalition the AI prime minister recruits the nearest available parties (coalition first, then external support) before settling on a minority. */
export function repairCoalition(s: GameState): string[] {
  const g = s.government; const out: string[] = []; const C = P1.coalitionRepair
  const pm = s.politicians.find(x => x.id === g.primeMinisterId); if (!pm || pm.id === s.career?.personId) return out
  const lead = s.parties.find(p => p.id === pm.partyId); if (!lead) return out
  let seats = coalitionParties(s).reduce((a, p) => a + p.seats, 0); if (seats >= C.minSeats) return out
  const pool = s.parties.filter(p => p.seats > 0 && p.kind !== 'faction' && !g.coalitionPartyIds.includes(p.id) && !g.externalSupportPartyIds.includes(p.id) && p.status !== 'rebellion' && Math.abs(p.spectrum - lead.spectrum) <= C.maxDistance)
    .sort((a, b) => Math.abs(a.spectrum - lead.spectrum) - Math.abs(b.spectrum - lead.spectrum) || a.id.localeCompare(b.id))
  for (const p of pool) { if (seats >= C.minSeats) break; g.coalitionPartyIds.push(p.id); seats += p.seats; p.status = 'supportive'; out.push(`${p.shortName} הצטרפה לקואליציה כדי להשיב את הרוב`) }
  if (seats < C.minSeats) for (const p of pool.filter(x => !g.coalitionPartyIds.includes(x.id))) { if (seats >= C.minSeats) break; g.externalSupportPartyIds.push(p.id); seats += p.seats; out.push(`${p.shortName} תומכת בממשלה מבחוץ`) }
  g.minorityAccepted = seats < C.minSeats
  for (const t of out) logEvent(s, 'ai', 'coalition', `${t} (שיקום הרוב אחרי פרישה)`)
  return out
}
export const clampN = clamp
