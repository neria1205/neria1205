import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { advanceTurn } from '../src/engine/turn'
import { ensureCommittees, proposeBill, projectVote, holdVote, forceBillOutcome, advanceBillNow, setCommitteeChair, openBills, withdrawBill, setBillMode, TEMPLATES } from '../src/engine/parliament'
import { Rng } from '../src/engine/rng'
import { checkConsistency } from '../src/engine/coalition'
import { clone } from '../src/utils/misc'

const base = () => clone(newDefaultGame('p'))
describe('committees', () => {
  it('are created with chairs spread over coalition parties and an opposition state-control chair', () => {
    const s = base(); ensureCommittees(s); expect(s.committees.length).toBeGreaterThanOrEqual(8)
    const chairParties = new Set(s.committees.filter(c => c.topic !== null).map(c => s.politicians.find(p => p.id === c.chairId)?.partyId))
    expect(chairParties.size).toBeGreaterThan(1)
    for (const id of chairParties) if (id) expect(s.government.coalitionPartyIds).toContain(id)
    const audit = s.committees.find(c => c.topic === null)!; expect(s.government.coalitionPartyIds).not.toContain(s.politicians.find(p => p.id === audit.chairId)?.partyId)
  })
  it('chair can be replaced and is remembered', () => {
    const s = base(); ensureCommittees(s); const c = s.committees[0]; const old = c.chairId!; const other = s.members.find(m => m.status === 'active' && m.id !== old)!.id
    setCommitteeChair(s, c.id, other); expect(c.chairId).toBe(other); expect(s.politicians.find(p => p.id === old)!.memory!.some(m => m.kind === 'dismissed')).toBe(true)
  })
})
describe('bills', () => {
  it('government bill with coalition majority passes the vote projection; opposition private bill is usually rejected', () => {
    const s = base(); const pm = s.government.primeMinisterId!
    const g = proposeBill(s, { topic: 'economy', sponsorId: pm, kind: 'government' }); expect(projectVote(s, g).passes).toBe(true)
    const opp = s.parties.filter(p => p.seats > 0 && !s.government.coalitionPartyIds.includes(p.id)).sort((a, b) => b.seats - a.seats)[0]
    const b = proposeBill(s, { topic: 'security', sponsorId: opp.leaderId, kind: 'private' }); expect(projectVote(s, b).for).toBeLessThan(projectVote(s, g).for)
  })
  it('walks proposed → committee → final → passed and applies effects', () => {
    const s = base(); const rng = new Rng(s); const b = proposeBill(s, { topic: 'economy', sponsorId: s.government.primeMinisterId, kind: 'government' })
    holdVote(s, b.id, rng, true); expect(b.stage).toBe('committee'); expect(b.committeeId).toBeTruthy()
    advanceBillNow(s, b.id, rng); expect(b.stage).toBe('final'); advanceBillNow(s, b.id, rng, true); expect(b.stage).toBe('passed')
    expect(b.votes.length).toBe(2); expect(s.timeline.some(t => t.text.includes(b.title))).toBe(true)
  })
  it('player can force outcome, withdraw, and set vote control', () => {
    const s = base(); const a = proposeBill(s, { topic: 'society' }); forceBillOutcome(s, a.id, false); expect(a.stage).toBe('failed')
    const b = proposeBill(s, { topic: 'society' }); withdrawBill(s, b.id); expect(b.stage).toBe('withdrawn')
    const c = proposeBill(s, { topic: 'security' }); setBillMode(s, c.id, 'player'); const r = advanceTurn(s, { force: true }).state; expect(r.bills.find(x => x.id === c.id)!.stage).toBe('proposed')
    expect(() => forceBillOutcome(s, a.id, true)).toThrow()
  })
  it('rebels reduce coalition support on government bills', () => {
    const s = base(); const b = proposeBill(s, { topic: 'economy', sponsorId: s.government.primeMinisterId, kind: 'government' }); const before = projectVote(s, b).for
    for (const m of s.members.filter(m => m.status === 'active' && s.government.coalitionPartyIds.includes(m.currentPartyId) && !m.isMinister).slice(0, 10)) m.rebel = true
    expect(projectVote(s, b).for).toBeLessThan(before)
  })
  it('simulation generates bills on its own and stays consistent and bounded over time', () => {
    let s = base(); let seen = 0
    for (let i = 0; i < 60 && s.phase === 'simulation'; i++) { s = advanceTurn(s, { force: true }).state; expect(openBills(s).length).toBeLessThanOrEqual(7); expect(checkConsistency(s)).toEqual([]); seen = s.bills.length }
    expect(seen).toBeGreaterThan(3); expect(s.bills.some(b => b.stage === 'passed' || b.stage === 'failed')).toBe(true)
  })
  it('characters set to player autonomy do not propose bills', () => {
    let s = base(); for (const p of s.politicians) p.autonomy = 'player'
    for (let i = 0; i < 30 && s.phase === 'simulation'; i++) s = advanceTurn(s, { force: true }).state
    expect(s.bills.filter(b => b.x?.budget === undefined).length).toBe(0); void TEMPLATES
  })
})
