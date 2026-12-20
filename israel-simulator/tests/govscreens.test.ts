import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { FOREIGN_ACTORS, ensureNation } from '../src/engine/nation'
import { T24, previewCustom, domainById } from '../src/engine/cabinet24'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const asPM = (w: GameState): GameState => { const x = JSON.parse(JSON.stringify(w)) as GameState; x.government.primeMinisterId = x.career!.personId!; x.career61!.actionsLeft = 10; return x }

describe('phase 76: government screens', () => {
  it('foreign data: 18 states, 8/7/3 by region, unique ISO codes, Iran has no visit', () => {
    expect(FOREIGN_ACTORS).toHaveLength(18)
    expect(new Set(FOREIGN_ACTORS.map(a => a.iso)).size).toBe(18)
    const n = (r: string) => FOREIGN_ACTORS.filter(a => a.region === r).length
    expect([n('west'), n('me'), n('asia')]).toEqual([8, 7, 3])
    expect(FOREIGN_ACTORS.filter(a => a.noVisit).map(a => a.iso)).toEqual(['IR'])
    for (const a of FOREIGN_ACTORS) { expect(a.relation).toBeGreaterThanOrEqual(0); expect(a.relation).toBeLessThanOrEqual(100) }
  })
  it('ensureNation back-fills actors missing from an older save (no schema bump)', () => {
    const g = newDefaultGame('t', 2); const n = ensureNation(g); delete n.foreign['c-us']; delete n.foreign['c-ir']
    const again = ensureNation(g)
    expect(again.foreign['c-us'].relation).toBe(FOREIGN_ACTORS.find(a => a.id === 'c-us')!.relation); expect(again.foreign['c-ir']).toBeTruthy()
  })
  it('an official visit to a country with no relations is refused, a normal one works for the PM', () => {
    const w = asPM(begin())
    expect(() => applyAction(w, { type: 'CAB_VISIT', actorId: 'c-ir' })).toThrow()
    const r = applyAction(w, { type: 'CAB_VISIT', actorId: 'c-de' }).world
    expect(r.nation!.foreign['c-de'].relation).toBeGreaterThan(w.nation?.foreign['c-de']?.relation ?? 0)
  })
  it('visit is refused for a plain MK', () => { expect(() => applyAction(begin(), { type: 'CAB_VISIT', actorId: 'c-de' })).toThrow() })
  it('previewCustom mirrors the real decision: null when short, keyword hits give a positive score', () => {
    const d = domainById('foreign')!
    expect(previewCustom('foreign', 'קצר')).toBeNull()
    const none = previewCustom('foreign', 'משהו שאינו קשור בכלום')!; expect(none.hits).toBe(0); expect(none.score).toBe(T24.custom.noHit.score)
    const hit = previewCustom('foreign', `תוספת תקציב ל${d.kw[0]}`)!; expect(hit.hits).toBeGreaterThan(0); expect(hit.score).toBeGreaterThan(0)
  })
  it('UI thresholds exist in config', () => { expect(T24.ui.metricGood).toBeGreaterThan(T24.ui.metricMid); expect(T24.ui.countryGood).toBeGreaterThan(T24.ui.countryMid); expect(T24.ui.countryMid).toBeGreaterThan(T24.ui.countryLow) })
})
