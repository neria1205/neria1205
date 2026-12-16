import { describe, it, expect } from 'vitest'
import data from '../data/historical_elections.json'
import { baderOfer } from '../src/engine/baderofer'
import { allocateSeats } from '../src/engine/seats'

describe('Bader-Ofer against verified historical results', () => {
  for (const e of data.elections) {
    it(`reproduces the official seats of ${e.id} (${e.date})`, () => {
      const got = baderOfer(e.lists.map(l => ({ id: l.id, votes: l.votes })), { thresholdPct: e.thresholdPct, validVotes: e.validVotes, agreements: e.surplusAgreements as [string, string][] })
      expect(Object.fromEntries(e.lists.map(l => [l.id, got[l.id]]))).toEqual(Object.fromEntries(e.lists.map(l => [l.id, l.seats])))
      expect(Object.values(got).reduce((a, b) => a + b, 0)).toBe(120)
    })
  }
  it('the game allocator uses it (no agreements) and always yields 120', () => {
    const r = allocateSeats({ a: 30, b: 25, c: 20, d: 15, e: 7, f: 2 }, 3.25)
    expect(Object.values(r).reduce((a, b) => a + b, 0)).toBe(120); expect(r.f).toBeUndefined()
  })
  it('an agreement with a list below the threshold is void', () => {
    const a = baderOfer([{ id: 'a', votes: 500 }, { id: 'b', votes: 300 }, { id: 'c', votes: 150 }, { id: 'd', votes: 20 }], { thresholdPct: 3.25, agreements: [['a', 'd']] })
    const b = baderOfer([{ id: 'a', votes: 500 }, { id: 'b', votes: 300 }, { id: 'c', votes: 150 }, { id: 'd', votes: 20 }], { thresholdPct: 3.25 })
    expect(a).toEqual(b)
  })
})
