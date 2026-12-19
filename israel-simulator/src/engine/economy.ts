import type { Economy, EconKey, Effect, EffectKey, GameState, IndicatorKey, Indicators } from '../types'
import { clamp, round1, addMonths, monthsOf } from '../utils/misc'
import { Rng } from './rng'
import cfgEco from '../../config/economy.json'

const X = cfgEco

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
  const noise = () => rng.range(-X.noise, X.noise) * Math.sqrt(months)
  const sec = s.nation?.security
  const secDrag = (55 - i.securityCondition) * X.growth.securityDrag + (sec ? Math.max(0, sec.threat - 50) * X.growth.securityThreat + (sec.reserves / 100) * X.growth.mobilization * 10 : 0)
  const g = X.growth
  const target = g.base + (e.investment - 60) * g.investment - Math.max(0, e.inflation - g.inflationOver) * g.inflationPenalty - Math.max(0, e.taxRevenue - g.taxOver) * g.taxPenalty - secDrag + (i.intlRelations - 55) * g.intl
  e.gdpGrowth = round1(clamp(e.gdpGrowth + (target - e.gdpGrowth) * Math.min(1, months * g.speed) + noise(), -8, 9))
  const n = X.inflation
  const infTarget = n.base + Math.max(0, e.deficit - n.deficitOver) * n.deficitPush + Math.max(0, e.gdpGrowth - n.growthOver) * n.growthPush + (e.expenditure - 40) * n.spendPush
  e.inflation = round1(clamp(e.inflation + (infTarget - e.inflation) * Math.min(1, months * n.speed) + noise() * n.noise, -2, 25))
  const u = X.unemployment
  const unTarget = u.base - (e.gdpGrowth - 2.5) * u.okun
  e.unemployment = round1(clamp(e.unemployment + (unTarget - e.unemployment) * Math.min(1, months * u.speed) + noise() * u.noise, 1.5, 25))
  const interest = X.interest.rate * (e.debt) * (1.2 - e.creditScore / 150)
  e.deficit = round1(clamp(e.expenditure - e.taxRevenue + interest * X.interest.share - X.interest.base, -3, 15))
  e.debt = round1(clamp(e.debt + (e.deficit - (e.debt * (e.gdpGrowth + e.inflation)) / 100) * f, 20, 200))
  e.costOfLiving = round1(clamp(e.costOfLiving * (1 + (e.inflation / 100) * f), 60, 300))
  e.housingIndex = round1(clamp(e.housingIndex * (1 + ((e.inflation + e.gdpGrowth * 0.8 + 1.5) / 100) * f * (0.7 + rng.next() * 0.6)), 50, 300))
  const v = X.investment
  e.investment = round1(clamp(e.investment + ((v.base + (i.securityCondition - 55) * v.security + (i.intlRelations - 55) * v.intl - Math.max(0, e.taxRevenue - 36) * v.taxPenalty - Math.max(0, e.deficit - 5) * v.deficitPenalty) - e.investment) * Math.min(1, months * v.speed), 0, 100))
  const c = X.credit
  const ratingTarget = c.base - Math.max(0, e.debt - c.debtOver) * c.debtPenalty - Math.max(0, e.deficit - c.deficitOver) * c.deficitPenalty + (i.securityCondition - 55) * c.security + (i.publicTrust - 45) * c.trust
  e.creditScore = round1(clamp(e.creditScore + (ratingTarget - e.creditScore) * Math.min(1, months * c.speed), 0, 100))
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
