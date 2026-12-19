import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { advanceTurn } from '../src/engine/turn'
import { OpSchema } from '../src/engine/architect'
import { worldRules } from '../src/engine/rules'
import { checkConsistency } from '../src/engine/coalition'
import type { GameState } from '../src/types'

const enter = (seed = 3) => applyAction(newDefaultGame('t', seed), { type: 'ARCHITECT_ENTER' }).world
const op = (w: GameState, o: Record<string, unknown>) => applyAction(w, { type: 'ARCHITECT_OP', operation: o }).world

describe('architect session', () => {
  it('requires architect mode, pauses the simulation, and resumes on exit', () => {
    const w0 = newDefaultGame('t', 3)
    expect(() => op(w0, { op: 'setIndicator', key: 'publicTrust', value: 50 })).toThrow()
    const w = enter(); expect(w.settings.paused).toBe(true)
    expect(() => advanceTurn(w)).toThrow()
    const left = applyAction(w, { type: 'ARCHITECT_EXIT', resume: true }).world
    expect(left.settings.paused).toBe(false); expect(left.architect!.active).toBe(false)
    expect(applyAction(w, { type: 'ARCHITECT_EXIT', resume: false }).world.settings.paused).toBe(true)
  })
  it('validates operations and never mutates the input', () => {
    const w = enter(); const before = JSON.stringify(w)
    expect(() => op(w, { op: 'setIndicator', key: 'publicTrust', value: 500 })).toThrow()
    expect(() => op(w, { op: 'nope' })).toThrow()
    expect(JSON.stringify(w)).toBe(before)
  })
  it('direct control: override seats, tagged architect in the log, 120 seats stay valid', () => {
    const w = enter(); const p = w.parties.filter(x => x.seats > 0)[0]
    const w2 = op(w, { op: 'setPartySeats', partyId: p.id, n: 40 })
    expect(w2.parties.find(x => x.id === p.id)!.seats).toBe(40)
    expect(w2.parties.reduce((t, x) => t + x.seats, 0)).toBe(120)
    expect(w2.log.some(l => l.source === 'architect' && l.kind !== 'enter')).toBe(true)
    expect(checkConsistency(w2)).toEqual([])
    expect(w2.architect!.overrides).toBeGreaterThan(0)
  })
  it('consequence setting: CONSEQUENTIAL reacts to unexplained changes, FREE does not', () => {
    const base = enter(); const run = (mode: string) => { let w = op(base, { op: 'setConsequence', mode }); const t0 = w.indicators.publicTrust; w = op(w, { op: 'setEconomy', key: 'inflation', value: 9 }); return w.indicators.publicTrust - t0 }
    expect(run('FREE')).toBe(0); expect(run('CONSEQUENTIAL')).toBeLessThan(0)
  })
  it('world rules are editable and used by the engine', () => {
    const w = op(enter(), { op: 'setRule', key: 'termYears', value: 2 })
    expect(worldRules(w).termYears).toBe(2)
    const t = op(w, { op: 'setRule', key: 'threshold', value: 5 }); expect(t.settings.threshold).toBe(5)
    const l = op(w, { op: 'addBasicLaw', text: 'חוק יסוד: בדיוני' }); expect(worldRules(l).basicLaws).toHaveLength(1)
  })
  it('characters: create, edit, move, relationship, autonomy, remove', () => {
    let w = enter(); const [a, b] = w.parties.filter(x => x.seats > 3)
    w = op(w, { op: 'createCharacter', name: 'דמות בדיונית', partyId: a.id }); const c = w.politicians.find(p => p.name === 'דמות בדיונית')!
    w = op(w, { op: 'editCharacter', personId: c.id, patch: { loyalty: 11, ambitions: 'ראשות הממשלה' } }); expect(w.politicians.find(p => p.id === c.id)!.loyalty).toBe(11)
    w = op(w, { op: 'moveCharacter', personId: c.id, partyId: b.id }); expect(w.politicians.find(p => p.id === c.id)!.partyId).toBe(b.id)
    const other = w.politicians.find(p => p.id !== c.id)!
    w = op(w, { op: 'setRelationship', a: c.id, b: other.id, value: -60 }); expect(w.politicians.find(p => p.id === c.id)!.relationships[other.id]).toBe(-60)
    w = op(w, { op: 'setAutonomy', personId: c.id, autonomy: 'player' }); expect(w.politicians.find(p => p.id === c.id)!.autonomy).toBe('player')
    w = op(w, { op: 'removeCharacter', personId: c.id }); expect(w.politicians.some(p => p.id === c.id)).toBe(false)
  })
  it('government and ministries: PM, minister, create/rename/merge/abolish', () => {
    let w = enter(); const pol = w.politicians.find(p => w.members.some(m => m.id === p.id && m.status === 'active'))!
    w = op(w, { op: 'appointPm', personId: pol.id }); expect(w.government.primeMinisterId).toBe(pol.id)
    w = op(w, { op: 'createMinistry', name: 'משרד בדיוני' }); const mi = w.government.ministries.find(m => m.name === 'משרד בדיוני')!
    w = op(w, { op: 'renameMinistry', ministryId: mi.id, name: 'משרד חדש' }); expect(w.government.ministries.find(m => m.id === mi.id)!.name).toBe('משרד חדש')
    w = op(w, { op: 'appointMinister', ministryId: mi.id, personId: pol.id }); expect(w.government.ministries.find(m => m.id === mi.id)!.ministerId).toBe(pol.id)
    w = op(w, { op: 'abolishMinistry', ministryId: mi.id }); expect(w.government.ministries.find(m => m.id === mi.id)?.active ?? false).toBe(false)
  })
})

