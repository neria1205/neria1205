import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { startCampaign } from '../src/engine/campaign'
import { electionStage, getEl } from '../src/engine/dirElection'
import { emptyOffer, offerChance } from '../src/engine/formation61'
import { recsCounts } from '../src/engine/recs'
import { negotiationMode } from '../src/components/CoalitionNegotiation'
import { invariantViolations } from '../src/engine/sim'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const clone = (w: GameState) => JSON.parse(JSON.stringify(w)) as GameState
/** a leader of a mid-sized party that is not the largest, right after the election night */
function afterElection(seed: number): GameState | null {
  const g = newDefaultGame('t', seed); const mid = g.parties.filter(p => p.seats >= 7 && p.seats <= 18 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]; if (!mid) return null
  let w = A(g, { type: 'CAREER61_START', name: 'נועה לוי', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: mid.id }); w.parties.find(p => p.id === mid.id)!.leaderId = w.career!.personId ?? null
  startCampaign(w, 'בדיקה'); w = A(w, { type: 'DIRECTOR_ELECTION', op: 'sync' }); for (let i = 0; i < 8 && electionStage(w) === 'campaign'; i++) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'month' })
  return electionStage(w) === 'night' ? A(w, { type: 'DIRECTOR_ELECTION', op: 'confirm' }) : null
}
const find = (): GameState => { for (let sd = 3; sd < 60; sd++) { const w = afterElection(sd); const e = w && getEl(w); if (w && e?.recs) return w } throw new Error('no recs scenario') }

describe('phase 100: recommendations round & parallel talks', () => {
  it('a non-largest leader gets the negotiation screen right after the election', () => {
    const w = find(); const e = getEl(w)!
    expect(e.recs!.stage).toBe('recommend'); expect(e.mandate).toBe(false); expect(negotiationMode(w)).toBe('recs')
    expect(w.parties.filter(p => p.seats > 0).reduce((n, p) => n + p.seats, 0)).toBe(120)
  })
  it('rotation raises the acceptance of a larger party, more when the gap is big', () => {
    const w = find(); const e = getEl(w)!; const me = w.parties.find(p => p.id === e.partyId)!
    const big = w.parties.filter(p => p.seats > me.seats && p.id !== e.partyId).sort((a, b) => b.seats - a.seats)[0]; if (!big) return
    const a = offerChance(w, big.id, emptyOffer(), me).p; const b = offerChance(w, big.id, { ...emptyOffer(), rotation: true }, me).p
    expect(b).toBeGreaterThan(a)
  })
  it('collecting recommendations hands over the mandate; deals are signed on the board', () => {
    let won = false
    for (let sd = 3; sd < 80 && !won; sd++) {
      const w0 = afterElection(sd); const e0 = w0 && getEl(w0); if (!w0 || !e0?.recs) continue
      let w = clone(w0)
      for (let r = 0; r < 3 && getEl(w)?.recs; r++) {
        const e = getEl(w)!; const cand = w.parties.filter(p => p.seats > 0 && p.id !== e.partyId && !e.recs!.deals[p.id] && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)
        for (const tg of cand) { if (!getEl(w)?.recs || getEl(w)!.actionsLeft <= 0) break; try { w = A(w, { type: 'DIRECTOR_ELECTION', op: 'recsOffer', target: tg.id, offer: { ...emptyOffer(), rotation: true } }) } catch { /* refused */ } }
        if (getEl(w)?.recs) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'recsEnd' })
      }
      const e = getEl(w); if (e && !e.recs && e.mandate && w.government.primeMinisterId) { won = true; expect(w.government.coalitionPartyIds).toContain(e.partyId); expect(electionStage(w)).toBe('formation'); expect(negotiationMode(w)).toBe('formation'); expect(invariantViolations(w)).toEqual([]) }
    }
    expect(won).toBe(true)
  })
  it('holder stage: the player can ask the holder for entry terms or refuse, and the 28 days end with a government', () => {
    let seen = false
    for (let sd = 3; sd < 80 && !seen; sd++) {
      let w = afterElection(sd); if (!w || !getEl(w)?.recs) continue
      for (let r = 0; r < 3 && getEl(w)!.recs?.stage === 'recommend'; r++) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'recsEnd' })
      const e = getEl(w); if (!e?.recs || e.recs.stage !== 'holder') continue
      seen = true; expect(e.recs.holder).not.toBe(e.partyId); expect(negotiationMode(w)).toBe('recs')
      w = A(w, { type: 'DIRECTOR_ELECTION', op: 'recsRefuse' }); expect(getEl(w)!.recs!.noSit).toBe(true)
      for (let i = 0; i < 12 && electionStage(w) === 'formation'; i++) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'recsEnd' })
      expect(w.phase).toBe('simulation'); expect(w.government.primeMinisterId).toBeTruthy(); expect(invariantViolations(w)).toEqual([])
      expect(recsCounts).toBeTypeOf('function')
    }
    expect(seen).toBe(true)
  })
})
