import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { endMonth } from '../src/engine/career61'
import { fieldAct } from '../src/engine/field61'
import { proposeBill, ensureCommittees } from '../src/engine/parliament'
import { committeeForBill } from '../src/engine/law61'
import { DG, delegationMonth, setDelegation, stanceOf, unavailable, effOf, costLine, delegationOf } from '../src/engine/delegation'
import { ensureCommitteeState } from '../src/engine/committee61'
import { C24 } from '../src/engine/cabinet24'
import type { GameState } from '../src/types'

const holder = vi.hoisted(() => ({ game: null as unknown }))
vi.mock('../src/store/gameStore', () => ({ useGame: () => ({ game: holder.game, apply: () => true }) }))
import { DelegationPanel } from '../src/components/Delegation'

const begin = (seed = 61): GameState => {
  const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction' && g.government.coalitionPartyIds.includes(p.id))[0]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
  w.career61!.funds = 50; return w
}
const withBill = (w: GameState) => { ensureCommittees(w); const b = proposeBill(w, { topic: 'economy', title: 'הצעת חוק לפיקוח על מחירי הדיור' }); b.author = 'player'; b.stage = 'committee'; b.committeeId = committeeForBill(w, b)!.id; ensureCommitteeState(w, b); return b }

describe('phase 92: delegation', () => {
  it('validated action; desk/committee are unavailable without a portfolio / a bill; off clears', () => {
    const w = begin(); expect(stanceOf(w, 'field')).toBe('off')
    expect(unavailable(w, 'desk')).toContain('שרים'); expect(unavailable(w, 'committee')).toContain('הצעות')
    expect(() => setDelegation(w, 'desk', 'balanced')).toThrow(); expect(() => setDelegation(w, 'committee', 'balanced')).toThrow()
    const r = applyAction(w, { type: 'CAREER61_DELEGATE', domain: 'field', stance: 'balanced' }).world; expect(stanceOf(r, 'field')).toBe('balanced')
    expect(() => applyAction(w, { type: 'CAREER61_DELEGATE', domain: 'field', stance: 'wild' } as never)).toThrow()
    expect(stanceOf(applyAction(r, { type: 'CAREER61_DELEGATE', domain: 'field', stance: 'off' }).world, 'field')).toBe('off')
  })
  it('field autopilot: acts without spending the player\'s actions, charges the fee, reports 1-2 lines, deterministic', () => {
    const run = () => { const w = begin(); setDelegation(w, 'field', 'aggressive'); const a = w.career61!.actionsLeft; const f = w.career61!.funds; const lines = delegationMonth(w)
      return { w, a, f, lines } }
    const r = run(); expect(r.w.career61!.actionsLeft).toBe(r.a); expect(r.lines.length).toBeGreaterThan(0); expect(r.lines.length).toBeLessThanOrEqual(DG.summaryMaxLines); expect(r.lines[0]).toContain('שטח (אגרסיבי)')
    expect(delegationOf(r.w).last!.lines).toEqual(r.lines); expect(r.w.career61!.funds).not.toBe(r.f)
    const r2 = run(); expect(r2.lines).toEqual(r.lines); expect(r2.w.career!.reputation).toBe(r.w.career!.reputation); expect(r2.w.career61!.funds).toBe(r.w.career61!.funds)
  })
  it('conservative gains are the stance efficiency of a manual action', () => {
    const m = begin(); const c0 = m.career!.recognition + m.career!.network; fieldAct(m, 'ngo'); const manual = m.career!.recognition + m.career!.network - c0
    const d = begin(); setDelegation(d, 'field', 'conservative'); const d0 = d.career!.recognition + d.career!.network; delegationMonth(d); const auto = d.career!.recognition + d.career!.network - d0
    expect(manual).toBeGreaterThan(0.5); expect(auto).toBeGreaterThan(0); expect(auto).toBeLessThan(manual); expect(Math.abs(auto / manual - effOf(d, 'conservative'))).toBeLessThan(0.2)
  })
  it('stances: more actions, more fee and more friction as they get bolder', () => {
    const c = DG.stances; expect(c.conservative.actions).toBeLessThan(c.balanced.actions); expect(c.balanced.actions).toBeLessThan(c.aggressive.actions)
    expect(c.conservative.mishap).toBeLessThan(c.aggressive.mishap); expect(c.conservative.fee).toBeLessThan(c.aggressive.fee); expect(c.conservative.eff).toBeLessThan(c.aggressive.eff)
    expect(costLine(begin(), 'balanced')).toContain('סיכון חיכוך')
  })
  it('friction (aggressive) happens in some months and costs integrity', () => {
    let hits = 0; for (let i = 0; i < 40; i++) { const w = begin(); w.career61!.month = i; setDelegation(w, 'field', 'aggressive'); const before = w.career!.integrity; const lines = delegationMonth(w); if (lines.join().includes('חיכוך')) { hits++; expect(w.career!.integrity).toBeLessThan(before + 0.0001) } }
    expect(hits).toBeGreaterThan(3); expect(hits).toBeLessThan(40)
  })
  it('no money, no delegation (and the money is not taken)', () => {
    const w = begin(); w.career61!.funds = 0; setDelegation(w, 'field', 'balanced'); const lines = delegationMonth(w); expect(lines[0]).toContain('אין תקציב'); expect(w.career61!.funds).toBe(0)
  })
  it('committee autopilot ripens the player\'s bill in committee without player actions', () => {
    const w = begin(); const b = withBill(w); const ripe0 = ensureCommitteeState(w, b).ripe; setDelegation(w, 'committee', 'balanced'); const a = w.career61!.actionsLeft
    const lines = delegationMonth(w); expect(lines[0]).toContain('ועדות (מאוזן)'); expect(ensureCommitteeState(w, b).ripe).toBeGreaterThan(ripe0); expect(w.career61!.actionsLeft).toBe(a)
    const t = begin(); const b2 = withBill(t); setDelegation(t, 'committee', 'conservative'); const r0 = ensureCommitteeState(t, b2).ripe; expect(delegationMonth(t)[0]).toContain('דיון בוועדה'); expect(ensureCommitteeState(t, b2).hearings).toBe(1)
    expect(ensureCommitteeState(t, b2).ripe).toBeGreaterThan(r0)
  })
  it('desk autopilot pulls ministry levers for a minister; conservative never picks a risky lever', () => {
    const w = begin(); w.government.primeMinisterId = w.career!.personId ?? null; w.career61!.actionsLeft = 5; expect(unavailable(w, 'desk')).toBe(''); expect(C24.domains.length).toBeGreaterThan(3)
    setDelegation(w, 'desk', 'conservative'); const a = w.career61!.actionsLeft; const lines = delegationMonth(w); expect(lines[0]).toContain('שוטף משרדי (שמרני)'); expect(w.career61!.actionsLeft).toBe(a); expect(lines[0]).not.toContain('לא היה מה לעשות')
  })
  it('end-of-month runs the staff first and adds a report card; manual play still works', () => {
    let w = begin(); setDelegation(w, 'field', 'balanced'); const a = w.career61!.actionsLeft; w = endMonth(w)
    const card = w.career61!.report!.cards.find(c => c.kind === 'delegation')!; expect(card.title).toBe('מה עשו העוזרים'); expect(card.lines.length).toBeLessThanOrEqual(DG.summaryMaxLines)
    expect(w.career61!.actionsLeft).toBe(w.career61!.actionsMax); expect(a).toBeGreaterThan(0)
    expect(() => fieldAct(w, 'ngo')).not.toThrow()
  })
  it('panel renders domains, stance radios and the last summary', () => {
    const w = begin(); setDelegation(w, 'field', 'balanced'); delegationMonth(w); holder.game = w
    const h = renderToStaticMarkup(createElement(DelegationPanel)); expect(h).toContain('האצלת סמכויות'); expect(h).toContain('deleg-field-aggressive'); expect(h).toContain('deleg-desk-why'); expect(h).toContain('מה עשו העוזרים'); expect(h).toContain('סיכון חיכוך')
  })
})
