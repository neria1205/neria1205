import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/decisions.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { isSafe, SAFE_NOTE, blocked } from './safety'
import { clamp, round1 } from '../utils/misc'

/** Phase 63-D: decision events. The answer (a ready-made response or free text) is read LOCALLY into one of a few styles; the style, never any model's text, decides the effect. */
export type Style = 'firm' | 'conciliatory' | 'humor' | 'honest' | 'evasive' | 'attack' | 'generous'
type Fx = Record<string, number>
export const DEC = cfgRaw as unknown as {
  chance: number; avoidRepeat: number; ignorePenalty: Fx; maxText: number; logMax: number
  styleLabel: Record<Style, string>; lexicon: Record<Style, string[]>; defaults: Record<Style, Fx>
  scenarios: { id: string; title: string; text: string; presets: [Style, string][]; override?: Partial<Record<Style, Fx>> }[]
}
export const scenarioOf = (id: string) => DEC.scenarios.find(x => x.id === id)
const EFFECT_HE: Record<string, string> = { reputation: 'מוניטין', integrity: 'יושרה', recognition: 'הכרות', influence: 'השפעה', closeness: 'קרבה ליו"ר', network: 'קשרים', localStanding: 'מעמד מקומי', funds: 'כסף' }

/** local reading of free text: the style with the most keyword hits; none = evasive (a vague answer) */
export function readStyle(text: string): { style: Style; hits: number } {
  const t = text.toLowerCase(); let best: Style = 'evasive', hits = 0
  for (const st of Object.keys(DEC.lexicon) as Style[]) { const n = DEC.lexicon[st].filter(w => t.includes(w.toLowerCase())).length; if (n > hits) { hits = n; best = st } }
  return { style: best, hits }
}
export interface DecisionResult { id: string; month: number; style: Style; text: string; lines: string[] }

/** end of month: maybe a new decision; an unanswered one expires with a small penalty */
export function decisionMonth(s: GameState, rng: Rng) {
  const k = s.career61; const c = s.career; if (!k || !c || c.legacy) return
  if (k.decision) { for (const [key, v] of Object.entries(DEC.ignorePenalty)) (c as unknown as Record<string, number>)[key] = round1(clamp((c as unknown as Record<string, number>)[key] + v)); logEvent(s, 'system', 'decision', `לא הגבת לאירוע "${scenarioOf(k.decision.id)?.title}"`); k.decision = undefined }
  if (!rng.chance(DEC.chance)) return
  const recent = (k.decisionLog ?? []).slice(0, DEC.avoidRepeat).map(x => x.id)
  const pool = DEC.scenarios.filter(x => !recent.includes(x.id)); if (!pool.length) return
  k.decision = { id: rng.pick(pool).id, month: k.month }
}

export function decide(s: GameState, a: { presetId?: string; text?: string }): DecisionResult {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (!k.decision) throw new GameError('אין אירוע שמחכה להחלטה.', 'NO_DECISION')
  const sc = scenarioOf(k.decision.id); if (!sc) throw new GameError('אירוע לא מוכר.', 'NO_DECISION')
  let style: Style; let said: string
  if (a.presetId !== undefined) {
    const p = sc.presets.find(x => x[0] === a.presetId); if (!p) throw new GameError('תגובה לא מוכרת.', 'NO_TARGET'); style = p[0]; said = p[1]
  } else {
    const text = (a.text ?? '').trim(); if (text.length < 2) throw new GameError('כתבו תגובה או בחרו תגובה מוכנה.', 'EMPTY')
    if (text.length > DEC.maxText) throw new GameError(`עד ${DEC.maxText} תווים.`, 'TOO_LONG')
    if (!isSafe(text, s) || blocked(text).length) throw new GameError(SAFE_NOTE, 'UNSAFE')
    style = readStyle(text).style; said = text
  }
  const fx = { ...DEC.defaults[style], ...(sc.override?.[style] ?? {}) }; const lines: string[] = []
  const cc = c as unknown as Record<string, number>
  for (const [key, v] of Object.entries(fx)) {
    if (key === 'funds') { k.funds = Math.max(0, k.funds + v); lines.push(`${EFFECT_HE[key]} ${v > 0 ? '+' : ''}${v}`); continue }
    cc[key] = round1(clamp(cc[key] + v)); lines.push(`${EFFECT_HE[key] ?? key} ${v > 0 ? '+' : ''}${v}`)
  }
  const res: DecisionResult = { id: sc.id, month: k.month, style, text: said, lines }
  ;(k.decisionLog ??= []).unshift(res); if (k.decisionLog.length > DEC.logMax) k.decisionLog.length = DEC.logMax
  k.decision = undefined
  logEvent(s, 'player', 'decision', `${sc.title}: ${DEC.styleLabel[style]} (${lines.join(', ')})`)
  return res
}
