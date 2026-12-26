import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { sessionOf, redLinesOf, aspirationOf, debateQuestions, X } from '../src/engine/extras61'
import type { GameState } from '../src/types'

const start = (): GameState => {
  const g = newDefaultGame('p54', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id } as never).world
}
describe('extras: faction post, aspiration, recess, red lines, debate', () => {
  it('faction post once per month and unity moves', () => {
    let w = start(); const p = w.parties.find(x => x.id === w.career!.partyId)!; const u0 = p.unity
    w = applyAction(w, { type: 'CAREER61_X', act: 'fpost', tone: 'unify' } as never).world
    expect(w.parties.find(x => x.id === p.id)!.unity).toBeGreaterThan(u0)
    expect(() => applyAction(w, { type: 'CAREER61_X', act: 'fpost', tone: 'firm' } as never)).toThrow()
  })
  it('annual aspiration is stored and bonus paid when met', () => {
    let w = start(); w = applyAction(w, { type: 'CAREER61_X', act: 'aspire', id: 'influence60' } as never).world
    expect(aspirationOf(w)!.id).toBe('influence60'); w.career!.influence = 70
    w = applyAction(w, { type: 'CAREER61_END_MONTH' } as never).world; expect(aspirationOf(w)!.done).toBe(true)
  })
  it('recess blocks plenum speeches, special session reopens them', () => {
    let w = start(); w.currentDate = '2026-08-10'; expect(sessionOf(w)).toBe('recess')
    expect(() => applyAction(w, { type: 'CAREER61_SPEECH', kind: 'plenum' } as never)).toThrow(/פגרה/)
    w.career!.influence = 60; w = applyAction(w, { type: 'CAREER61_X', act: 'recess' } as never).world; expect(w.career61!.x!.specialMonth).toBe(w.career61!.month)
  })
  it('red lines are deterministic; debate asks three questions', () => {
    expect(redLinesOf('abc', 30)).toEqual(redLinesOf('abc', 30)); expect(X.debate.weeksLeft).toBeGreaterThan(0)
    expect(debateQuestions(start()).length).toBe(3)
  })
})
