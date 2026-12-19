import type { GameState } from '../types'
import cfgRaw from '../../config/delayed.json'
import { logEvent } from './log'
import { clamp, round1 } from '../utils/misc'

/** Phase C2: delayed effects. An action's total effect is unchanged; a share of it lands N months later and is announced in the monthly report. */
export type Fx = Record<string, number>
export interface DelayedFx { id: string; dueMonth: number; label: string; fx: Fx }
export const DLY = cfgRaw as unknown as {
  decision: Record<string, { share: number; months: number }>; background: { share: number; months: number }; keep: number
  actionTiming: Record<string, string>; dilemmaRoles: Record<string, string>
}
export const FX_HE: Record<string, string> = { reputation: 'מוניטין', integrity: 'יושרה', recognition: 'הכרות', influence: 'השפעה', closeness: 'קרבה ליו"ר', network: 'קשרים', localStanding: 'מעמד מקומי', activity: 'פעילות', funds: 'כסף' }

/** split an effect: `share` of every stat (not money) is delayed. */
export function splitFx(fx: Fx, share: number): { now: Fx; later: Fx } {
  const now: Fx = {}; const later: Fx = {}
  for (const [k, v] of Object.entries(fx)) {
    if (k === 'funds' || share <= 0) { now[k] = v; continue }
    const l = round1(v * share); later[k] = l; now[k] = round1(v - l)
    if (!later[k]) delete later[k]; if (!now[k]) delete now[k]
  }
  return { now, later }
}
export const fxText = (fx: Fx) => Object.entries(fx).filter(([, v]) => v).map(([k, v]) => `${FX_HE[k] ?? k} ${v > 0 ? '↑+' : '↓'}${v}`).join(', ')
export const monthsWord = (m: number) => (m === 1 ? 'בעוד חודש' : m === 2 ? 'בעוד חודשיים' : `בעוד ${m} חודשים`)
/** one printed line per choice: what it does and WHEN. */
export function whenLine(now: Fx, later: Fx, months: number): string {
  const a = fxText(now); const b = fxText(later)
  return [a && `עכשיו: ${a}`, b && `${monthsWord(months)}: ${b}`].filter(Boolean).join(' · ') || 'ללא השפעה ישירה'
}

export function applyFx(s: GameState, fx: Fx) {
  const c = s.career!; const k = s.career61!; const cc = c as unknown as Record<string, number>
  for (const [key, v] of Object.entries(fx)) {
    if (key === 'funds') k.funds = Math.max(0, k.funds + v)
    else if (typeof cc[key] === 'number') cc[key] = round1(clamp(cc[key] + v))
  }
}
export function queueDelayed(s: GameState, label: string, months: number, fx: Fx) {
  const k = s.career61; if (!k || months <= 0 || !Object.keys(fx).length) return
  ;(k.delayed ??= []).push({ id: `dl-${k.month}-${k.delayed.length}-${label.length}`, dueMonth: k.month + months, label, fx })
}
/** month turn: land everything that is due; returns report lines. Call after `month += 1`. */
export function delayedMonth(s: GameState): string[] {
  const k = s.career61; if (!k?.delayed?.length) return []
  const lines: string[] = []; const keep: DelayedFx[] = []
  for (const d of k.delayed) {
    if (d.dueMonth <= k.month) { applyFx(s, d.fx); lines.push(`${d.label}: ${fxText(d.fx)}`); logEvent(s, 'player', 'career', `השפעה מושהית הבשילה: ${d.label} (${fxText(d.fx)})`) } else keep.push(d)
  }
  k.delayed = keep.slice(-DLY.keep * 3); return lines
}
export const pendingDelayed = (s: GameState, withinMonths = 1): DelayedFx[] => (s.career61?.delayed ?? []).filter(d => d.dueMonth <= (s.career61?.month ?? 0) + withinMonths)
