import { pendingTick } from './phase1'
import type { DirCat, DirDone, DirSnap, DirectorReport, DirectorState, GameEvent, GameState, Party, Severity } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/director.json'
import { advanceTurn } from './turn'
import { actorTick, refreshAgendas } from './actors'
import { objectivesTick, refreshObjectives } from './objectives'
import { bumpStat, directorOpsOf } from './dirstats'
import { STATUS_LABEL, coalitionParties, coalitionSeats, majorityInfo, oppositionSeats } from './coalition'
import { buildEvent, templateWeights } from './eventgen'
import { takeDueChain } from './chains'
import { TEMPLATE_BY_ID, templateOf } from '../data/events'
import { catOf } from './consequences'
import { grievance, remember } from './memory'
import { LOCALITIES, NATION_ACTIONS, ensureNation, nationAct, ncfg } from './nation'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, formatDate, round1, uid } from '../utils/misc'

/** Phase D-A: the monthly director loop. A month = N weekly ticks; the player has a limited action budget; the report is diffed from real state snapshots. Numbers: config/director.json. */
type Eff = { t: 'ind'; k: string; d: number } | { t: 'party'; k: 'satisfaction' | 'loyalty' | 'unity'; d: number } | { t: 'coalition'; k: 'satisfaction' | 'loyalty' | 'unity'; d: number }
  | { t: 'popular'; d: number } | { t: 'mem'; kind: 'supported' | 'promoted' | 'denied' | 'criticized' | 'betrayed'; w: number; text: string }
export interface DirActionDef {
  id: string; cat: DirCat; label: string; hint: string; target: 'party' | 'coalition' | 'other' | 'locality' | 'none'; capital: number; base?: number; tension?: boolean
  ok?: Eff[]; fail?: Eff[]; okText?: string; failText?: string; nation?: string
}
export const DC = cfgRaw as unknown as {
  actionsPerMonth: number; ticksPerMonth: number; reportsKept: number
  chance: { min: number; max: number; grievanceWeight: number; advisorWeight: number; repeatPenalty: number; tensionWeight: number }
  significant: { popularity: number; satisfaction: number; indicator: number; loyalty: number }
  opportunity: { lowSatisfaction: number; highTension: number; lowSupport: number; lowUnity: number; lowCapital: number }
  briefing: { developments: number; opportunities: number }
  categories: Record<DirCat, string>; actions: DirActionDef[]
  events: { quiet: { base: number; perPoint: number; max: number; capital: number; minMonth: number }; tensionWeights: { coalitionTension: number; instability: number; lowSupport: number; ongoing: number; hostileActor: number }
    boost: { coalitionPerPoint: number; economyBelow: number; economyBoost: number; securityBelow: number; securityBoost: number; supportBelow: number; societyBoost: number } }
}
export const DIR_ACTIONS = DC.actions
export const CAT_LABEL = DC.categories
export const CATS = Object.keys(DC.categories) as DirCat[]
const IND_LABEL: Record<string, string> = { coalitionStability: 'יציבות הקואליציה', publicSupport: 'תמיכה ציבורית', economyCondition: 'מצב כלכלי', securityCondition: 'מצב ביטחוני', governmentPerformance: 'תפקוד הממשלה', coalitionTension: 'מתח קואליציוני', publicTrust: 'אמון הציבור', intlRelations: 'יחסים בינלאומיים', healthcare: 'בריאות', education: 'חינוך', infrastructure: 'תשתיות', socialCohesion: 'לכידות חברתית' }
const FIELD_LABEL: Record<string, string> = { satisfaction: 'שביעות רצון', loyalty: 'נאמנות', unity: 'אחדות פנימית', popularity: 'תמיכה בסקרים' }
const REPORT_IND = ['coalitionStability', 'publicSupport', 'economyCondition', 'securityCondition', 'governmentPerformance', 'publicTrust', 'socialCohesion', 'intlRelations']
const pname = (p: Party) => p.shortName || p.hebrewName || p.name
const signed = (n: number) => `${n > 0 ? '+' : ''}${round1(n)}`

