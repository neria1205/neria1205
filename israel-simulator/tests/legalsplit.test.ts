import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { splitState, LS } from '../src/engine/legalSplit'
import { partyMembers } from '../src/engine/members'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
  w.career61!.actionsLeft = 5; return w
}
describe('phase 77: legal split (Knesset Law s.59(1))', () => {
  it('required = max(2, ceil(seats/3))', () => {
    const w = begin(); const s = splitState(w); expect(s.required).toBe(Math.max(LS.minMks, Math.ceil(s.seats / LS.fractionDen)))
    expect(s.required).toBeGreaterThanOrEqual(2)
  })
  it('a lone MK is below the threshold and the action is refused', () => {
    const w = begin(); for (const m of partyMembers(w, w.career!.partyId!)) if (m.id !== w.career!.personId) w.career61!.trust[m.id] = 0; const s = splitState(w); expect(s.met).toBe(false); expect(s.missing).toBe(Math.max(0, s.required - s.aligned))
    expect(() => applyAction(w, { type: 'CAREER61_LEGAL_SPLIT', name: 'המחנה החדש' })).toThrow()
  })
  it('rejects short names and splits once the third is aligned', () => {
    const w = begin(); const s = splitState(w); const mine = partyMembers(w, s.partyId!)
    for (const m of mine) if (m.id !== w.career!.personId) w.career61!.trust[m.id] = 0
    for (const m of mine.filter(m => m.id !== w.career!.personId).slice(0, s.required - 1)) w.career61!.trust[m.id] = 100
    expect(() => applyAction(w, { type: 'CAREER61_LEGAL_SPLIT', name: 'x' })).toThrow()
    const st = splitState(w); expect(st.met).toBe(true)
    const before = w.career61!.actionsLeft; const r = applyAction(w, { type: 'CAREER61_LEGAL_SPLIT', name: 'המחנה החדש' }).world
    expect(r.career61!.actionsLeft).toBe(before - 1)
    const np = r.parties.find(p => p.hebrewName === 'המחנה החדש')!; expect(np).toBeTruthy(); expect(r.career!.partyId).toBe(np.id)
    expect(r.parties.reduce((a, p) => a + p.seats, 0)).toBe(w.parties.reduce((a, p) => a + p.seats, 0))
  })
})
