import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { billQuota, canSpeak, canVote, committeeAct, isClassified, joinBill, joinTag, citizenChannel, isSittingMk, barredFromCommittees, partyQuota, KN } from '../src/engine/knesset61'
import { constructiveNoConfidence, constructiveStatus } from '../src/engine/govchange'
import { ensureCommittees } from '../src/engine/parliament'
import type { GameState } from '../src/types'

const start = (opening: 'backbench' | 'activist' = 'backbench'): GameState => {
  const g = newDefaultGame('p49', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening, background: 'law' as never, difficulty: 'normal', partyId: p.id } as never).world
}
const bill = (t: string) => ({ type: 'CAREER61_BILL', topic: 'economy', title: t, position: 20, cost: 0.5 }) as never
const throws = (f: () => unknown, code: string) => { try { f() } catch (e) { expect((e as { code?: string }).code).toBe(code); return } throw new Error('expected ' + code) }

describe('citizen mode', () => {
  it('a citizen cannot submit a bill; they get four channels instead', () => {
    const w = start('activist'); expect(isSittingMk(w)).toBe(false)
    throws(() => applyAction(w, bill('הצעה של אזרח בדיקה')), 'CITIZEN_NO_BILL')
    ensureCommittees(w); const open = w.committees.find(c => !c.special && !isClassified(c))!
    const r = applyAction(w, { type: 'CAREER61_CITIZEN', act: 'hearing', committeeId: open.id } as never).world
    expect(r.career61!.actionsLeft).toBe(w.career61!.actionsLeft - 1)
    throws(() => citizenChannel(structuredClone(r), { act: 'hearing', committeeId: open.id }), 'DONE')
  })
})

describe('monthly private-bill quota', () => {
  it('junior MK: 1 per month, resets next month', () => {
    let w = start(); expect(billQuota(w).limit).toBe(1)
    w = applyAction(w, bill('הצעה ראשונה בדיקה')).world; expect(billQuota(w)).toMatchObject({ used: 1, left: 0 })
    throws(() => applyAction(w, bill('הצעה שנייה בדיקה')), 'BILL_QUOTA')
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(billQuota(w).used).toBe(0)
    expect(() => applyAction(w, bill('הצעה שלישית בדיקה'))).not.toThrow()
  })
  it('stage decides the limit: 2.3 -> 2, PM -> unlimited; a minister government bill is outside the quota', () => {
    const w = start(); w.career!.subStage = '2.3'; expect(billQuota(w).limit).toBe(2)
    w.career!.subStage = '3.4'; expect(billQuota(w).limit).toBeNull()
    const m = start(); m.career!.subStage = '2.4'; const id = m.career!.personId!
    m.government.ministries[0].ministerId = id; m.government.ministries[0].active = true
    let x = applyAction(m, { ...(bill('הצעה פרטית בדיקה') as object) } as never).world
    x = applyAction(x, { ...(bill('הצעה ממשלתית בדיקה') as object), government: true } as never).world
    expect(x.bills.find(b => b.title === 'הצעה ממשלתית בדיקה')!.kind).toBe('government'); expect(billQuota(x).used).toBe(1)
  })
  it('a regular MK cannot file a government bill', () => { throws(() => applyAction(start(), { ...(bill('הצעה ממשלתית בדיקה') as object), government: true } as never), 'NOT_EXEC') })
})

describe('joining other MKs bills', () => {
  it('co-sponsor once, boosts passage, tags the bloc', () => {
    const w = start(); const other = w.members.find(m => m.status === 'active' && m.currentPartyId !== w.career!.partyId)!
    const b = { id: 'b-x', title: 'הצעת בדיקה', topic: 'economy', kind: 'private', sponsorId: other.id, sponsorPartyId: other.currentPartyId, committeeId: null, stage: 'proposed', stance: {}, effects: [], cost: 0, filibuster: false, delayTurns: 0, mode: 'auto', votes: [], history: [], createdDate: w.currentDate } as never
    w.bills.push(b); const before = w.career61!.actionsLeft
    joinBill(w, 'b-x'); const nb = w.bills.find(x => x.id === 'b-x')!
    expect(nb.x!.joined!.length).toBe(1); expect(nb.fieldBoost).toBeGreaterThan(0); expect(w.career61!.actionsLeft).toBe(before - KN.join.cost)
    expect(['aligned', 'cross']).toContain(joinTag(w, nb)); throws(() => joinBill(w, 'b-x'), 'CANT_JOIN')
  })
})

describe('committee rules', () => {
  it('ministers and deputies cannot sit permanently', () => {
    const w = start(); ensureCommittees(w); w.career!.subStage = '2.4'; w.government.ministries[0].ministerId = w.career!.personId ?? null; w.government.ministries[0].active = true
    expect(barredFromCommittees(w)).toBe(true)
    const c = w.committees.find(x => !x.special && !x.memberIds.includes(w.career!.personId!))!
    throws(() => committeeAct(w, { act: 'join', committeeId: c.id }), 'MINISTER_BARRED')
    const d = start(); d.career!.subStage = '2.3'; expect(barredFromCommittees(d)).toBe(true)
  })
  it('speaking is open, voting needs a seat or a substitute, classified is members only', () => {
    const w = start(); ensureCommittees(w); const me = w.career!.personId!
    for (const c of w.committees) c.memberIds = c.memberIds.filter(id => id !== me)
    const open = w.committees.find(c => !c.special && !isClassified(c))!; const secret = w.committees.find(c => isClassified(c))
    expect(canSpeak(w, open)).toBe(true); expect(canVote(w, open)).toBe(false)
    if (secret) { expect(canSpeak(w, secret)).toBe(false); throws(() => committeeAct(w, { act: 'substitute', committeeId: secret.id }), 'CLASSIFIED') }
    committeeAct(w, { act: 'substitute', committeeId: open.id }); expect(canVote(w, open)).toBe(true)
    expect(partyQuota(w, w.career!.partyId!)).toBeGreaterThanOrEqual(1)
  })
  it('a full faction quota blocks a permanent seat but not a swap request path', () => {
    const w = start(); ensureCommittees(w); const me = w.career!.personId!; const pid = w.career!.partyId!
    const c = w.committees.find(x => !x.special)!; c.memberIds = c.memberIds.filter(id => id !== me)
    const used = c.memberIds.filter(id => w.members.find(m => m.id === id)?.currentPartyId === pid).length
    if (used >= partyQuota(w, pid)) throws(() => committeeAct(w, { act: 'join', committeeId: c.id }), 'NO_SLOT')
    else { committeeAct(w, { act: 'join', committeeId: c.id }); expect(c.memberIds).toContain(me) }
  })
})

describe('constructive no-confidence', () => {
  it('needs an alternative PM AND 61 seats', () => {
    const w = start(); w.phase = 'simulation'
    const opp = w.parties.filter(p => p.seats > 0 && !w.government.coalitionPartyIds.includes(p.id)).map(p => p.id)
    const none = constructiveStatus(w, opp, undefined); expect(none.hasAlt).toBe(false); expect(none.ok).toBe(false); expect(none.reason).toContain('מועמד חלופי')
    throws(() => constructiveNoConfidence(w, opp, ''), 'NO_ALT_PM')
    const alt = constructiveStatus(w, opp.slice(0, 1), opp[0]); expect(alt.hasAlt).toBe(true); expect(alt.shortfall).toBeGreaterThan(0); expect(alt.ok).toBe(false)
  })
})