export function snapshotDirector(s: GameState): DirSnap {
  return {
    date: s.currentDate, turn: s.currentTurn, ind: { ...s.indicators } as unknown as Record<string, number>,
    parties: Object.fromEntries(s.parties.map(p => [p.id, { pop: p.popularity, sat: p.satisfaction, loy: p.loyalty, unity: p.unity, seats: p.seats, status: p.status }])),
    capital: ensureNation(s).capital, eventIds: s.events.filter(e => e.status !== 'resolved').map(e => e.id), logSeq: s.log?.length ? s.log[s.log.length - 1].seq : 0,
  }
}

/** Opt-in: older saves and careers have no director until this runs. Month 1 opens with a real coalition-category crisis drawn from current state. */
export function startDirector(s: GameState) {
  if (s.career61) throw new GameError('בקריירה משחקים בלולאה החודשית של השחקן.', 'IS_CAREER')
  if (s.phase !== 'simulation') throw new GameError('הלולאה החודשית זמינה בשלב סימולציית הממשלה.', 'WRONG_PHASE')
  if (s.director) return
  s.director = { month: 1, actionsLeft: DC.actionsPerMonth, actionsMax: DC.actionsPerMonth, done: [], snap: snapshotDirector(s), report: null, reports: [], advanced: false, startDate: s.currentDate }
  const cur = s.events.find(e => e.id === s.currentEventId)
  if (!cur || cur.status !== 'pending') {
    const rng = new Rng(s); const t = rng.weighted(templateWeights(s).filter(x => x.item.category === 'coalition'))
    if (t) { const ev = buildEvent(s, t, rng); s.events.push(ev); s.currentEventId = ev.id; s.news.unshift({ id: uid('news'), date: s.currentDate, headline: ev.title, summary: ev.background.slice(0, 140), category: 'politics', severity: ev.severity, partyIds: ev.actors, outlet: 'הערכת מצב (בדיוני)' }) }
  }
  refreshAgendas(s); refreshObjectives(s)
  const first = s.events.find(e => e.id === s.currentEventId)
  if (first && !first.why) first.why = whyOf(s, templateOf(first.templateId) ?? { id: first.templateId, category: first.category })
  s.director.snap = snapshotDirector(s)
  logEvent(s, 'system', 'director', 'נפתחה הלולאה החודשית')
}

export function targetsOf(s: GameState, def: DirActionDef): { id: string; label: string }[] {
  if (def.target === 'none') return []
  if (def.target === 'locality') return LOCALITIES.map(l => ({ id: l.id, label: l.name }))
  const co = new Set(s.government.coalitionPartyIds)
  const live = s.parties.filter(p => p.seats > 0 && p.kind !== 'faction')
  const list = def.target === 'coalition' ? live.filter(p => co.has(p.id)) : def.target === 'other' ? live.filter(p => !co.has(p.id)) : live
  return list.sort((a, b) => b.seats - a.seats).map(p => ({ id: p.id, label: `${pname(p)} (${p.seats})` }))
}

export interface Chance { p: number | null; factors: { label: string; d: number }[] }
export function chanceOf(s: GameState, def: DirActionDef, target?: string): Chance {
  if (def.base === undefined) return { p: null, factors: [] }
  const c = DC.chance; const factors: Chance['factors'] = [{ label: 'סיכוי בסיס לפעולה כזו', d: def.base }]
  const party = target ? s.parties.find(p => p.id === target) : undefined
  const leader = party?.leaderId ? s.politicians.find(x => x.id === party.leaderId) : undefined
  if (leader && def.id !== 'leak') { const g = grievance(leader); if (g !== 0) factors.push({ label: g > 0 ? `טינה של ${leader.name} מאירועים קודמים` : `רצון טוב של ${leader.name} מאירועים קודמים`, d: round1(-g * c.grievanceWeight * 100) / 100 }) }
  const n = ensureNation(s); const role = def.cat === 'media' ? 'media' : def.cat === 'influence' || def.cat === 'coalition' ? 'chief' : null
  const adv = role ? n.advisors.find(a => a.role === role && a.status === 'active') : undefined
  if (adv) factors.push({ label: `יועץ/ת (${adv.name})`, d: round1(adv.skill / 100 * c.advisorWeight * 100) / 100 })
  if (def.tension) { const tn = (s.indicators.coalitionTension - 40) * c.tensionWeight; if (Math.abs(tn) >= 0.005) factors.push({ label: 'מתח קואליציוני', d: -Math.round(tn * 100) / 100 }) }
  const rep = (s.director?.done ?? []).filter(x => x.act === def.id && x.target === target).length
  if (rep) factors.push({ label: 'חזרה על אותה פעולה החודש', d: -c.repeatPenalty * rep })
  const raw = factors.reduce((t, f) => t + f.d, 0)
  return { p: Math.round(clamp(raw, c.min, c.max) * 100) / 100, factors }
}

