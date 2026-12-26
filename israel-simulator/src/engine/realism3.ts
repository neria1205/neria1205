import type { BudgetDemand, BudgetPlan, GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/realism3.json'
import { inCoalition } from './coalition'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'

/** REALISM PHASE 3 – the real budget fight: each coalition partner's coalition-funds demand, the arrangements-law reforms and the one/two-year choice. */
export const R3 = cfgRaw as unknown as {
  demand: { byId: Record<string, number>; perSeat: number; min: number; max: number; grantSatisfaction: number; trimShare: number; trimSatisfaction: number; rejectSatisfaction: number; trimBlockProb: number; aiShare: number }
  reforms: { id: string; label: string; hint: string; deficit?: number; gdpGrowth?: number; inflation?: number; publicSupport?: number; stability?: number; security?: number }[]
  fiscal: { deficitWarn: number; creditHit: number; investmentHit: number; newsWarn: string }
  twoYear: { creditHit: number; investmentHit: number; news: string }
}
const pmPartyId = (s: GameState) => s.politicians.find(p => p.id === s.government.primeMinisterId)?.partyId
/** the table for this cycle: one coalition-funds demand per partner (the PM's own party asks for nothing) */
export function makePlan(s: GameState, year: number): BudgetPlan {
  const pp = pmPartyId(s); const D = R3.demand
  const demands: BudgetDemand[] = s.parties.filter(p => p.seats > 0 && p.id !== pp && (inCoalition(s, p.id) || s.government.externalSupportPartyIds.includes(p.id)))
    .sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))
    .map(p => ({ partyId: p.id, label: `כספים קואליציוניים: ${p.shortName}`, deficit: round1(clamp(D.byId[p.id] ?? p.seats * D.perSeat, D.min, D.max) * 100) / 100, status: 'open' as const }))
  return { year, demands, reforms: [], cycle: 'one' }
}
export const planOf = (s: GameState): BudgetPlan | undefined => s.economy.budgetPlan
export const planDeficit = (p: BudgetPlan): number => Math.round((p.demands.reduce((n, d) => n + (d.status === 'granted' ? d.deficit : d.status === 'trimmed' ? d.deficit * R3.demand.trimShare : 0), 0) + p.reforms.reduce((n, id) => n + (R3.reforms.find(r => r.id === id)?.deficit ?? 0), 0)) * 100) / 100
/** a partner that was turned down (or trimmed and flipped) votes against the budget */
export const blocksBudget = (s: GameState, partyId: string): boolean => { const d = s.economy.budgetPlan?.demands.find(x => x.partyId === partyId); return !!d && (d.status === 'rejected' || !!d.blocked) }
/** seats already committed behind the budget: the PM's party, partners without a pending demand, granted and trimmed partners */
export function committedSeats(s: GameState): number {
  const p = s.economy.budgetPlan; const pp = pmPartyId(s); const co = new Set(s.government.coalitionPartyIds); const ext = new Set(s.government.externalSupportPartyIds)
  return s.parties.reduce((n, x) => { if (!co.has(x.id) && !ext.has(x.id)) return n; const d = p?.demands.find(y => y.partyId === x.id)
    if (x.id === pp || !d || d.status === 'granted' || (d.status === 'trimmed' && !d.blocked)) return n + x.seats; return n }, 0)
}
const need = (s: GameState) => { const p = s.economy.budgetPlan; if (!p || s.economy.budgetApproved) throw new GameError('אין תקציב פתוח לדיון.', 'NO_BUDGET'); return p }
export function setDemand(s: GameState, partyId: string, choice: 'grant' | 'trim' | 'reject') {
  const p = need(s); const d = p.demands.find(x => x.partyId === partyId); if (!d) throw new GameError('אין דרישה כזו.', 'NO_DEMAND')
  const par = s.parties.find(x => x.id === partyId)!; const D = R3.demand
  const was = d.status; const sat = (st: BudgetDemand['status']) => (st === 'granted' ? D.grantSatisfaction : st === 'trimmed' ? D.trimSatisfaction : st === 'rejected' ? D.rejectSatisfaction : 0)
  d.status = choice === 'grant' ? 'granted' : choice === 'trim' ? 'trimmed' : 'rejected'; d.blocked = undefined
  par.satisfaction = clamp(par.satisfaction - sat(was) + sat(d.status))
  logEvent(s, 'player', 'budget', `${par.shortName}: ${choice === 'grant' ? 'דרישת הכספים אושרה' : choice === 'trim' ? 'דרישת הכספים קוצצה לחצי' : 'דרישת הכספים נדחתה'}`)
}
export function toggleReform(s: GameState, id: string, on: boolean) {
  const p = need(s); if (!R3.reforms.some(r => r.id === id)) throw new GameError('רפורמה לא מוכרת.', 'NO_REFORM')
  p.reforms = on ? [...new Set([...p.reforms, id])] : p.reforms.filter(x => x !== id)
}
export function setCycle(s: GameState, cycle: 'one' | 'two') { need(s).cycle = cycle }
/** at submit: trimmed partners may still flip against the budget */
export function rollBlocks(s: GameState, rng: Rng) { for (const d of s.economy.budgetPlan?.demands ?? []) if (d.status === 'trimmed' && d.blocked === undefined) d.blocked = rng.chance(R3.demand.trimBlockProb) }
/** an AI government settles the table without the player: every demand is trimmed, no reforms, one-year budget */
export function aiSettle(s: GameState) { const p = s.economy.budgetPlan; if (!p) return; for (const d of p.demands) if (d.status === 'open') d.status = 'trimmed' }
/** the budget passed: the fiscal effects of the table are applied once */
export function applyPlan(s: GameState) {
  const p = s.economy.budgetPlan; if (!p) return
  const e = s.economy; const i = s.indicators; const before = e.deficit
  const add = planDeficit(p); e.deficit = round1(e.deficit + add)
  for (const id of p.reforms) { const r = R3.reforms.find(x => x.id === id); if (!r) continue
    if (r.gdpGrowth) e.gdpGrowth = round1(e.gdpGrowth + r.gdpGrowth); if (r.inflation) e.inflation = round1(e.inflation + r.inflation)
    if (r.publicSupport) i.publicSupport = clamp(i.publicSupport + r.publicSupport); if (r.stability) i.coalitionStability = clamp(i.coalitionStability + r.stability); if (r.security) i.securityCondition = clamp(i.securityCondition + r.security) }
  const F = R3.fiscal
  if (e.deficit - before >= F.deficitWarn) { e.creditScore = clamp(e.creditScore - F.creditHit); e.investment = clamp(e.investment - F.investmentHit)
    s.news.unshift({ id: uid('news'), date: s.currentDate, headline: F.newsWarn, summary: `התקציב מוסיף ${round1(e.deficit - before)}% תוצר לגירעון.`, category: 'economy', severity: 'high', partyIds: [], outlet: 'הערכת מצב (בדיוני)' }) }
  if (p.cycle === 'two') { e.budgetCoversUntil = p.year + 1; e.creditScore = clamp(e.creditScore - R3.twoYear.creditHit); e.investment = clamp(e.investment - R3.twoYear.investmentHit)
    s.news.unshift({ id: uid('news'), date: s.currentDate, headline: R3.twoYear.news, summary: `תקציב דו-שנתי ל-${p.year} ול-${p.year + 1}.`, category: 'economy', severity: 'high', partyIds: [], outlet: 'הערכת מצב (בדיוני)' }) }
  logEvent(s, 'system', 'budget', `תקציב ${p.year} אושר: גירעון +${round1(e.deficit - before)}, ${p.reforms.length} רפורמות${p.cycle === 'two' ? ', תקציב דו-שנתי' : ''}`)
  delete e.budgetPlan
}
/** a two-year budget skips the next annual cycle */
export const coversNextCycle = (s: GameState, nextYear: number) => (s.economy.budgetCoversUntil ?? 0) >= nextYear
