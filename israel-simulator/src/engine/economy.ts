import type { Economy, EconKey, Effect, EffectKey, GameState, IndicatorKey, Indicators } from '../types'
import { clamp, round1, addMonths, monthsOf } from '../utils/misc'
import { Rng } from './rng'

/** Initial simulation values are GAME ASSUMPTIONS, not official statistics. */
export function defaultEconomy(): Economy {
  return {
    gdpGrowth: 2.2, inflation: 3.0, unemployment: 3.2, deficit: 4.5, debt: 69, costOfLiving: 100,
    expenditure: 40, taxRevenue: 35.5, defenseSpend: 5.5, housingIndex: 100, investment: 60,
    creditScore: 72, budgetApproved: true, budgetOverdueMonths: 0,
  }
}
export function defaultIndicators(): Indicators {
  return {
    coalitionStability: 70, publicSupport: 50, economyCondition: 60, securityCondition: 55, governmentPerformance: 55,
    coalitionTension: 30, publicTrust: 45, intlRelations: 55, healthcare: 55, education: 52, infrastructure: 55, socialCohesion: 48,
  }
}

export const INDICATOR_LABEL: Record<EffectKey, string> = {
  coalitionStability: 'יציבות הקואליציה', publicSupport: 'תמיכה ציבורית', economyCondition: 'מצב כלכלי', securityCondition: 'מצב ביטחוני',
  governmentPerformance: 'תפקוד הממשלה', coalitionTension: 'מתח קואליציוני', publicTrust: 'אמון הציבור', intlRelations: 'יחסי חוץ',
  healthcare: 'מערכת הבריאות', education: 'מערכת החינוך', infrastructure: 'תשתיות', socialCohesion: 'לכידות חברתית',
  gdpGrowth: 'צמיחת תוצר (%)', inflation: 'אינפלציה (%)', unemployment: 'אבטלה (%)', deficit: 'גירעון (% תוצר)', debt: 'חוב ציבורי (% תוצר)',
  costOfLiving: 'יוקר המחיה (מדד)', expenditure: 'הוצאה ממשלתית (% תוצר)', taxRevenue: 'הכנסות ממסים (% תוצר)', defenseSpend: 'הוצאות ביטחון (% תוצר)',
  housingIndex: 'מדד דיור', investment: 'השקעות (ציון)',
}
export const INDICATOR_KEYS: IndicatorKey[] = ['coalitionStability', 'publicSupport', 'economyCondition', 'securityCondition', 'governmentPerformance', 'coalitionTension', 'publicTrust', 'intlRelations', 'healthcare', 'education', 'infrastructure', 'socialCohesion']
export const ECON_KEYS: EconKey[] = ['gdpGrowth', 'inflation', 'unemployment', 'deficit', 'debt', 'costOfLiving', 'expenditure', 'taxRevenue', 'defenseSpend', 'housingIndex', 'investment']
/** Derived keys are recomputed by the simulation; authored effects never target them directly. */
export const DERIVED: IndicatorKey[] = ['coalitionStability', 'publicSupport', 'economyCondition', 'governmentPerformance', 'coalitionTension']
export const isIndicatorKey = (k: EffectKey): k is IndicatorKey => (INDICATOR_KEYS as string[]).includes(k)

const ECON_RANGE: Record<EconKey, [number, number]> = {
  gdpGrowth: [-8, 9], inflation: [-2, 25], unemployment: [1.5, 25], deficit: [-3, 15], debt: [20, 200], costOfLiving: [60, 300],
  expenditure: [25, 60], taxRevenue: [20, 50], defenseSpend: [2, 20], housingIndex: [50, 300], investment: [0, 100],
}
export function applyEffect(s: Pick<GameState, 'economy' | 'indicators'>, e: Effect) {
  const k = e.key
  if (isIndicatorKey(k)) s.indicators[k] = clamp(round1(s.indicators[k] + e.delta))
  else { const [lo, hi] = ECON_RANGE[k]; s.economy[k] = clamp(round1(s.economy[k] + e.delta), lo, hi) }
}

export function ratingLetter(score: number): string {
  const t: [number, string][] = [[92, 'AAA'], [86, 'AA+'], [80, 'AA'], [75, 'AA-'], [70, 'A+'], [65, 'A'], [60, 'A-'], [54, 'BBB+'], [48, 'BBB'], [42, 'BBB-'], [34, 'BB'], [24, 'B'], [0, 'CCC']]
  return t.find(([m]) => score >= m)![1]
}

