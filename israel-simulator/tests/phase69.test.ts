import { richBudget } from './helpers/actions'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { CM, committeeMembers, inviteesFor, missingRipe } from '../src/engine/committee61'
import type { GameState } from '../src/types'

const begin0 = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const mine = (w: GameState) => w.bills.find(b => b.author === 'player')!
/** a player bill sitting in committee (first reading forced to pass) */
const inCommittee = (): GameState => {
  for (const seed of [31, 32, 33, 34, 35, 36]) {
    const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
    let w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
    w = applyAction(w, { type: 'CAREER61_BILL', topic: 'economy', title: 'חוק בדיקה לוועדה', position: 30, cost: 0.1 }).world
    w = applyAction(w, { type: 'CAREER61_BILL_STEP', billId: mine(w).id }).world
    if (mine(w).stage === 'committee') { w.career61!.actionsLeft = 3; return w }
  }
  throw new Error('no seed passed the first reading')
}

const begin = (...a: Parameters<typeof begin0>) => richBudget(begin0(...a))
describe('phase 69: committee stage', () => {
  it('player is seated on the committee; the bill must ripen before the second reading', () => {
    let w = inCommittee(); const b = mine(w)
    expect(committeeMembers(w, b).length).toBeGreaterThan(0)
    expect(w.committees.find(c => c.id === b.committeeId)!.memberIds).toContain(w.career!.personId)
    expect(b.committee).toBeTruthy(); expect(missingRipe(w, b)).toBeGreaterThan(0)
    expect(() => applyAction(w, { type: 'CAREER61_BILL_STEP', billId: b.id })).toThrow(/בשלה/)
    const r0 = mine(w).committee!.ripe; const a0 = w.career61!.actionsLeft
    w = applyAction(w, { type: 'CAREER61_COMMITTEE', billId: b.id, act: 'hearing', invitees: inviteesFor(b).slice(0, 2).map(i => i.id) }).world
    expect(mine(w).committee!.ripe).toBeGreaterThan(r0); expect(w.career61!.actionsLeft).toBe(a0 - 1)
    const mk = committeeMembers(w, mine(w)).find(m => m.id !== w.career!.personId)!
    w = applyAction(w, { type: 'CAREER61_COMMITTEE', billId: b.id, act: 'persuade', mkId: mk.id }).world
    expect(mine(w).committee!.won).toContain(mk.id)
    expect(() => applyAction(w, { type: 'CAREER61_COMMITTEE', billId: b.id, act: 'persuade', mkId: mk.id })).toThrow()
    expect(() => applyAction(w, { type: 'CAREER61_COMMITTEE', billId: b.id, act: 'hearing', invitees: [inviteesFor(b)[0].id] })).toThrow() // already heard
  })
  it('ripe bill advances; months ripen it slowly', () => {
    let w = inCommittee(); const b = mine(w); b.committee!.ripe = CM.needed
    w = applyAction(w, { type: 'CAREER61_BILL_STEP', billId: b.id }).world; expect(['final', 'passed', 'failed']).toContain(mine(w).stage)
    let x = inCommittee(); const r = mine(x).committee!.ripe; x = applyAction(x, { type: 'CAREER61_END_MONTH' }).world
    if (mine(x).stage === 'committee') expect(mine(x).committee!.ripe).toBeGreaterThanOrEqual(r + CM.monthly - 0.01)
  })
  it('begin() helper stays valid', () => { expect(begin().career61).toBeTruthy() })
})
