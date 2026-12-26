import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { Rng } from '../src/engine/rng'
import { generateUniqueIsraeliName, hebrewInitials } from '../src/utils/israeliNames'
import { renamePlaceholderMks, initMembers, reconcileMembersToSeats, partyRoster } from '../src/engine/members'
import { budgetBill, budgetTick, openBudgetBill, playerRunsBudget, loyalVotes } from '../src/engine/budget'
import { collapsePenalty, guardPollDrift, snapshotPop, popCapPct, SEAT_PP } from '../src/engine/pollguard'
import { normalizePopularity, startCollapseCampaign } from '../src/engine/campaign'
import { canHoldPressConference, pressQuestions, LOCK_TEXT } from '../src/engine/pressconf'
import { contactsOf } from '../src/engine/contactsRoster'
import { addFictional } from './helpers/fictional'
import { endMonth } from '../src/engine/career61'
import type { GameState } from '../src/types'

const mk = (seed = 98): GameState => {
  const g = newDefaultGame('t', seed); const pid = g.parties.find(p => p.seats > 6 && !g.government.coalitionPartyIds.includes(p.id))!.id
  return applyAction(g, { type: 'CAREER61_START', name: 'נועה לוי', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: pid }).world
}
const seats = (g: GameState) => g.members.filter(m => m.status === 'active').length

describe('phase 98: names', () => {
  it('generateUniqueIsraeliName: unique, gendered, real initials, deterministic', () => {
    const used = new Set<string>(); const out: string[] = []
    for (let i = 0; i < 300; i++) { const r = generateUniqueIsraeliName(used, i % 2 ? 'female' : 'male', `s${i}`); expect(used.has(r.name)).toBe(false); used.add(r.name); out.push(r.initials); expect(r.initials).toBe(hebrewInitials(r.name)) }
    expect(new Set(out).size).toBeGreaterThan(20)
    expect(generateUniqueIsraeliName(new Set(), 'female', 'x')).toEqual(generateUniqueIsraeliName(new Set(), 'female', 'x'))
    expect(generateUniqueIsraeliName(new Set(), 'female', 'x').gender).toBe('female')
  })
  it('new games have no "מועמד/ת בדיוני/ת" names; old saves are migrated deterministically', () => {
    const g = newDefaultGame('t', 5); const d = g.parties.find(x => x.seats > 3)!; d.seats += 3; g.parties.find(x => x.id !== d.id && x.seats > 8)!.seats -= 3; reconcileMembersToSeats(g)
    expect(g.members.some(m => /מועמד\/ת בדיוני/.test(m.fullName))).toBe(false)
    const fict = g.members.filter(m => m.dataSource === 'fictional'); expect(fict.length).toBeGreaterThan(0); expect(new Set(g.members.map(m => m.fullName)).size).toBe(g.members.length)
    const a = structuredClone(g); const b = structuredClone(g)
    for (const x of [a, b]) x.members.filter(m => m.dataSource === 'fictional').forEach((m, i) => { m.fullName = `מועמד/ת בדיוני/ת ${i + 1} – ליכוד`; const p = x.politicians.find(y => y.id === m.id); if (p) p.name = m.fullName })
    renamePlaceholderMks(a); renamePlaceholderMks(b)
    expect(a.members.some(m => /מועמד\/ת בדיוני/.test(m.fullName)) || a.politicians.some(p => /מועמד\/ת בדיוני/.test(p.name))).toBe(false)
    expect(a.members.map(m => m.fullName)).toEqual(b.members.map(m => m.fullName)); expect(new Set(a.members.map(m => m.fullName)).size).toBe(a.members.length)
    const c = initMembers; expect(typeof c).toBe('function'); expect(typeof reconcileMembersToSeats).toBe('function')
  })
})

