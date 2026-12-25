import { fatigueFactor, compressShare } from './antimonopoly'
import cfgAll from '../../config/nation.json'
import segData from '../../data/voter_segments.json'
import type { Axis, GameState, Party, VoteModel } from '../types'
import { clamp, round1, sum } from '../utils/misc'
import { Rng } from './rng'
import { ensureNation } from './nation'
import { aiConfig } from './ai'

/**
 * ELECTORATE MODEL (docs/spec/07, 10). Voter segments hold a *distribution* of opinions (positions + spread).
 * A party's vote share is its anchor (last-election representation) multiplied by a condition factor:
 *   distance to the segment, economy / security / performance (sign depends on government membership),
 *   rally & blame after security shocks, media agenda, spin, campaign and organization.
 * Coefficients: config/nation.json -> electorate. Segment data: data/voter_segments.json (design data, unverified).
 */
export const ecfg = cfgAll.electorate
export interface Segment { id: string; name: string; size: number; turnout: number; positions: Record<Axis, number>; spread: number; econ: number; sec: number }
export const SEGMENTS = segData.segments as Segment[]
export const AXES: Axis[] = ['security', 'economy', 'religion', 'judiciary']
export const AXIS_LABEL: Record<Axis, string> = { security: 'ביטחון', economy: 'כלכלה', religion: 'דת ומדינה', judiciary: 'משפט ושלטון' }

const dist = (seg: Segment, p: Party) => sum(AXES.map(a => Math.abs(seg.positions[a] - p.positions[a]))) / AXES.length

export function runningParties(s: GameState): Party[] { return s.parties.filter(p => p.kind !== 'faction' && (p.seats > 0 || p.popularity > 0.4)) }
const anchorOf = (p: Party) => Math.max(ecfg.smallPartyFloor, p.seats > 0 ? (p.seats / 120) * 100 : p.popularity)

/** per-segment, per-party condition log-odds. neutral=true removes all time-varying conditions (used to cancel the static bias). */
function condition(s: GameState, seg: Segment, p: Party, neutral: boolean): number {
  if (neutral) return 0
  const n = ensureNation(s); const i = s.indicators
  const inGov = s.government.coalitionPartyIds.includes(p.id)
  const sign = inGov ? 1 : -ecfg.oppositionShare
  const ze = (i.economyCondition - 60) / 20, zs = (i.securityCondition - 55) / 20, zg = (i.governmentPerformance - 55) / 20
  let c = sign * (seg.econ * ecfg.incumbentEcon * ze + seg.sec * ecfg.incumbentSecurity * zs + ecfg.incumbentPerformance * zg)
  c += sign * seg.sec * ecfg.rallyWeight * n.security.rally - sign * seg.sec * ecfg.blameWeight * (n.security.blame / 100)
  for (const a of AXES) {
    const sal = (n.media.agenda[a] ?? 0) / 100
    const align = 1 - (2 * Math.abs(seg.positions[a] - p.positions[a])) / 200
    c += ecfg.agendaWeight * sal * align
  }
  c += (ecfg.mediaWeight * (n.media.spin[p.id] ?? 0)) / 10
  c += ecfg.campaignWeight * (n.campaignBoost[p.id] ?? 0)
  return c
}

function shares(s: GameState, neutral: boolean): { shares: Record<string, number>; bySeg: Record<string, Record<string, number>>; turnout: number } {
  const parties = runningParties(s)
  const T = ecfg.temperature / 10
  const dbar: Record<string, number> = {}
  const w = (g: Segment) => g.size * g.turnout
  for (const p of parties) dbar[p.id] = sum(SEGMENTS.map(g => w(g) * dist(g, p))) / sum(SEGMENTS.map(w))
  const tot: Record<string, number> = {}; const bySeg: Record<string, Record<string, number>> = {}
  let turnW = 0, sizeW = 0
  const ze = (s.indicators.economyCondition - 60) / 20
  for (const g of SEGMENTS) {
    const raw: Record<string, number> = {}
    for (const p of parties) raw[p.id] = anchorOf(p) * Math.exp((-ecfg.distanceWeight * (dist(g, p) - dbar[p.id]) + condition(s, g, p, neutral)) / T)
    const z = sum(Object.values(raw)) || 1
    bySeg[g.id] = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, round1((v / z) * 100)]))
    // turnout reacts to the mood: a bad economy and hot agenda raise participation slightly
    const t = clamp(g.turnout + (neutral ? 0 : ecfg.turnoutSwing * (-ze * 6 + (s.nation?.security.threat ?? 40) / 10)), 0.3, 0.95)
    for (const p of parties) tot[p.id] = (tot[p.id] ?? 0) + g.size * t * (raw[p.id] / z)
    turnW += g.size * t; sizeW += g.size
  }
  const all = sum(Object.values(tot)) || 1
  return { shares: Object.fromEntries(Object.entries(tot).map(([k, v]) => [k, (v / all) * 100])), bySeg, turnout: round1((turnW / sizeW) * 100) }
}

