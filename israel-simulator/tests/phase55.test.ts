import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { arcView, ARCS, legacyReport } from '../src/engine/arcs61'
import { diffTimelines } from '../src/engine/whatif'
import type { GameState } from '../src/types'

const start = (): GameState => {
  const g = newDefaultGame('p55', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id } as never).world
}
describe('story arcs, challenges, legacy, what-if', () => {
  it('there are sixteen arcs; an arc opens by month, branches on the first choice and finishes after three steps', () => {
    expect(ARCS.length).toBe(16); let w = start(); w.career61!.month = 7
    w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world; const v = arcView(w); expect(v?.def.id).toBe('whistle'); expect(v!.choices.length).toBe(2)
    w = applyAction(w, { type: 'CAREER61_X', act: 'arc', idx: 1 } as never).world; expect(arcView(w)).toBeNull()
    for (let i = 0; i < 3; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world
    expect(arcView(w)?.step).toBe(2); w = applyAction(w, { type: 'CAREER61_X', act: 'arc', idx: 0 } as never).world
    expect(w.career61!.x!.arcsDone!.length).toBe(1); expect(legacyReport(w).some(r => r.label.includes('פרשות'))).toBe(true)
  })
  it('a challenge changes the start and is only available early', () => {
    let w = start(); w = applyAction(w, { type: 'CAREER61_X', act: 'challenge', id: 'brokeparty' } as never).world
    expect(w.career61!.funds).toBe(5); expect(() => applyAction(w, { type: 'CAREER61_X', act: 'challenge', id: 'tarnished' } as never)).toThrow()
  })
  it('timeline diff lists changed seats and the PM', () => {
    const a = start(); const b = JSON.parse(JSON.stringify(a)) as GameState; b.parties[0].seats += 3; b.parties[1].seats -= 3
    const d = diffTimelines(a, b); expect(d.seats.length).toBe(2); expect(d.metrics.length).toBeGreaterThan(2)
  })
})
