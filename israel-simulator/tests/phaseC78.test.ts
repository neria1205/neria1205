import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { addAgreement } from '../src/engine/government'
import { agreementsMonth, agreementReminder, PRM } from '../src/engine/commitments'
import { goalsOf, stageBar, progressMonth, legacyOf, PRG } from '../src/engine/progress61'
import { buildChatContext, reminderFor } from '../src/ai/context'
import { templateReply } from '../src/ai/template'
import { makeEnding } from '../src/engine/career61'
import { validateState } from '../src/engine/validate'
import type { GameState } from '../src/types'

const start = () => {
  const g = newDefaultGame('C78', 11); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const clone = (w: GameState) => JSON.parse(JSON.stringify(w)) as GameState
const later = (iso: string, d: number) => { const x = new Date(iso + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10) }

describe('C7 promises with teeth', () => {
  it('promise-type agreements get a deadline; others do not', () => {
    const w = start(); const p = w.parties[0].id
    expect(addAgreement(w, { category: 'promise', text: 'x: y', partyId: p, tag: 'c-housing' }).dueDate).toBeTruthy()
    expect(addAgreement(w, { category: 'policy', text: 'x: z', partyId: p }).dueDate).toBeUndefined()
  })
  it('breaking a deadline costs satisfaction/loyalty, is remembered and mentioned in chat', () => {
    const w = clone(start()); const party = w.parties.find(x => x.leaderId)!
    const a = addAgreement(w, { category: 'promise', text: `${party.hebrewName}: דיור`, partyId: party.id, tag: 'c-housing' })
    const sat = party.satisfaction; w.currentDate = later(a.dueDate!, 3); agreementsMonth(w)
    expect(a.fulfilled).toBe(false); expect(party.satisfaction).toBeLessThan(sat)
    expect(w.politicians.find(p => p.id === party.leaderId)?.memory?.some(m => m.kind === 'broken_promise')).toBe(true)
    expect(agreementReminder(w, party.id)).toMatch(/לא קוימה/)
    const ctx = buildChatContext(w, party.leaderId!, 'שלום')!; expect(ctx.reminder).toBeTruthy()
    expect(templateReply(ctx, 0)).toContain('לא קוימה'); expect(templateReply(ctx, 0)).toBe(templateReply(ctx, 0))
  })
  it('an enacted law of the topic keeps the promise early', () => {
    const w = clone(start()); const party = w.parties.find(x => x.leaderId)!
    const a = addAgreement(w, { category: 'promise', text: `${party.hebrewName}: דיור`, partyId: party.id, tag: 'c-housing' })
    ;(w.enactedLaws ??= []).push({ billId: 'b1', title: 't', date: later(a.signedDate, 10), topic: 'society', effects: [] })
    const sat = party.satisfaction; agreementsMonth(w); expect(a.fulfilled).toBe(true); expect(party.satisfaction).toBeGreaterThan(sat - 1)
    expect(PRM.rotationMonths).toBeGreaterThan(PRM.agreementMonths)
  })
  it('"avoid" commitments are broken by a law of the topic, kept at the deadline otherwise', () => {
    const w = clone(start()); const party = w.parties.find(x => x.leaderId)!
    const a = addAgreement(w, { category: 'promise', text: `${party.hebrewName}: סטטוס קוו`, partyId: party.id, tag: 'c-status' })
    const b = clone(w); w.currentDate = later(a.dueDate!, 1); agreementsMonth(w); expect(w.government.agreements.find(x => x.id === a.id)!.fulfilled).toBe(true)
    ;(b.enactedLaws ??= []).push({ billId: 'b2', title: 't', date: later(a.signedDate, 5), topic: 'religion', effects: [] }); agreementsMonth(b); expect(b.government.agreements.find(x => x.id === a.id)!.fulfilled).toBe(false)
  })
  it('reminder for a player pledge to a character', () => {
    const w = clone(start()); const k = w.career61!; const m = w.members.find(x => x.status === 'active')!
    k.pledges.push({ id: 'p1', memberId: m.id, dir: 'mine', kind: 'support', text: 'לתמוך בחוק', madeOn: w.currentDate, dueDate: later(w.currentDate, 90), status: 'broken', reliable: true } as never)
    expect(reminderFor(w, m.id)).toContain('לא עמדת')
  })
})

describe('C8 visible progress', () => {
  it('stage bar and at most 3 goals, deterministic', () => {
    const w = start(); const b = stageBar(w); expect(b.pct).toBeGreaterThanOrEqual(0); expect(b.label).toBeTruthy()
    const g = goalsOf(w); expect(g.length).toBeGreaterThan(0); expect(g.length).toBeLessThanOrEqual(PRG.maxGoals); expect(goalsOf(w)).toEqual(g)
  })
  it('achievements unlock once and show in the legacy', () => {
    const w = clone(start()); w.career61!.month = PRG.veteranMonths
    const first = progressMonth(w); expect(first).toContain('וותיק/ה'); expect(progressMonth(w)).toEqual([])
    makeEnding(w, 'retire'); const en = w.career61!.ending!
    expect(en.legacy?.title).toBeTruthy(); expect(en.legacy!.achievements).toContain('וותיק/ה'); expect(legacyOf(w).lines.length).toBe(4)
  })
  it('old saves without the new fields load; month passes with no invariant break', () => {
    let w = clone(start()); delete (w.career61 as { achievements?: unknown }).achievements
    expect(() => validateState(w)).not.toThrow()
    for (let i = 0; i < 3; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(120)
  })
})

import { applyPolicy } from '../src/engine/policy'
import { setCommitteeChair, forceBillOutcome, ensureCommittees, proposeBill } from '../src/engine/parliament'
import { mayDirect } from '../src/engine/powers'
describe('player mode vs architect mode powers', () => {
  it('an MK cannot set policy, replace chairs or force bills; architect mode can', () => {
    const w = clone(start()); w.phase = 'simulation'; ensureCommittees(w)
    expect(mayDirect(w, 'economy')).toBe(false)
    expect(() => applyPolicy(w, 'infra')).toThrow(); expect(() => applyPolicy(w, 'defense-up')).toThrow()
    const c = w.committees[0]; expect(() => setCommitteeChair(w, c.id, c.chairId)).toThrow()
    const b = proposeBill(w, { topic: 'society', title: 'הצעה' }); expect(() => forceBillOutcome(w, b.id, false)).toThrow()
    w.architect = { active: true, enteredAt: w.currentDate, wasPaused: false, ops: 0, overrides: 0 }
    expect(mayDirect(w, 'committees')).toBe(true); expect(() => forceBillOutcome(w, b.id, false)).not.toThrow()
  })
})

import { applyAction as apply2 } from '../src/engine/actions'
describe('raw data is read-only in player mode', () => {
  it('setIndicator / setEconomy are refused outside Architect mode and work inside it', () => {
    const w = clone(start()); const before = w.indicators.securityCondition
    expect(() => apply2(w, { type: 'ARCHITECT_OP', operation: { op: 'setIndicator', key: 'securityCondition', value: 99 } })).toThrow()
    expect(() => apply2(w, { type: 'ARCHITECT_OP', operation: { op: 'setEconomy', key: 'inflation', value: 9 } })).toThrow()
    expect(w.indicators.securityCondition).toBe(before)
    const a = apply2(w, { type: 'ARCHITECT_ENTER' }).world
    expect(apply2(a, { type: 'ARCHITECT_OP', operation: { op: 'setIndicator', key: 'securityCondition', value: 77 } }).world.indicators.securityCondition).toBe(77)
  })
})

describe('policy desk access', () => {
  it('finance minister gets economic policy only; defence minister security only; PM both', () => {
    const w = clone(start()); const id = w.career!.personId!
    const mi = (d: string) => w.government.ministries.find(m => m.domainId === d)!
    for (const m of w.government.ministries) if (m.ministerId === id) m.ministerId = null
    expect(mayDirect(w, 'economy')).toBe(false)
    mi('fin').ministerId = id; expect(mayDirect(w, 'economy')).toBe(true); expect(mayDirect(w, 'security')).toBe(false)
    mi('fin').ministerId = null; mi('defense').ministerId = id; expect(mayDirect(w, 'security')).toBe(true); expect(mayDirect(w, 'economy')).toBe(false)
    mi('defense').ministerId = null; w.government.primeMinisterId = id; expect(mayDirect(w, 'economy') && mayDirect(w, 'security')).toBe(true)
  })
})
