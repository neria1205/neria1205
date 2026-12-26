import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { migrate } from '../src/engine/validate'
import { SCHEMA_VERSION } from '../src/engine/init'
import { openBills } from '../src/engine/parliament'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 41); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[2]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
describe('A2: one vote per reading stage', () => {
  it('a second vote in the same stage does nothing; a new stage unlocks it', () => {
    let w = begin(); const b = openBills(w).find(x => x.stage === 'proposed' && x.author !== 'player')!
    w = applyAction(w, { type: 'CAREER61_VOTE', billId: b.id, vote: 'for' }).world
    expect(w.career61!.playerVotes![b.id][b.stage]).toBe('for')
    expect(() => applyAction(w, { type: 'CAREER61_VOTE', billId: b.id, vote: 'against' })).toThrow(/כבר הצבעתם/)
    expect(w.career61!.votes[b.id]).toBe('for')
    const nb = w.bills.find(x => x.id === b.id)!; nb.stage = 'final' // the bill reached its next reading stage
    w = applyAction(w, { type: 'CAREER61_VOTE', billId: b.id, vote: 'against' }).world
    expect(w.career61!.playerVotes![b.id].final).toBe('against'); expect(w.career61!.playerVotes![b.id].proposed).toBe('for')
  })
  it('migration: a v15 save defaults to "not voted"; a pending declared vote counts as cast in the current stage', () => {
    const w = begin(); const raw = JSON.parse(JSON.stringify(w)); raw.schemaVersion = 15; delete raw.career61.playerVotes
    const b = raw.bills.find((x: { stage: string }) => x.stage === 'proposed'); raw.career61.votes = { [b.id]: 'for' }
    const m = migrate(raw) as unknown as GameState
    expect(m.schemaVersion).toBe(SCHEMA_VERSION); expect(m.career61!.playerVotes![b.id].proposed).toBe('for')
    const raw2 = JSON.parse(JSON.stringify(w)); raw2.schemaVersion = 15; delete raw2.career61.playerVotes; raw2.career61.votes = {}
    expect((migrate(raw2) as unknown as GameState).career61!.playerVotes ?? {}).toEqual({})
  })
})
