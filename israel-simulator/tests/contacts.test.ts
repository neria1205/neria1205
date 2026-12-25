import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { ALL_CONTACTS, C61, crmRel, hasMet, recommendedId, recruitState } from '../src/engine/phase67'
import { ensureNation } from '../src/engine/nation'
import type { GameState } from '../src/types'
import { addFictional } from './helpers/fictional'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const fict = (w: GameState) => addFictional(w, 'business').id

describe('קשרים: contacts + recruitment', () => {
  it('real media figures: unverified, neutral, not recruitable, outlets from the brief', () => {
    const real = ALL_CONTACTS.filter(c => c.real && c.cat === 'journalist'); expect(real).toHaveLength(40); expect(real.every(c => c.lean === 50 && c.isRealPerson)).toBe(true)
    expect(real.find(c => c.name === 'עמית סגל')!.outlet).toBe('חדשות 12')
    expect(ALL_CONTACTS.filter(c => !c.real).every(c => !/\(בדיוני\)/.test(c.role))).toBe(true)
    expect(recruitState(begin(), real[0].id)).toBe('real')
  })
  it('call/meet record history and the first-met month; calls do not count as met', () => {
    let w = begin(); const id = fict(w)
    w = applyAction(w, { type: 'CAREER61_CRM', contactId: id, act: 'call' }).world
    expect(hasMet(w, id)).toBe(false); expect(w.career61!.crm!.hist![id][0].t).toBe('call')
    w = applyAction(w, { type: 'CAREER61_CRM', contactId: id, act: 'meet' }).world
    expect(hasMet(w, id)).toBe(true); expect(w.career61!.crm!.hist![id]).toHaveLength(2)
  })
  it('recruit: needs party leadership, an in-person meeting, trust 45+, capital; then is done', () => {
    let w = begin(); const c = w.career!; w.career61!.crm = { rel: {}, callsMonth: w.career61!.month, callsUsed: 0, lastMeet: {} }; const id = fict(w)
    expect(recruitState(w, id)).toBe('notLeader'); expect(() => applyAction(w, { type: 'CAREER61_RECRUIT', contactId: id })).toThrow()
    w.parties.find(p => p.id === c.partyId)!.leaderId = c.personId ?? null
    w.career61!.crm.rel[id] = 60
    expect(recruitState(w, id)).toBe('needMeet'); expect(() => applyAction(w, { type: 'CAREER61_RECRUIT', contactId: id })).toThrow()
    w.career61!.crm.met = { [id]: 0 }; w.career61!.crm.rel[id] = C61.recruit.trust - 1; expect(recruitState(w, id)).toBe('needTrust')
    w.career61!.crm.rel[id] = C61.recruit.trust; expect(recruitState(w, id)).toBe('ready')
    ensureNation(w).capital = 1; expect(() => applyAction(w, { type: 'CAREER61_RECRUIT', contactId: id })).toThrow()
    ensureNation(w).capital = 6; const a0 = w.career61!.actionsLeft; const rep = c.reputation
    w = applyAction(w, { type: 'CAREER61_RECRUIT', contactId: id }).world
    expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(ensureNation(w).capital).toBe(6 - C61.recruit.capital); expect(w.career!.reputation).toBeGreaterThan(rep)
    expect(recruitState(w, id)).toBe('done'); expect(() => applyAction(w, { type: 'CAREER61_RECRUIT', contactId: id })).toThrow()
  })
  it('recommended-this-week is deterministic: highest trust in [40,50)', () => {
    const w = begin(); w.career61!.crm = { rel: {}, callsMonth: 0, callsUsed: 0, lastMeet: {} }; const a = addFictional(w, 'business'), b = addFictional(w, 'union_civic'); w.career61!.crm.rel[a.id] = 41; w.career61!.crm.rel[b.id] = 47
    expect(recommendedId(w)).toBe(b.id); expect(crmRel(w, a.id)).toBe(41); expect(ALL_CONTACTS.length).toBeGreaterThan(200)
  })
})
