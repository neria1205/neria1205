import type { GameState, Party } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/govchange61.json'
import { inCoalition } from './coalition'
import { trustOf } from './career61'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp } from '../utils/misc'

/** Live party stance towards the two ways of ending a government. Works for any political map: nothing here names a party. */
export const GC = cfgRaw as unknown as { constructive: { ally: number; persuade: number; refuse: number; veto: number; allyTrust: number; extraTrust: number; lowSatisfaction: number }; dissolve: { fearMild: number; fearSevere: number; seatsPerPoll: number; externalSatisfied: number; coalitionPersuadable: number }; recruit: { base: number; influence: number; trust: number; distance: number; satisfaction: number; min: number; max: number } }
export type Stance = 'backed' | 'persuadable' | 'refused'
export type Motion = 'constructive' | 'dissolve'
export interface StanceRow { id: string; stance: Stance; reason: string; chance?: number }
export const STANCE_LABEL: Record<Stance, string> = { backed: 'תומכת', persuadable: 'מתלבטת', refused: 'מסרבת' }

const keyOf = (m: Motion, alt: string) => m === 'dissolve' ? 'dissolve' : `constructive:${alt}`
export const committedFor = (s: GameState, m: Motion, alt = ''): string[] => s.career61?.govCommit?.[keyOf(m, alt)] ?? []
const dist = (a: Party, b: Party) => Math.abs(a.spectrum - b.spectrum)
const lt = (s: GameState, p: Party) => (p.leaderId ? trustOf(s, p.leaderId) : 40)
const projected = (p: Party) => Math.round(p.popularity * GC.dissolve.seatsPerPoll)