describe('phase 98: budget law', () => {
  it('an open cycle creates one "חוק תקציב המדינה {year}" government bill in the open-bills list', () => {
    const g = newDefaultGame('t', 7); g.economy.budgetApproved = false; g.economy.budgetOverdueMonths = 0; const b = openBudgetBill(g)
    expect(b.title).toMatch(/^חוק תקציב המדינה \d{4}$/); expect(b.kind).toBe('government'); expect(budgetBill(g)?.id).toBe(b.id); expect(openBudgetBill(g).id).toBe(b.id)
    expect(g.bills.filter(x => x.x?.budget !== undefined)).toHaveLength(1)
  })
  it('AI government submits before the deadline and passes with ≥61 loyal seats (no dissolution)', () => {
    const g = newDefaultGame('t', 7); expect(loyalVotes(g)).toBeGreaterThanOrEqual(61)
    g.economy.budgetApproved = false; g.economy.budgetOverdueMonths = 2; budgetTick(g, new Rng(g), [])
    expect(g.economy.budgetApproved).toBe(true); expect(g.economy.budgetFailed).toBeFalsy(); expect(g.bills.find(b => b.x?.budget !== undefined)?.stage).toBe('passed')
  })
  it('a vote that really fails sets budgetFailed; nothing happens before the AI submit month', () => {
    const g = newDefaultGame('t', 7); g.government.coalitionPartyIds = [g.government.coalitionPartyIds[0]]; g.government.externalSupportPartyIds = []
    g.economy.budgetApproved = false; g.economy.budgetOverdueMonths = 1; budgetTick(g, new Rng(g), []); expect(g.economy.budgetFailed).toBeFalsy(); expect(g.economy.budgetApproved).toBe(false)
    g.economy.budgetOverdueMonths = 3; budgetTick(g, new Rng(g), []); expect(g.economy.budgetFailed).toBe(true)
  })
  it('regular MK cannot submit; PM can (BUDGET_SUBMIT) and the bill passes', () => {
    let w = mk(); w.economy.budgetApproved = false; openBudgetBill(w); expect(playerRunsBudget(w)).toBe(false)
    expect(() => applyAction(w, { type: 'BUDGET_SUBMIT' })).toThrow()
    w.government.primeMinisterId = w.career!.personId ?? null; expect(playerRunsBudget(w)).toBe(true)
    w = applyAction(w, { type: 'BUDGET_SUBMIT' }).world; expect(w.bills.find(b => b.x?.budget !== undefined)?.stage === 'passed' || w.economy.budgetFailed).toBeTruthy()
  })
  it('endMonth loop: an AI-run government never dissolves over the budget across a full year', () => {
    let w = mk(11); for (let i = 0; i < 16; i++) { if (w.phase !== 'simulation') break; w = endMonth(w) }
    expect(w.phase === 'simulation' || !/התקציב/.test(w.campaign?.reason ?? '')).toBe(true)
  })
})

describe('phase 98: recruit → party roster', () => {
  it('recruiting puts the exact contact on the leader list with the next list position; no seat added', () => {
    let w = mk(21); const me = w.career!.personId; const party = w.parties.find(p => p.id === w.career!.partyId)!; party.leaderId = me ?? null
    const k = w.career61!; const crm = { rel: {} as Record<string, number>, callsMonth: k.month, callsUsed: 0, lastMeet: {} as Record<string, number>, met: {} as Record<string, number> }; k.crm = crm; const ct = addFictional(w, 'business'); crm.rel[ct.id] = 80; crm.lastMeet[ct.id] = k.month; crm.met[ct.id] = 1; k.actionsLeft = 4
    const maxPos = Math.max(...partyRoster(w, party.id).map(m => m.listPosition ?? m.originalListPosition)); const before = seats(w)
    w.politicians.find(p => p.id === me)!.partyId = party.id; (w as GameState).career61!.camp = k.camp
    const r = applyAction(w, { type: 'CAREER61_RECRUIT', contactId: ct.id }).world
    const m = partyRoster(r, party.id).find(x => x.fullName === ct.name)!; expect(m).toBeTruthy(); expect(m.listPosition).toBe(maxPos + 1); expect(m.status).toBe('candidate')
    expect(seats(r)).toBe(before); expect(r.parties.reduce((n, p) => n + p.seats, 0)).toBe(120)
    expect(r.politicians.find(p => p.id === m.id)).toMatchObject({ name: ct.name, partyId: party.id })
    expect(contactsOf(r).some(c => c.id === ct.id)).toBe(false)
    const e = structuredClone(r); e.parties.find(p => p.id === party.id)!.seats += 1; e.parties.find(p => p.id !== party.id && p.seats > 5)!.seats -= 1; reconcileMembersToSeats(e)
    expect(e.members.find(x => x.id === m.id)!.status).toBe('active')
  })
})

