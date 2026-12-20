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

/* ── מוקדי קרב (map layer): swing battlegrounds, tension hotspots, stable strongholds ── */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const CAT_REGION: Record<string, string[]> = { security: ['north', 'south', 'judea'], economy: ['telaviv', 'center', 'haifa'], politics: ['jerusalem', 'telaviv', 'center'], society: ['south', 'jerusalem', 'haifa'], foreign: ['north', 'jerusalem', 'telaviv'] }
/** this month's five latest headlines placed on a (fictional) region by category; display + hotspot input */
export function newsPins(s: GameState) {
  return s.news.slice(0, 5).map(n => { const opts = CAT_REGION[n.category] ?? CAT_REGION.politics; return { n, regionId: opts[hash(n.id) % opts.length], h: hash(n.id + 'x') } })
}
export type BattleKind = 'tension' | 'swing' | 'stable'
export interface Battle { kind: BattleKind; gap: number; first: string; second: string; issue: string; multiplier: number }
export function battleOf(s: GameState, regionId: string, rs?: RegionResult[]): Battle {
  const B = REG.battle; const row = (rs ?? regionalPoll(s)).find(r => r.id === regionId)
  const sh = row?.shares ?? []; const gap = sh.length > 1 ? Math.round((sh[0].pct - sh[1].pct) * 10) / 10 : 100
  const hot = newsPins(s).some(p => p.regionId === regionId && B.tensionSeverity.includes(p.n.severity))
  const kind: BattleKind = hot ? 'tension' : gap < B.gapPct ? 'swing' : 'stable'
  return { kind, gap, first: sh[0]?.name ?? '', second: sh[1]?.name ?? '', issue: (B.issues as Record<string, string>)[regionId] ?? '', multiplier: kind === 'stable' ? 1 : B.multiplier }
}
