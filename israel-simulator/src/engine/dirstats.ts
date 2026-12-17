import type { GameState } from '../types'
/** Phase D-D: tiny counter store (no imports from other engine modules, so consequences.ts can use it). Achievements and objectives are measured from these and from live state. */
export function bumpStat(s: GameState, key: string, n = 1) {
  const d = s.director; if (!d) return
  d.stats ??= {}; d.stats[key] = (d.stats[key] ?? 0) + n
}
export const statOf = (s: GameState, key: string) => s.director?.stats?.[key] ?? 0