function applyEffects(s: GameState, effs: Eff[] | undefined, target: Party | undefined): string[] {
  const out: string[] = []; const agg: Record<string, number> = {}
  const leader = target?.leaderId ? s.politicians.find(x => x.id === target.leaderId) : undefined
  for (const e of effs ?? []) {
    if (e.t === 'ind') { const k = e.k as keyof GameState['indicators']; const b = s.indicators[k]; s.indicators[k] = clamp(round1(b + e.d)); out.push(`${IND_LABEL[e.k] ?? e.k} ${signed(s.indicators[k] - b)}`) }
    else if (e.t === 'party' && target) { const b = target[e.k]; target[e.k] = clamp(round1(b + e.d)); out.push(`${pname(target)}: ${FIELD_LABEL[e.k]} ${signed(target[e.k] - b)}`) }
    else if (e.t === 'popular' && target) { const b = target.popularity; target.popularity = Math.max(0, round1(b + e.d)); out.push(`${pname(target)}: ${FIELD_LABEL.popularity} ${signed(target.popularity - b)}`) }
    else if (e.t === 'coalition') { for (const p of coalitionParties(s)) p[e.k] = clamp(round1(p[e.k] + e.d)); agg[e.k] = (agg[e.k] ?? 0) + e.d }
    else if (e.t === 'mem' && leader) { remember(s, leader.id, { kind: e.kind, text: e.text, weight: e.w }); out.push(`${leader.name} זוכר/ת: ${e.text}`) }
  }
  for (const [k, d] of Object.entries(agg)) out.push(`כל שותפי הקואליציה: ${FIELD_LABEL[k]} ${signed(d)}`)
  return out
}

export function costOf(def: DirActionDef): number { return def.nation ? NATION_ACTIONS.find(a => a.id === def.nation)?.cost ?? def.capital : def.capital }

