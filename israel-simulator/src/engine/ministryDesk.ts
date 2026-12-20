import type { GameState, MDesk, MDeskProject, Ministry } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/ministryDesk.json'
import { C24, addScore, cabOf, domainOfMin, fx, getPlayerCabinetRole, hash, isPM, playerDomains, spend, ministerOf, type Domain } from './cabinet24'
import { ratingLetter } from './economy'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'

/** Phase 84: the ministerial desk. Data-driven (config/ministryDesk.json): every ministry has 4 KPIs (Finance 6), 4 monthly levers (Finance 9), a budget in points, and delayed projects ("pipeline") that tick down on "סיום החודש". */
export interface Kpi { id: string; label: string; icon: string; src: string; good: 1 | -1; unit?: string; min?: number; max?: number; start?: number; dec?: number }
export interface Risk { label: string; chance: number; pol: { coal?: number; trust?: number } }
export interface Lever { label: string; icon: string; cost: number; delay: number; fx: Record<string, number>; pol: { trust?: number; coal?: number; def?: number }; risk?: Risk; grad?: boolean }
export interface DeskCfg { icon: string; sub: string; budget: number; kpis: Kpi[]; levers: Lever[] }
export const MD = cfgRaw as unknown as { budgetRefillPct: number; budgetCapMult: number; localRevert: number; inheritChance: number; inheritMinDelay: number; scoreBoostPerCost: number; riskScoreHit: number; fiscalRate: { min: number; max: number }; fallback: DeskCfg; domains: Record<string, DeskCfg> }

export interface DeskUnit { key: string; name: string; cfg: DeskCfg; domain?: Domain; ministry?: Ministry }
const customKey = (m: Ministry) => `m:${m.id}`
const unitOfDomain = (d: Domain): DeskUnit => ({ key: d.id, name: d.name, cfg: MD.domains[d.id] ?? MD.fallback, domain: d })
const unitOfMinistry = (m: Ministry): DeskUnit => ({ key: customKey(m), name: m.name, cfg: MD.fallback, ministry: m })
/** Custom (coalition-deal) ministries have no domain; they get the fallback desk. */
const customMinistries = (s: GameState) => s.government.ministries.filter(m => m.active && !domainOfMin(s, m))

/** Units the player can see: own portfolios; the PM can inspect and intervene in every ministry. */
export function deskUnits(s: GameState): DeskUnit[] {
  const id = s.career?.personId; if (!id || !s.career61) return []
  const pm = isPM(s); const mine = new Set(playerDomains(s))
  const doms = C24.domains.filter(d => pm || mine.has(d.id)).map(unitOfDomain)
  const mins = customMinistries(s).filter(m => pm || m.ministerId === id).map(unitOfMinistry)
  if (!pm) { const own = getPlayerCabinetRole(s).ministries; for (const m of own) if (!domainOfMin(s, m) && !mins.some(u => u.key === customKey(m))) mins.push(unitOfMinistry(m)) }
  const ownFirst = (u: DeskUnit) => (u.domain?.id === 'pm' ? 0 : mine.has(u.key) ? 1 : 2)
  return [...doms, ...mins].sort((a, b) => ownFirst(a) - ownFirst(b))
}
export const isOwnUnit = (s: GameState, u: DeskUnit) => { const id = s.career?.personId; return u.domain ? playerDomains(s).includes(u.domain.id) : u.ministry?.ministerId === id }

export function mdeskOf(s: GameState): MDesk { const c = cabOf(s); return c.mdesk ?? (c.mdesk = { budget: {}, local: {}, used: {}, pipe: [], inhDone: {}, month: c.month }) }
const cabMonth = (s: GameState) => cabOf(s).month
export const budgetOf = (s: GameState, u: DeskUnit) => Math.round(s.cabinet24?.mdesk?.budget[u.key] ?? u.cfg.budget)
const localKey = (u: string, k: string) => `${u}.${k}`

/* ───────── KPI values ───────── */
export function kpiRaw(s: GameState, unit: string, k: Kpi): number {
  const [kind, key] = k.src.split(':')
  if (kind === 'econ') return s.economy[key as 'inflation']
  if (kind === 'ind') return s.indicators[key as 'healthcare']
  if (kind === 'fiscal') return s.fiscal?.interestRate ?? 4
  if (kind === 'credit') return s.economy.creditScore
  return s.cabinet24?.mdesk?.local[localKey(unit, k.id)] ?? k.start ?? 50
}
function kpiAdd(s: GameState, unit: string, k: Kpi, delta: number, reason: string) {
  const [kind, key] = k.src.split(':')
  if (kind === 'econ' || kind === 'ind') fx(s, key, delta, reason)
  else if (kind === 'credit') fx(s, 'creditScore', delta, reason)
  else if (kind === 'fiscal') { if (s.fiscal) s.fiscal.interestRate = clamp(Math.round((s.fiscal.interestRate + delta) * 100) / 100, MD.fiscalRate.min, MD.fiscalRate.max) }
  else { const md = mdeskOf(s); const kk = localKey(unit, k.id); const cur = md.local[kk] ?? k.start ?? 50; md.local[kk] = Math.round(clamp(cur + delta, k.min ?? 0, k.max ?? 100) * 10) / 10 }
}
export function fmtKpi(k: Kpi, v: number): string {
  if (k.src === 'credit') return ratingLetter(v)
  const d = k.dec ?? 0; return `${v.toFixed(d)}${k.unit ?? ''}`
}
export type Tone = 'emerald' | 'amber' | 'red'
export interface KpiView { kpi: Kpi; raw: number; text: string; pct: number; tone: Tone; pend: number; pendGood: boolean }
const BAND = { good: 0.6, mid: 0.35 }
export function toneOfKpi(k: Kpi, v: number): { pct: number; tone: Tone } {
  const lo = k.min ?? 0; const hi = k.max ?? 100; const n = clamp((v - lo) / Math.max(1e-9, hi - lo), 0, 1); const g = k.good === 1 ? n : 1 - n
  return { pct: Math.round(n * 100), tone: g >= BAND.good ? 'emerald' : g >= BAND.mid ? 'amber' : 'red' }
}