/** The electorate's current vote-share model (true values, no polling noise). */
export function voteModel(s: GameState): VoteModel {
  const cond = shares(s, false), base = shares(s, true)
  const parties = runningParties(s)
  const raw: Record<string, number> = {}
  for (const p of parties) raw[p.id] = anchorOf(p) * ((cond.shares[p.id] || 0.01) / (base.shares[p.id] || 0.01)) * fatigueFactor(s, p.id)
  const z = sum(Object.values(raw)) || 1
  const out: Record<string, number> = {}
  for (const p of parties) out[p.id] = (raw[p.id] / z) * 100
  if (!s.architect?.active) { for (const p of parties) out[p.id] = compressShare(out[p.id]); const z2 = sum(Object.values(out)) || 1; for (const p of parties) out[p.id] = (out[p.id] / z2) * 100 }
  for (const p of parties) out[p.id] = round1(out[p.id])
  return { date: s.currentDate, shares: out, turnout: cond.turnout, bySegment: cond.bySeg }
}

/** Monthly: pull published popularity toward the model (config pollBlend). Replaces the old seat-anchor drift. */
export function blendPopularity(s: GameState, months: number, rng: Rng) {
  const n = ensureNation(s); const m = voteModel(s); n.vote = m
  const k = 1 - Math.pow(1 - ecfg.pollBlend, months)
  for (const p of s.parties) {
    if (p.kind === 'faction') continue
    const target = m.shares[p.id]; if (target === undefined) continue
    p.popularity = Math.min(aiConfig.polls.max, Math.max(0.2, round1(p.popularity + (target - p.popularity) * k + rng.range(-0.15, 0.15))))
  }
}

export interface PollFirm { id: string; name: string; houseEffect: { right: number; left: number }; noise: number }
export const POLL_FIRMS = cfgAll.pollFirms as PollFirm[]
/** Poll values: true underlying support in Architect mode, firm house effect + noise otherwise (louder in Career mode). */
export function pollSupport(s: GameState, rng: Rng | undefined, turn: number): { support: Record<string, number>; firm: string } {
  const firm = POLL_FIRMS[turn % POLL_FIRMS.length]
  const support: Record<string, number> = {}
  const truth = !!s.architect?.active || !rng
  for (const p of s.parties) {
    if (p.popularity <= 0) continue
    if (truth) { support[p.id] = round1(p.popularity); continue }
    const house = p.spectrum >= 50 ? firm.houseEffect.right : firm.houseEffect.left
    const noise = s.career ? Math.max(firm.noise, ecfg.pollNoiseCareer) : firm.noise * 0.5
    support[p.id] = round1(Math.max(0.1, p.popularity * (1 + house + rng.range(-noise, noise))))
  }
  return { support, firm: firm.name }
}

/** Election-night data: per-locality results (counted in an order) + national turnout. */
export function makeNight(s: GameState, locals: { id: string; name: string; pop: number; leaning: Record<Axis, number> }[], shares0: Record<string, number>, rng: Rng) {
  const parties = runningParties(s)
  const out = locals.map(l => {
    const pseudo: Segment = { id: l.id, name: l.name, size: 1, turnout: 1, positions: l.leaning, spread: 30, econ: 1, sec: 1 }
    const raw: Record<string, number> = {}
    for (const p of parties) raw[p.id] = Math.max(0.01, shares0[p.id] ?? 0.01) * Math.exp(-0.5 * (dist(pseudo, p) - 55) / (ecfg.temperature / 10) / 10 * 5) * (1 + rng.range(-0.06, 0.06))
    const z = sum(Object.values(raw))
    return { id: l.id, name: l.name, pop: l.pop, shares: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, (v / z) * 100])) }
  })
  // iterative proportional fitting: every locality sums to 100% and the population-weighted mean equals the national shares
  const totPop = sum(out.map(l => l.pop))
  for (let it = 0; it < 12; it++) {
    for (const p of parties) {
      const avg = sum(out.map(l => l.pop * (l.shares[p.id] ?? 0))) / totPop
      const f = avg > 0 ? (shares0[p.id] ?? 0) / avg : 1
      for (const l of out) l.shares[p.id] = (l.shares[p.id] ?? 0) * f
    }
    for (const l of out) { const z = sum(Object.values(l.shares)) || 1; for (const k of Object.keys(l.shares)) l.shares[k] = (l.shares[k] / z) * 100 }
  }
  return out
}
