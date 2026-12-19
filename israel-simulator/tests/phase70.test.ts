import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { pollPoint } from '../src/engine/campaign'
import { evalDraftText } from '../src/engine/draftbill'
import type { GameState } from '../src/types'

const begin = (seed = 31): GameState => {
  const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
describe('phase 70: playtest fixes', () => {
  it('month 1 opens with bills, headlines and a poll anchored to the seats', () => {
    const w = begin()
    expect(w.bills.filter(b => b.stage === 'proposed').length).toBeGreaterThanOrEqual(2)
    expect(w.news.length).toBeGreaterThanOrEqual(3)
    const seats = pollPoint(w).seats
    for (const p of w.parties.filter(x => x.seats >= 4 && x.kind !== 'faction')) expect(Math.abs((seats[p.id] ?? 0) - p.seats)).toBeLessThanOrEqual(3)
  })
  it('drafting a bill is free', () => {
    const w = begin(); const a0 = w.career61!.actionsLeft
    const w2 = applyAction(w, { type: 'CAREER61_BILL', topic: 'economy', title: 'חוק בדיקה חינם', position: 30, cost: 0.1 }).world
    expect(w2.career61!.actionsLeft).toBe(a0)
  })
  it('rule-change badge uses full phrases', () => {
    const r = evalDraftText("חוק", "הגבלת כהונת ראש הממשלה לשתי קדנציות")
    expect(r.ruleChange).toContain('הגבלת כהונה')
  })
})