export function stanceOf(s: GameState, m: Motion, altId: string, p: Party, bloc: Party[]): StanceRow {
  const C = GC.constructive; const co = inCoalition(s, p.id); const committed = committedFor(s, m, altId).includes(p.id)
  if (m === 'dissolve') {
    const D = GC.dissolve
    if (committed) return { id: p.id, stance: 'backed', reason: 'התחייבה לתמוך בפיזור' }
    if (co) {
      if (p.satisfaction < 35 || p.status === 'rebellion' || p.status === 'threatening' || p.status === 'demanding') return { id: p.id, stance: 'backed', reason: 'שותפה לא מרוצה בקואליציה' }
      if (p.satisfaction < D.coalitionPersuadable) return { id: p.id, stance: 'persuadable', reason: 'שותפה מסויגת בקואליציה' }
      return { id: p.id, stance: 'refused', reason: 'שותפה מרוצה בממשלה' }
    }
    const ratio = p.seats > 0 ? projected(p) / p.seats : 1
    if (s.government.externalSupportPartyIds.includes(p.id) && p.satisfaction >= D.externalSatisfied) return { id: p.id, stance: 'refused', reason: 'מתנגדת לבחירות מוקדמות: תמיכה חיצונית מרוצה' }
    if (ratio < D.fearSevere) return { id: p.id, stance: 'refused', reason: 'מתנגדת לבחירות מוקדמות: צפויה להפסיד מנדטים' }
    if (ratio < D.fearMild) return { id: p.id, stance: 'persuadable', reason: 'חוששת מאובדן מנדטים בבחירות' }
    return { id: p.id, stance: 'backed', reason: 'אופוזיציה שעומדת יציבה בסקרים' }
  }
  const alt = s.parties.find(x => x.id === altId)
  if (!alt) return { id: p.id, stance: 'refused', reason: 'לא נבחר ראש ממשלה חלופי' }
  if (p.id === alt.id) return { id: p.id, stance: 'backed', reason: 'מציעת הממשלה החלופית' }
  if (committed) return { id: p.id, stance: 'backed', reason: 'גויסה לתמוך בממשלה החלופית' }
  const d = dist(p, alt); const trust = lt(s, p); const extra = trust >= C.extraTrust
  const veto = bloc.find(q => q.id !== p.id && dist(p, q) > C.veto)
  if (!extra && (d > C.refuse || veto)) return { id: p.id, stance: 'refused', reason: veto && d <= C.refuse ? `פער אידיאולוגי חד מול ${veto.shortName}` : `פער אידיאולוגי חד מול ${alt.shortName} ושותפותיה` }
  if (!co && d <= C.ally && trust >= C.allyTrust) return { id: p.id, stance: 'backed', reason: 'בעלת ברית טבעית של הגוש' }
  if (d <= C.persuade || (co && p.satisfaction < C.lowSatisfaction) || extra) return { id: p.id, stance: 'persuadable', reason: co ? 'שותפה לא מרוצה בקואליציה' : 'קרבה בינונית, פתוחה למו"מ' }
  return { id: p.id, stance: 'refused', reason: co ? 'שותפה מרוצה בממשלה' : `רחוקה אידיאולוגית מ${alt.shortName}` }
}
export function recruitChance(s: GameState, p: Party, altId: string): number {
  const alt = s.parties.find(x => x.id === altId); const R = GC.recruit; const c = s.career
  const d = alt ? dist(p, alt) : 30
  return Math.round(clamp(R.base + (c?.influence ?? 0) * R.influence + lt(s, p) * R.trust - d * R.distance + (50 - p.satisfaction) * R.satisfaction, R.min, R.max))
}
/** Stances for every party with seats; the bloc is grown greedily from the alternative PM so a veto depends on who already backs the motion. */
export function motionStances(s: GameState, m: Motion, altId: string): StanceRow[] {
  const ps = s.parties.filter(p => p.seats > 0 && p.kind !== 'faction')
  const alt = ps.find(p => p.id === altId)
  const bloc: Party[] = m === 'constructive' && alt ? [alt, ...ps.filter(p => committedFor(s, m, altId).includes(p.id) && p.id !== alt.id)] : []
  const order = [...ps].sort((a, b) => (alt ? dist(a, alt) - dist(b, alt) : b.seats - a.seats))
  const rows = new Map<string, StanceRow>()
  for (const p of order) { const r = stanceOf(s, m, altId, p, bloc); if (r.stance === 'persuadable') r.chance = recruitChance(s, p, altId); rows.set(p.id, r); if (r.stance === 'backed' && m === 'constructive' && !bloc.includes(p)) bloc.push(p) }
  return ps.map(p => rows.get(p.id)!)
}
/** the parties that actually vote for the motion: backed ones; coalition parties among them are defectors */
export const votersOf = (s: GameState, rows: StanceRow[]) => { const ids = rows.filter(r => r.stance === 'backed').map(r => r.id); return { votingFor: ids, defectors: ids.filter(id => s.government.coalitionPartyIds.includes(id)) } }

export function recruitSupport(s: GameState, a: { motion: Motion; altId?: string; partyId: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const alt = a.altId ?? ''; const row = motionStances(s, a.motion, alt).find(r => r.id === a.partyId)
  if (!row || row.stance !== 'persuadable') throw new GameError(row?.stance === 'backed' ? 'המפלגה כבר תומכת.' : 'המפלגה מסרבת, אי אפשר לגייס אותה.', 'NOT_PERSUADABLE')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const p = s.parties.find(x => x.id === a.partyId)!; k.actionsLeft -= 1
  if (new Rng(s).chance((row.chance ?? 0) / 100)) { ((k.govCommit ??= {})[keyOf(a.motion, alt)] ??= []).push(p.id); logEvent(s, 'player', 'coalition', `${p.hebrewName} התחייבה לתמוך ב${a.motion === 'dissolve' ? 'פיזור הכנסת' : 'ממשלה החלופית'}`) }
  else { c.influence = Math.max(0, c.influence - 0.5); logEvent(s, 'player', 'coalition', `${p.hebrewName} דחתה את הפנייה: ${row.reason}`) }
}
