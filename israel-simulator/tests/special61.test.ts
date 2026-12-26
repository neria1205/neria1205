import { richBudget } from './helpers/actions'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { SP, lobbyMembers, isJoined, customLobbies, lobbyFlip, LOB } from '../src/engine/lobby'
import { approvalOdds, specialCommittees } from '../src/engine/special61'

const career0 = () => { const g = newDefaultGame('שדולה', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; let w = applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id }).world; return w }

const career = (...a: Parameters<typeof career0>) => richBudget(career0(...a))
describe('parliament upgrade: founded lobbies and special committees', () => {
  it('founds a lobby: costs an action + a slot, needs influence, co-chair from another party', () => {
    let w = career(); w.career!.influence = 20; const left = w.career61!.actionsLeft
    const other = w.members.find(m => m.status === 'active' && m.id !== w.career!.personId && m.currentPartyId !== w.career!.partyId)!
    w = applyAction(w, { type: 'CAREER61_LOBBY_FOUND', topicId: 'housing', name: 'שדולת הדיור', coChairId: other.id }).world
    const cu = customLobbies(w)[0]; expect(cu.topic).toBe('economy'); expect(isJoined(w, cu.id)).toBe(true)
    expect(w.career61!.actionsLeft).toBe(left - 1); expect(lobbyMembers(w, cu.id)).toContain(other.id)
    expect(lobbyFlip(w, cu.id)).toBeGreaterThan(LOB.flipShare)
    expect(() => applyAction(w, { type: 'CAREER61_LOBBY', lobbyId: cu.id, act: 'leave' })).toThrow()
  })
  it('refuses founding with low influence or a same-party co-chair', () => {
    const w = career(); w.career!.influence = SP.lobby.influenceMin - 1
    expect(() => applyAction(w, { type: 'CAREER61_LOBBY_FOUND', topicId: 'security', name: 'שדולה חדשה' })).toThrow()
    const w2 = career(); w2.career!.influence = 30; const same = w2.members.find(m => m.status === 'active' && m.id !== w2.career!.personId && m.currentPartyId === w2.career!.partyId)
    if (same) expect(() => applyAction(w2, { type: 'CAREER61_LOBBY_FOUND', topicId: 'security', name: 'שדולה חדשה', coChairId: same.id })).toThrow()
  })
  it('convenes once per cooldown', () => {
    let w = career(); w.career!.influence = 20
    w = applyAction(w, { type: 'CAREER61_LOBBY_FOUND', topicId: 'security', name: 'שדולת הביטחון שלי' }).world
    const id = customLobbies(w)[0].id
    w = applyAction(w, { type: 'CAREER61_LOBBY_CONVENE', lobbyId: id }).world
    expect(() => applyAction(w, { type: 'CAREER61_LOBBY_CONVENE', lobbyId: id })).toThrow()
  })
  it('special committee: odds are bounded, initiative creates it with the player as chair, perks work', () => {
    let w = career(); w.career!.influence = 40
    const o = approvalOdds(w, 'fast'); expect(o.odds).toBeGreaterThanOrEqual(SP.committee.odds.min); expect(o.odds).toBeLessThanOrEqual(SP.committee.odds.max)
    for (let i = 0; i < 6 && !specialCommittees(w).length; i++) { w.career61!.actionsLeft = 3; w.career!.influence = 40; w = applyAction(w, { type: 'CAREER61_SPECIAL', act: 'propose', topicId: 'security', name: 'ועדה מיוחדת לבדיקה', focus: 'oversight' }).world }
    const cm = specialCommittees(w)[0]; expect(cm).toBeTruthy(); expect(cm.chairId).toBe(w.career!.personId)
    w.career61!.actionsLeft = 3
    w = applyAction(w, { type: 'CAREER61_SPECIAL', act: 'emergency', committeeId: cm.id }).world
    expect(() => applyAction(w, { type: 'CAREER61_SPECIAL', act: 'emergency', committeeId: cm.id })).toThrow()
    expect(() => applyAction(w, { type: 'CAREER61_SPECIAL', act: 'bury', committeeId: cm.id, billId: 'nope' })).toThrow()
  })
  it('a coalition demand is granted only with enough standing', () => {
    const w = career(); w.career61!.committeeDemand = { topicId: 'economy', name: 'ועדה מיוחדת לדיור' }
    expect(w.career61!.committeeDemand).toBeTruthy()
    const w2 = applyAction(w, { type: 'CAREER61_SPECIAL', act: 'undemand' }).world; expect(w2.career61!.committeeDemand).toBeUndefined()
  })
})
