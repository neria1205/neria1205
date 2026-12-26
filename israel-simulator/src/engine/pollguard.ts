import type { GameState } from '../types'
import cfg from '../../config/pollguard.json'
import { Rng } from './rng'
import { round1 } from '../utils/misc'

/** PHASE 98 – poll realism: drift limits, diminishing returns near the top, and the early-collapse penalty. Pure functions over GameState; not applied in Architect mode. */
export const PG = cfg as unknown as { maxMonthlyDriftSeats: number; softSeats: number; softGainFactor: number; stableCapSeats: number; hardCapSeats: number; unlockTrust: number; unlockStability: number; collapse: { pmMin: number; pmMax: number; partnerMin: number; partnerMax: number } }
export const SEAT_PP = 100 / 120
const hasMajorEvent = (s: GameState) => s.events.some(e => e.status === 'ongoing' && e.severity === 'critical')
export const snapshotPop = (s: GameState): Record<string, number> => Object.fromEntries(s.parties.map(p => [p.id, p.popularity]))
/** the highest share a party may hold: 35 seats normally, up to 45 only with high public trust and a stable government */
export function popCapPct(s: GameState): number {
  const earned = s.indicators.publicTrust >= PG.unlockTrust && s.indicators.coalitionStability >= PG.unlockStability
  return (earned ? PG.hardCapSeats : PG.stableCapSeats) * SEAT_PP
}
/** after a month of drift: clamp each party's change to ±2.5 seats/month (unless a critical national event is ongoing) and damp gains above 32 seats */
export function guardPollDrift(s: GameState, before: Record<string, number>, months: number) {
  if (s.architect?.active) return
  const lim = PG.maxMonthlyDriftSeats * SEAT_PP * Math.max(1, months); const major = hasMajorEvent(s); const soft = PG.softSeats * SEAT_PP
  for (const p of s.parties) {
    const b = before[p.id]; if (b === undefined) continue
    let d = p.popularity - b; if (!major) d = Math.max(-lim, Math.min(lim, d))
    if (d > 0 && b + d > soft) { const room = Math.max(0, soft - b); d = room + (d - room) * PG.softGainFactor }
    p.popularity = round1(Math.max(0.2, b + d))
  }
}
/** hard ceiling (redistributes the excess proportionally to everyone else) – used by normalizePopularity */
export function capShares(s: GameState, act: { popularity: number }[]) {
  if (s.architect?.active) return
  const cap = popCapPct(s)
  for (let it = 0; it < 4; it++) {
    const over = act.filter(p => p.popularity > cap + 0.05); if (!over.length) return
    let excess = 0; for (const p of over) { excess += p.popularity - cap; p.popularity = cap }
    const rest = act.filter(p => p.popularity < cap); const tot = rest.reduce((n, p) => n + p.popularity, 0) || 1
    for (const p of rest) p.popularity = round1(p.popularity + excess * (p.popularity / tot))
  }
}
/** an early coalition collapse (failed budget / no confidence) hurts the PM's party (−15%..−25% of its share) and its partners (−5%..−10%) */
export function collapsePenalty(s: GameState): string | null {
  const pm = s.government.primeMinisterId ? s.politicians.find(p => p.id === s.government.primeMinisterId) : undefined
  const pmParty = s.parties.find(p => p.id === pm?.partyId); if (!pmParty) return null
  const rng = new Rng({ rngState: (((s.rngState ^ Math.imul(0x0c011a, 2246822519)) + Math.imul(s.currentTurn + 3, 40503)) >>> 0) || 1 } as GameState)
  const C = PG.collapse; const f = rng.range(C.pmMin, C.pmMax); const b0 = pmParty.popularity
  let lost = 0; const hit = (p: { popularity: number }, k: number) => { const n = round1(Math.max(0.2, p.popularity * (1 - k))); lost += p.popularity - n; p.popularity = n }
  hit(pmParty, f); const coalition = new Set(s.government.coalitionPartyIds); coalition.add(pmParty.id)
  for (const id of s.government.coalitionPartyIds) { if (id === pmParty.id) continue; const p = s.parties.find(x => x.id === id); if (p) hit(p, rng.range(C.partnerMin, C.partnerMax)) }
  // the lost support goes to the parties outside the government (the total stays 100%)
  const out = s.parties.filter(p => !coalition.has(p.id) && p.popularity > 0.15 && p.kind !== 'faction'); const tot = out.reduce((n, p) => n + p.popularity, 0) || 1
  for (const p of out) p.popularity = round1(p.popularity + lost * (p.popularity / tot))
  return `${pmParty.hebrewName} ספגה פגיעה בסקרים (${Math.round(f * 100)}%- מהתמיכה, ${round1(b0)}%→${pmParty.popularity}%) בעקבות התפרקות הקואליציה`
}