/* ───────── pipeline (including a predecessor's project, derived deterministically — never stored until it lands) ───────── */
function inheritedOf(s: GameState, u: DeskUnit): (MDeskProject & { end: number }) | null {
  if (!u.domain || u.domain.id === 'pm') return null
  if (s.cabinet24?.mdesk?.inhDone[u.key]) return null
  const long = u.cfg.levers.map((l, i) => ({ l, i })).filter(x => x.l.delay >= MD.inheritMinDelay); if (!long.length) return null
  const h = hash(`${s.seed}|inh|${u.key}`); if ((h % 1000) / 1000 >= MD.inheritChance) return null
  const pick = long[(h >>> 8) % long.length]; const end = 2 + ((h >>> 16) % Math.max(1, pick.l.delay))
  return { id: `inh:${u.key}`, unit: u.key, lever: pick.i, label: `${pick.l.label} (יוזמת קודמך)`, left: Math.max(1, end - cabMonth(s)), total: pick.l.delay, fx: pick.l.fx, end }
}
export function pipelineOf(s: GameState, u: DeskUnit): MDeskProject[] {
  const own = (s.cabinet24?.mdesk?.pipe ?? []).filter(p => p.unit === u.key); const inh = inheritedOf(s, u)
  return inh ? [inh, ...own] : own
}
export function kpiViews(s: GameState, u: DeskUnit): KpiView[] {
  const pipe = pipelineOf(s, u)
  return u.cfg.kpis.map(k => {
    const raw = kpiRaw(s, u.key, k); const { pct, tone } = toneOfKpi(k, raw)
    const pend = pipe.reduce((t, p) => t + (p.fx[k.id] ?? 0), 0)
    return { kpi: k, raw, text: fmtKpi(k, raw), pct, tone, pend, pendGood: pend * k.good > 0 }
  })
}

/* ───────── levers ───────── */
export interface LeverView { idx: number; lever: Lever; used: boolean; afford: boolean; chips: { text: string; tone: 'ok' | 'bad' | 'risk' | 'time' }[] }
export function leverViews(s: GameState, u: DeskUnit): LeverView[] {
  const bud = budgetOf(s, u); const md = s.cabinet24?.mdesk; const m = cabMonth(s)
  return u.cfg.levers.map((lever, idx) => {
    const chips: LeverView['chips'] = []
    for (const [id, d] of Object.entries(lever.fx)) {
      const k = u.cfg.kpis.find(x => x.id === id); if (!k) continue
      chips.push({ text: `${k.label} ${d > 0 ? '↑' : '↓'}${lever.delay > 0 ? ` בעוד ${lever.delay} חודשים` : lever.grad ? '' : ' מיד'}`.trim(), tone: d * k.good > 0 ? 'ok' : 'bad' })
    }
    const p = lever.pol
    if (p.def) chips.push({ text: `גירעון ${p.def > 0 ? '↑' : '↓'}`, tone: p.def > 0 ? 'bad' : 'ok' })
    if (p.trust) chips.push({ text: `אמון ${p.trust > 0 ? '↑' : '↓'}`, tone: p.trust > 0 ? 'ok' : 'bad' })
    if (p.coal) chips.push({ text: `קואליציה ${p.coal > 0 ? '↑' : '↓'}`, tone: p.coal > 0 ? 'ok' : 'bad' })
    chips.push({ text: lever.grad ? 'הדרגתי' : lever.delay > 0 ? `בעוד ${lever.delay} חודשים` : 'מיידי', tone: 'time' })
    if (lever.risk) chips.push({ text: lever.risk.label.startsWith('סיכון') ? lever.risk.label : `סיכון: ${lever.risk.label}`, tone: 'risk' })
    return { idx, lever, used: md?.used[`${u.key}:${idx}`] === m, afford: bud >= lever.cost, chips }
  })
}

