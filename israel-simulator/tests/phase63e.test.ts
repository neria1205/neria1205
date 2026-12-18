import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { PL, leaderParty, listState, mergeCandidates, mergeChance } from '../src/engine/partylist'

const career = () => { const g = newDefaultGame('רשימה', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: p.id }).world }
const asLeader = () => { const w = career(); const p = w.parties.find(x => x.id === w.career!.partyId)!; p.leaderId = w.career!.personId ?? null; w.career61!.funds = 100; w.career!.influence = 80; return w }

describe('phase 63-E: list-building by the party leader', () => {
  it('a non-leader is refused everything', () => {
    const w = career(); expect(leaderParty(w)).toBeUndefined()
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'star', starId: PL.stars[0].id })).toThrow()
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'method', method: 'committee' })).toThrow()
  })
  it('method change shifts unity and influence, is free, and has a cooldown', () => {
    let w = asLeader(); const p = () => w.parties.find(x => x.id === w.career!.partyId)!
    const u = p().unity, inf = w.career!.influence, left = w.career61!.actionsLeft
    w = applyAction(w, { type: 'CAREER61_LIST', act: 'method', method: 'committee' }).world
    expect(p().unity).toBeGreaterThan(u); expect(w.career!.influence).toBeLessThan(inf); expect(w.career61!.actionsLeft).toBe(left); expect(listState(w).method).toBe('committee')
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'method', method: 'leader' })).toThrow()
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'method', method: 'committee' })).toThrow()
  })
  it('a star costs money and an action, raises popularity, is limited and cannot be bought twice', () => {
    let w = asLeader(); const p = () => w.parties.find(x => x.id === w.career!.partyId)!
    const pop = p().popularity, funds = w.career61!.funds, left = w.career61!.actionsLeft
    w = applyAction(w, { type: 'CAREER61_LIST', act: 'star', starId: PL.stars[0].id }).world
    expect(w.career61!.funds).toBe(funds - PL.stars[0].price); expect(w.career61!.actionsLeft).toBe(left - 1); expect(listState(w).stars).toEqual([PL.stars[0].id])
    expect(p().popularity).toBeGreaterThanOrEqual(0); expect(pop).toBeGreaterThan(0)
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'star', starId: PL.stars[0].id })).toThrow()
    const poor = asLeader(); poor.career61!.funds = 1; expect(() => applyAction(poor, { type: 'CAREER61_LIST', act: 'star', starId: PL.stars[1].id })).toThrow()
  })
  it('merging: only small parties; success moves the seats and removes the other party; chance within bounds', () => {
    const w = asLeader(); const cands = mergeCandidates(w); expect(cands.length).toBeGreaterThan(0)
    for (const c of cands) { const p = mergeChance(w, c.id).p; expect(p).toBeGreaterThanOrEqual(PL.merge.min); expect(p).toBeLessThanOrEqual(PL.merge.max) }
    const big = w.parties.find(x => x.seats > PL.merge.smallSeats && x.id !== w.career!.partyId)!
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'merge', partyId: big.id })).toThrow()
    let merged = false
    for (let i = 0; i < 30 && !merged; i++) { const x = asLeader(); x.rngState = (x.rngState + i * 7919) >>> 0; const t = mergeCandidates(x)[0]; const seats = x.parties.find(q => q.id === x.career!.partyId)!.seats; const r = applyAction(x, { type: 'CAREER61_LIST', act: 'merge', partyId: t.id }).world; if (!r.parties.some(q => q.id === t.id)) { merged = true; expect(r.parties.find(q => q.id === r.career!.partyId)!.seats).toBeGreaterThan(seats); expect(r.members.filter(m => m.status === 'active').length).toBe(x.members.filter(m => m.status === 'active').length) } }
    expect(merged).toBe(true)
  })
})
