import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { headlineRisks, inboxMessages, momentum, monthFocus } from '../src/engine/focus61'
import { startCareer61, BACKGROUNDS } from '../src/engine/career61'

function career() {
  let g = newDefaultGame('f', 7)
  const p = g.parties.find(x => x.seats > 0 && x.kind !== 'faction')!
  startCareer61(g, { name: 'נועה', gender: 'f', opening: 'backbench', background: BACKGROUNDS[0], difficulty: 'normal', partyId: p.id } as never)
  return g
}
describe('focus61', () => {
  it('focus is deterministic, read-only and never throws', () => {
    const g = career(); const before = JSON.stringify(g)
    const a = monthFocus(g), b = monthFocus(g)
    expect(a).toEqual(b); expect(['meet', 'law', 'post', 'decision', 'overdue', 'end', 'free']).toContain(a.id)
    expect(JSON.stringify(g)).toBe(before)
  })
  it('focus says end-month when no actions left and tasks are done or blocked', () => {
    const g = career(); g.career61!.actionsLeft = 0
    expect(['end', 'decision', 'overdue']).toContain(monthFocus(g).id)
  })
  it('momentum follows the trust history', () => {
    const g = career(); const k = g.career61!
    k.popHistory = [{ month: 0, recognition: 10, trust: 5 }, { month: 1, recognition: 10, trust: 5 }, { month: 2, recognition: 10, trust: 5 }]
    expect(['up', 'flat', 'down']).toContain(momentum(g).dir)
    k.popHistory = [{ month: 0, recognition: 10, trust: 999 }]; expect(momentum(g).dir).toBe('down')
    k.popHistory = [{ month: 0, recognition: 10, trust: -999 }]; expect(momentum(g).dir).toBe('up')
  })
  it('risk chips react to integrity, funds and broken pledges', () => {
    const g = career(); g.career!.integrity = 5; g.career61!.funds = -10
    const ids = headlineRisks(g).map(r => r.id); expect(ids).toContain('integrity'); expect(ids).toContain('funds')
  })
  it('inbox is capped', () => { expect(inboxMessages(career()).length).toBeLessThanOrEqual(6) })
})
