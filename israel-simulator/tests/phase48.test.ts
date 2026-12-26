import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { runningParties } from '../src/engine/electorate'
import { majorityInfo } from '../src/engine/coalition'
import { activeMembers, validateMembers } from '../src/engine/members'

describe('yesh atid and zehut are real parties', () => {
  const s = newDefaultGame('p48', 3)
  for (const id of ['yeshatid', 'zehut']) {
    it(`${id}: list party with leader, seats, popularity, and runs in elections`, () => {
      const p = s.parties.find(x => x.id === id)!
      expect(p.kind).toBe('list'); expect(p.seats).toBeGreaterThan(0); expect(p.popularity).toBeGreaterThan(0)
      expect(p.leaderId).toBeTruthy(); expect(s.politicians.some(x => x.id === p.leaderId)).toBe(true)
      expect(runningParties(s).some(x => x.id === id)).toBe(true)
    })
  }
  it('seat counts and spectrum', () => {
    expect(s.parties.find(x => x.id === 'yeshatid')!.seats).toBe(5); expect(s.parties.find(x => x.id === 'zehut')!.seats).toBe(1)
    expect(s.parties.find(x => x.id === 'zehut')!.spectrum).toBeGreaterThan(60)
  })
  it('popularity of running parties stays normalized to ~100', () => {
    const tot = runningParties(s).reduce((a, p) => a + p.popularity, 0); expect(Math.abs(tot - 100)).toBeLessThan(1.5)
  })
  it('the hemicycle shows every seated party: total 120 = coalition + opposition', () => {
    const shown = s.parties.filter(p => p.seats > 0); const t = shown.reduce((a, p) => a + p.seats, 0)
    const m = majorityInfo(s); expect(t).toBe(120); expect(m.paper + m.opposition).toBe(120); expect(activeMembers(s).length).toBe(120)
    expect(validateMembers(s).errors).toEqual([])
  })
})