function news(s: GameState, u: DeskUnit, text: string, cat: 'security' | 'economy' | 'society' | 'politics') {
  const mn = u.domain ? ministerOf(s, u.domain) : null
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${u.name}${mn ? ` (${mn.name})` : ''}: ${text}`, summary: 'עדכון ממשרד ממשלתי (בדיוני).', category: cat, severity: 'moderate', partyIds: mn?.partyId ? [mn.partyId] : [], outlet: 'המשחק' })
  if (s.news.length > 1500) s.news.length = 1500
}
const catOf = (u: DeskUnit) => (u.domain ? (u.domain.cat === 'sec' ? 'security' : u.domain.cat === 'eco' ? 'economy' : u.domain.cat === 'soc' ? 'society' : 'politics') : 'politics') as 'security' | 'economy' | 'society' | 'politics'
function applyKpiFx(s: GameState, u: DeskUnit, effects: Record<string, number>, reason: string) { for (const [id, d] of Object.entries(effects)) { const k = u.cfg.kpis.find(x => x.id === id); if (k) kpiAdd(s, u.key, k, d, reason) } }
const findUnit = (s: GameState, key: string) => deskUnits(s).find(u => u.key === key)

export function pullLever(s: GameState, unitKey: string, idx: number) {
  const u = findUnit(s, unitKey); if (!u) throw new GameError('המשרד הזה לא זמין לכם.', 'NOT_YOURS')
  const lever = u.cfg.levers[idx]; if (!lever) throw new GameError('המהלך לא קיים.', 'NO_LEVER')
  const md = mdeskOf(s); const m = cabMonth(s); const ukey = `${u.key}:${idx}`
  if (md.used[ukey] === m) throw new GameError('המהלך כבר בוצע החודש.', 'ALREADY')
  const bud = md.budget[u.key] ?? u.cfg.budget; if (bud < lever.cost) throw new GameError('אין מספיק תקציב במשרד.', 'NO_BUDGET')
  spend(s); md.used[ukey] = m; md.budget[u.key] = bud - lever.cost
  if (u.domain) addScore(s, u.domain.id, lever.cost * MD.scoreBoostPerCost)
  const p = lever.pol; if (p.def) fx(s, 'deficit', p.def, u.name); if (p.trust) fx(s, 'publicTrust', p.trust, u.name); if (p.coal) fx(s, 'coalitionStability', p.coal, u.name)
  if (lever.delay > 0) md.pipe.push({ id: uid('proj'), unit: u.key, lever: idx, label: lever.label, left: lever.delay, total: lever.delay, fx: { ...lever.fx } })
  else applyKpiFx(s, u, lever.fx, u.name)
  news(s, u, lever.delay > 0 ? `${lever.label} יוצאת לדרך` : lever.label, catOf(u)); logEvent(s, 'player', 'cabinet', `${u.name}: ${lever.label}`)
  if (lever.risk) {
    const rng = new Rng({ rngState: hash(`${s.seed}|risk|${ukey}|${m}`) || 1 }); const r = lever.risk
    if (rng.chance(r.chance)) {
      if (r.pol.coal) fx(s, 'coalitionStability', r.pol.coal, r.label); if (r.pol.trust) fx(s, 'publicTrust', r.pol.trust, r.label); if (u.domain) addScore(s, u.domain.id, -MD.riskScoreHit)
      news(s, u, `${lever.label}: ${r.label}`, 'politics'); logEvent(s, 'ai', 'cabinet', `${u.name}: ${r.label}`)
    }
  }
}

/** Month end: budgets refill, projects tick down, finished ones apply their KPI effects and make news. */
export function mdeskMonth(s: GameState) {
  const c = cabOf(s); const md = mdeskOf(s); md.month = c.month
  const all: DeskUnit[] = [...C24.domains.map(unitOfDomain), ...customMinistries(s).map(unitOfMinistry)]; const byKey = new Map(all.map(u => [u.key, u]))
  for (const [k, u] of byKey) { const cap = u.cfg.budget; md.budget[k] = round1(Math.min(cap * MD.budgetCapMult, (md.budget[k] ?? cap) + cap * MD.budgetRefillPct)) }
  for (const [k, v] of Object.entries(md.local)) { const [unit, id] = [k.slice(0, k.lastIndexOf('.')), k.slice(k.lastIndexOf('.') + 1)]; const kp = (byKey.get(unit)?.cfg ?? MD.fallback).kpis.find(x => x.id === id); if (kp?.start !== undefined) md.local[k] = round1(v + (kp.start - v) * MD.localRevert) }
  const done: MDeskProject[] = []
  for (const p of md.pipe) { p.left -= 1; if (p.left <= 0) done.push(p) }
  md.pipe = md.pipe.filter(p => p.left > 0)
  for (const u of deskUnits(s)) { const inh = inheritedOf(s, u); if (inh && inh.end <= c.month) { done.push({ ...inh, left: 0 }); md.inhDone[u.key] = true } }
  for (const p of done) {
    const u = byKey.get(p.unit); if (!u) continue
    applyKpiFx(s, u, p.fx, u.name); news(s, u, `פרויקט הושלם: ${p.label}`, catOf(u)); logEvent(s, 'system', 'cabinet', `${u.name}: פרויקט הושלם — ${p.label}`)
  }
}
