import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { evalDraftText, projectDraft } from '../src/engine/draftbill'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31)
  const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}

describe('phase 66: drafter', () => {
  it('is deterministic and keyword-driven', () => {
    const a = evalDraftText('חוק הנחה במע"מ', 'הפחתת מס ותקציב לעסקים'); const b = evalDraftText('חוק הנחה במע"מ', 'הפחתת מס ותקציב לעסקים')
    expect(a).toEqual(b); expect(a.category).toBe('economy'); expect(a.hits).toBeGreaterThan(0)
    expect(evalDraftText('חוק יסוד: בחירות', 'שינוי אחוז החסימה').ruleChange).toMatch(/משנה את הכללים/)
    expect(evalDraftText('משהו', 'בלי מילות מפתח').hits).toBe(0)
  })
  it('projects a draft for the player party without mutating state', () => {
    const w = begin(); const before = JSON.stringify(w); const p = projectDraft(w, evalDraftText('חוק רווחה לקשישים', 'קצבה לקשישים'), 'חוק רווחה לקשישים')
    expect(p.tally.for + p.tally.against + p.tally.abstain).toBe(120); expect(JSON.stringify(w)).toBe(before)
  })
  it('edit is free, keeps the bill, and updates stance/title', () => {
    let w = applyAction(begin(), { type: 'CAREER61_BILL', topic: 'economy', title: 'חוק בדיקה ראשון', position: 20, cost: 0.1 }).world
    const id = w.bills.find(b => b.author === 'player')!.id; const a0 = w.career61!.actionsLeft
    w = applyAction(w, { type: 'CAREER61_BILL_EDIT', billId: id, topic: 'security', title: 'חוק בדיקה שני', position: 50, cost: 0 }).world
    const b = w.bills.find(x => x.id === id)!; expect(b.title).toBe('חוק בדיקה שני'); expect(b.stance.security).toBe(50); expect(w.career61!.actionsLeft).toBe(a0)
  })
})

describe('phase 66: filibuster', () => {
  it('costs 1 action, freezes the bill for the month, then releases it', () => {
    let w = begin(); const mk = w.members.find(m => m.status === 'active' && m.id !== w.career!.personId)!
    const bill = w.bills.find(b => !['passed', 'failed', 'withdrawn'].includes(b.stage) && b.author !== 'player')
    if (!bill) { expect(mk).toBeTruthy(); return }
    const a0 = w.career61!.actionsLeft; const mode = bill.mode
    w = applyAction(w, { type: 'CAREER61_FILIBUSTER', billId: bill.id }).world
    expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(w.bills.find(b => b.id === bill.id)!.mode).toBe('player')
    expect(() => applyAction(w, { type: 'CAREER61_FILIBUSTER', billId: bill.id })).toThrow()
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.bills.find(b => b.id === bill.id)!.mode).toBe(mode); expect(w.career61!.stalled).toBeUndefined()
  })
})
