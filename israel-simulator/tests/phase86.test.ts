import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { realMkRoster, realMkHistory } from '../src/engine/realmk'
import { publicTrust as pt1 } from '../src/engine/career61'
import { publicTrust as pt2, goalsOf } from '../src/engine/progress61'

const start = (gender: 'm' | 'f') => {
  const g = newDefaultGame('t', 77); const r = realMkRoster(g).find(x => x.name.includes('איזנקוט'))!
  return { s: applyAction(g, { type: 'CAREER61_START', name: r.name, opening: 'realMk', personId: r.id, background: 'law', difficulty: 'normal', gender }).world, r }
}
describe('phase 86: onboarding polish', () => {
  it('career ladder trust uses the same selector as the HUD', () => {
    const { s } = start('m')
    expect(pt1(s)).toBe(pt2(s))
    const goal = goalsOf(s).find(x => x.id === 'trust')
    if (goal) expect(goal.text).toContain(`(עכשיו ${pt1(s)})`)
  })
  it('ceremony history is gendered, never "נכנס/ת"', () => {
    const { s, r } = start('m')
    const m = realMkHistory(s, 'pm', r.name, '', 'm'); const f = realMkHistory(s, 'pm', r.name, '', 'f')
    expect(m).toContain('נכנס ללשכת'); expect(f).toContain('נכנסת ללשכת'); expect(m + f).not.toContain('/ת')
  })
  it('career start logs a gendered history line', () => {
    const { s } = start('f')
    expect(s.career!.history[0].text).not.toContain('/')
  })
})
