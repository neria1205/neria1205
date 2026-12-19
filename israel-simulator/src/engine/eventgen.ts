import type { DecisionOption, GameEvent, GameState, Severity } from '../types'
import { EVENT_TEMPLATES, TEMPLATE_BY_ID, type EventTemplate } from '../data/events'
import { Rng } from './rng'
import { coalitionParties, majorityInfo } from './coalition'
import { uid } from '../utils/misc'

export const SEVERITY_ORDER: Severity[] = ['low', 'moderate', 'high', 'critical']
export const SEVERITY_LABEL: Record<Severity, string> = { low: 'נמוכה', moderate: 'בינונית', high: 'גבוהה', critical: 'קריטית' }
export const bumpSeverity = (s: Severity, d: number): Severity => SEVERITY_ORDER[Math.max(0, Math.min(3, SEVERITY_ORDER.indexOf(s) + d))]

export const CUSTOM_OPTION_SUFFIX = '-custom'

function recentTemplateIds(s: GameState, n = 5): string[] {
  return s.events.slice(-n).map(e => e.templateId)
}

export function templateWeights(s: GameState): { item: EventTemplate; weight: number }[] {
  const ongoing = new Set(s.events.filter(e => e.status === 'ongoing').map(e => e.templateId))
  const recent = recentTemplateIds(s)
  const m = majorityInfo(s)
  return EVENT_TEMPLATES.map(t => {
    let w = t.weight ? t.weight(s) : 1
    if (ongoing.has(t.id)) w = 0
    else if (recent.includes(t.id)) w *= 0.15
    if (t.id === 'no-confidence' && (m.minority || m.reliable < 58) && s.currentTurn > 1) w = Math.max(w, 2.5 + (61 - m.reliable) * 0.3)
    if (t.id === 'minister-resignation' && !s.government.ministries.some(x => x.active && x.ministerId)) w = 0
    if (t.id === 'budget-negotiation' && !s.economy.budgetApproved) w = 6
    return { item: t, weight: w }
  })
}

export function buildEvent(s: GameState, t: EventTemplate, rng: Rng): GameEvent {
  const id = uid('evt')
  const actorsInGame = (t.dynActors ? t.dynActors(s) : t.actors).filter(a => s.parties.some(p => p.id === a && p.seats > 0))
  if (!actorsInGame.length) {
    const co = [...coalitionParties(s)].sort((a, b) => a.satisfaction - b.satisfaction)
    if (co[0]) actorsInGame.push(co[0].id)
  }
  let severity = t.severity
  if (s.indicators.coalitionStability < 40 && t.category === 'coalition') severity = bumpSeverity(severity, 1)
  if (s.indicators.securityCondition < 35 && t.category === 'security') severity = bumpSeverity(severity, 1)
  if (s.indicators.economyCondition < 35 && t.category === 'economy') severity = bumpSeverity(severity, 1)
  if (s.indicators.securityCondition > 75 && t.category === 'security') severity = bumpSeverity(severity, -1)
  const dev = t.id === 'agreement-dispute' ? agreementDevelopment(s, t) : t.development
  const decisions: DecisionOption[] = t.options.map((o, i) => ({ ...o, id: `${id}-o${i + 1}`, effects: o.effects.map(e => ({ ...e })), stance: { ...o.stance } }))
  decisions.push({
    id: `${id}${CUSTOM_OPTION_SUFFIX}`, kind: 'custom', title: 'החלטה מותאמת אישית',
    description: 'כתבו בחופשיות כל פעולה. הסימולציה תפרש את הכוונה ותחשב השלכות.', stance: {}, effects: [], resolveChance: 0.5, volatility: 0.4,
  })
  void rng
  return {
    id, templateId: t.id, title: t.title, category: t.category, date: s.currentDate, background: t.background, development: dev,
    actors: actorsInGame, interests: t.interests, publicImplications: t.publicImplications, severity, status: 'pending',
    history: [{ date: s.currentDate, text: 'האירוע נפתח.' }], availableDecisions: decisions, possibleOutcomes: [...t.outcomes], persistent: t.persistent, fictional: true, why: t.why ? t.why(s) : undefined,
  }
}

function agreementDevelopment(s: GameState, t: EventTemplate): string {
  const pending = s.government.agreements.filter(a => a.fulfilled === null)
  if (!pending.length) return t.development
  const a = pending[Math.floor(pending.length / 2)]
  return `${t.development} לפי ההסכם: "${a.text.slice(0, 120)}" – טרם יושם.`
}

/** Pick the next main event deterministically from the seeded RNG. */
export function generateEvent(s: GameState, rng: Rng): GameEvent {
  const t = rng.weighted(templateWeights(s)) ?? TEMPLATE_BY_ID['agreement-dispute']
  const ev = buildEvent(s, t, rng)
  // coalition-dispute events name the most dissatisfied coalition party
  if (t.category === 'coalition' && !ev.actors.length) {
    const worst = [...coalitionParties(s)].sort((a, b) => a.satisfaction - b.satisfaction)[0]
    if (worst) ev.actors = [worst.id]
  }
  return ev
}
