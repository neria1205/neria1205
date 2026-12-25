import type { GameState, Bill } from '../types'
import cfgRaw from '../../config/extras61.json'

const REC = (cfgRaw as unknown as { recess: { months: number[]; specialInfluence: number } }).recess
export const RECESS = REC
export const monthOfDate = (s: Pick<GameState, 'currentDate'>) => new Date(s.currentDate).getUTCMonth() + 1
export type Session = 'winter' | 'summer' | 'recess'
export const sessionOf = (s: Pick<GameState, 'currentDate'>): Session => { const m = monthOfDate(s); return REC.months.includes(m) ? 'recess' : m >= 5 && m <= 7 ? 'summer' : 'winter' }
export const specialSessionOpen = (s: GameState) => s.career61?.x?.specialMonth === s.career61?.month
/** during recess the plenum does not meet (first reading and final votes wait), except the budget bill, a special session, or when no career is running */
export const plenumClosed = (s: GameState, b: Bill) => !!s.career61 && !s.architect?.active && sessionOf(s) === 'recess' && !specialSessionOpen(s) && !(b.x as { budget?: number } | undefined)?.budget
