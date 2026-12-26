import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { startCampaign } from '../src/engine/campaign'
import { CE, getEl, electionStage } from '../src/engine/dirElection'
import { careerAfterGovernment, currentTracks, makeEnding, trackTick, C61 } from '../src/engine/career61'
import { refresh } from '../src/engine/career'
import { checkConsistency } from '../src/engine/coalition'
import type { GameState } from '../src/types'

const start = (opening: 'backbench' | 'founder' | 'activist' = 'backbench', seed = 21, rank = 1) => {
  const g = newDefaultGame('t', seed)
  const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[rank]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening, background: 'law', difficulty: 'normal', partyId: opening === 'backbench' ? party.id : undefined }).world
}
const op = (w: GameState, o: string, extra: Record<string, unknown> = {}) => applyAction(w, { type: 'DIRECTOR_ELECTION', op: o, ...extra } as never).world
const campaign = (w: GameState) => { startCampaign(w, 'בדיקה'); return op(w, 'sync') }
const toNight = (w: GameState) => { for (let i = 0; i < 12 && electionStage(w) === 'campaign'; i++) w = op(w, 'month'); return w }
const mk = (w: GameState) => w.members.find(m => m.id === w.career!.personId && m.status === 'active')

describe('phase 61-D: the career election cycle', () => {
  it('a campaign opens the milestone with a list-slot fight for a non-leader MK', () => {
    const w = campaign(start())
    const e = getEl(w)!
    expect(e.role).toBe('member'); expect(e.slot).toBeTruthy(); expect(e.actionsMax).toBe(w.career61!.actionsMax)
    const before = e.slot!.est
    const w2 = op(w, 'act', { act: 'listFight' }); const e2 = getEl(w2)!
    expect(e2.actionsLeft).toBe(e.actionsLeft - 1); expect(e2.done[0].act).toBe('listFight')
    expect(e2.done[0].chance).toBeGreaterThan(0)
    if (e2.done[0].ok) expect(e2.slot!.est).toBeLessThanOrEqual(before)
    expect(() => op(w2, 'act', { act: 'nonsense' })).toThrow()
    w2.career61!.funds = 0; expect(() => op(w2, 'act', { act: 'personalCampaign' })).toThrow() // costs funds
  })

  it('the list slot decides whether the MK keeps the seat', () => {
    const run = (bonus: number) => {
      let w = campaign(start('backbench', 5, 3)); const e = getEl(w)!; e.slot!.bonus = bonus
      w = toNight(w); w = op(w, 'confirm'); return w
    }
    const strong = run(60); const weak = run(-30)
    expect(mk(strong)).toBeTruthy()
    expect(mk(weak)).toBeFalsy() // slot far beyond the party's seats
    expect(weak.career!.tier).toBe(1)
    expect(checkConsistency(strong).length).toBe(0); expect(checkConsistency(weak).length).toBe(0)
    expect(strong.phase).toBe('simulation'); expect(weak.phase).toBe('simulation') // the government formed by itself (no mandate)
  })

  it('a party leader without the mandate gets an automatic government and a report', () => {
    let w = campaign(start('founder'))
    expect(getEl(w)!.role).toBe('leader'); expect(getEl(w)!.slot).toBeUndefined()
    w = toNight(w); w = op(w, 'confirm')
    expect(w.phase).toBe('simulation'); expect(w.career61!.lastElection?.lines.length).toBeGreaterThan(0)
    expect(w.career61!.election).toBeUndefined()
  })

  it('a leader with a big party gets the mandate and negotiates; the PM track is recorded', () => {
    let w = campaign(start('founder', 9))
    const mine = w.parties.find(p => p.id === w.career!.partyId)!
    for (const p of w.parties) if (p.id !== mine.id) p.popularity = Math.min(p.popularity, 6)
    mine.popularity = 40
    w = toNight(w); w = op(w, 'confirm')
    expect(electionStage(w)).toBe('formation'); expect(getEl(w)!.mandate).toBe(true)
    const m = w.parties.filter(p => p.seats > 0 && p.id !== mine.id).sort((a, b) => b.seats - a.seats)
    for (const p of m.slice(0, 3)) { try { w = op(w, 'form', { act: 'invite', target: p.id }) } catch { /* refused budget */ } }
    w = op(w, 'finalize', { minority: true })
    expect(w.phase).toBe('simulation'); expect(w.government.primeMinisterId).toBe(w.career!.personId)
    expect(w.career!.subStage).toBe('3.4'); expect(w.career61!.tracks!.pm).toBeDefined()
    expect(currentTracks(w)).toContain('pm')
  })

  it('a leader of a small party is refused the mandate by the engine', () => {
    let w = campaign(start('founder', 3)); w = toNight(w); w = op(w, 'confirm')
    expect(() => op(w, 'form', { act: 'invite', target: 'x' })).toThrow()
  })

  it('tracks: the opposition leader and the party leader are derived from the world', () => {
    const w = start(); const c = w.career!; const k = w.career61!
    const party = w.parties.find(p => p.id === c.partyId)!
    w.government.coalitionPartyIds = w.government.coalitionPartyIds.filter(x => x !== party.id)
    party.leaderId = c.personId!; party.seats = 99 // the largest opposition party
    refresh(w); trackTick(w)
    expect(c.subStage).toBe('3.2'); expect(currentTracks(w)).toEqual(expect.arrayContaining(['oppLeader', 'partyLeader', 'mk']))
    expect(k.tracks!.oppLeader).toBe(k.month); expect(k.tracks!.founder).toBeUndefined()
  })

  it('a minister is offered a ministry after the government forms (reputation and closeness)', () => {
    const w = start(); const c = w.career!; const party = w.parties.find(p => p.id === c.partyId)!
    if (!w.government.coalitionPartyIds.includes(party.id)) w.government.coalitionPartyIds.push(party.id)
    c.reputation = 80; c.closeness = 80
    const lines = careerAfterGovernment(w, party.id)
    expect(lines.length).toBeGreaterThan(0); expect(lines[0]).toBe(C61.election.texts.coalitionIn)
    if (lines.length > 1) { expect(w.government.ministries.some(m => m.ministerId === c.personId)).toBe(true); expect(c.subStage).toBe('2.4'); expect(w.career61!.tracks!.minister).toBeDefined() }
  })

  it('retiring creates an ending with a grade, stats and a share text', () => {
    let w = start(); w = applyAction(w, { type: 'CAREER61_ACT', act: 'retire' }).world
    const en = w.career61!.ending!
    expect(en.reason).toBe('retire'); expect(C61.ending.grades.map(g => g.label)).toContain(en.grade)
    expect(en.share).toContain(en.grade); expect(en.share).toContain(String(en.seed)); expect(en.stats.length).toBeGreaterThan(3)
    expect(w.career!.legacy).toBeTruthy()
    expect(() => applyAction(w, { type: 'CAREER61_ACT', act: 'talk' })).toThrow()
    const again = JSON.stringify(w.career61!.ending); makeEnding(w, 'retire'); expect(JSON.stringify(w.career61!.ending)).toBe(again) // idempotent
  })

  it('losing the seat in too many elections ends the career', () => {
    let w = campaign(start('backbench', 5, 3)); w.career61!.outStreak = C61.ending.maxOutElections - 1; getEl(w)!.slot!.bonus = -30
    w = toNight(w); w = op(w, 'confirm')
    expect(mk(w)).toBeFalsy(); expect(w.career61!.ending?.reason).toBe('lostSeat'); expect(w.career!.legacy).toBeTruthy()
  })

  it('the cycle is deterministic', () => {
    const run = () => { let w = campaign(start('backbench', 8)); w = op(w, 'act', { act: 'listFight' }); w = toNight(w); return JSON.stringify(op(w, 'confirm').career61) }
    expect(run()).toBe(run())
  })

  it('without a party the election runs on its own', () => {
    let w = start('activist'); startCampaign(w, 'x'); w = op(w, 'sync')
    expect(getEl(w)!.role).toBeUndefined()
    w = op(w, 'auto'); expect(w.phase).toBe('simulation'); expect(CE.mandateRatio).toBeGreaterThan(0)
  })
})