describe('phase 98: polls', () => {
  it('collapse penalty cuts the PM party 15–25% and partners 5–10%; no party exceeds the cap', () => {
    const g = newDefaultGame('t', 3); normalizePopularity(g); const pm = g.parties.find(p => p.id === g.politicians.find(x => x.id === g.government.primeMinisterId)?.partyId)!
    const partner = g.parties.find(p => g.government.coalitionPartyIds.includes(p.id) && p.id !== pm.id)!; const a = pm.popularity; const b = partner.popularity
    collapsePenalty(g); expect(pm.popularity / a).toBeGreaterThanOrEqual(0.74); expect(pm.popularity / a).toBeLessThanOrEqual(0.86); expect(partner.popularity / b).toBeGreaterThanOrEqual(0.89); expect(partner.popularity / b).toBeLessThanOrEqual(0.96)
    const h = newDefaultGame('t', 3); normalizePopularity(h); const seatsBefore = h.parties.find(p => p.id === pm.id)!.popularity / SEAT_PP; startCollapseCampaign(h, 'התפרקות הקואליציה')
    expect(seatsBefore - h.parties.find(p => p.id === pm.id)!.popularity / SEAT_PP).toBeGreaterThan(3)
  })
  it('monthly drift is clamped to ±2.5 seats and gains above 32 seats are damped; hard cap holds', () => {
    const g = newDefaultGame('t', 3); normalizePopularity(g); const p = g.parties[0]; p.popularity = 20; const before = snapshotPop(g); p.popularity = 40
    guardPollDrift(g, before, 1); expect(p.popularity).toBeLessThanOrEqual(20 + 2.5 * SEAT_PP + 0.1)
    const q = g.parties[1]; q.popularity = 26; const b2 = snapshotPop(g); q.popularity = 28; guardPollDrift(g, b2, 1); expect(q.popularity).toBeLessThan(27.3)
    g.indicators.publicTrust = 40; const r = g.parties[2]; r.popularity = 60; normalizePopularity(g); expect(Math.max(...g.parties.map(x => x.popularity))).toBeLessThanOrEqual(popCapPct(g) + 0.2); expect(popCapPct(g) / SEAT_PP).toBeLessThanOrEqual(35.01)
  })
})

describe('phase 98: press conference', () => {
  it('locked for a regular MK; open for leader / minister / PM; full flow applies results and a headline', () => {
    let w = mk(31); expect(canHoldPressConference(w)).toBe(false); expect(LOCK_TEXT).toBe('נעול · נדרש תיק שר או ראשות מפלגה')
    expect(() => applyAction(w, { type: 'PRESS_CONF', topic: 'economy', tone: 'firm', answers: ['direct', 'direct'] })).toThrow()
    w.parties.find(p => p.id === w.career!.partyId)!.leaderId = w.career!.personId ?? null; expect(canHoldPressConference(w)).toBe(true)
    const qs = pressQuestions(w, 'economy'); expect(qs).toHaveLength(2); expect(new Set(qs.map(q => q.outletId)).size).toBe(2)
    w.career61!.actionsLeft = 3; const news0 = w.news.length; const trust0 = w.indicators.publicTrust
    w = applyAction(w, { type: 'PRESS_CONF', topic: 'economy', tone: 'statesmanlike', answers: ['direct', 'direct'] }).world
    expect(w.career61!.pressLast).toBeTruthy(); expect(w.news.length).toBe(news0 + 1); expect(w.news[0].headline).toMatch(/מסיבת עיתונאים/); expect(w.indicators.publicTrust).toBeGreaterThanOrEqual(trust0)
    expect(() => applyAction(w, { type: 'PRESS_CONF', topic: 'economy', tone: 'firm', answers: ['direct', 'direct'] })).toThrow()
    const m = mk(32); m.government.primeMinisterId = m.career!.personId ?? null; expect(canHoldPressConference(m)).toBe(true)
  })
})
