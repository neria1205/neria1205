import type { DirectorOp, GameState } from '../types'
/** Phase D-D: tiny counter store (no imports from other engine modules, so consequences.ts can use it). Achievements and objectives are measured from these and from live state. */
export function bumpStat(s: GameState, key: string, n = 1) {
  const d = s.director; if (!d) return
  d.stats ??= {}; d.stats[key] = (d.stats[key] ?? 0) + n
}
export const statOf = (s: GameState, key: string) => s.director?.stats?.[key] ?? 0

/* ───────── Phase D-F: editor operations are not normal actions ───────── */
/** Architect / command operations since the month started (read from the tagged log, never stored twice). */
export function directorOpsOf(s: GameState): DirectorOp[] {
  const seq = s.director?.snap.logSeq ?? 0; const log = (s.log ?? []).filter(e => e.seq > seq); const out: DirectorOp[] = []
  const wrapped = (i: number) => log.slice(i + 1, i + 4).some(x => x.source === 'architect' && (x.kind === 'override' || x.kind === 'inject')) // a helper's own 'command' line belongs to the architect operation that follows
  log.forEach((e, i) => {
    if (e.source !== 'architect' || !(e.kind === 'override' || e.kind === 'inject' || e.kind === 'command')) return
    if (e.kind === 'command' && wrapped(i)) return
    out.push({ kind: e.kind, text: e.text.replace(/^ארכיטקט: /, '') })
  })
  return out
}
/** A direct rewrite of the world (override/command) this month: objectives and achievements are not closed in such a month. */
export const hasEditorOverride = (s: GameState) => directorOpsOf(s).some(o => o.kind !== 'inject')
