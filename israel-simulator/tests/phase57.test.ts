import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { cabOf, whipOf } from '../src/engine/cabinet24'
import { liveCount, liveOf, liveSeats } from '../src/engine/live61'
import type { GameState } from '../src/types'

const pmGame = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id } as never).world
  const x = JSON.parse(JSON.stringify(w)) as GameState; x.government.primeMinisterId = x.career!.personId!; x.career61!.actionsLeft = 10; x.career61!.funds = 40; return x
}
describe('live cabinet meeting', () => {
  it('opens on a ready agenda item, lets the PM move one minister per round, and the vote follows the final table', () => {
    let w = pmGame(); for (let i = 0; i < 2 && !cabOf(w).proposals.some(p => p.status === 'pending' && p.ai); i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world
    w.career61!.actionsLeft = 10; const p = cabOf(w).proposals.find(x => x.status === 'pending' && x.ai)!; expect(p).toBeTruthy()
    const base = whipOf(w, p); w = applyAction(w, { type: 'CAB_LIVE', act: 'open', propId: p.id } as never).world
    expect(liveOf(w)).toBeTruthy(); expect(liveCount(w).for).toBe(base.for); expect(liveSeats(w).length).toBe(base.for + base.against + base.abstain)
    const t = liveSeats(w).find(s => s.stance !== 'for'); if (t) {
      w = applyAction(w, { type: 'CAB_LIVE', act: 'move', ministryId: t.ministryId, how: 'pressure' } as never).world; expect(liveSeats(w).find(s => s.ministryId === t.ministryId)!.stance).toBe('for')
      const other = liveSeats(w).find(s => s.stance !== 'for'); if (other) expect(() => applyAction(w, { type: 'CAB_LIVE', act: 'move', ministryId: other.ministryId, how: 'pressure' } as never)).toThrow(/סבב/)
    }
    w = applyAction(w, { type: 'CAB_LIVE', act: 'next' } as never).world; expect(liveOf(w)!.round).toBe(2)
    const c = liveCount(w); w = applyAction(w, { type: 'CAB_LIVE', act: 'close' } as never).world
    expect(liveOf(w)).toBeUndefined(); expect(cabOf(w).proposals.find(x => x.id === p.id)!.status).toBe(c.for > c.against ? 'approved' : 'rejected')
  })
  it('only the PM may run it', () => {
    const w = pmGame(); w.government.primeMinisterId = null
    expect(() => applyAction(w, { type: 'CAB_LIVE', act: 'open', propId: 'x' } as never)).toThrow()
  })
})
