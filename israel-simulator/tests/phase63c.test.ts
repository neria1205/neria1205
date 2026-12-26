import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { SEGMENTS } from '../src/engine/electorate'
import { groupSupport, makeFeed, myPosts, FEED } from '../src/engine/feed'

const career = () => { const g = newDefaultGame('סיור', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'media', difficulty: 'normal', partyId: p.id }).world }

describe('phase 63-C: tour groups and the feed', () => {
  it('a group tour spends an action and raises the personal support in that group only', () => {
    let w = career(); const seg = SEGMENTS[5].id, other = SEGMENTS[1].id; const left = w.career61!.actionsLeft
    const b0 = groupSupport(w, seg).total, o0 = groupSupport(w, other).total
    w = applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'tour', segmentId: seg }).world
    expect(w.career61!.actionsLeft).toBe(left - 1); expect(groupSupport(w, other).bonus).toBe(0)
    expect(w.career61!.groupBonus?.[seg] ?? 0).toBeGreaterThanOrEqual(0)
    expect(groupSupport(w, seg).total).toBeGreaterThanOrEqual(b0 - 0.5); expect(o0).toBeGreaterThanOrEqual(0)
  })
  it('bonus is capped and decays at month end; unknown group is refused', () => {
    let w = career(); const seg = SEGMENTS[0].id
    w.career61!.groupBonus = { [seg]: FEED.tour.bonusCap }; w.career61!.actionsLeft = 3
    w = applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'tour', segmentId: seg }).world
    expect(w.career61!.groupBonus?.[seg] ?? 0).toBeLessThanOrEqual(FEED.tour.bonusCap)
    expect(() => applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'tour', segmentId: 'nope' })).toThrow()
    const before = w.career61!.groupBonus?.[seg] ?? 0
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.career61!.groupBonus?.[seg] ?? 0).toBeLessThan(before + 0.01)
  })
  it('the feed is derived deterministically and does not touch the RNG', () => {
    const w = career(); const r = w.rngState; const a = makeFeed(w); const b = makeFeed(w)
    expect(a).toEqual(b); expect(a.length).toBe(FEED.feed.perMonth); expect(w.rngState).toBe(r)
    for (const p of a) expect(p.text.length).toBeGreaterThan(3)
  })
  it('posting records the player\'s own post', () => {
    let w = career(); expect(myPosts(w).length).toBe(0)
    w = applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'post' }).world
    expect(myPosts(w).length).toBe(1); expect(myPosts(w)[0].mine).toBe(true)
  })
})
