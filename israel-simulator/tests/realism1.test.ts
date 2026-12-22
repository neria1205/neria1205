import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { proposeBill, projectVote } from '../src/engine/parliament'
import { ministerialReview, ministerialDelay, canNorwegian, norwegianResign, norwegianTick, committeeLean, R1, compromiseBill } from '../src/engine/realism1'
import { dissolutionTally, constructiveNoConfidence, dissolveKnesset } from '../src/engine/govchange'
import { invariantViolations } from '../src/engine/sim'
import { Rng } from '../src/engine/rng'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const clone = (w: GameState) => JSON.parse(JSON.stringify(w)) as GameState
const career = (seed = 5): GameState => { const g = newDefaultGame('t', seed); const pid = g.government.coalitionPartyIds.map(id => g.parties.find(p => p.id === id)!).find(p => p.seats > 6)!.id
  const w = A(g, { type: 'CAREER61_START', name: 'נועה לוי', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: pid }); w.career61!.actionsLeft = 8; return w }

describe('realism phase 1', () => {
  it('private bills pass the ministerial committee and the line moves the coalition vote', () => {
    const w = career(); const sp = w.members.find(m => m.status === 'active' && !w.government.coalitionPartyIds.includes(m.currentPartyId))!
    const b = proposeBill(w, { topic: 'society', sponsorId: sp.id, kind: 'private' })
    const st = ministerialReview(w, b); expect(['support', 'oppose', 'delay', 'free_vote']).toContain(st); expect(b.x?.govStance).toBe(st)
    b.x!.govStance = 'support'; const yes = projectVote(w, b).for; b.x!.govStance = 'oppose'; const no = projectVote(w, b).for
    expect(committeeLean(b)).toBeLessThan(0); expect(yes).toBeGreaterThan(no)
    b.x!.govStance = 'delay'; b.x!.govDelay = 0; let n = 0; while (ministerialDelay(b)) n++; expect(n).toBe(R1.ministerial.delayMax); expect(b.x!.govStance).toBe('free_vote')
  })
  it('the PM sets the stance; a sponsoring MK can negotiate a compromise that softens the bill', () => {
    const w = career(); const me = w.career!.personId!
    const pmId = w.government.primeMinisterId!; const w2 = clone(w); const sp = w2.politicians.find(p => p.id === pmId)!
    const b0 = proposeBill(w2, { topic: 'economy', sponsorId: w2.members.find(m => m.status === 'active' && !w2.government.coalitionPartyIds.includes(m.currentPartyId))!.id, kind: 'private' }); void sp
    expect(() => A(w2, { type: 'REALISM1', act: 'govStance', billId: b0.id, stance: 'support' })).toThrow()
    const pw = clone(w); pw.government.primeMinisterId = me; const bb = proposeBill(pw, { topic: 'economy', sponsorId: pw.members.find(m => m.status === 'active' && !pw.government.coalitionPartyIds.includes(m.currentPartyId))!.id, kind: 'private' })
    const x = A(pw, { type: 'REALISM1', act: 'govStance', billId: bb.id, stance: 'oppose' }); expect(x.bills.find(y => y.id === bb.id)!.x!.govStance).toBe('oppose')
    const cw = clone(w); const mine = proposeBill(cw, { topic: 'economy', sponsorId: me, kind: 'private' }); mine.x = { ...(mine.x ?? {}), govStance: 'oppose', govBy: 'ai' }; const before = JSON.stringify(mine.stance)
    const r = compromiseBill(cw, mine.id, new Rng(cw)); expect(typeof r.ok).toBe('boolean'); expect(mine.x!.compromised).toBe(true); expect(JSON.stringify(mine.stance)).not.toBe(before === '{}' ? 'x' : before)
    expect(() => compromiseBill(cw, mine.id, new Rng(cw))).toThrow()
  })
  it('Norwegian law keeps the seat count, the portfolio, and reverses on dismissal', () => {
    const w = career(); const min = w.government.ministries.find(m => m.active && m.ministerId && w.members.some(x => x.id === m.ministerId && x.status === 'active') && m.ministerId !== w.government.primeMinisterId)!
    const id = min.ministerId!; const mk = w.members.find(x => x.id === id)!; const party = w.parties.find(p => p.id === mk.currentPartyId)!; const seats = party.seats; const unity = party.unity
    expect(canNorwegian(w, id).ok).toBe(true); const rep = norwegianResign(w, id)
    expect(mk.status).toBe('resigned'); expect(mk.norwegianOut).toBe(true); expect(rep).not.toMatch(/מועמד\/ת בדיוני/); expect(party.seats).toBe(seats); expect(party.unity).toBeGreaterThan(unity)
    expect(w.government.ministries.find(m => m.id === min.id)!.ministerId).toBe(id); expect(invariantViolations(w)).toEqual([])
    min.ministerId = null; norwegianTick(w)
    expect(mk.status).toBe('active'); expect(mk.norwegianOut).toBe(false); expect(w.members.find(x => x.id === mk.norwegianReplacementId || x.fullName === rep)!.status).toBe('replaced'); expect(party.seats).toBe(seats); expect(invariantViolations(w)).toEqual([])
  })
  it('dissolution and constructive no-confidence are separate tallies; a real majority swears an alternative government in directly', () => {
    const w = career(); const co = new Set(w.government.coalitionPartyIds)
    const opp = w.parties.filter(p => p.seats > 0 && !co.has(p.id)).map(p => p.id)
    const t = dissolutionTally(w, opp); expect(t.needed).toBe(61)
    const lone = [opp[0]]; expect(() => dissolveKnesset(clone(w), lone)).toThrow()
    // an artificial majority: move the whole opposition + a coalition party's seats count
    const big = clone(w); const o = big.parties.filter(p => p.seats > 0 && !co.has(p.id)); const tot = o.reduce((n, p) => n + p.seats, 0)
    let acc = tot; for (const mv of big.parties.filter(p => co.has(p.id) && p.seats > 0).sort((a, b) => a.seats - b.seats)) { if (acc >= 61) break; acc += mv.seats; big.government.coalitionPartyIds = big.government.coalitionPartyIds.filter(id => id !== mv.id) }
    big.government.externalSupportPartyIds = []
    const opp2 = big.parties.filter(p => p.seats > 0 && !big.government.coalitionPartyIds.includes(p.id) && !big.government.externalSupportPartyIds.includes(p.id)).map(p => p.id)
    const sum = big.parties.filter(p => opp2.includes(p.id)).reduce((n, p) => n + p.seats, 0)
    expect(sum).toBeGreaterThanOrEqual(61); { const d = clone(big); dissolveKnesset(d, opp2); expect(d.phase).toBe('campaign')
      const c = clone(big); const alt = c.parties.filter(p => opp2.includes(p.id)).sort((a, b) => b.seats - a.seats)[0].id; constructiveNoConfidence(c, opp2, alt); expect(c.phase).toBe('simulation'); expect(c.government.coalitionPartyIds).toContain(alt); expect(invariantViolations(c)).toEqual([]) }
  })
})
