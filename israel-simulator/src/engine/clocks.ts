import type { GameState } from '../types'
import { GameError } from '../types'
import clkRaw from '../../config/clocks.json'
import dilRaw from '../../config/dilemmas.json'
import { applyFx, type Fx } from './delayed'
import { logEvent } from './log'
import { grudge } from './nemesis'
import { Rng } from './rng'
import { tallyNoConfidence } from './members'
import { startCollapseCampaign } from './campaign'
import { worldRules } from './rules'
import { clamp, round1, uid } from '../utils/misc'

/** Phase 91: ticking clocks (שעונים מתקתקים) + no-win dilemmas. One "turn" of the career = one month.
 *  Stored clocks (`career61.clocks`) come from dilemmas / world pressure and RESOLVE when they run out; derived clocks (budget, promises,
 *  term end) are read from existing systems and never stored. Additive state, no schema bump; all rolls use a side stream. */
export const CK = clkRaw as unknown as { urgentAt: number; warnAt: number; maxShown: number; derived: { pledgeWindowMonths: number; termWindowMonths: number }
  spawn: { noConfidenceBelowStability: number; noConfidenceChance: number; months: [number, number] }; coalitionCrisis: { partySatisfaction: number; stability: number }
  noConfidence: { survivedStability: number; survivedUnity: number }; labels: Record<ClockKind, string> }
export type ClockKind = 'no_confidence' | 'coalition_crisis' | 'budget' | 'pledge' | 'term'
export interface Clock { id: string; kind: 'no_confidence' | 'coalition_crisis'; due: number; started: number; partyId?: string }
export type ClockTone = 'urgent' | 'warn' | 'info'
export interface ClockView { id: string; kind: ClockKind; label: string; remaining: number; tone: ClockTone; to?: string }

const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const side = (s: GameState, salt: number) => new Rng({ rngState: ((s.rngState ^ Math.imul(salt + 91, 2246822519)) >>> 0) || 1 } as GameState)
const nameOf = (s: GameState, id: string) => s.members.find(m => m.id === id)?.fullName ?? s.politicians.find(p => p.id === id)?.name ?? 'ח"כ'
export const stored = (s: GameState): Clock[] => (s.career61?.clocks ?? [])
const store = (s: GameState): Clock[] => (s.career61!.clocks ??= [])
export const monthsLabel = (n: number) => (n <= 0 ? 'עכשיו' : n === 1 ? 'חודש אחד' : n === 2 ? 'חודשיים' : `${n} חודשים`)
const tone = (r: number): ClockTone => (r <= CK.urgentAt ? 'urgent' : r <= CK.warnAt ? 'warn' : 'info')

/** The coalition partner of the player: the largest coalition party that is not the player's party (falls back to the largest other party). */
export function partnerOf(s: GameState) {
  const mine = s.career?.partyId
  const by = (a: { seats: number; id: string }, b: { seats: number; id: string }) => b.seats - a.seats || a.id.localeCompare(b.id)
  const co = s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id) && p.id !== mine && p.seats > 0).sort(by)
  return co[0] ?? s.parties.filter(p => p.id !== mine && p.seats > 0 && p.kind !== 'faction').sort(by)[0]
}
/** Two MKs from the player's own party (strongest influence first): the "rival" and "other" of dilemmas. */
export function colleaguesOf(s: GameState): string[] {
  const pid = s.career?.personId; const party = s.career?.partyId
  return s.members.filter(m => m.status === 'active' && m.currentPartyId === party && m.id !== pid).map(m => ({ id: m.id, inf: s.politicians.find(p => p.id === m.id)?.influence ?? 0 })).sort((a, b) => b.inf - a.inf || a.id.localeCompare(b.id)).map(x => x.id)
}

export function startClock(s: GameState, kind: Clock['kind'], months: number, partyId?: string): Clock | undefined {
  const k = s.career61; if (!k || months <= 0) return
  const dup = store(s).find(c => c.kind === kind && c.partyId === partyId); if (dup) { dup.due = Math.min(dup.due, k.month + months); return dup }
  const c: Clock = { id: uid('clk'), kind, due: k.month + months, started: k.month, partyId }; store(s).push(c)
  logEvent(s, 'system', 'clock', `שעון מתקתק: ${label(s, c)} · ${monthsLabel(months)}`); return c
}
export const defuseClock = (s: GameState, kind: Clock['kind']) => { const k = s.career61; if (k?.clocks) k.clocks = k.clocks.filter(c => c.kind !== kind) }
function label(s: GameState, c: Clock): string {
  if (c.kind === 'no_confidence') return 'הצבעת אי-אמון בממשלה'
  const p = s.parties.find(x => x.id === c.partyId); return `משבר קואליציוני${p ? ` עם ${p.hebrewName}` : ''}`
}

