import type { ConsequenceReport, Effect, GameState, Stance, TimelineEntry } from '../types'
import { applyEffects, diffChanges, snapshot, makeHeadlines } from './consequences'
import { checkDepartures, reactGroups, reactParties, recomputeDerived, weightedApproval, type ReasonBag } from './politics'
import { scheduleEffects } from './economy'
import { Rng } from './rng'
import { uid } from '../utils/misc'

export interface ActionSpec {
  label: string
  kind: TimelineEntry['kind']
  stance: Stance
  effects: Effect[]
  delayed?: { afterMonths: number; effects: Effect[]; label: string }[]
  actors?: string[]
  strength?: number
  volatility?: number
  fulfills?: string
  overridden?: boolean
  headline?: boolean
}

/**
 * Generic "player action → simulated consequences" runner (policies, omnipotent commands).
 * Mutates the draft `s` and returns a report. Callers pass a cloned state.
 */
export function runAction(s: GameState, a: ActionSpec): ConsequenceReport {
  const rng = new Rng(s); const bag: ReasonBag = new Map()
  const before = snapshot(s); const prevInd = { ...s.indicators }; const appBefore = weightedApproval(s)
  const prevStatus = Object.fromEntries(s.parties.map(p => [p.id, p.status]))
  const applied = applyEffects(s, a.effects, a.volatility ?? 0.2, rng, bag)
  const ctx = { actors: a.actors ?? [], fulfills: a.fulfills, strength: a.strength ?? 0.8, label: a.label.slice(0, 40) }
  const hasStance = Object.keys(a.stance).length > 0
  const pr = hasStance && s.phase === 'simulation' ? reactParties(s, a.stance, ctx, bag) : { coalition: [], opposition: [], oppositionHostility: 0 }
  const groups = hasStance ? reactGroups(s, a.stance, applied, ctx, bag) : []
  const departures = s.phase === 'simulation' ? checkDepartures(s, rng, prevStatus) : []
  for (const d of a.delayed ?? []) scheduleEffects(s, d.label, d.effects, d.afterMonths, uid('sch'))
  recomputeDerived(s, prevInd, bag, appBefore)
  const changes = diffChanges(before, snapshot(s), bag)
  const sc = s.indicators.publicSupport - prevInd.publicSupport
  const headlines = a.headline === false ? [] : makeHeadlines(s, a.label, '', sc, rng).map(h => ({ ...h, headline: h.headline.replace(': –', ':') }))
  for (const h of headlines) s.news.unshift({ id: uid('news'), date: s.currentDate, headline: h.headline, summary: `${h.outlet} (בדיוני)`, category: 'politics', severity: 'moderate', partyIds: [], outlet: h.outlet })
  s.news.length = Math.min(s.news.length, 150)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: a.kind, text: a.label })
  const report: ConsequenceReport = {
    decisionId: uid('act'), turn: s.currentTurn, date: s.currentDate, eventTitle: a.label, interpretation: a.overridden ? 'פעולת כל-יכול: התוצאה נקבעה על ידי השחקן, והשלכות מדומות.' : a.label,
    changes, coalitionReactions: pr.coalition, oppositionReactions: pr.opposition,
    oppositionSummary: pr.oppositionHostility > 0.4 ? 'האופוזיציה מוחה נגד המהלך.' : 'תגובת האופוזיציה מתונה.', groups, headlines,
    economicNote: (a.delayed?.length ? 'השפעות נוספות יתממשו בעתיד לפי לוח הזמנים של המדיניות.' : ''), longTerm: [], departures, overridden: !!a.overridden,
  }
  return report
}
