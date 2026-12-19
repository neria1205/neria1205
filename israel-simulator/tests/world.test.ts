import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { advanceTurn } from '../src/engine/turn'
import { checkConsistency } from '../src/engine/coalition'
import { intervene, forceResolve, startStoryline, createCustomEvent, editStoryline, delayStoryline, cancelStoryline, deleteStoryline, activateNow, setCharacter, forceCharacterAction, cancelCharacterActions } from '../src/engine/world'
import { traitsOf, remember, grievance } from '../src/engine/memory'
import { dismissMinister, appointMinister } from '../src/engine/government'
import { clone } from '../src/utils/misc'
import { validateState } from '../src/engine/validate'
import type { GameState } from '../src/types'

const decide = (s: GameState) => { const r = advanceTurn(s, { force: true }); return r.state }
const BASE = newDefaultGame('w')
function run(turns: number, seed?: number) {
  let s = clone(BASE); if (seed) { s.seed = seed; s.rngState = seed }
  for (let i = 0; i < turns && s.phase === 'simulation'; i++) s = decide(s)
  return s
}

describe('living world', () => {
  it('is deterministic for the same state', () => { const a = run(24); const b = run(24); const strip = (x: GameState) => JSON.stringify(x.storylines.map(({ id: _i, ...r }) => r)); expect(strip(a)).toBe(strip(b)) })
  it('stays stable and consistent over 120 turns', () => {
    let s = clone(newDefaultGame('long')); let n = 0
    for (let i = 0; i < 120; i++) {
      if (s.phase !== 'simulation') break
      s = decide(s); n++
      expect(checkConsistency(s)).toEqual([]); expect(s.storylines.filter(x => x.status === 'active').length).toBeLessThanOrEqual(3)
    }
    expect(n).toBeGreaterThan(5)
  })
  it('generates storylines from conditions over time', () => {
    let total = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { total += run(36, seed).storylines.length }
    expect(total).toBeGreaterThan(0)
  })
  it('traits are deterministic and bounded', () => { const p = newDefaultGame('t').politicians[3]; const t = traitsOf(p); expect(traitsOf(p)).toEqual(t); for (const v of Object.values(t)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100) } })
  it('memory records appointments/dismissals and de-duplicates', () => {
    const s = clone(newDefaultGame('m')); const m = s.government.ministries.find(x => x.active && x.ministerId && s.government.ministries.filter(y => y.ministerId === x.ministerId).length === 1 && x.ministerId !== s.government.primeMinisterId)!; const id = m.ministerId!
    dismissMinister(s, m.id); const p = s.politicians.find(x => x.id === id)!
    expect(p.memory!.some(e => e.kind === 'dismissed')).toBe(true); expect(grievance(p)).toBeGreaterThan(0)
    appointMinister(s, m.id, id, { allowOutsideCoalition: true }); expect(p.memory![0].kind).toBe('promoted')
    remember(s, id, { kind: 'promoted', text: 'x', weight: 1 }); expect(p.memory!.filter(e => e.kind === 'promoted').length).toBe(1)
  })
  it('player can intervene and force-resolve a storyline', () => {
    const s = clone(newDefaultGame('i')); const party = s.parties.find(p => s.government.coalitionPartyIds.includes(p.id) && p.leaderId)!
    const st = startStoryline(s, 'coalition_ultimatum', { title: 't', background: 'b', trigger: 'x', involved: [party.leaderId!], partyIds: [party.id], pressure: 60 })
    intervene(s, st.id, 'concede'); expect(st.pressure).toBeLessThan(60)
    forceResolve(s, st.id, true); expect(st.status).toBe('resolved'); expect(s.government.coalitionPartyIds).not.toContain(party.id)
    expect(() => intervene(s, st.id, 'mediate')).toThrow()
  })
  it('old (v3) saves migrate with empty storylines', () => {
    const s = clone(newDefaultGame('o')) as unknown as Record<string, unknown>; s.schemaVersion = 3; delete s.storylines; delete s.bills; delete s.committees
    expect(validateState(s).storylines).toEqual([])
  })
})

