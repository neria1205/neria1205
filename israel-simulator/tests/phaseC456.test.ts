import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { cabOf, whipOf, isPM, T24, playerDomains } from '../src/engine/cabinet24'
import { startCampaign } from '../src/engine/campaign'
import { EC, electionStage, formTargets, getEl } from '../src/engine/dirElection'
import { OFFER, emptyOffer, levelOf, normalizeOffer, offerChance, swornInNow } from '../src/engine/formation61'
import { invariantViolations } from '../src/engine/sim'
import { validateState } from '../src/engine/validate'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const rejects = (w: GameState, a: object) => { try { applyAction(w, a); return false } catch { return true } }
const begin = (): GameState => { const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]; return A(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }) }
const asPM = (w: GameState): GameState => { const x = JSON.parse(JSON.stringify(w)) as GameState; x.government.primeMinisterId = x.career!.personId!; x.career61!.actionsLeft = 10; return x }
const endM = (w: GameState) => A(w, { type: 'CAREER61_END_MONTH' })

describe('C4 cabinet meeting', () => {
  it('AI ministers bring proposals from their own ministry, each with a whip count over all ministers', () => {
    let w = asPM(begin()); for (let i = 0; i < 3; i++) w = endM(w)
    const ai = cabOf(w).proposals.filter(p => p.ai)
    expect(ai.length).toBeGreaterThan(0)
    for (const p of ai) { const wh = whipOf(w, p); expect(wh.for + wh.against + wh.abstain).toBe(wh.parties.reduce((t, r) => t + r.for + r.against + r.abstain, 0)); expect(wh.for).toBeGreaterThanOrEqual(1); expect(playerDomains(w)).not.toContain(p.domain) }
  })
  it('the whip is deterministic and the PM can support, oppose or pull an item at once', () => {
    let w = asPM(begin()); for (let i = 0; i < 4; i++) w = endM(w)
    const pend = cabOf(w).proposals.filter(p => p.ai && p.status === 'pending'); expect(pend.length).toBeGreaterThanOrEqual(1)
    expect(whipOf(w, pend[0])).toEqual(whipOf(JSON.parse(JSON.stringify(w)), pend[0]))
    const [a, b, c] = [pend[0], pend[1], pend[2]]
    w = A(w, { type: 'CAB_VOTE', id: a.id, approve: true }); expect(cabOf(w).proposals.find(p => p.id === a.id)!.status).toBe('approved')
    if (b) { w = A(w, { type: 'CAB_VOTE', id: b.id, approve: false }); expect(cabOf(w).proposals.find(p => p.id === b.id)!.status).toBe('rejected') }
    if (c) { w = A(w, { type: 'CAB_PULL', id: c.id }); expect(cabOf(w).proposals.find(p => p.id === c.id)!.status).toBe('pulled') }
  })
  it('only the PM can pull', () => { const w = begin(); expect(rejects(w, { type: 'CAB_PULL', id: 'x' })).toBe(true) })
  it('an item still open at month end closes on the current whip count', () => {
    let w = asPM(begin()); for (let i = 0; i < 2; i++) w = endM(w)
    const p = cabOf(w).proposals.find(x => x.ai && x.status === 'pending')!; const wh = whipOf(w, p)
    w = endM(w); const after = cabOf(w).proposals.find(x => x.id === p.id)
    if (after) expect(after.status).toBe(wh.for > wh.against ? 'approved' : 'rejected')
  })
  it('invariants hold and old saves without ai proposals load', () => {
    let w = asPM(begin()); for (let i = 0; i < 6; i++) w = endM(w)
    expect(invariantViolations(w)).toEqual([]); const raw = JSON.parse(JSON.stringify(w)); expect(() => validateState(raw)).not.toThrow()
    expect(T24.meeting.aiPerMonth).toBeGreaterThan(0)
  })
})

describe('C5 take a portfolio for a month', () => {
  it('once a month, costs an action, adds the domain to the desk and drops the minister party satisfaction', () => {
    const w = asPM(begin()); const dom = 'edu'; const before = w.parties.map(p => p.satisfaction).join()
    expect(playerDomains(w)).toEqual(['pm'])
    const x = A(w, { type: 'CAB_TAKEOVER', domain: dom }); expect(playerDomains(x)).toContain(dom); expect(x.career61!.actionsLeft).toBe(w.career61!.actionsLeft - 1)
    expect(x.parties.map(p => p.satisfaction).join()).not.toBe(before)
    expect(rejects(x, { type: 'CAB_TAKEOVER', domain: 'fin' })).toBe(true)
    const y = endM(x); expect(playerDomains(y)).not.toContain(dom)
  })
})