export function economyCondition(e: Economy): number {
  return clamp(round1(60 + 7 * (e.gdpGrowth - 2.2) - 3.5 * (e.inflation - 3) - 4.5 * (e.unemployment - 3.5)
    - 2.5 * (e.deficit - 4.5) - 0.15 * (e.debt - 70) + 0.2 * (e.creditScore - 70) + 0.1 * (e.investment - 60)))
}

/** One economic tick covering `months` of in-game time. Deterministic given the RNG state. */
export function tickEconomy(s: GameState, months: number, rng: Rng) {
  const e = s.economy; const i = s.indicators; const f = months / 12
  const noise = () => rng.range(-0.25, 0.25) * Math.sqrt(months)
  const secDrag = (55 - i.securityCondition) * 0.012
  const taxRate = e.taxRevenue
  const target = 2.6 + (e.investment - 60) * 0.025 - Math.max(0, e.inflation - 4) * 0.18 - Math.max(0, taxRate - 36) * 0.12 - secDrag + (i.intlRelations - 55) * 0.01
  e.gdpGrowth = round1(clamp(e.gdpGrowth + (target - e.gdpGrowth) * Math.min(1, months * 0.25) + noise(), -8, 9))
  const infTarget = 2.5 + Math.max(0, e.deficit - 4) * 0.2 + Math.max(0, e.gdpGrowth - 3.5) * 0.3 + (e.expenditure - 40) * 0.05
  e.inflation = round1(clamp(e.inflation + (infTarget - e.inflation) * Math.min(1, months * 0.2) + noise() * 0.6, -2, 25))
  const unTarget = 3.5 - (e.gdpGrowth - 2.5) * 0.45
  e.unemployment = round1(clamp(e.unemployment + (unTarget - e.unemployment) * Math.min(1, months * 0.2) + noise() * 0.3, 1.5, 25))
  const interest = 0.012 * (e.debt) * (1.2 - e.creditScore / 150)
  e.deficit = round1(clamp(e.expenditure - e.taxRevenue + interest * 0.35 - 0.5, -3, 15))
  e.debt = round1(clamp(e.debt + (e.deficit - (e.debt * (e.gdpGrowth + e.inflation)) / 100) * f, 20, 200))
  e.costOfLiving = round1(clamp(e.costOfLiving * (1 + (e.inflation / 100) * f), 60, 300))
  e.housingIndex = round1(clamp(e.housingIndex * (1 + ((e.inflation + e.gdpGrowth * 0.8 + 1.5) / 100) * f * (0.7 + rng.next() * 0.6)), 50, 300))
  e.investment = round1(clamp(e.investment + ((60 + (i.securityCondition - 55) * 0.3 + (i.intlRelations - 55) * 0.3 - Math.max(0, e.taxRevenue - 36) * 2 - Math.max(0, e.deficit - 5) * 1.5) - e.investment) * Math.min(1, months * 0.2), 0, 100))
  const ratingTarget = 78 - Math.max(0, e.debt - 65) * 0.7 - Math.max(0, e.deficit - 4) * 3 + (i.securityCondition - 55) * 0.1 + (i.publicTrust - 45) * 0.05
  e.creditScore = round1(clamp(e.creditScore + (ratingTarget - e.creditScore) * Math.min(1, months * 0.1), 0, 100))
  i.economyCondition = economyCondition(e)
}

/** Apply any scheduled (delayed) effects that are due. Returns labels applied for reporting. */
export function applyScheduled(s: GameState): { label: string; effects: Effect[] }[] {
  const due = s.scheduled.filter(x => x.dueDate <= s.currentDate)
  s.scheduled = s.scheduled.filter(x => x.dueDate > s.currentDate)
  for (const d of due) for (const e of d.effects) applyEffect(s, e)
  return due.map(d => ({ label: d.label, effects: d.effects }))
}

export function scheduleEffects(s: GameState, label: string, effects: Effect[], afterMonths: number, id: string) {
  s.scheduled.push({ id, dueDate: addMonths(s.currentDate, Math.max(0, Math.round(afterMonths))), effects, label })
}

export { monthsOf }
