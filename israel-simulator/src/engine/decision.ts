import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/decisions.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { isSafe, SAFE_NOTE, blocked } from './safety'
import { clamp, round1 } from '../utils/misc'
import { dilemmaOf, pickDilemma } from './clocks'
import { DLY, FX_HE, applyFx, fxText, monthsWord, queueDelayed, splitFx, whenLine } from './delayed'

/** Phase 63-D: decision events. The answer (a ready-made response or free text) is read LOCALLY into one of a few styles; the style, never any model's text, decides the effect. */
export type Style = 'firm' | 'conciliatory' | 'humor' | 'honest' | 'evasive' | 'attack' | 'generous'
type Fx = Record<string, number>
export const DEC = cfgRaw as unknown as {
  chance: number; avoidRepeat: number; ignorePenalty: Fx; maxText: number; logMax: number
  styleLabel: Record<Style, string>; lexicon: Record<Style, string[]>; defaults: Record<Style, Fx>
  scenarios: { id: string; title: string; text: string; presets: [Style, string][]; override?: Partial<Record<Style, Fx>>; dilemma?: boolean; roles?: string[] }[]
}
type Scn = (typeof DEC.scenarios)[number]
/** ordinary decisions + (Phase 91) no-win dilemmas, which have no style presets */
export const scenarioOf = (id: string): Scn | undefined => DEC.scenarios.find(x => x.id === id) ?? ((d): Scn | undefined => d && { id: d.id, title: d.title, text: d.text, presets: [] })(dilemmaOf(id))

/** the player's role for role-specific dilemmas (C3) */
export function roleKey(s: GameState): 'activist' | 'mk' | 'minister' | 'leader' | 'pm' {
  const c = s.career; if (!c) return 'mk'
  if (c.subStage === '3.4') return 'pm'; if (c.tier >= 3) return 'leader'; if (c.subStage === '2.4') return 'minister'; if (c.tier === 2) return 'mk'; return 'activist'
}
export const effectOf = (sc: { override?: Partial<Record<Style, Fx>> }, style: Style): Fx => ({ ...DEC.defaults[style], ...(sc.override?.[style] ?? {}) })
/** C2: the printed line of a choice: what it does and when */
export function previewOf(sc: { override?: Partial<Record<Style, Fx>> }, style: Style): string {
  const d = DLY.decision[style] ?? { share: 0, months: 0 }; const { now, later } = splitFx(effectOf(sc, style), d.share); return whenLine(now, later, d.months)
}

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
  const recent = (k.decisionLog ?? []).slice(0, DEC.avoidRepeat).map(x => x.id)
  // Phase 91: a no-win dilemma replaces the ordinary decision some months (own side stream, does not shift the main rng)
  const nw = pickDilemma(s, roleKey(s), recent); if (nw) { k.decision = { id: nw, month: k.month }; return }
  if (rng.chance(DEC.chance)) { const pool = DEC.scenarios.filter(x => !x.dilemma && !recent.includes(x.id)); if (pool.length) { k.decision = { id: rng.pick(pool).id, month: k.month }; return } }
  // C3: no dead months. With no decision and no pending event, a small dilemma for the player's role.
  if (s.events.some(e => e.status === 'pending')) return
  const role = roleKey(s); const mine = DEC.scenarios.filter(x => x.dilemma && x.roles?.includes(role)); const fresh = mine.filter(x => !recent.includes(x.id))
  const pick = fresh.length ? fresh : mine; if (pick.length) k.decision = { id: rng.pick(pick).id, month: k.month }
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
  const dd = DLY.decision[style] ?? { share: 0, months: 0 }; const { now, later } = splitFx(effectOf(sc, style), dd.share); const lines: string[] = []
  applyFx(s, now); for (const [key, v] of Object.entries(now)) lines.push(`${FX_HE[key] ?? key} ${v > 0 ? '+' : ''}${v}`)
  if (Object.keys(later).length) { queueDelayed(s, `${sc.title} (${DEC.styleLabel[style]})`, dd.months, later); lines.push(`${monthsWord(dd.months)}: ${fxText(later)}`) }
  const res: DecisionResult = { id: sc.id, month: k.month, style, text: said, lines }
  ;(k.decisionLog ??= []).unshift(res); if (k.decisionLog.length > DEC.logMax) k.decisionLog.length = DEC.logMax
  k.decision = undefined
  logEvent(s, 'player', 'decision', `${sc.title}: ${DEC.styleLabel[style]} (${lines.join(', ')})`)
  return res
}