describe('event control center + character autonomy', () => {
  it('creates, edits, delays, links and resolves custom events', () => {
    const s = clone(BASE)
    const next = createCustomEvent(s, { title: 'המשך', delayMonths: 6, mode: 'player' }); expect(next.status).toBe('scheduled')
    const a = createCustomEvent(s, { title: 'פתיחה', stages: ['א', 'ב', 'ג'], linkedTo: next.id, good: [{ key: 'publicSupport', delta: 5, reason: 'x' }], bad: [{ key: 'publicSupport', delta: -5, reason: 'x' }], severity: 'critical' })
    expect(a.status).toBe('active'); expect(a.stages).toEqual(['א', 'ב', 'ג']); expect(a.severity).toBe('critical')
    editStoryline(s, a.id, { title: 'פתיחה ב', pressure: 80, stage: 2 }); expect(a.title).toBe('פתיחה ב'); expect(a.stage).toBe(2)
    const sup = s.indicators.publicSupport; forceResolve(s, a.id, false); expect(s.indicators.publicSupport).toBeGreaterThanOrEqual(sup)
    expect(next.status).toBe('active')   // linked follow-up starts when the first one ends
  })
  it('scheduled events activate when their date comes; player-mode events never move alone', () => {
    let s = clone(BASE); const e = createCustomEvent(s, { title: 'מתוזמן', delayMonths: 2 }); const p = createCustomEvent(s, { title: 'ידני', mode: 'player' }); const pr = p.pressure
    for (let i = 0; i < 4 && s.phase === 'simulation'; i++) s = advanceTurn(s, { force: true }).state
    expect(s.storylines.find(x => x.id === e.id)!.status).not.toBe('scheduled'); expect(s.storylines.find(x => x.id === p.id)!.pressure).toBe(pr)
  })
  it('delay / cancel / delete', () => {
    const s = clone(BASE); const a = createCustomEvent(s, { title: 'א' }); delayStoryline(s, a.id, 3); expect(a.status).toBe('scheduled'); activateNow(s, a.id); cancelStoryline(s, a.id); expect(a.status).toBe('cancelled')
    deleteStoryline(s, a.id); expect(s.storylines.find(x => x.id === a.id)).toBeUndefined(); expect(() => createCustomEvent(s, { title: ' ' })).toThrow()
  })
  it('player-controlled or restricted characters do not start storylines on their own', () => {
    let s = clone(BASE); for (const p of s.politicians) setCharacter(s, p.id, { autonomy: 'player' })
    for (let i = 0; i < 40 && s.phase === 'simulation'; i++) s = advanceTurn(s, { force: true }).state
    expect(s.storylines.filter(x => x.kind === 'leadership_challenge' || x.kind === 'power_base' || x.kind === 'minister_dissent' || x.kind === 'coalition_ultimatum').length).toBe(0)
  })
  it('forced action works in any mode, and cancelling a character\'s actions stops them', () => {
    const s = clone(BASE); const m = s.government.ministries.find(x => x.active && x.ministerId && x.ministerId !== s.government.primeMinisterId)!.ministerId!
    setCharacter(s, m, { autonomy: 'player' }); const st = forceCharacterAction(s, m, 'dissent'); expect(st.kind).toBe('minister_dissent'); expect(st.status).toBe('active')
    expect(cancelCharacterActions(s, m)).toBe(1); expect(st.status).toBe('cancelled')
  })
  it('minister dissent can end in resignation', () => {
    const s = clone(BASE); const mi = s.government.ministries.find(x => x.active && x.ministerId && x.ministerId !== s.government.primeMinisterId)!
    const st = forceCharacterAction(s, mi.ministerId!, 'dissent'); forceResolve(s, st.id, true); expect(mi.ministerId).toBeNull()
  })
  it('attribute overrides are honoured by traits', () => { const s = clone(BASE); const p = s.politicians[5]; setCharacter(s, p.id, { traits: { ambition: 99 } }); expect(traitsOf(p).ambition).toBe(99) })
})