/** All active clocks for the briefing, most urgent first. */
export function clocksOf(s: GameState): ClockView[] {
  const k = s.career61; if (!k) return []
  const out: ClockView[] = []
  for (const c of stored(s)) { const r = Math.max(0, c.due - k.month); out.push({ id: c.id, kind: c.kind, label: `${monthsLabel(r)} ל${label(s, c)}`.replace('חודש אחד ל', 'חודש אחד ל'), remaining: r, tone: tone(r), to: 'm-knesset' }) }
  if (s.phase === 'simulation' && !s.economy.budgetApproved) { const r = Math.max(0, Math.ceil(worldRules(s).budgetDeadlineMonths - s.economy.budgetOverdueMonths)); out.push({ id: 'budget', kind: 'budget', label: `${monthsLabel(r)} לאישור התקציב או פיזור הכנסת`, remaining: r, tone: tone(r), to: 'm-knesset' }) }
  const now = Date.parse(s.currentDate)
  for (const p of k.pledges.filter(x => x.status === 'open' && x.dir === 'mine')) { const r = Math.max(0, Math.ceil((Date.parse(p.dueDate) - now) / (30.4 * 864e5))); if (r <= CK.derived.pledgeWindowMonths) out.push({ id: `pl-${p.id}`, kind: 'pledge', label: `${monthsLabel(r)} לעמוד בהבטחה ל${nameOf(s, p.memberId)}`, remaining: r, tone: tone(r), to: 'm-ach' }) }
  const last = s.electionHistory.length ? s.electionHistory[s.electionHistory.length - 1].date : s.createdAt.slice(0, 10)
  const end = Math.min(...[Date.parse(last) + worldRules(s).termYears * 365.25 * 864e5, s.settings.electionDate ? Date.parse(s.settings.electionDate) : Infinity])
  const tr = Math.ceil((end - now) / (30.4 * 864e5)); if (s.phase === 'simulation' && tr <= CK.derived.termWindowMonths) out.push({ id: 'term', kind: 'term', label: `${monthsLabel(Math.max(0, tr))} לבחירות`, remaining: Math.max(0, tr), tone: tone(tr), to: 'm-party' })
  return out.sort((a, b) => a.remaining - b.remaining || a.id.localeCompare(b.id))
}

/** Monthly (after the month counter advanced): resolve clocks that ran out, and sometimes start a new no-confidence clock under a weak coalition. */
export function clocksMonth(s: GameState): string[] {
  const k = s.career61; if (!k) return []
  const lines: string[] = []; const keep: Clock[] = []
  for (const c of stored(s)) {
    if (c.due > k.month) { keep.push(c); continue }
    if (c.kind === 'coalition_crisis') {
      const p = s.parties.find(x => x.id === c.partyId)
      if (p) { p.satisfaction = clamp(round1(p.satisfaction + CK.coalitionCrisis.partySatisfaction)); p.reasonLog.unshift({ date: s.currentDate, text: 'משבר קואליציוני שלא נפתר בזמן' }); p.reasonLog.length = Math.min(20, p.reasonLog.length) }
      s.indicators.coalitionStability = clamp(s.indicators.coalitionStability + CK.coalitionCrisis.stability)
      const t = `המשבר הקואליציוני${p ? ` עם ${p.hebrewName}` : ''} הגיע לנקודת רתיחה`; lines.push(t); logEvent(s, 'system', 'clock', t)
    } else if (s.phase === 'simulation') {
      const co = new Set(s.government.coalitionPartyIds); const ext = new Set(s.government.externalSupportPartyIds)
      const t = tallyNoConfidence(s, s.parties.filter(p => p.seats > 0 && !co.has(p.id) && !ext.has(p.id)).map(p => p.id))
      if (t.passes) { const m = `הצבעת אי-אמון עברה (${t.for} בעד) – הממשלה נפלה`; lines.push(m); startCollapseCampaign(s, 'הצעת אי-אמון עברה בכנסת') }
      else { const m = `הצבעת אי-אמון נכשלה (${t.for} בעד, נדרשו 61)`; lines.push(m); logEvent(s, 'system', 'clock', m); s.indicators.coalitionStability = clamp(s.indicators.coalitionStability + CK.noConfidence.survivedStability) }
    }
  }
  k.clocks = keep
  const rng = side(s, hash(s.seed + 'ck') + k.month)
  if (s.phase === 'simulation' && !keep.some(c => c.kind === 'no_confidence') && s.indicators.coalitionStability < CK.spawn.noConfidenceBelowStability && rng.chance(CK.spawn.noConfidenceChance)) {
    startClock(s, 'no_confidence', rng.int(CK.spawn.months[0], CK.spawn.months[1])); lines.push('האופוזיציה מכינה הצעת אי-אמון')
  }
  return lines
}

/* ───────── no-win dilemmas ───────── */
export interface DilemmaOption { id: string; label: string; fx?: Fx; ind?: Partial<Record<'coalitionStability' | 'publicSupport', number>>; partner?: number; coalition?: number; poll?: number
  grudge?: { who: 'partner' | 'rival' | 'other'; w: number; kind: 'denied' | 'dismissed' | 'criticized' | 'excluded'; text: string }; clock?: { kind: Clock['kind']; months: number }; defuse?: Clock['kind'][] }
