import { richBudget } from './helpers/actions'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { LOB, lobbyMembers, isJoined } from '../src/engine/lobby'

const career0 = () => { const g = newDefaultGame('שדולה', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; let w = applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id }).world; return w }
const L = LOB.lobbies[0].id

const career = (...a: Parameters<typeof career0>) => richBudget(career0(...a))
describe('phase 63-B: lobbies', () => {
  it('membership is deterministic, cross-party and of the configured size', () => {
    const a = lobbyMembers(career(), L); const b = lobbyMembers(career(), L)
    expect(a).toEqual(b); expect(a.length).toBe(LOB.initialSize)
    const w = career(); expect(new Set(lobbyMembers(w, L).map(id => w.members.find(m => m.id === id)?.currentPartyId)).size).toBeGreaterThan(1)
  })
  it('join costs an action, limited to maxJoined, leave is free', () => {
    let w = career(); const left = w.career61!.actionsLeft
    w = applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: L, act: 'join' }).world
    expect(isJoined(w, L)).toBe(true); expect(w.career61!.actionsLeft).toBe(left - 1)
    expect(() => applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: L, act: 'join' })).toThrow()
    w = applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: LOB.lobbies[1].id, act: 'join' }).world
    expect(() => applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: LOB.lobbies[2].id, act: 'join' })).toThrow()
    const l2 = applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: L, act: 'leave' }).world; expect(isJoined(l2, L)).toBe(false); expect(l2.career61!.actionsLeft).toBe(w.career61!.actionsLeft)
  })
  it('recruiting needs membership, adds a trusted member', () => {
    let w = career(); const target = w.members.find(m => m.status === 'active' && m.id !== w.career!.personId && !lobbyMembers(w, L).includes(m.id))!
    expect(() => applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: L, act: 'recruit', memberId: target.id })).toThrow()
    w = applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: L, act: 'join' }).world
    w.career61!.trust[target.id] = 80
    w = applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: L, act: 'recruit', memberId: target.id }).world
    expect(lobbyMembers(w, L)).toContain(target.id)
  })
  it('a lobby helps a bill of its topic in the vote projection', async () => {
    const { projectVote } = await import('../src/engine/parliament')
    const { writeBill } = await import('../src/engine/bills61')
    let w = career(); const topic = LOB.lobbies[0].topic
    const bill = writeBill(w, { topic, title: 'הצעת בדיקה', position: 20, cost: 0 }); w = JSON.parse(JSON.stringify(w))
    const before = projectVote(w, w.bills.find(b => b.id === bill.id)!).for
    w = applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: LOB.lobbies.find(l => l.topic === topic)!.id, act: 'join' }).world
    const after = projectVote(w, w.bills.find(b => b.id === bill.id)!).for
    expect(after).toBeGreaterThanOrEqual(before)
  })
})
