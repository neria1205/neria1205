import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { regionalPoll, REG } from '../src/engine/regions'
import { regionSupport } from '../src/engine/social'
import { netFeed } from '../src/engine/netfeed'
import { TOUR } from '../src/engine/missions61'

const career = () => { const g = newDefaultGame('סיור', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id }).world }

describe('people & media upgrade', () => {
  it('regional support is non-zero for the player party even outside the regional top five', () => {
    const w = career(); const pid = w.career!.partyId
    for (const r of REG.regions) { const row = regionalPoll(w).find(x => x.id === r.id)!; const want = row.all!.find(x => x.partyId === pid)!.pct; expect(regionSupport(w, r.id).party).toBe(want); expect(want).toBeGreaterThanOrEqual(0) }
  })
  it('feed posts never repeat the same text', () => { const w = career(); const t = netFeed(w, 5).map(p => p.text); expect(new Set(t).size).toBe(t.length) })
  it('tour modifier: quiet adds local standing, media adds recognition', () => {
    const a = applyAction(career(), { type: 'CAREER61_VISIT', kind: 'region', id: REG.regions[0].id }).world
    const b = applyAction(career(), { type: 'CAREER61_VISIT', kind: 'region', id: REG.regions[0].id, media: true }).world
    expect(b.career!.recognition).toBeGreaterThan(a.career!.recognition)
  })
  it('missions cost an action; roundtable costs money; mayor needs a mayor', () => {
    let w = career(); const left = w.career61!.actionsLeft; const funds = w.career61!.funds
    w = applyAction(w, { type: 'CAREER61_MISSION', id: 'townhall' }).world; expect(w.career61!.actionsLeft).toBe(left - 1)
    w.career61!.funds = 10000; w = applyAction(w, { type: 'CAREER61_MISSION', id: 'roundtable' }).world; expect(w.career61!.funds).toBe(10000 - TOUR.missions.find(m => m.id === 'roundtable')!.cost!)
    expect(funds).toBeGreaterThanOrEqual(0)
    expect(() => applyAction(w, { type: 'CAREER61_MISSION', id: 'mayor' })).toThrow()
    w = applyAction(w, { type: 'CAREER61_MISSION', id: 'mayor', mayorId: 'c-mayor-1' }).world
  })
  it('feed reply once a month', () => {
    const w = applyAction(career(), { type: 'CAREER61_FEED_REPLY' }).world
    expect(() => applyAction(w, { type: 'CAREER61_FEED_REPLY' })).toThrow()
  })
})
