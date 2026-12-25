import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { endMonth } from '../src/engine/career61'
import { contactsOf } from '../src/engine/contactsRoster'
import { MV, foundBlocked, foundReq, partyReq, knessetChance, offers, sizeOf, movementOf, leaderCandidates, actBlocked, partyStartPop } from '../src/engine/movement'
import { estSlot } from '../src/engine/dirElection'
import type { GameState } from '../src/types'

const begin = (seed = 97, funds = 100, rec = 50): GameState => {
  const g = newDefaultGame('t', seed)
  const w = applyAction(g, { type: 'CAREER61_START', name: 'נועה לוי', opening: 'activist', background: 'activism', difficulty: 'normal' }).world
  w.career61!.funds = funds; w.career!.recognition = rec; return w
}
const found = (w: GameState) => applyAction(w, { type: 'MOVEMENT_FOUND', name: 'ישראל מתחדשת', ideology: 'civic', goals: ['cost', 'burden'] }).world
const setRel = (w: GameState, id: string, v: number) => { (w.career61!.crm ??= { rel: {}, callsMonth: w.career61!.month, callsUsed: 0, lastMeet: {} }).rel[id] = v }
const first = (w: GameState, cat: string) => contactsOf(w).find(c => c.cat === cat)!

describe('phase 97: civic movement', () => {
  it('founding thresholds: ₪80K and recognition 45, both exact; deducts 80 and shows progress while locked', () => {
    expect([MV.found.funds, MV.found.recognition, MV.party.funds, MV.party.recognition]).toEqual([80, 45, 120, 55])
    expect(foundBlocked(begin(97, 79, 50))).toMatch(/חסרים/); expect(foundBlocked(begin(97, 100, 44))).toMatch(/מוכרות 45/); expect(foundBlocked(begin(97, 80, 45))).toBe('')
    const r = foundReq(begin(97, 60, 30)); expect([r.funds, r.recognition, r.okFunds, r.okRecognition]).toEqual([60, 30, false, false])
    expect(() => found(begin(97, 79, 50))).toThrow()
    const w = begin(97, 100, 50); const f = found(w); expect(f.career61!.funds).toBe(20); const m = movementOf(f)!
    expect(m).toMatchObject({ name: 'ישראל מתחדשת', ideology: 'civic', treasury: MV.found.seedTreasury }); expect(m.members).toBe(MV.found.startMembers + 50 * MV.found.membersPerRecognition)
    expect(() => found(f)).toThrow(); expect(f.career61!.actionsLeft).toBe(w.career61!.actionsLeft - 1)
  })
  it('only outside the Knesset and with no party; bad input rejected', () => {
    const w = begin(); w.career!.partyId = 'likud'; expect(foundBlocked(w)).toMatch(/מפלגה/)
    const mk = applyAction(newDefaultGame('t', 3), { type: 'CAREER61_START', name: 'דנה', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: newDefaultGame('t', 3).parties.find(p => p.seats > 4 && p.kind !== 'faction')!.id }).world
    expect(foundBlocked(mk)).toMatch(/מחוץ לכנסת|מפלגה/)
    expect(() => applyAction(begin(), { type: 'MOVEMENT_FOUND', name: 'x', ideology: 'civic', goals: ['cost'] })).toThrow()
    expect(() => applyAction(begin(), { type: 'MOVEMENT_FOUND', name: 'תנועה', ideology: 'nope', goals: ['cost'] })).toThrow()
    expect(() => applyAction(begin(), { type: 'MOVEMENT_FOUND', name: 'תנועה', ideology: 'civic', goals: ['zzz'] })).toThrow()
  })
  it('actions: crowdfunding, petition milestones (news + recognition/trust), rally, branch (₪15K) — once a month each', () => {
    let w = found(begin(97, 100, 50)); w.career61!.actionsLeft = 4; w.career61!.mov!.treasury = 40
    const t0 = w.career61!.mov!.treasury; w = applyAction(w, { type: 'MOVEMENT_ACT', act: 'crowd' }).world; expect(w.career61!.mov!.treasury).toBeGreaterThan(t0); expect(() => applyAction(w, { type: 'MOVEMENT_ACT', act: 'crowd' })).toThrow()
    const rec0 = w.career!.recognition; const tr0 = w.indicators.publicTrust; w.career61!.mov!.petition.cost = 400; w = applyAction(w, { type: 'MOVEMENT_ACT', act: 'petition', goal: 'cost' }).world
    expect(w.career61!.mov!.petition.cost).toBeGreaterThanOrEqual(500); expect(w.career!.recognition).toBeGreaterThan(rec0); expect(w.indicators.publicTrust).toBeGreaterThan(tr0); expect(w.news[0].headline).toContain('הורדת יוקר המחיה')
    const m0 = w.career61!.mov!.members; w = applyAction(w, { type: 'MOVEMENT_ACT', act: 'rally', region: 'south' }).world; expect(w.career61!.mov!.members).toBeGreaterThan(m0); expect(w.career61!.regionBonus!.south).toBeGreaterThan(0)
    const t1 = w.career61!.mov!.treasury; w = applyAction(w, { type: 'MOVEMENT_ACT', act: 'branch', region: 'north' }).world; expect(w.career61!.mov!.treasury).toBeCloseTo(t1 - MV.branchCost, 1); expect(w.career61!.mov!.branches).toEqual(['north'])
    w.career61!.actionsLeft = 3; w.career61!.mov!.used = {}; expect(actBlocked(w, 'branch', 'north')).toMatch(/כבר/); w.career61!.mov!.treasury = 5; expect(actBlocked(w, 'branch', 'south')).toMatch(/חסרים/)
  })
  it('7 regions cap on branches', () => {
    let w = found(begin(97, 100, 50)); w.career61!.mov!.treasury = 500
    for (const r of ['north', 'haifa', 'center', 'telaviv', 'judea', 'jerusalem', 'south']) { w.career61!.actionsLeft = 3; w.career61!.mov!.used = {}; w = applyAction(w, { type: 'MOVEMENT_ACT', act: 'branch', region: r }).world }
    expect(w.career61!.mov!.branches).toHaveLength(7); w.career61!.mov!.used = {}; expect(actBlocked(w, 'branch')).toMatch(/7/)
  })
  it('leaders: from contacts with trust ≥45 (civic/influencer first), up to 6, each gives a real monthly bonus', () => {
    let w = found(begin(97, 100, 50)); const u = first(w, 'union_civic'); const i = first(w, 'influencer'); const d = first(w, 'business')
    expect(() => applyAction(w, { type: 'MOVEMENT_LEADER', contactId: u.id, op: 'add' })).toThrow()
    for (const c of [u, i, d]) setRel(w, c.id, 60); expect(leaderCandidates(w)[0].cat).toBe('union_civic')
    for (const c of [u, i, d]) w = applyAction(w, { type: 'MOVEMENT_LEADER', contactId: c.id, op: 'add' }).world
    expect(movementOf(w)!.leaders).toHaveLength(3)
    const noLead = structuredClone(w); noLead.career61!.mov!.leaders = []
    const a = endMonth(structuredClone(w)); const b = endMonth(noLead)
    expect(a.career61!.mov!.members).toBeGreaterThan(b.career61!.mov!.members); expect(a.career61!.mov!.treasury).toBeGreaterThan(b.career61!.mov!.treasury); expect(a.career61!.social!.gained.instagram ?? 0).toBeGreaterThan(b.career61!.social?.gained.instagram ?? 0)
    for (const c of contactsOf(w).filter(x => x.cat === 'union_civic').slice(1, 4)) { setRel(w, c.id, 60); w = applyAction(w, { type: 'MOVEMENT_LEADER', contactId: c.id, op: 'add' }).world }
    expect(movementOf(w)!.leaders).toHaveLength(6); const extra = contactsOf(w).find(c => c.cat === 'mayor')!; setRel(w, extra.id, 60); expect(() => applyAction(w, { type: 'MOVEMENT_LEADER', contactId: extra.id, op: 'add' })).toThrow()
  })
  it('endMonth: branches + allies grow members and treasury, the report card shows it, deterministic', () => {
    const run = () => { let w = found(begin(97, 100, 50)); setRel(w, first(w, 'union_civic').id, 60); w.career61!.mov!.branches = ['north', 'south']; w = endMonth(w); return w }
    const a = run(); const b = run(); expect(a.career61!.mov!.members).toBe(b.career61!.mov!.members); expect(a.career61!.mov!.delta).toBeGreaterThan(0)
    const w0 = found(begin(97, 100, 50)); expect(a.career61!.mov!.members - MV.found.startMembers - 300).toBeGreaterThan(w0.career61!.mov!.members - MV.found.startMembers - 300)
    expect(a.career61!.mov!.treasury).toBeGreaterThan(MV.found.seedTreasury); expect(a.career61!.report!.cards.find(c => c.kind === 'movement')?.title).toBe('התנועה שלי החודש')
  })
  it('knesset chance rises with size and is bounded', () => {
    const w = found(begin(97, 100, 50)); const p0 = knessetChance(w); const m = w.career61!.mov!; m.members = 3600; m.branches = ['north', 'south', 'haifa', 'center', 'judea']; m.leaders = ['a', 'b', 'c', 'd']
    expect(knessetChance(w)).toBeGreaterThan(p0); expect(knessetChance(w)).toBeLessThanOrEqual(95); expect(knessetChance(w)).toBeGreaterThanOrEqual(1)
  })
  it('Path A: ₪120K (player + treasury) and recognition 55 → party; transfers camp power, leftover money, starting poll scaled by size', () => {
    let w = found(begin(97, 100, 50)); const m = w.career61!.mov!; m.treasury = 90; w.career61!.funds = 20
    expect(partyReq(w).okFunds).toBe(false); expect(() => applyAction(w, { type: 'MOVEMENT_PARTY', name: 'קול השטח' })).toThrow()
    w.career61!.funds = 40; expect(partyReq(w).okFunds).toBe(true); w.career!.recognition = 54; expect(() => applyAction(w, { type: 'MOVEMENT_PARTY', name: 'קול השטח' })).toThrow(); w.career!.recognition = 55
    const small = partyStartPop(w); m.members = 3600; m.branches = ['north', 'south', 'haifa', 'center', 'judea']; m.leaders = ['a', 'b', 'c']; expect(partyStartPop(w)).toBeGreaterThan(small)
    const camp0 = w.career61!.camp!.power; w = applyAction(w, { type: 'MOVEMENT_PARTY', name: 'קול השטח' }).world
    expect(w.career61!.mov).toBeUndefined(); expect(w.career61!.funds).toBe(10); const np = w.parties.find(p => p.id === w.career!.partyId)!
    expect(np.hebrewName).toBe('קול השטח'); expect(np.leaderId).toBe(w.career!.personId); expect(np.popularity).toBeGreaterThan(0.9); expect(w.career61!.camp!.power).toBeGreaterThan(camp0); expect(w.career61!.founded).toBe(true)
  })
  it('standalone party founding outside the Knesset: same ₪120K + 55 requirement', () => {
    const lo = begin(97, 119, 60); expect(() => applyAction(lo, { type: 'MOVEMENT_PARTY' })).toThrow()
    const w = applyAction(begin(97, 120, 55), { type: 'MOVEMENT_PARTY' }).world; expect(w.career61!.funds).toBe(0); expect(w.parties.some(p => p.id === w.career!.partyId && p.leaderId === w.career!.personId)).toBe(true)
  })
  it('Path B: offers scale with size (small #18-25, medium #6-12, massive top 5), joining reserves the slot and enters the Knesset list', () => {
    const w = found(begin(97, 100, 50)); const m = w.career61!.mov!
    const best = () => Math.min(...offers(w).map(o => o.slot)); const worst = () => Math.max(...offers(w).map(o => o.slot))
    m.members = 300; m.momentum = 5; expect(best()).toBeGreaterThanOrEqual(18); expect(worst()).toBeLessThanOrEqual(MV.slot.max)
    m.members = 2400; m.branches = ['north', 'south', 'haifa']; m.leaders = ['a', 'b']; m.momentum = 30; expect(best()).toBeGreaterThanOrEqual(6); expect(best()).toBeLessThanOrEqual(12)
    m.members = 3600; m.branches = ['north', 'south', 'haifa', 'center', 'judea']; m.leaders = ['a', 'b', 'c', 'd']; m.momentum = 50; expect(best()).toBeLessThanOrEqual(5); expect(best()).toBeGreaterThanOrEqual(3); expect(sizeOf(w)).toBeGreaterThan(10)
    const o = offers(w)[0]; expect(o.lo).toBeLessThan(o.hi); const j = applyAction(w, { type: 'MOVEMENT_JOIN', partyId: o.partyId }).world
    expect(j.career!.partyId).toBe(o.partyId); expect(j.career61!.mov).toBeUndefined(); expect(j.career61!.reserved).toEqual({ partyId: o.partyId, slot: o.slot }); expect(j.career!.subStage).toBe('1.5')
    expect(() => applyAction(w, { type: 'MOVEMENT_JOIN', partyId: 'nope' })).toThrow()
    const e = { partyId: o.partyId, slot: { bonus: 0, est: 0 } } as never; expect(estSlot(j, e)).toBeLessThanOrEqual(o.slot)
  })
})
