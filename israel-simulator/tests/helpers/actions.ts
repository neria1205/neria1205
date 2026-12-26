import type { GameState } from '../../src/types'
/** Phase 3B split the monthly budget into strategic + routine pools. Tests that spend many actions of one kind in one month widen both pools. */
export function richBudget(w: GameState, n = 8): GameState {
  const k = w.career61!; k.actionsMax = n * 2; k.strategicActionsMax = k.routineActionsMax = n; k.strategicActionsLeft = k.routineActionsLeft = n; k.actionsLeft = n * 2; k.pools = { strategic: n, routine: n }; return w
}
