import type { GameState } from '../types'
import cfgRaw from '../../config/regions.json'

/** Schematic regional view of the poll: the national poll share of each party is re-weighted by how close the party is to the region's lean
 *  (and its religiosity). A model for the map screen, not data: `verified:false` in config/regions.json. Pure, no rng. */
export const REG = cfgRaw
export interface RegionResult { id: string; name: string; short: string; points: string; label: [number, number]; top: { partyId: string; name: string; color: string; pct: number }; shares: { partyId: string; name: string; color: string; pct: number }[]; /** every party, not only the top five (additive) */ all?: { partyId: string; pct: number }[] }

/** mode 'election' weighs parties by the seats of the last election in history (falls back to the poll when there is none). */
export function regionalPoll(s: GameState, mode: 'poll' | 'election' = 'poll'): RegionResult[] {
  const last = mode === 'election' ? s.electionHistory[s.electionHistory.length - 1] : undefined
  const weightOf = (p: { id: string; popularity: number }) => (last ? (last.results[p.id] ?? 0) : p.popularity)
  const parties = s.parties.filter(p => p.kind !== 'faction' && weightOf(p) > 0)
  return REG.regions.map(r => {
    const raw = parties.map(p => {
      const d = (p.spectrum - r.lean) / REG.sigma
      const rel = Math.max(0, Math.min(1, (p.positions.religion + 100) / 200)) // 0 secular .. 1 religious
      const relFit = 1 + REG.religiousWeight * (r.religious - 0.3) * (rel - 0.5) * 4
      return { p, w: weightOf(p) * Math.exp(-d * d / 2) * Math.max(0.2, relFit) }
    })
    const tot = raw.reduce((t, x) => t + x.w, 0) || 1
    const shares = raw.map(x => ({ partyId: x.p.id, name: x.p.shortName, color: x.p.color, pct: Math.round((x.w / tot) * 1000) / 10 })).sort((a, b) => b.pct - a.pct || a.partyId.localeCompare(b.partyId))
    return { id: r.id, name: r.name, short: r.short, points: r.points, label: r.label as [number, number], top: shares[0], shares: shares.slice(0, 5), all: shares.map(x => ({ partyId: x.partyId, pct: x.pct })) }
  })
}
