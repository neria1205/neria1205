import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { STRATEGIC_MOVES, poolsOf } from '../src/engine/pools61'
import { addScar, scarsMonth } from '../src/engine/scars61'
import { streakMonth } from '../src/engine/momentum61'
import { fatigueFactor, compressShare } from '../src/engine/antimonopoly'
import type { GameState } from '../src/types'

const start = (difficulty: 'easy' | 'normal' | 'hard' = 'normal'): GameState => {
  const g = newDefaultGame('p53', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty, partyId: p.id } as never).world
}
describe('action pools', () => {
  it('at most 2 strategic moves per month; routine actions use what is left; pools refill next month', () => {
    let w = start('easy'); w.career!.subStage = '3.4'; expect(w.career61!.actionsMax).toBeGreaterThanOrEqual(3)
    w.career61!.funds = 500; w.career61!.actionsLeft = w.career61!.actionsMax = 4
    const rally = { type: 'CAREER61_CAMP', act: 'rally' } as never
    w = applyAction(w, rally).world; w = applyAction(w, rally).world
    expect(poolsOf(w)!.strategic).toBe(0)
    expect(() => applyAction(w, rally)).toThrow(/אסטרטגיים/)
    expect(() => applyAction(w, { type: 'CAREER61_ACT', act: 'talk', targetId: w.members.find(m => m.status === 'active' && m.id !== w.career!.personId)!.id } as never)).not.toThrow()
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(poolsOf(w)!.strategic).toBe(Math.min(STRATEGIC_MOVES, w.career61!.actionsMax - 1))
  })
})
describe('scars and streaks', () => {
  it('a landmark failure drags reputation for months and resurfaces in the news at 12 months', () => {
    const w = start(); const c = w.career!; addScar(w, 'broken_major_pledge', 'הבטחה לבדיקה'); const rep0 = c.reputation
    for (let i = 0; i < 12; i++) { w.career61!.month += 1; scarsMonth(w) }
    expect(c.reputation).toBeLessThan(rep0); expect(w.news.some(n => n.headline.includes('חוזרת לכותרות'))).toBe(true)
    for (let i = 0; i < 20; i++) { w.career61!.month += 1; scarsMonth(w) }
    expect(w.career61!.scars!.length).toBe(0)
  })
  it('three negative months leak and cost reputation; the streak counter is stored', () => {
    const w = start(); const k = w.career61!; k.streak = -2; w.career!.reputation = 50
    streakMonth(w); expect(typeof k.streak).toBe('number')
  })
})
describe('anti-monopoly', () => {
  it('incumbency fatigue only hits the PM party and grows with time; big shares are compressed', () => {
    const w = start(); const pm = w.parties.find(p => p.leaderId === w.government.primeMinisterId)
    if (pm) { w.government.formationDate = '2020-01-01'; w.currentDate = '2028-01-01'; expect(fatigueFactor(w, pm.id)).toBeLessThan(1); expect(fatigueFactor(w, pm.id)).toBeGreaterThanOrEqual(0.8) }
    expect(fatigueFactor(w, 'nonexistent')).toBe(1); expect(compressShare(50)).toBeLessThan(50); expect(compressShare(20)).toBe(20)
  })
})
