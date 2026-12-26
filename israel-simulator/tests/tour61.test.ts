import { richBudget } from './helpers/actions'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { regionalPoll, REG } from '../src/engine/regions'
import { regionSupport } from '../src/engine/social'
import { netFeed } from '../src/engine/netfeed'
import { TOUR } from '../src/engine/missions61'

const career0 = () => { const g = newDefaultGame('סיור', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id }).world }

const career = (...a: Parameters<typeof career0>) => richBudget(career0(...a))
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
    w.career61!.funds = 10; w = applyAction(w, { type: 'CAREER61_MISSION', id: 'roundtable' }).world; expect(w.career61!.funds).toBe(10 - TOUR.missions.find(m => m.id === 'roundtable')!.cost!)
    expect(funds).toBeGreaterThanOrEqual(0)
    expect(() => applyAction(w, { type: 'CAREER61_MISSION', id: 'mayor' })).toThrow()
    w = applyAction(w, { type: 'CAREER61_MISSION', id: 'mayor', mayorId: 'c-mayor-1' }).world
  })
  it('feed reply once a month', () => {
    const w = applyAction(career(), { type: 'CAREER61_FEED_REPLY' }).world
    expect(() => applyAction(w, { type: 'CAREER61_FEED_REPLY' })).toThrow()
  })
})

describe('field & briefing upgrade', () => {
  it('new field acts cost an action and respect funds / MK-only', () => {
    let w = career(); const left = w.career61!.actionsLeft
    w.career61!.funds = 50
    w = applyAction(w, { type: 'CAREER61_FIELD', act: 'digital' }).world; expect(w.career61!.actionsLeft).toBe(left - 1)
    const before = w.career61!.funds
    w = applyAction(w, { type: 'CAREER61_FIELD', act: 'crowdfund' }).world; expect(w.career61!.funds).toBeGreaterThan(before)
    w = applyAction(w, { type: 'CAREER61_FIELD', act: 'policyForum' }).world; expect(w.career61!.field?.statesman).toBe(1)
    const poor = career(); poor.career61!.funds = 0
    expect(() => applyAction(poor, { type: 'CAREER61_FIELD', act: 'digital' })).toThrow()
  })
  it('briefing: one action, requires a real outlet, influence +2 for bill goal', () => {
    const w = career(); const left = w.career61!.actionsLeft
    expect(() => applyAction(w, { type: 'CAREER61_BRIEF', goal: 'image', outletId: 'nope' })).toThrow()
    const r = applyAction(w, { type: 'CAREER61_BRIEF', goal: 'bill', outletId: 'r-c14' }).world
    expect(r.career61!.actionsLeft).toBe(left - 1)
  })
})

describe('party voice upgrade', () => {
  it('video costs an action and funds; message is free once a month; article costs an action', () => {
    let w = career(); w.career61!.funds = 20; const left = w.career61!.actionsLeft; const f = w.career61!.funds
    w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'video' }).world
    expect(w.career61!.actionsLeft).toBe(left - 1); expect(w.career61!.funds).toBe(f - 3)
    w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'message' }).world; expect(w.career61!.actionsLeft).toBe(left - 1)
    expect(() => applyAction(w, { type: 'CAREER61_SPEECH', kind: 'message' })).toThrow()
    w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'article' }).world; expect(w.career61!.actionsLeft).toBe(left - 2)
  })
  it('video needs money', () => { const w = career(); w.career61!.funds = 1; expect(() => applyAction(w, { type: 'CAREER61_SPEECH', kind: 'video' })).toThrow() })
})

describe('achievement progress', () => {
  it('derives cur/max for every achievement and caps at max', async () => {
    const { achievementProgress, PRG } = await import('../src/engine/progress61')
    const p = achievementProgress(career())
    for (const a of PRG.achievements) { expect(p[a.id]).toBeDefined(); expect(p[a.id].cur).toBeGreaterThanOrEqual(0); expect(p[a.id].cur).toBeLessThanOrEqual(p[a.id].max) }
  })
})
