import type { GameState, ObjTier, Objective, ObjectiveReport, Party } from '../types'
import cfgRaw from '../../config/objectives.json'
import { coalitionParties, coalitionSeats } from './coalition'
import { logEvent } from './log'
import { bumpStat, hasEditorOverride, statOf } from './dirstats'
import { ncfg, ensureNation } from './nation'
import { clamp, round1 } from '../utils/misc'

/** Phase D-D: short/medium/long objectives generated from the live state, and achievements that need real play (counters and state - never menu clicks). Numbers: config/objectives.json. */
interface Tmpl { id: string; tier: ObjTier; priority: number; title: string; metric: string; op: '>=' | '+='; target: number; months: number; param?: 'worstCoalitionParty' | 'lowestUnityCoalitionParty'; when: { metric: string; op: '<'; value: number }; why: string; helpers: string[] }
interface Ach { id: string; title: string; desc: string; metric: string; target: number; also?: { metric: string; target: number } }
export const OC = cfgRaw as unknown as { slots: Record<ObjTier, number>; rewardCapital: Record<ObjTier, number>; cooldownMonths: number; stableStabilityThreshold: number; localHappyThreshold: number; templates: Tmpl[]; achievements: Ach[] }
export const ACHIEVEMENTS = OC.achievements
export const TIER_LABEL: Record<ObjTier, string> = { short: 'קצר טווח', medium: 'בינוני', long: 'ארוך טווח' }
const pname = (p: Party) => p.shortName || p.hebrewName || p.name

export function metricValue(s: GameState, metric: string): number {
  const [k, arg] = metric.split(':')
  switch (k) {
    case 'ind': return s.indicators[arg as keyof typeof s.indicators] ?? 0
    case 'sat': return s.parties.find(p => p.id === arg)?.satisfaction ?? 0
    case 'unity': return s.parties.find(p => p.id === arg)?.unity ?? 0
    case 'stat': return statOf(s, arg)
    case 'seats': return coalitionSeats(s)
    case 'localsHappy': return Object.values(s.nation?.local ?? {}).filter(l => l.satisfaction >= OC.localHappyThreshold).length
    case 'coalitionPoll': return round1(coalitionParties(s).reduce((a, p) => a + p.popularity, 0))
    case 'govAge': { const f = s.government.formationDate; return f ? Math.max(0, Math.floor((Date.parse(s.currentDate) - Date.parse(f)) / (30.44 * 864e5))) : 0 }
  }
  return 0
}
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')

function paramOf(s: GameState, t: Tmpl): Party | null | undefined {
  if (!t.param) return undefined
  const co = coalitionParties(s).filter(p => p.seats > 0)
  if (t.param === 'worstCoalitionParty') return [...co].sort((a, b) => a.satisfaction - b.satisfaction || a.id.localeCompare(b.id))[0] ?? null
  return [...co].sort((a, b) => a.unity - b.unity || a.id.localeCompare(b.id))[0] ?? null
}

/** Progress 0..1 and the live value, for display. */
export function progressOf(s: GameState, o: Objective): { value: number; frac: number; done: boolean } {
  const value = metricValue(s, o.metric)
  const gained = o.op === '+=' ? value - o.baseline : value
  const need = o.target
  const from = o.op === '+=' ? 0 : Math.min(o.baseline, need)
  const frac = need === from ? 1 : clamp((gained - from) / (need - from), 0, 1)
  return { value, frac, done: gained >= need }
}

