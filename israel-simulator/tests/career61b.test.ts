import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { withYou, trustOf, C61 } from '../src/engine/career61'
import { proposeBill, projectVote, holdVote } from '../src/engine/parliament'
import { Rng } from '../src/engine/rng'
import type { GameState } from '../src/types'

const begin = () => {
  const g = newDefaultGame('t', 21)
  const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  let w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
  proposeBill(w, { topic: 'economy', sponsorId: w.career!.personId })
  return w
}
const other = (w: GameState) => w.members.find(m => m.status === 'active' && m.id !== w.career!.personId && m.currentPartyId !== w.career!.partyId)!
const own = (w: GameState) => w.members.find(m => m.status === 'active' && m.id !== w.career!.personId && m.currentPartyId === w.career!.partyId)!
const meet = (w: GameState, id: string, intent: 'support' | 'alliance' | 'commitment' | 'pressure', billId?: string) => applyAction(w, { type: 'CAREER61_MEET', targetId: id, intent, billId }).world
/** a world where the target is certain to say yes */
const warm = (w: GameState, id: string) => { w.career61!.trust[id] = 95; w.career!.influence = 80; return w }

describe('phase 61-B: meetings, trust and promises', () => {
  it('a meeting costs one action, keeps its factors and respects the budget', () => {
    let w = begin(); const bill = w.bills[0]; const t = other(w); const a0 = w.career61!.actionsLeft
    w = meet(w, t.id, 'support', bill.id)
    expect(w.career61!.actionsLeft).toBe(a0 - 1)
    const r = w.career61!.lastMeeting!; expect(r.factors.length).toBeGreaterThan(6); expect(Math.round(r.total * 10)).toBe(Math.round(r.factors.reduce((s, f) => s + f.value, 0) * 10))
    expect(() => applyAction(w, { type: 'CAREER61_MEET', targetId: t.id, intent: 'support' })).toThrow() // bill required
    w.career61!.actionsLeft = 0; expect(() => meet(w, t.id, 'support', bill.id)).toThrow()
  })
  it('repeated meetings in one month give diminishing trust and fatigue', () => {
    let w = begin(); const t = own(w); w.career61!.trust[t.id] = 30
    const gains: number[] = []
    for (let i = 0; i < 3; i++) { w.career61!.actionsLeft = 3; const b = trustOf(w, t.id); w = meet(w, t.id, 'support', w.bills[0].id); gains.push(trustOf(w, t.id) - b) }
    expect(w.career61!.meets[t.id]).toBe(3)
    expect(w.career61!.lastMeeting!.factors.find(f => f.label.includes('עייפות'))!.value).toBeLessThan(0)
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(w.career61!.meets).toEqual({})
  })
  it('a "yes" creates a promise, raises the 61 counter and changes the vote forecast', () => {
    let w = warm(begin(), other(begin()).id)
    const t = other(w); const bill = w.bills[0]
    const before = withYou(w).count; const fc0 = projectVote(w, bill)
    let tries = 0
    while (!w.career61!.pledges.some(p => p.memberId === t.id) && tries++ < 6) { w.career61!.actionsLeft = 3; w.career61!.meets = {}; w = meet(w, t.id, 'support', bill.id) }
    expect(w.career61!.pledges.some(p => p.memberId === t.id && p.dir === 'theirs' && p.status === 'open')).toBe(true)
    expect(withYou(w).count).toBeGreaterThanOrEqual(before)
    const fc1 = projectVote(w, bill)
    const was = fc0.members.find(x => x.memberId === t.id)!.vote
    expect(fc1.members.find(x => x.memberId === t.id)!.vote).toBe('for'); if (was !== 'for') expect(fc1.for).toBe(fc0.for + 1)
  })
  it('a promise to the player is kept or broken at the real vote, with trust and memory consequences', () => {
    for (const reliable of [true, false]) {
      const w = begin(); const bill = w.bills[0]; const against = projectVote(w, bill).members.filter(x => x.vote === 'against' && x.memberId !== w.career!.personId && w.members.find(m => m.id === x.memberId)!.currentPartyId !== w.career!.partyId)
      expect(against.length).toBeGreaterThan(0); const t = w.members.find(m => m.id === against[0].memberId)!
      w.career61!.pledges.push({ id: 'pl-x', memberId: t.id, dir: 'theirs', kind: 'vote', billId: bill.id, text: 'x', madeOn: w.currentDate, dueDate: '2099-01-01', status: 'open', reliable })
      const tr0 = trustOf(w, t.id); holdVote(w, bill.id, new Rng(w))
      const pl = w.career61!.pledges.find(p => p.id === 'pl-x')!
      expect(pl.status).toBe(reliable ? 'kept' : 'broken'); if (reliable) expect(trustOf(w, t.id)).toBeGreaterThan(tr0)
      else { expect(trustOf(w, t.id)).toBeLessThan(tr0); expect(w.politicians.find(p => p.id === w.career!.personId)!.memory!.some(m => m.kind === 'broken_promise')).toBe(true) }
    }
  })
  it('breaking a promise made by the player costs trust, integrity and leaves a BROKEN_PROMISE memory', () => {
    let w = begin(); const t = own(w); w.career61!.trust[t.id] = 70
    w.career61!.pledges.push({ id: 'pl-m', memberId: t.id, dir: 'mine', kind: 'favor', text: 'טובה', madeOn: w.currentDate, dueDate: '2099-01-01', status: 'open', reliable: true })
    const i0 = w.career!.integrity
    w = applyAction(w, { type: 'CAREER61_PLEDGE', id: 'pl-m', keep: false }).world
    expect(w.career61!.pledges.find(p => p.id === 'pl-m')!.status).toBe('broken'); expect(trustOf(w, t.id)).toBeLessThan(70); expect(w.career!.integrity).toBeLessThan(i0)
    expect(w.politicians.find(p => p.id === t.id)!.memory!.some(m => m.kind === 'broken_promise')).toBe(true)
  })
  it('keeping a promise costs an action and raises trust; overdue promises are broken at month end', () => {
    let w = begin(); const t = own(w); w.career61!.trust[t.id] = 50
    w.career61!.pledges.push({ id: 'pl-k', memberId: t.id, dir: 'mine', kind: 'favor', text: 'טובה', madeOn: w.currentDate, dueDate: '2099-01-01', status: 'open', reliable: true })
    const a0 = w.career61!.actionsLeft; w = applyAction(w, { type: 'CAREER61_PLEDGE', id: 'pl-k', keep: true }).world
    expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(trustOf(w, t.id)).toBe(58)
    w.career61!.pledges.push({ id: 'pl-o', memberId: t.id, dir: 'mine', kind: 'favor', text: 'ישנה', madeOn: w.currentDate, dueDate: w.currentDate, status: 'open', reliable: true })
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.career61!.pledges.find(p => p.id === 'pl-o')!.status).toBe('broken')
  })
  it('alliance needs prior trust; pressure that fails hurts trust; commitment trades a favor', () => {
    let w = begin(); const t = other(w)
    expect(() => meet(w, t.id, 'alliance')).toThrow(/אמון/)
    w = warm(w, t.id); let tries = 0
    while (!w.career61!.allies.includes(t.id) && tries++ < 8) { w.career61!.actionsLeft = 3; w.career61!.meets = {}; w = meet(w, t.id, 'alliance') }
    expect(w.career61!.allies).toContain(t.id)
    let c = begin(); const u = other(c); c.career61!.trust[u.id] = 5; c.career!.influence = 0
    const b = trustOf(c, u.id); c = meet(c, u.id, 'pressure', c.bills[0].id); expect(c.career61!.lastMeeting!.outcome).toBe('no'); expect(trustOf(c, u.id)).toBeLessThan(b)
    let d = warm(begin(), other(begin()).id); const v = other(d); tries = 0
    while (!d.career61!.pledges.some(p => p.dir === 'mine') && tries++ < 8) { d.career61!.actionsLeft = 3; d.career61!.meets = {}; d = meet(d, v.id, 'commitment', d.bills[0].id) }
    expect(d.career61!.pledges.some(p => p.dir === 'mine' && p.kind === 'favor')).toBe(true)
  })
  it('is deterministic', () => {
    const w = begin(); const t = other(w)
    const a = meet(w, t.id, 'support', w.bills[0].id).career61!.lastMeeting, b = meet(w, t.id, 'support', w.bills[0].id).career61!.lastMeeting
    expect(a).toEqual(b); expect(C61.meeting.intents.support.threshold).toBeGreaterThan(0)
  })
})
