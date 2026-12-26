import type { GameState } from '../types'
import { GameError } from '../types'

/** Monthly action economy: at most STRATEGIC_MOVES strategic moves (legislation, splits, camp, big campaigns) per month; routine actions (meetings, posts, hearings) may use every action that is left. */
export const STRATEGIC_MOVES = 2
const STRATEGIC = new Set(['CAREER61_BILL', 'CAREER61_LEGAL_SPLIT', 'CAREER61_GOVRECRUIT', 'CAREER61_STRENGTHEN', 'CAREER61_FILIBUSTER', 'CAREER61_CAMP', 'CAREER61_LIST', 'CAREER61_RECRUIT'])
export const isStrategic = (a: { type: string; act?: string }) => STRATEGIC.has(a.type) || (a.type === 'CAREER61_PARTY' && (a.act === 'challenge' || a.act === 'demand_slot')) || (a.type === 'CAREER61_SPECIAL' && a.act === 'propose') || (a.type === 'CAREER61_FIELD' && a.act === 'movement')
/** 4 actions = 2 strategic + 2 routine (the spec default); smaller budgets keep at least 1 of each, bigger ones keep strategic at 2 */
export const defaultStrategicMax = (max: number) => Math.min(STRATEGIC_MOVES, Math.max(max > 1 ? 1 : 0, Math.floor(max / 2)))
export type Pools = { strategic: number; routine: number }
export interface ActionBudget { strategicLeft: number; strategicMax: number; routineLeft: number; routineMax: number; totalLeft: number }
/** Phase 3B: two distinct monthly pools (2 strategic + 2 routine by default). `k.actionsLeft` is always the sum, so every legacy reader keeps working. Lazy for legacy saves. */
export function getActionBudget(s: GameState): ActionBudget {
  const k = s.career61; if (!k) return { strategicLeft: 0, strategicMax: 0, routineLeft: 0, routineMax: 0, totalLeft: 0 }
  const sMax = k.strategicActionsMax ?? defaultStrategicMax(k.actionsMax)
  let rMax = k.routineActionsMax ?? Math.max(0, k.actionsMax - sMax); if (sMax + rMax < k.actionsMax) rMax = k.actionsMax - sMax
  let sLeft = k.strategicActionsLeft ?? Math.min(sMax, k.actionsLeft); let rLeft = k.routineActionsLeft ?? k.actionsLeft - sLeft
  if (sLeft + rLeft !== k.actionsLeft) { sLeft = Math.min(k.actionsLeft > sLeft + rLeft ? sMax : sLeft, Math.ceil(k.actionsLeft / 2)); rLeft = k.actionsLeft - sLeft } // someone set actionsLeft directly (a refill raises it, a cap lowers it): the total is authoritative
  k.strategicActionsMax = sMax; k.routineActionsMax = rMax; k.strategicActionsLeft = sLeft; k.routineActionsLeft = rLeft; k.pools = { strategic: sLeft, routine: rLeft }
  return { strategicLeft: sLeft, strategicMax: sMax, routineLeft: rLeft, routineMax: rMax, totalLeft: sLeft + rLeft }
}
export function poolsOf(s: GameState): Pools | null { if (!s.career61) return null; const b = getActionBudget(s); return s.career61.pools = { strategic: b.strategicLeft, routine: b.routineLeft } }
const POOL_ERR = { strategic: 'נגמרו המהלכים האסטרטגיים החודש', routine: 'נגמרו הפעולות השוטפות החודש' }
/** spend `n` actions of one kind, keeping actionsLeft in sync; throws the Hebrew pool error when that pool is empty */
export function consumeAction(s: GameState, kind: 'strategic' | 'routine', n = 1) {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = getActionBudget(s); const left = kind === 'strategic' ? b.strategicLeft : b.routineLeft
  if (left < n) throw new GameError(POOL_ERR[kind], 'NO_POOL')
  if (kind === 'strategic') k.strategicActionsLeft = b.strategicLeft - n; else k.routineActionsLeft = b.routineLeft - n
  k.actionsLeft = (k.strategicActionsLeft ?? 0) + (k.routineActionsLeft ?? 0); poolsOf(s)
}
/** month rollover: both pools refill to their base max (the previous month's surge bonus is dropped) */
export function resetBudget(s: GameState) {
  const k = s.career61; if (!k) return
  const sMax = defaultStrategicMax(k.actionsMax); const rMax = Math.max(0, k.actionsMax - sMax)
  k.strategicActionsMax = sMax; k.routineActionsMax = rMax; k.strategicActionsLeft = sMax; k.routineActionsLeft = rMax; k.actionsLeft = sMax + rMax; k.pools = { strategic: sMax, routine: rMax }
}
/** surge: +n routine actions for the month in progress */
export function grantRoutine(s: GameState, n: number) {
  const k = s.career61; if (!k) return; getActionBudget(s)
  k.routineActionsMax = (k.routineActionsMax ?? 0) + n; k.routineActionsLeft = (k.routineActionsLeft ?? 0) + n; k.actionsLeft = (k.strategicActionsLeft ?? 0) + k.routineActionsLeft; poolsOf(s)
}
/** called by applyAction after a handler ran: charges what was spent to the right pool, or rejects when that pool is empty */
export function chargePools(before: GameState, after: GameState, a: { type: string; act?: string }) {
  const kb = before.career61; const ka = after.career61; if (!kb || !ka || after.architect?.active) return
  const spent = kb.actionsLeft - ka.actionsLeft; if (spent <= 0 || a.type === 'CAREER61_END_MONTH') return
  if (kb.actionsMax !== ka.actionsMax || ka.month !== kb.month) return
  const b = getActionBudget(structuredClone(before)); const kind = isStrategic(a) ? 'strategic' : 'routine'
  const left = kind === 'strategic' ? b.strategicLeft : b.routineLeft
  if (left < spent) throw new GameError(POOL_ERR[kind], 'NO_POOL')
  ka.strategicActionsMax = b.strategicMax; ka.routineActionsMax = b.routineMax
  ka.strategicActionsLeft = b.strategicLeft - (kind === 'strategic' ? spent : 0); ka.routineActionsLeft = b.routineLeft - (kind === 'routine' ? spent : 0)
  ka.actionsLeft = ka.strategicActionsLeft + ka.routineActionsLeft; ka.pools = { strategic: ka.strategicActionsLeft, routine: ka.routineActionsLeft }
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
