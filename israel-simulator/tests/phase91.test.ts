import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { CK, DIL, clocksOf, clocksMonth, startClock, defuseClock, stored, priceOf, pickDilemma, partnerOf, decideDilemma, dilemmaText, colleaguesOf } from '../src/engine/clocks'
import { grudgesOf, playerGrievance } from '../src/engine/nemesis'
import type { GameState } from '../src/types'

const holder = vi.hoisted(() => ({ game: null as unknown }))
vi.mock('../src/store/gameStore', () => ({ useGame: () => ({ game: holder.game }) }))
import { ClocksStrip } from '../src/components/Clocks'

const begin = (seed = 51): GameState => {
  const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
describe('phase 91: ticking clocks', () => {
  it('derived clocks: budget countdown with amber/red tones', () => {
    const s = begin(); expect(clocksOf(s).some(c => c.kind === 'budget')).toBe(false)
    s.economy.budgetApproved = false; s.economy.budgetOverdueMonths = 1
    let c = clocksOf(s).find(x => x.kind === 'budget')!; expect(c.remaining).toBe(2); expect(c.tone).toBe('warn'); expect(c.label).toBe('חודשיים לאישור התקציב או פיזור הכנסת')
    s.economy.budgetOverdueMonths = 2.5; c = clocksOf(s).find(x => x.kind === 'budget')!; expect(c.remaining).toBe(1); expect(c.tone).toBe('urgent')
  })
  it('derived clocks: promises about to expire', () => {
    const s = begin(); const m = s.members.find(x => x.id !== s.career!.personId)!
    s.career61!.pledges.unshift({ id: 'pl-x', memberId: m.id, dir: 'mine', kind: 'support', text: 'לתמוך בחוק', madeOn: s.currentDate, dueDate: new Date(Date.parse(s.currentDate) + 40 * 864e5).toISOString().slice(0, 10), status: 'open', reliable: true } as never)
    const c = clocksOf(s).find(x => x.kind === 'pledge')!; expect(c.remaining).toBe(2); expect(c.label).toContain('הבטחה')
  })
  it('stored clock: counts down, resolves a coalition crisis once, then disappears', () => {
    const s = begin(); const k = s.career61!; const p = partnerOf(s)!; const sat = p.satisfaction; const st = s.indicators.coalitionStability
    startClock(s, 'coalition_crisis', 2, p.id); expect(clocksOf(s)[0].remaining).toBe(2); expect(clocksOf(s)[0].label).toContain(p.hebrewName)
    k.month += 1; clocksMonth(s); expect(stored(s)).toHaveLength(1); expect(clocksOf(s)[0].tone).toBe('urgent')
    k.month += 1; const lines = clocksMonth(s); expect(stored(s)).toHaveLength(0); expect(lines.join()).toContain('נקודת רתיחה')
    expect(p.satisfaction).toBeLessThan(sat); expect(s.indicators.coalitionStability).toBeLessThanOrEqual(st)
  })
  it('no-confidence clock resolves into a vote (survive: stability up, or the government falls)', () => {
    const s = begin(); startClock(s, 'no_confidence', 1); s.career61!.month += 1; const lines = clocksMonth(s)
    expect(stored(s)).toHaveLength(0); expect(lines.join()).toMatch(/אי-אמון/); expect(s.phase === 'campaign' || lines.join().includes('נכשלה')).toBe(true)
  })
  it('defuse removes a clock; weak coalition spawns a no-confidence clock deterministically', () => {
    const s = begin(); startClock(s, 'no_confidence', 3); defuseClock(s, 'no_confidence'); expect(stored(s)).toHaveLength(0)
    const run = () => { const t = begin(); t.indicators.coalitionStability = 5; for (let i = 0; i < 40; i++) { t.career61!.month += 1; if (clocksMonth(t).some(l => l.includes('הצעת אי-אמון'))) return t.career61!.month } return -1 }
    const a = run(); expect(a).toBeGreaterThan(0); expect(run()).toBe(a)
  })
})
describe('phase 91: no-win dilemmas', () => {
  it('every option of every dilemma has a real price (>=2 lines, at least one negative)', () => {
    const s = begin(); expect(DIL.scenarios.length).toBeGreaterThanOrEqual(8)
    for (const d of DIL.scenarios) { expect(d.options.length).toBeGreaterThanOrEqual(3); for (const o of d.options) { const l = priceOf(s, o); expect(l.length, `${d.id}/${o.id}`).toBeGreaterThanOrEqual(2); expect(l.some(x => x.bad), `${d.id}/${o.id}`).toBe(true) } }
  })
  it('choosing applies partner, polls, stats and records a grudge that becomes a nemesis', () => {
    const s = begin(); const k = s.career61!; k.decision = { id: 'nw-ultimatum', month: k.month }
    const p = partnerOf(s)!; const sat = p.satisfaction; const stab = s.indicators.coalitionStability
    const res = decideDilemma(s, 'refuse'); expect(k.decision).toBeUndefined(); expect(k.dilemmaLog![0].optionId).toBe('refuse'); expect(res.lines.length).toBeGreaterThan(2)
    expect(p.satisfaction).toBeLessThan(sat); expect(s.indicators.coalitionStability).toBeLessThan(stab)
    expect(stored(s).some(c => c.kind === 'coalition_crisis' && c.partyId === p.id)).toBe(true)
    if (p.leaderId) { expect(grudgesOf(s, p.leaderId)).toContain('דחית את דרישת התקציב של המפלגה שלי'); expect(playerGrievance(s, s.politicians.find(x => x.id === p.leaderId)!)).toBeGreaterThanOrEqual(1.5) }
  })
  it('"pay" defuses a no-confidence clock; "cave" costs funds and integrity', () => {
    const s = begin(); const k = s.career61!; startClock(s, 'no_confidence', 3); k.decision = { id: 'nw-confidence', month: k.month }; decideDilemma(s, 'pay'); expect(stored(s).some(c => c.kind === 'no_confidence')).toBe(false)
    const t = begin(); const f = t.career61!.funds; const i = t.career!.integrity; t.career61!.decision = { id: 'nw-ultimatum', month: 0 }; decideDilemma(t, 'cave'); expect(t.career61!.funds).toBeLessThan(f); expect(t.career!.integrity).toBeLessThan(i)
  })
  it('text carries the live partner; colleagues for rivalries come from the own party', () => {
    const s = begin(); expect(dilemmaText(s, DIL.scenarios[0])).toContain(partnerOf(s)!.hebrewName); expect(colleaguesOf(s).length).toBeGreaterThan(0)
  })
  it('pickDilemma: deterministic, role-filtered, simulation only', () => {
    const s = begin(); const seq = () => { const out: string[] = []; for (let m = 0; m < 60; m++) { s.career61!.month = m; out.push(pickDilemma(s, 'minister', []) ?? '-') } return out.join() }
    const a = seq(); expect(a).toBe(seq()); const ids = a.split(',').filter(x => x !== '-'); expect(ids.length).toBeGreaterThan(5)
    for (const id of ids) expect(DIL.scenarios.find(d => d.id === id)!.roles).toContain('minister')
    s.phase = 'campaign'; expect(pickDilemma(s, 'minister', [])).toBeUndefined()
  })
  it('action CAREER61_DILEMMA goes through applyAction (validated) and clears the pending decision', () => {
    const s = begin(); s.career61!.decision = { id: 'nw-conscience', month: 0 }
    const r = applyAction(s, { type: 'CAREER61_DILEMMA', optionId: 'abstain' } as never); expect(r.world.career61!.decision).toBeUndefined(); expect(r.world.career61!.dilemmaLog).toHaveLength(1)
    expect(() => applyAction(s, { type: 'CAREER61_DILEMMA', optionId: 'zzz' } as never)).toThrow()
  })
})
describe('phase 91: clocks strip', () => {
  it('renders sorted clocks with tones; empty -> nothing', () => {
    const s = begin(); holder.game = s; expect(renderToStaticMarkup(createElement(ClocksStrip))).toBe('')
    startClock(s, 'coalition_crisis', 1, partnerOf(s)!.id); s.economy.budgetApproved = false; s.economy.budgetOverdueMonths = 1
    const h = renderToStaticMarkup(createElement(ClocksStrip)); expect(h).toContain('שעונים מתקתקים'); expect(h).toContain('data-tone="urgent"'); expect(h).toContain('data-tone="warn"'); expect(h.match(/data-testid="clock"/g)!.length).toBe(2)
    expect(CK.maxShown).toBeGreaterThanOrEqual(3)
  })
})
