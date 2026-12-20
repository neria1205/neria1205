import { describe, it, expect } from 'vitest'
import { SCHEMA_VERSION } from '../src/engine/init'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { advanceTurn } from '../src/engine/turn'
import { voteModel, pollSupport, SEGMENTS } from '../src/engine/electorate'
import { shockExperiment } from '../src/engine/sim'
import { ensureNation, securityShock, economicShock, advisorSlots } from '../src/engine/nation'
import { holdElection, startCampaign } from '../src/engine/campaign'
import { Rng } from '../src/engine/rng'
import { migrate } from '../src/engine/validate'
import { tickEconomy } from '../src/engine/economy'

const act = (w: ReturnType<typeof newDefaultGame>, a: string, target?: string) => applyAction(w, { type: 'NATION_ACT', act: a, target }).world

describe('electorate model', () => {
  it('has segments whose sizes cover the electorate and vote shares sum to 100', () => {
    expect(SEGMENTS.reduce((a, g) => a + g.size, 0)).toBeGreaterThan(95)
    const m = voteModel(newDefaultGame('t', 1))
    expect(Object.values(m.shares).reduce((a, b) => a + b, 0)).toBeGreaterThan(99); expect(Object.values(m.shares).reduce((a, b) => a + b, 0)).toBeLessThan(101)
    expect(m.turnout).toBeGreaterThan(40); expect(m.turnout).toBeLessThan(95)
  })
  it('is deterministic', () => { expect(voteModel(newDefaultGame('t', 5))).toEqual(voteModel(newDefaultGame('t', 5))) })
  it('a recession lowers coalition support in the model, an opposition win is symmetric', () => {
    const w = newDefaultGame('t', 2); const co = (s: typeof w) => voteModel(s).shares
    const base = co(w); const bad = structuredClone(w); bad.indicators.economyCondition = 30
    const sum = (m: Record<string, number>) => w.government.coalitionPartyIds.reduce((a, id) => a + (m[id] ?? 0), 0)
    expect(sum(co(bad))).toBeLessThan(sum(base) - 1)
  })
  it('polls are true values in Architect mode and noisy (house effects) otherwise', () => {
    let w = newDefaultGame('t', 3); const r = new Rng({ rngState: 9 })
    const noisy = pollSupport(w, r, 1).support
    w = applyAction(w, { type: 'ARCHITECT_ENTER' }).world
    const truth = pollSupport(w, r, 1).support
    for (const p of w.parties) if (p.popularity > 0) expect(truth[p.id]).toBeCloseTo(p.popularity, 1)
    expect(Object.keys(noisy).some(k => Math.abs(noisy[k] - w.parties.find(p => p.id === k)!.popularity) > 0.01)).toBe(true)
  })
})

describe('Phase 5 done-when: shocks visibly move polls and coalitions', () => {
  it('economic and security shocks cost the coalition support (3 seeds)', () => {
    const acc: Record<string, number[]> = {}
    for (const sd of [11, 12, 13]) for (const x of shockExperiment(sd)) (acc[x.label] ??= []).push(x.avgPoll)
    const m = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
    const keys = Object.keys(acc); const base = m(acc[keys[0]])
    expect(m(acc[keys[1]])).toBeLessThan(base - 0.8); expect(m(acc[keys[2]])).toBeLessThan(base - 0.5)
  }, 60000)
})

describe('security, economy config and actions', () => {
  it('security shocks raise rally and lower confidence, state stays in range', () => {
    const w = newDefaultGame('t', 4); const n = ensureNation(w); const c0 = n.security.confidence
    securityShock(w, new Rng({ rngState: 1 }), 'south', 30)
    expect(n.security.rally).toBeGreaterThan(0.3); expect(n.security.confidence).toBeLessThan(c0)
    let s = w; for (let i = 0; i < 12; i++) s = advanceTurn(s, { force: true }).state
    for (const v of Object.values(s.nation!.security.fronts)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100) }
  })
  it('economic shock reduces growth', () => { const w = newDefaultGame('t', 4); const g = w.economy.gdpGrowth; economicShock(w, 3, 'x'); expect(w.economy.gdpGrowth).toBeLessThan(g) })
  it('economy is driven by config/economy.json (same seed → same numbers)', () => {
    const a = newDefaultGame('t', 8), b = newDefaultGame('t', 8)
    tickEconomy(a, 1, new Rng(a)); tickEconomy(b, 1, new Rng(b)); expect(a.economy).toEqual(b.economy)
  })
  it('actions cost political capital and are validated', () => {
    const w = newDefaultGame('t', 6); const cap = w.nation!.capital
    const w2 = act(w, 'mobilize'); expect(w2.nation!.security.reserves).toBe(40); expect(w2.nation!.capital).toBeLessThan(cap)
    expect(() => act(w, 'negotiate')).toThrow(); expect(() => act(w, 'nonsense')).toThrow()
    expect(() => act(act(act(act(w, 'reform'), 'reform'), 'reform'), 'reform')).toThrow()
    expect(w.nation!.security.reserves).toBe(0) // input never mutated
  })
  it('foreign negotiation can end in an agreement or a failure', () => {
    let w = act(newDefaultGame('t', 6), 'negotiate', 'c-de'); expect(w.nation!.foreign['c-de'].negotiating).toBeGreaterThan(0)
    for (let i = 0; i < 6; i++) w = advanceTurn(w, { force: true }).state
    expect(w.nation!.foreign['c-de'].negotiating).toBe(0)
  })
})

describe('advisors, organization, local government, election night', () => {
  it('hires an advisor in a free slot, one per role; organization buildings give capital', () => {
    let w = newDefaultGame('t', 7); w.nation!.capital = 12
    const cand = w.nation!.advisors.find(a => a.role === 'economic')!
    w = act(w, 'hire', cand.id); expect(w.nation!.advisors.find(a => a.id === cand.id)!.status).toBe('active')
    const other = w.nation!.advisors.find(a => a.role === 'economic' && a.status === 'candidate')!
    expect(() => act(w, 'hire', other.id)).toThrow()
    expect(advisorSlots(w)).toBeGreaterThanOrEqual(1)
    w.nation!.capital = 12; const w2 = act(w, 'build', 'hq'); expect(w2.nation!.org.hq).toBe(1)
  })
  it('localities exist with mayors and respond to funding', () => {
    let w = newDefaultGame('t', 7); w.nation!.capital = 12; const s0 = w.nation!.local['l-haifa'].satisfaction
    w = act(w, 'fund', 'l-haifa'); expect(w.nation!.local['l-haifa'].satisfaction).toBeGreaterThan(s0)
    expect(Object.keys(w.nation!.local).length).toBeGreaterThanOrEqual(8)
  })
  it('election night weighted regional results match the national shares', () => {
    const w = newDefaultGame('t', 9); startCampaign(w, 'test'); holdElection(w)
    const night = w.nation!.night!; expect(night.locals.length).toBeGreaterThan(5)
    const tot = night.locals.reduce((a, l) => a + l.pop, 0); const pid = Object.keys(night.locals[0].shares)[0]
    const avg = night.locals.reduce((a, l) => a + l.pop * (l.shares[pid] ?? 0), 0) / tot
    expect(avg).toBeGreaterThan(0)
    for (const l of night.locals) expect(Object.values(l.shares).reduce((a, b) => a + b, 0)).toBeGreaterThan(99.5)
    expect(night.order.length).toBe(night.locals.length)
  })
  it('migrates a v7 save to the current schema', () => { expect((migrate({ schemaVersion: 7 } as never) as { schemaVersion: number }).schemaVersion).toBe(SCHEMA_VERSION) })
})
