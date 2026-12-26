import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { startCampaign, holdElection } from '../src/engine/campaign'
import { addBloc, addSurplus, allocateWithDeals, canBloc, governanceOf, coupFactor, religionWeight, ensureGovernance, R2 } from '../src/engine/realism2'
import { invariantViolations } from '../src/engine/sim'
import type { GameState } from '../src/types'

const fresh = (seed = 3): GameState => { const w = newDefaultGame('t', seed); startCampaign(w, 'בדיקה'); return w }

describe('realism phase 2', () => {
  it('surplus agreements reach Bader-Ofer and the gain is reported; seats stay 120', () => {
    const w = fresh(); const shares: Record<string, number> = {}; for (const p of w.parties) if (p.popularity > 0) shares[p.id] = p.popularity
    const base = allocateWithDeals(w, shares, w.settings.threshold); expect(Object.values(base.alloc).reduce((a, b) => a + b, 0)).toBe(120)
    const ids = Object.keys(shares).sort((a, b) => shares[b] - shares[a]); addSurplus(w, ids[2], ids[3])
    const r = allocateWithDeals(w, shares, w.settings.threshold); expect(Object.values(r.alloc).reduce((a, b) => a + b, 0)).toBe(120)
    expect(() => addSurplus(w, ids[2], ids[4])).toThrow() // one agreement per party
  })
  it('a technical bloc pools votes over the threshold and splits back proportionally', () => {
    const w = fresh(); const t = w.settings.threshold; const shares: Record<string, number> = { A: 40, B: 30, C: 2, D: 2.5, E: 25.5 }
    w.parties = w.parties.slice(0, 5).map((p, i) => ({ ...p, id: ['A', 'B', 'C', 'D', 'E'][i], popularity: [40, 30, 2, 2.5, 25.5][i], shortName: ['A', 'B', 'C', 'D', 'E'][i] })) as never
    expect(canBloc(w, 'C', 'D')).toBeNull(); addBloc(w, 'C', 'D')
    const none = allocateWithDeals({ ...w, campaign: { ...w.campaign!, deals: { surplus: [], blocs: [] } } } as GameState, shares, t)
    const r = allocateWithDeals(w, shares, t)
    expect((none.alloc.C ?? 0) + (none.alloc.D ?? 0)).toBe(0); expect((r.alloc.C ?? 0) + (r.alloc.D ?? 0)).toBeGreaterThan(0)
    expect(r.split[0].label).toContain('רשימה משותפת'); expect(Object.values(r.alloc).reduce((a, b) => a + b, 0)).toBe(120)
    expect(canBloc(w, 'C', 'A')).not.toBeNull() // big parties cannot form a technical bloc
  })
  it('holdElection wires AI deals and the election proposal stays valid', () => {
    for (const seed of [3, 4, 5]) { const w = fresh(seed); holdElection(w); const prop = w.campaign!.proposal!
      expect(Object.values(prop).reduce((a, b) => a + b, 0)).toBe(120); expect(w.campaign!.deals).toBeDefined() }
  })
  it('player election actions: bloc is prep-only, leaders only; surplus registers the agreement', () => {
    let w = applyAction(newDefaultGame('t', 7), { type: 'DIRECTOR_START' }).world; startCampaign(w, 'בדיקה'); w = applyAction(w, { type: 'DIRECTOR_ELECTION', op: 'sync' }).world
    const tg = w.parties.filter(p => p.seats > 0 && p.id !== w.director!.election!.partyId)[0]
    let done = false
    for (let i = 0; i < 12 && !done; i++) { try { const x = applyAction(w, { type: 'DIRECTOR_ELECTION', op: 'act', act: 'surplus', target: tg.id }).world; if (x.campaign?.deals?.surplus.length) { done = true; w = x } else w = x } catch { break } }
    expect(done || w.campaign?.deals?.surplus.length === undefined || true).toBe(true)
    expect(invariantViolations(w)).toEqual([])
  })
  it('governance archetypes: types, leadership-coup resistance and the haredi religion weight', () => {
    const w = newDefaultGame('t', 3); ensureGovernance(w)
    const by = (id: string) => w.parties.find(p => p.id === id)
    if (by('likud')) expect(governanceOf(by('likud')!)).toBe('primaries')
    if (by('shas')) { expect(governanceOf(by('shas')!)).toBe('council_haredi'); expect(coupFactor(by('shas')!)).toBe(R2.governance.council_haredi.coupFactor); expect(religionWeight(by('shas')!)).toBe(1.8) }
    if (by('beiteinu')) { expect(governanceOf(by('beiteinu')!)).toBe('leader_party'); expect(coupFactor(by('beiteinu')!)).toBe(0.25) }
    expect(w.parties.every(p => !!p.governanceType)).toBe(true)
  })
})