export interface Dilemma { id: string; title: string; text: string; roles: string[]; options: DilemmaOption[] }
export const DIL = dilRaw as unknown as { chance: number; avoidRepeat: number; scenarios: Dilemma[] }
export const dilemmaOf = (id: string) => DIL.scenarios.find(x => x.id === id)
/** text with the live partner name */
export const dilemmaText = (s: GameState, d: Dilemma) => d.text.replaceAll('{partner}', partnerOf(s)?.hebrewName ?? 'שותפה בקואליציה')

const STAT_HE: Record<string, string> = { reputation: 'מוניטין', integrity: 'יושרה', recognition: 'הכרות', influence: 'השפעה', closeness: 'קרבה ליו"ר', network: 'קשרים', localStanding: 'מעמד מקומי', activity: 'פעילות', funds: 'כסף' }
export interface PriceLine { text: string; bad: boolean }
/** The printed price of an option: every line is a real consequence (negative ones first). */
export function priceOf(s: GameState, o: DilemmaOption): PriceLine[] {
  const L: PriceLine[] = []; const sg = (n: number) => (n > 0 ? '+' : '') + n; const pn = partnerOf(s)?.hebrewName ?? 'השותפה'
  for (const [k, v] of Object.entries(o.fx ?? {})) L.push({ text: `${STAT_HE[k] ?? k} ${sg(v)}`, bad: v < 0 })
  if (o.partner) L.push({ text: `שביעות רצון ${pn} ${sg(o.partner)}`, bad: o.partner < 0 })
  if (o.coalition) L.push({ text: `שאר השותפות ${sg(o.coalition)}`, bad: o.coalition < 0 })
  if (o.poll) L.push({ text: `סקרים למפלגה ${sg(o.poll)}`, bad: o.poll < 0 })
  for (const [k, v] of Object.entries(o.ind ?? {})) L.push({ text: `${k === 'coalitionStability' ? 'יציבות הקואליציה' : 'תמיכה ציבורית'} ${sg(v as number)}`, bad: (v as number) < 0 })
  if (o.grudge) L.push({ text: 'יריב חדש עלול להיווצר', bad: true })
  if (o.clock) L.push({ text: `שעון: ${CK.labels[o.clock.kind]} בעוד ${monthsLabel(o.clock.months)}`, bad: true })
  if (o.defuse?.length) L.push({ text: 'מנטרל שעון מתקתק', bad: false })
  return L.sort((a, b) => Number(b.bad) - Number(a.bad))
}

/** Chance each month to raise a no-win dilemma (side stream); only inside a running government simulation. */
export function pickDilemma(s: GameState, role: string, recent: string[]): string | undefined {
  const k = s.career61; if (!k || s.phase !== 'simulation' || !partnerOf(s)) return
  const rng = side(s, hash(s.seed + 'nw') + k.month); if (!rng.chance(DIL.chance)) return
  const mine = DIL.scenarios.filter(x => x.roles.includes(role)); const fresh = mine.filter(x => !recent.includes(x.id)); const pool = fresh.length ? fresh : mine
  return pool.length ? rng.pick(pool).id : undefined
}

export interface DilemmaResult { id: string; optionId: string; month: number; lines: string[] }
export function decideDilemma(s: GameState, optionId: string): DilemmaResult {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const d = k.decision && dilemmaOf(k.decision.id); if (!d) throw new GameError('אין דילמה שמחכה להחלטה.', 'NO_DECISION')
  const o = d.options.find(x => x.id === optionId); if (!o) throw new GameError('בחירה לא מוכרת.', 'NO_TARGET')
  const lines = priceOf(s, o).map(x => x.text)
  if (o.fx) applyFx(s, o.fx)
  for (const [key, v] of Object.entries(o.ind ?? {})) { const ind = s.indicators as unknown as Record<string, number>; ind[key] = clamp(round1(ind[key] + (v as number))) }
  const partner = partnerOf(s); const co = new Set(s.government.coalitionPartyIds)
  if (partner && o.partner) partner.satisfaction = clamp(round1(partner.satisfaction + o.partner))
  if (o.coalition) for (const p of s.parties.filter(x => co.has(x.id) && x.id !== partner?.id && x.id !== c.partyId)) p.satisfaction = clamp(round1(p.satisfaction + o.coalition))
  const mine = s.parties.find(p => p.id === c.partyId); if (mine && o.poll) mine.popularity = Math.max(0, round1(mine.popularity + o.poll))
  if (o.grudge) {
    const col = colleaguesOf(s); const who = o.grudge.who === 'partner' ? partner?.leaderId : o.grudge.who === 'rival' ? (col[0] ?? partner?.leaderId) : (col[1] ?? col[0] ?? partner?.leaderId)
    grudge(s, who, o.grudge.kind, o.grudge.text, o.grudge.w)
  }
  for (const kind of o.defuse ?? []) defuseClock(s, kind)
  if (o.clock) startClock(s, o.clock.kind, o.clock.months, o.clock.kind === 'coalition_crisis' ? partner?.id : undefined)
  const res: DilemmaResult = { id: d.id, optionId, month: k.month, lines }
  k.dilemmaLog = [res, ...(k.dilemmaLog ?? [])].slice(0, 20)
  k.decision = undefined
  logEvent(s, 'player', 'decision', `${d.title}: ${o.label} (${lines.join(', ')})`)
  return res
}
