import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { advisorSlots, ensureNation, FIELD_OF, ncfg } from '../src/engine/nation'

const mk = () => { const g = newDefaultGame('יועצים', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'media', difficulty: 'normal', partyId: p.id }).world }
describe('phase 64-B: advisors by field and slots', () => {
  it('every role belongs to exactly one of politics / media / strategy', () => {
    const roles = ['media', 'strategist', 'chief', 'campaign', 'parliament', 'legal', 'economic'] as const
    for (const r of roles) expect(['politics', 'media', 'strategy']).toContain(FIELD_OF[r])
    expect(Object.keys(ncfg.advisor.fields).sort()).toEqual(['media', 'politics', 'strategy'])
  })
  it('MK has 3 slots; minister has 5', () => {
    const w = mk(); w.career!.tier = 2; expect(advisorSlots(w)).toBe(3)
    const m = w.government.ministries[0]; m.ministerId = w.career!.personId ?? null; expect(advisorSlots(w)).toBe(5)
  })
  it('hire respects the slots and one advisor per role; fire frees a slot', () => {
    let w = mk(); w.career!.tier = 2; ensureNation(w).capital = 50
    const N = () => ensureNation(w); const cands = () => N().advisors.filter(a => a.status === 'candidate'); const act = (a: string, t: string) => { w = applyAction(w, { type: 'NATION_ACT', act: a, target: t } as never).world }
    const ids: string[] = []
    for (const r of ['media', 'strategist', 'chief']) { const a = cands().find(x => x.role === r)!; act('hire', a.id); ids.push(a.id) }
    expect(N().advisors.filter(a => a.status === 'active').length).toBe(3)
    const a4 = cands().find(x => x.role === 'parliament')!
    expect(() => act('hire', a4.id)).toThrow()
    act('fire', ids[0]); act('hire', a4.id)
    expect(N().advisors.filter(a => a.status === 'active').length).toBe(3)
  })
})
