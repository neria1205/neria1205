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

import { W1219 } from '../src/data/world1219'
describe('phase 71: world as of 19.12.2026', () => {
  it('opens on 19.12.2026 with the briefing macro baseline', () => {
    const w = begin()
    expect(w.currentDate).toBe('2026-12-19')
    expect(w.economy.inflation).toBe(1.1); expect(w.economy.unemployment).toBe(3.3); expect(w.economy.deficit).toBe(3.3)
    expect(w.fiscal!.interestRate).toBe(3.25); expect(w.fiscal!.defenseBudgetBn).toBe(185); expect(w.fiscal!.dissolveOn).toBe('2027-05-10')
  })
  it('month 1 has the five real headlines on top and six live storylines that tick with the months', () => {
    const w = begin()
    expect(w.news.slice(0, 5).map(n => n.headline)).toEqual(W1219.openingNews.map(n => n.headline))
    const live = w.career61!.brewing!.filter(b => b.live && !b.done)
    expect(live.length).toBe(6)
    let x = w; for (let i = 0; i < 6; i++) x = applyAction(x, { type: 'CAREER61_END_MONTH' }).world
    const left = x.career61!.brewing!.filter(b => b.live && !b.done).map(b => b.tplId)
    expect(left.length).toBeLessThanOrEqual(3) // budget, appointments, hamas and draft deadlines have passed
    expect(left).toContain('live-oct7') // the 12-month commission ticker is still running
  })
  it('chronicle is dated within 27.10–19.12.2026 and omits criminal-case items about real people', () => {
    for (const c of W1219.chronicle) { expect(c.date >= '2026-10-27' && c.date <= '2026-12-19').toBe(true); expect(/שוחד|כתב אישום|תיק 4000|פסק דין/.test(c.text)).toBe(false) }
    expect(W1219.institutions.securityCabinet.length).toBe(8)
  })
})