function formation(seed = 7) {
  let w = A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' }); startCampaign(w, 'בדיקה'); w = A(w, { type: 'DIRECTOR_ELECTION', op: 'sync' })
  for (let i = 0; i < 6 && electionStage(w) === 'campaign'; i++) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'month' })
  return A(w, { type: 'DIRECTOR_ELECTION', op: 'confirm' })
}
describe('C6 formation mini-game', () => {
  it('a 10-round mandate of 4 days each', () => { expect(EC.formation.rounds).toBe(10); expect(EC.formation.daysPerRound).toBe(4); const w = formation(); expect(getEl(w)!.roundsMax).toBe(10) })
  it('chance meter has 4 levels and grows with portfolios, rotation, commitments and a speech', () => {
    expect(OFFER.levels).toHaveLength(4); expect(levelOf(0.05).index).toBe(0); expect(levelOf(0.9).index).toBe(3)
    const w = formation(); const tg = formTargets(w, 'invite')[0]; const base = offerChance(w, tg.id, emptyOffer()).p
    const free = w.government.ministries.filter(m => m.active).slice(0, 5).map(m => m.id)
    const rich = offerChance(w, tg.id, { mode: 'join', portfolios: free, rotation: true, commitments: OFFER.commitments.map(c => c.id), speech: true })
    expect(rich.p).toBeGreaterThan(base); expect(rich.p).toBeLessThanOrEqual(EC.chance.max)
    const n = normalizeOffer({ mode: 'join', portfolios: free, rotation: true, commitments: OFFER.commitments.map(c => c.id), speech: true })
    expect(n.portfolios).toHaveLength(OFFER.maxPortfolios); expect(n.commitments).toHaveLength(OFFER.maxCommitments)
    expect(normalizeOffer({ mode: 'external', portfolios: free, rotation: true, commitments: [], speech: false })).toMatchObject({ portfolios: [], rotation: false })
  })
  it('an offer costs one action, is deterministic, signs agreements for what was promised', () => {
    const w = formation(); const tg = formTargets(w, 'invite')[0]
    const offer = { mode: 'join' as const, portfolios: [], rotation: true, commitments: ['periphery', 'housing'], speech: false }
    const run = () => A(JSON.parse(JSON.stringify(w)), { type: 'DIRECTOR_ELECTION', op: 'offer', target: tg.id, offer })
    const x = run(); expect(getEl(x)!.actionsLeft).toBe(getEl(w)!.actionsLeft - 1); expect(JSON.stringify(getEl(run())!.done)).toBe(JSON.stringify(getEl(x)!.done))
    const done = getEl(x)!.done.at(-1)!; if (done.ok) expect(x.government.agreements.filter(a => a.partyId === tg.id).length).toBeGreaterThanOrEqual(3); else expect(getEl(x)!.refused).toContain(tg.id)
    expect(invariantViolations(x)).toEqual([])
  })
  it('"broad government" invites the largest parties for one action', () => {
    const w = formation(); const x = A(w, { type: 'DIRECTOR_ELECTION', op: 'broad' }); expect(getEl(x)!.actionsLeft).toBe(getEl(w)!.actionsLeft - 1); expect(getEl(x)!.done.at(-1)!.act).toBe('broad')
  })
  it('"if sworn in now" previews seats, posts and warns, without mutating the state', () => {
    const w = formation(); const snap = JSON.stringify(w); const sw = swornInNow(w)
    expect(JSON.stringify(w)).toBe(snap); expect(sw.seats).toBeGreaterThan(0); expect(Array.isArray(sw.warnings)).toBe(true)
    const lonely = JSON.parse(JSON.stringify(w)) as GameState; lonely.government.coalitionPartyIds = [getEl(lonely)!.partyId]; expect(swornInNow(lonely).minority).toBe(true)
  })
  it('a full mandate of ten rounds ends in a government', () => {
    let w = formation(); for (let i = 0; i < EC.formation.rounds; i++) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'formEnd' })
    expect(w.phase).toBe('simulation'); expect(invariantViolations(w)).toEqual([])
  })
  it('isPM helper still consistent', () => { expect(isPM(begin())).toBe(false) })
})
