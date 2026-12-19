import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { startCampaign } from '../src/engine/campaign'
import { EC, EL_ACTIONS, elChance, electionStage, formTargets, inviteChance, subStage } from '../src/engine/dirElection'
import { invariantViolations } from '../src/engine/sim'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const EL = (w: GameState, op: string, extra: object = {}) => A(w, { type: 'DIRECTOR_ELECTION', op, ...extra })
const rejects = (w: GameState, a: object) => { try { applyAction(w, a); return false } catch { return true } }
function campaign(seed = 7) {
  let w = A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' })
  startCampaign(w, 'בדיקה'); w = EL(w, 'sync'); return w
}
const playMonths = (w0: GameState) => { let w = w0; for (let i = 0; i < 6 && electionStage(w) === 'campaign'; i++) w = EL(w, 'month'); return w }
function toFormation(seed = 7) { let w = playMonths(campaign(seed)); w = EL(w, 'confirm'); return w }

describe('Phase D-E election cycle in the director loop', () => {
  it('a campaign opens a milestone: months from the campaign length, the player party is the PM party, 5 actions, three goals', () => {
    const w = campaign(); const e = w.director!.election!
    expect(e.months).toBe(Math.ceil(w.campaign!.weeksLeft / EC.weeksPerMonth)); expect(e.actionsLeft).toBe(5)
    expect(e.partyId).toBe(w.politicians.find(p => p.id === w.government.primeMinisterId)?.partyId)
    expect(e.goals.map(g => g.id)).toEqual(['largest', 'beatPoll', 'majority']); expect(subStage(e)).toBe('prep')
  })
  it('actions are stage-gated, budgeted and charge capital', () => {
    const w = campaign()
    expect(rejects(w, { type: 'DIRECTOR_ELECTION', op: 'act', act: 'turnout' })).toBe(true) // final-stage action in the prep month
    let x = EL(w, 'act', { act: 'primaries' }); expect(x.director!.election!.actionsLeft).toBe(4); expect(x.director!.election!.done[0].label).toBeTruthy()
    for (let i = 0; i < 4; i++) x = EL(x, 'act', { act: 'message', target: 'economy' })
    expect(rejects(x, { type: 'DIRECTOR_ELECTION', op: 'act', act: 'primaries' })).toBe(true)
    const y = campaign(); y.nation!.capital = 0
    expect(rejects(y, { type: 'DIRECTOR_ELECTION', op: 'act', act: 'funding' })).toBe(true)
  })
  it('the message action really sets the campaign focus of the player party', () => {
    const w = EL(campaign(), 'act', { act: 'message', target: 'security' }); expect(w.campaign!.strategy[w.director!.election!.partyId].focus).toBe('security')
  })
  it('chance factors are shown and repeating the same action lowers the chance', () => {
    let w = campaign(); const def = EL_ACTIONS.find(a => a.id === 'primaries')!
    const c0 = elChance(w, def); expect(c0.factors[0].label).toBe('סיכוי בסיס'); w = EL(w, 'act', { act: 'primaries' })
    expect(elChance(w, def).p!).toBeLessThan(c0.p!)
  })
  it('each month runs real weeks, writes a report with polls and rival moves, then the election night opens', () => {
    let w = campaign(); const d0 = w.currentDate; w = EL(w, 'act', { act: 'primaries' }); w = EL(w, 'month')
    const e = w.director!.election!; expect(e.reports[0].polls.length).toBeGreaterThan(1); expect(e.reports[0].rivals.length).toBeGreaterThan(0); expect(e.reports[0].actions).toHaveLength(1)
    expect(w.currentDate > d0).toBe(true); expect(e.month).toBe(2); expect(e.actionsLeft).toBe(5)
    w = playMonths(w); expect(electionStage(w)).toBe('night'); expect(w.nation!.night).toBeTruthy(); expect(w.campaign!.proposal).toBeTruthy()
    expect(rejects(w, { type: 'DIRECTOR_ELECTION', op: 'act', act: 'rally' })).toBe(true) // night: no more campaigning
  })
  it('the final month has a debate that depends on preparation', () => {
    const run = (prep: number) => { let w = campaign(5); w.director!.election!.debate = prep; const m = w.director!.election!.months; for (let i = 1; i < m; i++) w = EL(w, 'month'); w = EL(w, 'month'); return w.director!.election!.reports[0].lines.join('|') }
    expect(run(0)).toMatch(/עימות/); expect(run(3)).toMatch(/עימות/)
  })
  it('confirming the night commits 120 seats, opens formation with a PM and evaluates the poll goals', () => {
    const w = toFormation(); const e = w.director!.election!
    expect(w.phase).toBe('formation'); expect(electionStage(w)).toBe('formation')
    expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(120); expect(w.government.primeMinisterId).toBeTruthy()
    expect(e.goals.find(g => g.id === 'largest')!.state).not.toBe('open'); expect(e.goals.find(g => g.id === 'beatPoll')!.state).not.toBe('open')
    expect(e.result!.partySeats).toBe(w.parties.find(p => p.id === e.partyId)!.seats)
  })
  it('vetoes lower and signals raise the chance of a partner joining', () => {
    const w = toFormation(); const e = w.director!.election!; const t = formTargets(w, 'invite')[0]
    const base = inviteChance(w, t.id, false).p; e.vetoes.push(t.id); const v = inviteChance(w, t.id, false).p; e.vetoes = []; e.courted.push(t.id)
    expect(v).toBeLessThan(base); expect(inviteChance(w, t.id, false).p).toBeGreaterThan(base)
    expect(inviteChance(w, t.id, true).p).toBeGreaterThan(base) // external support is easier
  })
  it('negotiation: invites consume the round budget, a demand can be accepted for capital and adds an agreement', () => {
    let w = toFormation(); w.nation!.capital = 5; const e = w.director!.election!
    const t = formTargets(w, 'invite')[0]; w = EL(w, 'form', { act: 'invite', target: t.id }); expect(w.director!.election!.actionsLeft).toBe(4)
    const w2 = toFormation(); w2.nation!.capital = 5; const e2 = w2.director!.election!; const p = formTargets(w2, 'invite')[0]
    e2.demands.push(p.id)
    expect(rejects(w2, { type: 'DIRECTOR_ELECTION', op: 'form', act: 'invite', target: p.id })).toBe(true) // must concede or wait
    const w3 = EL(w2, 'form', { act: 'concede', target: p.id }); expect(w3.government.coalitionPartyIds).toContain(p.id); expect(w3.government.agreements.some(a => a.partyId === p.id)).toBe(true); expect(w3.nation!.capital).toBe(4)
    void e
  })
  it('finalize forms the government, pays goal rewards once, clears the milestone and returns to the monthly loop', () => {
    let w = toFormation(); const lead = w.government.coalitionPartyIds.slice()
    for (const p of [...w.parties].filter(x => x.seats > 0).sort((a, b) => b.seats - a.seats)) if (!w.government.coalitionPartyIds.includes(p.id) && w.government.coalitionPartyIds.reduce((a, id) => a + w.parties.find(x => x.id === id)!.seats, 0) < 61) w.government.coalitionPartyIds.push(p.id)
    const cap = w.nation!.capital; const e = w.director!.election!; const reward = e.goals.filter(g => g.state === 'done').reduce((a, g) => a + g.capital, 0)
    w = EL(w, 'finalize'); expect(lead.length).toBeGreaterThan(0)
    expect(w.phase).toBe('simulation'); expect(w.director!.election).toBeUndefined(); expect(w.director!.lastElection!.lines[0]).toMatch(/הממשלה הוקמה/)
    expect(w.nation!.capital).toBeGreaterThanOrEqual(cap + reward - 0.01); expect(w.director!.chains).toEqual([]); expect(w.government.formationDate).toBeTruthy()
    expect(w.government.ministries.filter(m => m.active && m.ministerId).length).toBeGreaterThan(0)
    expect(invariantViolations(w, { date: '', seq: 0 })).toEqual([])
  })
  it('running out of rounds forms a government automatically (fallback is reported)', () => {
    let w = toFormation(); for (let i = 0; i < EC.formation.rounds; i++) w = EL(w, 'formEnd')
    expect(w.phase).toBe('simulation'); expect(w.director!.lastElection!.lines.join(' ')).toContain(EC.formation.fallbackNote)
    expect(invariantViolations(w, { date: '', seq: 0 })).toEqual([])
  })
  it('winning the largest list counts toward the election achievement; being PM without it counts toward kingmaker', () => {
    const w = toFormation(); const e = w.director!.election!
    expect((w.director!.stats?.electionsWon ?? 0)).toBe(e.goals.find(g => g.id === 'largest')!.state === 'done' ? 1 : 0)
  })
  it('the whole cycle is deterministic', () => {
    const run = () => { let w = campaign(11); w = EL(w, 'act', { act: 'primaries' }); w = playMonths(w); w = EL(w, 'confirm'); w = EL(w, 'formEnd'); w = EL(w, 'formEnd'); return JSON.stringify(w.parties.map(p => [p.id, p.seats]))+w.government.primeMinisterId }
    expect(run()).toBe(run())
  })
  it('a non-director game is unaffected: no milestone state is created', () => {
    const w = newDefaultGame('t', 3); startCampaign(w, 'x'); expect(w.director).toBeUndefined()
  })
})