export function directorAct(s: GameState, act: string, target?: string) {
  const d = s.director; if (!d) throw new GameError('הלולאה החודשית לא פעילה.', 'NO_DIRECTOR')
  const def = DIR_ACTIONS.find(a => a.id === act); if (!def) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (s.phase !== 'simulation') throw new GameError('אפשר לפעול רק בשלב סימולציית הממשלה.', 'WRONG_PHASE')
  if (d.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש. סיימו את החודש כדי להמשיך.', 'NO_ACTIONS')
  if (def.target !== 'none' && !targetsOf(s, def).some(t => t.id === target)) throw new GameError('בחרו יעד תקף לפעולה.', 'BAD_TARGET')
  const n = ensureNation(s); const cost = costOf(def)
  if (n.capital < cost) throw new GameError(`אין מספיק הון פוליטי (נדרש ${cost}, יש ${round1(n.capital)}).`, 'NO_CAPITAL')
  const party = def.target === 'locality' ? undefined : s.parties.find(p => p.id === target)
  const tl = target ? targetsOf(s, def).find(t => t.id === target)?.label.replace(/ \(\d+\)$/, '') : undefined
  let rec: DirDone
  if (def.nation) {
    nationAct(s, def.nation, target)
    rec = { act, label: def.label, cat: def.cat, target, targetLabel: tl, ok: null, chance: null, text: 'הפעולה בוצעה. ההשפעה מתפתחת בחודשים הקרובים.', month: d.month, changes: [`הון פוליטי −${cost}`] }
  } else {
    const ch = chanceOf(s, def, target); const rng = new Rng(s); const ok = rng.chance(ch.p ?? 1)
    const changes = applyEffects(s, ok ? def.ok : def.fail, party)
    if (cost) { n.capital = round1(n.capital - cost); changes.push(`הון פוליטי −${cost}`) }
    rec = { act, label: def.label, cat: def.cat, target, targetLabel: tl, ok, chance: ch.p, text: (ok ? def.okText : def.failText) ?? '', month: d.month, changes }
  }
  d.actionsLeft -= 1; d.done.push(rec); recordStats(s, def, rec)
  logEvent(s, 'player', 'director', `${def.label}${tl ? ` – ${tl}` : ''}${rec.ok === null ? '' : rec.ok ? ' (הצליח)' : ' (נכשל)'}`)
}

function recordStats(s: GameState, def: DirActionDef, rec: DirDone) {
  const win = rec.ok === true || rec.ok === null
  if (def.id === 'localFund') bumpStat(s, 'localFunds')
  if (!win) return
  if (['meetLeader', 'mediate', 'coalitionDeal'].includes(def.id)) bumpStat(s, 'negotiationsWon')
  if (def.id === 'coalitionDeal') bumpStat(s, 'dealsMade')
  if (['convention', 'internalPeace'].includes(def.id)) bumpStat(s, 'partyWork')
  if (def.cat === 'media') bumpStat(s, 'mediaWins')
  if (def.id === 'legislate') bumpStat(s, 'legislateOk')
}

/** Any budgeted game action outside the catalog (e.g. the Nation page) also draws on the month's budget while the loop is active. */
export function chargeDirectorAction(s: GameState) {
  const d = s.director; if (!d) return
  if (d.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש. סיימו את החודש כדי להמשיך.', 'NO_ACTIONS')
  d.actionsLeft -= 1
}

/* ───────── briefing (pure: derived from the live state) ───────── */
export interface Briefing {
  national: { id: string; label: string; value: number; suffix?: string; delta?: number; tone: 'good' | 'bad' | 'warn' | undefined; note?: string }[]
  developments: string[]
  urgent: { kind: 'event' | 'budget' | 'coalition' | 'election'; text: string; route?: string }[]
  opportunities: { text: string; act: string; target?: string; why: string }[]
}
export function buildBriefing(s: GameState): Briefing {
  const d = s.director; const i = s.indicators; const base = d?.snap.ind
  const dl = (k: string) => base ? round1(i[k as keyof typeof i] - (base[k] ?? 0)) : undefined
  const tone = (v: number, bad = 40, good = 65) => (v < bad ? 'bad' : v >= good ? 'good' : undefined) as 'bad' | 'good' | undefined
  const m = majorityInfo(s)
  const storyOpp = s.storylines.filter(x => x.status === 'active' && x.kind === 'opposition_campaign').length
  const national: Briefing['national'] = [
    { id: 'stab', label: 'יציבות הממשלה', value: i.coalitionStability, delta: dl('coalitionStability'), tone: tone(i.coalitionStability) },
    { id: 'eco', label: 'מצב כלכלי', value: i.economyCondition, delta: dl('economyCondition'), tone: tone(i.economyCondition) },
    { id: 'sec', label: 'מצב ביטחוני', value: i.securityCondition, delta: dl('securityCondition'), tone: tone(i.securityCondition) },
    { id: 'sat', label: 'שביעות רצון ציבורית', value: i.publicSupport, delta: dl('publicSupport'), tone: tone(i.publicSupport) },
    { id: 'coal', label: 'עוצמת הקואליציה', value: coalitionSeats(s), suffix: ' / 120', tone: m.hasMajority ? 'good' : 'bad', note: m.hasMajority ? `רוב (+${m.margin})` : 'ממשלת מיעוט' },
    { id: 'opp', label: 'פעילות האופוזיציה', value: oppositionSeats(s), suffix: ' מנד׳', tone: storyOpp ? 'warn' : undefined, note: storyOpp ? `${storyOpp} מסעות פעילים` : 'שקט יחסי' },
  ]
  const urgent: Briefing['urgent'] = []
  const ev = s.events.find(e => e.id === s.currentEventId)
  if (ev && ev.status === 'pending') urgent.push({ kind: 'event', text: `${ev.title} – נדרשת החלטה`, route: 'overview' })
  if (!s.economy.budgetApproved) urgent.push({ kind: 'budget', text: `התקציב טרם אושר (${s.economy.budgetOverdueMonths} חודשי איחור)`, route: 'economy' })
  if (!m.hasMajority) urgent.push({ kind: 'coalition', text: 'לקואליציה אין רוב – כל הצבעה בסיכון', route: 'knesset' })
  if (s.settings.electionDate) urgent.push({ kind: 'election', text: `בחירות מתוכננות ל-${formatDate(s.settings.electionDate)}`, route: 'elections' })

  const developments: string[] = []
  const seq = d?.snap.logSeq ?? 0
  for (const l of [...(s.log ?? [])].reverse()) { if (l.seq <= seq) break; if ((l.source === 'ai' || l.source === 'system') && l.kind !== 'tick' && l.kind !== 'director') developments.push(l.text) }
  if (d?.report) developments.unshift(...(d.report.moves ?? []).map(m => m.text), ...d.report.world.slice(0, 2))
  const since = d?.report?.from ?? d?.snap.date ?? s.currentDate
  for (const n of s.news) if (n.date > since) developments.push(n.headline)
  const dev = [...new Set(developments)].slice(0, DC.briefing.developments)

  const o = DC.opportunity; const opps: Briefing['opportunities'] = []; const co = coalitionParties(s)
  for (const ag of Object.values(d?.agendas ?? {})) {
    if (ag.goal !== 'retaliate') continue
    const pt = s.parties.find(x => x.id === ag.partyId); const ld = s.politicians.find(x => x.id === ag.personId)
    if (pt && ld) opps.push({ text: `${ld.name} (${pname(pt)}) פועל/ת נגדך. ${ag.reason}. פגישה אישית עשויה לרכך`, act: 'meetLeader', target: pt.id, why: 'שחקן פגוע' })
  }
  const worst = [...co].sort((a, b) => a.satisfaction - b.satisfaction)[0]
  if (worst && worst.satisfaction < o.lowSatisfaction) opps.push({ text: `${pname(worst)} לא מרוצה (${Math.round(worst.satisfaction)}). הסכם או פגישה ימנעו מרד`, act: 'coalitionDeal', target: worst.id, why: 'שביעות רצון נמוכה של שותף' })
  if (i.coalitionTension > o.highTension) opps.push({ text: `מתח קואליציוני גבוה (${Math.round(i.coalitionTension)}). תיווך יכול להוריד אותו`, act: 'mediate', why: 'מתח גבוה' })
  const split = [...co].sort((a, b) => a.unity - b.unity)[0]
  if (split && split.unity < o.lowUnity) opps.push({ text: `${pname(split)} מפולגת מבפנים (${Math.round(split.unity)}). יישוב הסכסוך ישפר יציבות`, act: 'internalPeace', target: split.id, why: 'אחדות פנימית נמוכה' })
  if (i.publicSupport < o.lowSupport) opps.push({ text: `התמיכה הציבורית נמוכה (${Math.round(i.publicSupport)}). קמפיין או מסיבת עיתונאים`, act: 'nationalCampaign', why: 'תמיכה נמוכה' })
  if (ensureNation(s).capital < o.lowCapital) opps.push({ text: 'ההון הפוליטי נמוך. פעולות חינמיות (מסיבת עיתונאים, איום) לא יפגעו בו', act: 'pressConf', why: 'הון נמוך' })
  return { national, developments: dev, urgent, opportunities: opps.slice(0, DC.briefing.opportunities) }
}

/* ───────── resolution ───────── */
function buildReport(before: GameState, s: GameState, d: DirectorState, lines: string[], stopped?: string): DirectorReport {
  const snap = d.snap; const sig = DC.significant
  const indicators = REPORT_IND.map(k => ({ key: k, label: IND_LABEL[k], before: snap.ind[k] ?? 0, after: s.indicators[k as keyof typeof s.indicators] }))
    .filter(x => Math.abs(x.after - x.before) >= sig.indicator).sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before)).slice(0, 6)
  const benefited: DirectorReport['benefited'] = []; const harmed: DirectorReport['harmed'] = []
  for (const p of s.parties) {
    const o = snap.parties[p.id]; if (!o || (o.seats === 0 && p.seats === 0)) continue
    const dp = p.popularity - o.pop; const ds = p.satisfaction - o.sat; const dl = p.loyalty - o.loy; const parts: string[] = []
    if (Math.abs(dp) >= sig.popularity) parts.push(`סקרים ${signed(dp)}`)
    if (Math.abs(ds) >= sig.satisfaction) parts.push(`שביעות רצון ${signed(ds)}`)
    if (Math.abs(dl) >= sig.loyalty) parts.push(`נאמנות ${signed(dl)}`)
    if (p.status !== o.status) parts.push(`מעמד: ${STATUS_LABEL[o.status as Party['status']] ?? o.status} ← ${STATUS_LABEL[p.status]}`)
    if (!parts.length) continue
    const score = dp * 3 + ds * 0.3 + dl * 0.3
    ;(score >= 0 ? benefited : harmed).push({ id: p.id, name: pname(p), text: parts.join(' · ') })
  }
  const known = new Set(snap.eventIds); const events: DirectorReport['events'] = []
  for (const e of s.events) { if (!known.has(e.id) && e.status !== 'resolved') events.push({ title: e.title, severity: e.severity as Severity, kind: 'new' }) }
  for (const e of s.events) { if (known.has(e.id) && e.status === 'resolved') events.push({ title: e.title, severity: e.severity as Severity, kind: 'closed' }) }
  const relations: string[] = []
  for (const p of s.politicians) for (const m of p.memory ?? []) if (m.date >= snap.date) relations.push(`${p.name}: ${m.text}`)
  const carry: string[] = []
  for (const e of s.events.filter(x => x.status === 'ongoing')) carry.push(`משבר מתמשך: ${e.title}`)
  if (s.scheduled.length) carry.push(`${s.scheduled.length} השפעות מדיניות נדחות עדיין בדרך (למשל: ${s.scheduled[0].label})`)
  const pend = s.government.agreements.filter(a => a.fulfilled === null).length
  if (pend) carry.push(`${pend} הסכמים קואליציוניים טרם יושמו`)
  const ok = d.done.filter(x => x.ok === true).length; const bad = d.done.filter(x => x.ok === false).length
  const headline = d.done.length ? `${d.done.length} פעולות: ${ok} הצליחו${bad ? `, ${bad} נכשלו` : ''}` : 'חודש בלי התערבות – העולם התקדם לבד'
  void before
  return { month: d.month, from: snap.date, to: s.currentDate, headline, actions: [...d.done], indicators, benefited, harmed, events, relations: [...new Set(relations)].slice(0, 8), carry, world: lines.slice(0, 8), stopped, directorOps: directorOpsOf(s).slice(0, 12) }
}

