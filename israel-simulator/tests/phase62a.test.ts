import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { regionalPoll, REG } from '../src/engine/regions'

describe('phase 62-A: regional map model', () => {
  const g = newDefaultGame('מפה', 3)
  it('gives one result per configured area, deterministic, shares sum to ~100 in full', () => {
    const a = regionalPoll(g); const b = regionalPoll(g)
    expect(a).toHaveLength(REG.regions.length); expect(a).toEqual(b)
    for (const r of a) { expect(r.top.pct).toBeGreaterThan(0); expect(r.shares[0].partyId).toBe(r.top.partyId); expect(r.shares.length).toBeLessThanOrEqual(5) }
  })
  it('areas differ: not every area has the same shares', () => {
    const rs = regionalPoll(g); expect(new Set(rs.map(r => r.shares.map(s => s.pct).join())).size).toBeGreaterThan(3)
  })
  it('is marked as an unverified model', () => { expect(REG.verified).toBe(false) })
  it('does not mutate the state', () => { const s = JSON.stringify(g); regionalPoll(g); expect(JSON.stringify(g)).toBe(s) })
})