describe('injection without control', () => {
  it('has no way to force an outcome (schema)', () => {
    for (const o of ['injectBill', 'injectEvent', 'injectCharacter', 'injectStoryline']) {
      const shape = (OpSchema.options.find(x => x.shape.op.value === o)!.shape) as Record<string, unknown>
      expect(Object.keys(shape).some(k => /outcome|result|pass|force|resolve/i.test(k))).toBe(false)
    }
  })
  it('an injected bill is decided by the Knesset – and differently in different worlds', () => {
    const outcomes = new Set<string>()
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      let w = op(enter(seed), { op: 'injectBill', topic: 'judiciary', stage: 'final' })
      const id = w.bills[w.bills.length - 1].id
      w = applyAction(w, { type: 'ARCHITECT_EXIT', resume: true }).world
      for (let i = 0; i < 12; i++) { w = applyAction(w, { type: 'ADVANCE_WEEK' }).world; const b = w.bills.find(x => x.id === id); if (b && (b.stage === 'passed' || b.stage === 'failed')) break; if (w.phase !== 'simulation') break }
      outcomes.add(w.bills.find(x => x.id === id)?.stage ?? 'trimmed')
    }
    expect(outcomes.size).toBeGreaterThan(1)
  }, 120000)
  it('an injected event escalates and resolves on its own; a character acts on traits; a storyline chains', () => {
    let w = op(enter(4), { op: 'injectEvent', kind: 'economic_crisis', intensity: 2, durationMonths: 6 })
    const st = w.storylines[w.storylines.length - 1]; expect(st.mode).toBe('auto'); expect(st.status).toBe('active')
    w = op(w, { op: 'injectCharacter', name: 'מורד בדיוני', partyId: w.parties.filter(p => p.seats > 5)[0].id, drive: 'rebel' })
    expect(w.parties.reduce((t, p) => t + p.seats, 0)).toBe(120)
    w = op(w, { op: 'injectStoryline', chain: ['scandal', 'protest', 'war'], intensity: 1, spacingMonths: 2 })
    expect(w.storylines.filter(s => s.linkedTo).length).toBe(2)
    w = applyAction(w, { type: 'ARCHITECT_EXIT', resume: true }).world
    for (let i = 0; i < 40 && w.phase === 'simulation'; i++) w = applyAction(w, { type: 'ADVANCE_WEEK' }).world
    expect(w.storylines.find(s => s.id === st.id)!.status === 'resolved' || w.storylines.find(s => s.id === st.id)!.stage > 0).toBe(true)
    expect(checkConsistency(w)).toEqual([])
  }, 120000)
})