/** Resolve the month: N weekly ticks (only the last may raise a new decision event), then diff the world against the month-start snapshot. */
import { agreementsMonth } from './commitments'
import { cabinetMonth } from './cabinet24'
import { mdeskMonth } from './ministryDesk'
export function endDirectorMonth(input: GameState): GameState {
  const d0 = input.director; if (!d0) throw new GameError('הלולאה החודשית לא פעילה.', 'NO_DIRECTOR')
  if (input.phase !== 'simulation') throw new GameError('אפשר לסיים חודש רק בשלב סימולציית הממשלה.', 'WRONG_PHASE')
  let s = input; const lines: string[] = []; let stopped: string | undefined
  const prev = s.settings.turnLength
  for (let t = 0; t < DC.ticksPerMonth; t++) {
    s.settings.turnLength = 'week'
    try { const r = advanceTurn(s, { force: true, noEvent: true }); s = r.state; lines.push(...r.summary.lines) } finally { s.settings.turnLength = prev }
    if (s.phase !== 'simulation') { stopped = 'נפתחו בחירות או שהמערכת עברה שלב – החודש נקטע'; break }
  }
  const d = s.director!
  if (s.phase === 'simulation') { cabinetMonth(s); mdeskMonth(s); agreementsMonth(s); pendingTick(s) }
  const moves = s.phase === 'simulation' ? actorTick(s) : []
  const raised = s.phase === 'simulation' ? raiseMonthlyEvent(s, lines) : null
  const objectives = s.phase === 'simulation' ? objectivesTick(s) : undefined
  const report = buildReport(input, s, d, lines, stopped); report.moves = moves; report.objectives = objectives; report.quiet = raised?.quiet; report.event = raised?.event
  d.reports.unshift(report); d.reports.length = Math.min(d.reports.length, DC.reportsKept)
  d.report = report; d.month += 1; d.actionsLeft = d.actionsMax; d.done = []
  refreshAgendas(s)
  d.snap = snapshotDirector(s)
  logEvent(s, 'system', 'director', `חודש ${report.month} הסתיים: ${report.headline}`)
  return s
}

