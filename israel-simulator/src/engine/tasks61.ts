import type { GameState } from '../types'

export type Task61 = 'meet' | 'law' | 'post'
/** Marks one of the three monthly checklist tasks (פגישה / חוק או הצבעה / פוסט) as done this month. */
export function markTask(s: GameState, t: Task61) { const k = s.career61; if (k) (k.tasks ??= {})[t] = k.month }
export const taskDone = (s: GameState, t: Task61) => s.career61?.tasks?.[t] === s.career61?.month
/** Appends a line to the living biography (career.history, newest first, capped). */
export function bioNote(s: GameState, text: string) { const c = s.career; if (!c) return; c.history.unshift({ date: s.currentDate, text }); if (c.history.length > 60) c.history.length = 60 }
