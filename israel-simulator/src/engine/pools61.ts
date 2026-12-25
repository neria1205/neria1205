import type { GameState } from '../types'
import { GameError } from '../types'

/** Monthly action economy: at most STRATEGIC_MOVES strategic moves (legislation, splits, camp, big campaigns) per month; routine actions (meetings, posts, hearings) may use every action that is left. */
export const STRATEGIC_MOVES = 2
const STRATEGIC = new Set(['CAREER61_BILL', 'CAREER61_LEGAL_SPLIT', 'CAREER61_GOVRECRUIT', 'CAREER61_STRENGTHEN', 'CAREER61_FILIBUSTER', 'CAREER61_CAMP', 'CAREER61_LIST', 'CAREER61_RECRUIT'])
export const isStrategic = (a: { type: string; act?: string }) => STRATEGIC.has(a.type) || (a.type === 'CAREER61_PARTY' && (a.act === 'challenge' || a.act === 'demand_slot')) || (a.type === 'CAREER61_SPECIAL' && a.act === 'propose') || (a.type === 'CAREER61_FIELD' && a.act === 'movement')
export type Pools = { strategic: number; routine: number }
export function poolsOf(s: GameState): Pools | null {
  const k = s.career61; if (!k) return null
  if (!k.pools) { const st = Math.min(STRATEGIC_MOVES, Math.max(0, k.actionsMax - 1), k.actionsLeft); k.pools = { strategic: st, routine: k.actionsLeft - st } }
  return k.pools
}
/** called by applyAction after a handler ran: moves what was spent from the right pool, or rejects when that pool is empty */
export function chargePools(before: GameState, after: GameState, a: { type: string; act?: string }) {
  const kb = before.career61; const ka = after.career61; if (!kb || !ka || after.architect?.active) return
  const spent = kb.actionsLeft - ka.actionsLeft; if (spent <= 0 || a.type === 'CAREER61_END_MONTH') return
  if (kb.actionsMax !== ka.actionsMax || ka.month !== kb.month) return
  const b = poolsOf(structuredClone(before)); if (!b) return
  const strat = isStrategic(a)
  if (strat && b.strategic < spent) throw new GameError(`נגמרו המהלכים האסטרטגיים החודש (${STRATEGIC_MOVES}). נשארו פעולות שוטפות.`, 'NO_POOL')
  ka.pools = { strategic: b.strategic - (strat ? spent : 0), routine: ka.actionsLeft - Math.max(0, b.strategic - (strat ? spent : 0)) }
}

/** Difficulty wiring: gains in the player's standing scale with `forgiveness`, losses with `harshness` (both 1.0 on normal). */
const STATS = ['reputation', 'influence', 'integrity', 'recognition', 'network', 'localStanding'] as const
export function scaleDifficulty(before: GameState, after: GameState, a: { type: string }) {
  const kb = before.career61; const ka = after.career61; const cb = before.career; const ca = after.career
  if (!kb || !ka || !cb || !ca || a.type === 'CAREER61_START' || after.architect?.active) return
  const D = DIFF(ka.difficulty); if (D.harshness === 1 && D.forgiveness === 1) return
  for (const st of STATS) {
    const b = (cb as unknown as Record<string, number>)[st]; const v = (ca as unknown as Record<string, number>)[st]
    if (typeof b !== 'number' || typeof v !== 'number' || b === v) continue
    const d = v - b; const scaled = d * (d < 0 ? D.harshness : D.forgiveness)
    ;(ca as unknown as Record<string, number>)[st] = Math.max(0, Math.min(100, Math.round((b + scaled) * 10) / 10))
  }
}
import c61 from '../../config/career61.json'
const DIFF = (d: string) => (c61 as unknown as { difficulty: Record<string, { harshness: number; forgiveness: number; aiAggression: number }> }).difficulty[d]
export const aiAggression = (s: GameState) => (s.career61 ? DIFF(s.career61.difficulty).aiAggression : 1)