/* ───────── Phase D-C: the month's event comes from the state ───────── */
export function tensionScore(s: GameState): number {
  const w = DC.events.tensionWeights; const i = s.indicators
  const hostile = Object.values(s.director?.agendas ?? {}).filter(a => a.goal === 'retaliate' || a.goal === 'topple').length
  return clamp(i.coalitionTension * w.coalitionTension + (100 - i.coalitionStability) * w.instability + (100 - i.publicSupport) * w.lowSupport + s.events.filter(e => e.status === 'ongoing').length * w.ongoing + hostile * w.hostileActor, 0, 100)
}
export function eventBoost(s: GameState, category: string): { m: number; why: string | null } {
  const b = DC.events.boost; const i = s.indicators
  if (category === 'coalition' && i.coalitionTension > 50) return { m: 1 + (i.coalitionTension - 50) * b.coalitionPerPoint * 10, why: `המתח הקואליציוני גבוה (${Math.round(i.coalitionTension)})` }
  if (category === 'economy' && i.economyCondition < b.economyBelow) return { m: b.economyBoost, why: `המצב הכלכלי חלש (${Math.round(i.economyCondition)})` }
  if (category === 'security' && i.securityCondition < b.securityBelow) return { m: b.securityBoost, why: `המצב הביטחוני רעוע (${Math.round(i.securityCondition)})` }
  if ((category === 'society' || category === 'religion') && i.publicSupport < b.supportBelow) return { m: b.societyBoost, why: `התמיכה הציבורית נמוכה (${Math.round(i.publicSupport)})` }
  return { m: 1, why: null }
}
function postEvent(s: GameState, ev: GameEvent) {
  s.events.push(ev); s.currentEventId = ev.id
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: ev.title, summary: ev.background.slice(0, 140), category: catOf(ev.category), severity: ev.severity, partyIds: ev.actors, outlet: 'הערכת מצב (בדיוני)' })
  s.news.length = Math.min(s.news.length, 150)
}
/** A due consequence first; otherwise sometimes a quiet month (capital to build); otherwise an event weighted by the live tensions, with its reasons. */
export function raiseMonthlyEvent(s: GameState, lines: string[]): { quiet?: boolean; event?: NonNullable<DirectorReport['event']> } | null {
  const d = s.director!; const cur = s.events.find(e => e.id === s.currentEventId)
  if (cur?.status === 'pending') return null
  const rng = new Rng(s); const chain = takeDueChain(s)
  if (chain && templateOf(chain.templateId)) {
    const t = templateOf(chain.templateId)!; const ev = buildEvent(s, t, rng)
    ev.chain = { parentId: chain.parentId, parentTitle: chain.parentTitle, because: chain.because }; ev.why = [chain.because, ...(t.why?.(s) ?? [])]
    postEvent(s, ev); lines.push(`תוצאה מאוחרת של "${chain.parentTitle}": ${ev.title}`)
    return { event: { title: ev.title, why: ev.why, chained: true } }
  }
  const q = DC.events.quiet; const score = tensionScore(s)
  if (d.month >= q.minMonth && rng.chance(clamp(q.base - score * q.perPoint, 0, q.max))) {
    const n = ensureNation(s); n.capital = Math.min(ncfg.organization.capitalMax, round1(n.capital + q.capital))
    lines.push(`חודש שקט: אין משבר חדש, וההון הפוליטי עלה ב-${q.capital}. זמן טוב לבנות יחסים ולהכין מהלכים.`)
    return { quiet: true }
  }
  const pool = templateWeights(s).map(w => ({ item: w.item, weight: w.weight * eventBoost(s, w.item.category).m }))
  const t = rng.weighted(pool) ?? TEMPLATE_BY_ID['agreement-dispute']; const ev = buildEvent(s, t, rng)
  ev.why = whyOf(s, t)
  postEvent(s, ev)
  return { event: { title: ev.title, why: ev.why, chained: false } }
}
export function whyOf(s: GameState, t: { id: string; category: string; why?: (s: GameState) => string[] }): string[] {
  const b = eventBoost(s, t.category).why; const w = [...(t.why?.(s) ?? []), ...(b ? [b] : [])]
  return w.length ? w : [`אירוע ${CATEGORY_HE[t.category] ?? ''} שנבחר לפי מצב העולם החודש`]
}
const CATEGORY_HE: Record<string, string> = { coalition: 'קואליציוני', security: 'ביטחוני', economy: 'כלכלי', society: 'חברתי', religion: 'דתי', law: 'משפטי', foreign: 'מדיני' }