export function refreshObjectives(s: GameState, rep?: ObjectiveReport) {
  const d = s.director; if (!d) return
  d.objectives ??= []; d.objDone ??= []
  for (const tier of ['short', 'medium', 'long'] as ObjTier[]) {
    let free = OC.slots[tier] - d.objectives.filter(o => o.tier === tier).length
    if (free <= 0) continue
    for (const t of OC.templates.filter(x => x.tier === tier).sort((a, b) => a.priority - b.priority)) {
      if (free <= 0) break
      const party = paramOf(s, t); if (t.param && !party) continue
      const sub = { p: party?.id ?? '', party: party ? pname(party) : '' }
      const metric = fill(t.metric, sub); const whenMetric = fill(t.when.metric, sub); const cur = metricValue(s, whenMetric)
      if (!(cur < t.when.value)) continue
      const inst = `${t.id}${party ? ':' + party.id : ''}`
      if (d.objectives.some(o => o.tmpl === t.id)) continue
      const past = d.objDone.filter(x => x.id === t.id)
      if (past.some(x => x.status === 'done' && t.tier !== 'short')) continue
      if (past.some(x => d.month - x.month < OC.cooldownMonths)) continue
      const o: Objective = { id: inst, tmpl: t.id, tier, title: fill(t.title, sub), why: fill(t.why, { ...sub, v: String(Math.round(cur * 10) / 10) }), metric, op: t.op, target: t.target, baseline: metricValue(s, metric), startMonth: d.month, deadlineMonth: d.month + t.months, helpers: t.helpers }
      d.objectives.push(o); free--
      rep?.created.push({ title: o.title, tier })
    }
  }
}

/** Month end: update streak counters, close finished/expired objectives (reward once), unlock achievements, fill empty slots. */
export function objectivesTick(s: GameState): ObjectiveReport {
  const d = s.director!; const rep: ObjectiveReport = { done: [], expired: [], created: [], achievements: [] }
  d.stats ??= {}; d.objectives ??= []; d.objDone ??= []
  // Phase D-F: a month in which the editor rewrote the world directly closes nothing (progress is kept, nothing is paid or unlocked)
  const held = hasEditorOverride(s)
  if (held) rep.held = 'בחודש הזה בוצעה עקיפה ישירה של העולם (פעולת במאי), ולכן יעדים והישגים לא נסגרים החודש. ההתקדמות נשמרת.'
  else if (s.indicators.coalitionStability >= OC.stableStabilityThreshold) bumpStat(s, 'monthsStable'); else d.stats.monthsStable = 0
  const keep: Objective[] = []
  for (const o of d.objectives) {
    const pr = progressOf(s, o)
    if (pr.done && !held) {
      const reward = OC.rewardCapital[o.tier]; const n = ensureNation(s); n.capital = Math.min(ncfg.organization.capitalMax, round1(n.capital + reward))
      d.objDone.push({ id: o.tmpl, title: o.title, tier: o.tier, month: d.month, status: 'done' }); if (o.tier === 'long') bumpStat(s, 'longDone')
      rep.done.push({ title: o.title, tier: o.tier, reward }); logEvent(s, 'system', 'objective', `יעד הושג: ${o.title}`)
    } else if (d.month >= o.deadlineMonth && !(held && pr.done)) {
      d.objDone.push({ id: o.tmpl, title: o.title, tier: o.tier, month: d.month, status: 'expired' }); rep.expired.push({ title: o.title, tier: o.tier }); logEvent(s, 'system', 'objective', `יעד פג: ${o.title}`)
    } else { if (held && pr.done) o.deadlineMonth = d.month + 1; keep.push(o) } // a goal reached in a held month gets one more month to be closed cleanly
  }
  d.objectives = keep; d.objDone = d.objDone.slice(-60)
  d.achievements ??= {}
  for (const a of ACHIEVEMENTS) {
    if (d.achievements[a.id] || held) continue
    if (metricValue(s, a.metric) >= a.target && (!a.also || metricValue(s, a.also.metric) >= a.also.target)) {
      d.achievements[a.id] = { month: d.month, date: s.currentDate }; rep.achievements.push({ id: a.id, title: a.title, desc: a.desc }); logEvent(s, 'system', 'achievement', `הישג: ${a.title}`)
    }
  }
  refreshObjectives(s, rep)
  return rep
}
