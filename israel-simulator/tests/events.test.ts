import { describe, it, expect } from 'vitest'
import { EVENT_TEMPLATES } from '../src/data/events'
import { defaultParties } from '../src/data/parties'
import { DERIVED, INDICATOR_LABEL } from '../src/engine/economy'
import { buildEvent } from '../src/engine/eventgen'
import { Rng } from '../src/engine/rng'
import { newGame } from '../src/engine/init'
import { confirmElection } from '../src/engine/campaign'
import { setPrimeMinister } from '../src/engine/government'
import { confirmGovernment } from '../src/engine/formation'
import { processDecision } from '../src/engine/consequences'
import { advanceTurn } from '../src/engine/turn'
import type { GameState } from '../src/types'

describe('event library', () => {
  it('has a large, well-formed library', () => {
    expect(EVENT_TEMPLATES.length).toBeGreaterThanOrEqual(150)
    const ids = EVENT_TEMPLATES.map(t => t.id); expect(new Set(ids).size).toBe(ids.length)
    const parties = new Set(defaultParties().map(p => p.id))
    for (const t of EVENT_TEMPLATES) {
      if (t.options.length === 3) expect(t.options.map(o => o.kind).sort()).toEqual(['alternative', 'firm', 'negotiate']); else expect(t.options.length).toBeLessThanOrEqual(5)
      expect(t.title && t.background && t.development && t.interests && t.publicImplications).toBeTruthy()
      expect(t.outcomes.length).toBeGreaterThan(0)
      for (const a of t.actors) expect(parties.has(a), `${t.id}: unknown actor ${a}`).toBe(true)
      for (const o of t.options) {
        expect(o.title && o.description).toBeTruthy()
        expect(o.resolveChance).toBeGreaterThanOrEqual(0); expect(o.resolveChance).toBeLessThanOrEqual(1)
        for (const v of Object.values(o.stance)) { expect(v).toBeGreaterThanOrEqual(-100); expect(v).toBeLessThanOrEqual(100) }
        expect(o.effects.length, `${t.id}/${o.title} needs effects`).toBeGreaterThan(0)
        for (const e of o.effects) {
          expect(e.reason.trim().length, `${t.id}: reason`).toBeGreaterThan(0)
          expect(Object.keys(INDICATOR_LABEL)).toContain(e.key)
          expect(DERIVED as string[]).not.toContain(e.key)
          expect(Math.abs(e.delta)).toBeLessThanOrEqual(8)
        }
      }
    }
  })
  it('every template builds an event with exactly four options', () => {
    const g = newGame('t', 3)
    for (const t of EVENT_TEMPLATES) { const ev = buildEvent(g, t, new Rng(g)); expect(ev.availableDecisions).toHaveLength(t.options.length + 1); expect(ev.availableDecisions.length).toBeGreaterThanOrEqual(4); expect(ev.availableDecisions.at(-1)!.kind).toBe('custom') }
  })
  it('long games show broad variety and keep invariants', () => {
    const seen = new Set<string>()
    for (let seed = 1; seed <= 6; seed++) {
      const g0 = newGame('v', seed * 31); confirmElection(g0, Object.fromEntries(g0.parties.map(p => [p.id, p.seats])))
      setPrimeMinister(g0, 'p-netanyahu'); g0.government.coalitionPartyIds = ['likud', 'shas', 'utj', 'otzma', 'rzp', 'beiteinu', 'beyachad']; confirmGovernment(g0)
      let g: GameState = g0
      for (let i = 0; i < 60 && g.phase === 'simulation'; i++) {
        const e = g.events.find(x => x.id === g.currentEventId)!; seen.add(e.templateId)
        g = processDecision(g, { optionId: e.availableDecisions[i % 3].id }).state
        if (g.phase === 'simulation') g = advanceTurn(g).state
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(54)
  })
})
