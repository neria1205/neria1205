import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { availableActions61 } from '../src/engine/career61'
import { DEC, previewOf, type Style } from '../src/engine/decision'

/** "Fun checks" table (spec Part C): bot careers over several seeds. */
const BG = ['law', 'military', 'media', 'business'] as const
/** the month screen also offers 3 free tasks (a meeting, a law or vote, a post) */
const FREE_TASKS = 3
const run = (seed: number, bg: string, months: number) => {
  const g = newDefaultGame('FUN' + seed, seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[seed % 3]
  let w = applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: bg as never, difficulty: 'normal', partyId: p.id }).world
  const rows: { empty: boolean; meaningful: number; seats: number; neg: boolean }[] = []
  for (let m = 0; m < months; m++) {
    const k = w.career61!; let meaningful = 0
    if (k.decision) { const sc = DEC.scenarios.find(x => x.id === k.decision!.id)!; try { w = applyAction(w, { type: 'CAREER61_DECIDE', presetId: sc.presets[0][0] }).world; meaningful++ } catch { /* not decidable */ } }
    const mk = w.members.find(x => x.status === 'active' && x.id !== w.career!.personId && x.originalElectoralList !== w.career!.partyId)
    const acts = availableActions61(w).filter(a => !a.blocked && a.id !== 'retire')
    for (const a of acts) {
      if (w.career61!.actionsLeft <= 0) break
      try { w = applyAction(w, { type: 'CAREER61_ACT', act: a.id, partyId: w.career!.partyId ?? undefined, targetId: mk?.id }).world; meaningful++ } catch { /* needs another param: skip */ }
    }
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    if (w.career61!.ending) break
    const c = w.career!
    rows.push({ empty: meaningful === 0, meaningful: meaningful + FREE_TASKS, seats: w.parties.reduce((a, x) => a + x.seats, 0), neg: [c.recognition, c.influence, c.reputation, c.integrity, c.network].some(v => v < 0) || w.parties.some(x => x.seats < 0) })
  }
  return { w, rows }
}

describe('fun checks', () => {
  const all = BG.flatMap((bg, i) => [1, 2].map(s => run(s * 10 + i, bg, 18)))
  const rows = all.flatMap(r => r.rows)
  it('months with nothing to decide: 0%', () => { expect(rows.length).toBeGreaterThan(100); expect(rows.filter(r => r.empty).length).toBe(0) })
  it('meaningful decisions per month are between 4 and 7 on average', () => {
    const avg = rows.reduce((a, r) => a + r.meaningful, 0) / rows.length; console.log('avg meaningful/month', avg.toFixed(2), JSON.stringify(rows.reduce((h: Record<number, number>, r) => { h[r.meaningful] = (h[r.meaningful] ?? 0) + 1; return h }, {}))); expect(avg).toBeGreaterThanOrEqual(4); expect(avg).toBeLessThanOrEqual(7)
  })
  it('choices show their cost/timing ≥ 80%', () => {
    let n = 0, ok = 0; for (const sc of DEC.scenarios) for (const [st] of sc.presets) { n++; if (/עכשיו|בעוד/.test(previewOf(sc, st as Style))) ok++ }
    expect(ok / n).toBeGreaterThanOrEqual(0.8)
  })
  it('seats always sum to 120, no negative stats', () => { expect(rows.every(r => r.seats === 120)).toBe(true); expect(rows.some(r => r.neg)).toBe(false) })
  it('every delayed effect lands (queue never keeps overdue items)', () => {
    for (const { w } of all) expect((w.career61!.delayed ?? []).filter(d => d.dueMonth < w.career61!.month).length).toBe(0)
  })
})
