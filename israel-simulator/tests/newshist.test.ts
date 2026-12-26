import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
describe('news hub history', () => {
  it('records an opening snapshot plus one per month, capped, with seats/groups/eco', () => {
    let w = begin(); expect(w.career61!.newsHist ?? []).toHaveLength(0)
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    const h = w.career61!.newsHist!; expect(h).toHaveLength(2); expect(h[1].month).toBe(h[0].month + 1)
    expect(Object.values(h[1].seats).reduce((a, b) => a + b, 0)).toBe(120); expect(Object.keys(h[1].groups).length).toBeGreaterThan(4); expect(Number.isFinite(h[1].eco.infl)).toBe(true)
    for (let i = 0; i < 3; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.career61!.newsHist).toHaveLength(5)
  })
})
