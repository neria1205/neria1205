import type { GameState, Positions } from '../types'
import cfg from '../../config/publicFigureStart.json'
import type { MkAxes } from './mkProfiles'
import { clamp } from '../utils/misc'

export type PlayerAxes = MkAxes
export const AXIS_KEYS = ['security', 'religion', 'economy', 'judiciary'] as const
const toAxis = (pos: number) => clamp(Math.round(pos * 4.5 / 100 + 5.5), 1, 10)
export const axesFromPositions = (p: Positions): PlayerAxes => ({ security: toAxis(p.security), religion: toAxis(p.religion), economy: toAxis(p.economy), judiciary: toAxis(p.judiciary) })
export const positionsFromAxes = (a: PlayerAxes): Positions => { const f = (v: number) => Math.round((v - 5.5) * (100 / 4.5)); return { security: f(a.security), economy: f(a.economy), religion: f(a.religion), judiciary: f(a.judiciary) } }
/** default axes for a left(0)..right(100) lean: those of the live party whose spectrum is closest */
export function axesFromLean(s: GameState, lean: number): PlayerAxes {
  const p = s.parties.filter(x => x.seats > 0 && x.kind !== 'faction').sort((a, b) => Math.abs(a.spectrum - lean) - Math.abs(b.spectrum - lean) || a.id.localeCompare(b.id))[0]
  return p ? axesFromPositions(p.positions) : { security: 5, religion: 5, economy: 5, judiciary: 5 }
}
export const validAxes = (a: Partial<PlayerAxes> | undefined): a is PlayerAxes => !!a && AXIS_KEYS.every(k => Number.isFinite(a[k]) && a[k]! >= 1 && a[k]! <= 10)
/** 0 (opposite) .. 1 (identical) */
export function axesFit(a: PlayerAxes, b: PlayerAxes): number { const d = AXIS_KEYS.reduce((n, k) => n + Math.abs(a[k] - b[k]), 0) / AXIS_KEYS.length; return clamp(1 - d / 9, 0, 1) }
export const playerAxesOf = (s: GameState): PlayerAxes | undefined => s.career61?.playerAxes
/** how well the player's own axes fit a party (0..1) or undefined without axes */
export function partyFit(s: GameState, partyId: string): number | undefined {
  const a = playerAxesOf(s); const p = s.parties.find(x => x.id === partyId); return a && p ? axesFit(a, axesFromPositions(p.positions)) : undefined
}
export const AXIS_FIT = cfg.mkFit
