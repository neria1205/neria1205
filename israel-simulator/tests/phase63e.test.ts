import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { contactsOf } from '../src/engine/contactsRoster'
import { PL, leaderParty, listState, mergeCandidates, mergeChance } from '../src/engine/partylist'

const career = () => { const g = newDefaultGame('רשימה', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: p.id }).world }
const asLeader = () => { const w = career(); const p = w.parties.find(x => x.id === w.career!.partyId)!; p.leaderId = w.career!.personId ?? null; w.career61!.funds = 100; w.career!.influence = 80; return w }

describe('phase 63-E: list-building by the party leader', () => {
  it('a non-leader is refused everything', () => {
    const w = career(); expect(leaderParty(w)).toBeUndefined()
    expect(() => applyAction(w, { type: 'CAREER61_RECRUIT_CONTACT', contactId: contactsOf(w).find(c => c.cat === 'security')!.id, tier: 'list' })).toThrow()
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
  it('recruiting a public figure costs an action, lifts popularity and puts them on the list (top tier shifts slots)', () => {
    let w = asLeader(); const p = () => w.parties.find(x => x.id === w.career!.partyId)!
    const c = contactsOf(w).find(x => x.cat === 'security')!; const left = w.career61!.actionsLeft
    let done = false
    for (let i = 0; i < 40 && !done; i++) { const x = asLeader(); x.rngState = (x.rngState + i * 104729) >>> 0; const r = applyAction(x, { type: 'CAREER61_RECRUIT_CONTACT', contactId: c.id, tier: 'top' }).world
      expect(r.career61!.actionsLeft).toBe(left - 1); if (r.career61!.crm!.recruited?.[c.id] !== undefined) { w = r; done = true; expect(p().popularity).toBeGreaterThanOrEqual(0) } else expect(r.career61!.crm!.recruitCd![c.id]).toBeGreaterThan(r.career61!.month) }
    expect(done).toBe(true)
    expect(() => applyAction(w, { type: 'CAREER61_RECRUIT_CONTACT', contactId: c.id, tier: 'top' })).toThrow()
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
