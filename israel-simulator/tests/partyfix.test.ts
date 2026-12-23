import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { mergeParties, partyMembers, partyRoster, setPartyRole, listSlot, sortMksByListPosition } from '../src/engine/members'
import { recruitContactToParty } from '../src/engine/recruit'
import { contactsOf } from '../src/engine/contactsRoster'
import { partyAccess } from '../src/engine/access'
import { nationAct, orgFundsPerMonth } from '../src/engine/nation'
import type { GameState } from '../src/types'
import orgSrc from '../src/components/PartyOrg.tsx?raw'
import campSrc from '../src/components/Phase67.tsx?raw'
import bureauSrc from '../src/pages/PartyBureau.tsx?raw'

const start = (seed = 5): GameState => {
  const g = newDefaultGame('pf', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const candidate = (w: GameState, partyId: string) => { const ct = contactsOf(w).find(c => !c.real)!; return recruitContactToParty(w, ct.id, partyId, 60) }

describe('party fixes', () => {
  it('mergeParties moves recruited candidates to the surviving party, after its last list slot', () => {
    const w = start(); const keep = w.parties.find(p => p.id === w.career!.partyId)!
    const ab = w.parties.find(p => p.id !== keep.id && p.kind !== 'faction' && p.seats > 0)!
    const c = candidate(w, ab.id); expect(c.status).toBe('candidate')
    const before = Math.max(...w.members.filter(m => m.currentPartyId === keep.id && m.status !== 'replaced').map(listSlot))
    mergeParties(w, keep.id, ab.id)
    const m = w.members.find(x => x.id === c.id)!
    expect(m.status).toBe('candidate'); expect(m.currentPartyId).toBe(keep.id); expect(m.currentFactionId).toBe(keep.id)
    expect(listSlot(m)).toBeGreaterThan(before); expect(w.politicians.find(x => x.id === c.id)!.partyId).toBe(keep.id)
    expect(w.parties.some(p => p.id === ab.id)).toBe(false)
    expect(w.members.filter(x => x.status === 'candidate' && !w.parties.some(p => p.id === x.currentPartyId))).toHaveLength(0)
  })
  it('seated-MK lists exclude candidates, so setPartyRole is never offered one (no BAD_ROLE)', () => {
    const w = start(); const p = w.parties.find(x => x.id === w.career!.partyId)!; const c = candidate(w, p.id)
    expect(partyRoster(w, p.id).some(m => m.id === c.id)).toBe(true)
    const seated = sortMksByListPosition(partyMembers(w, p.id), p.id); expect(seated.some(m => m.id === c.id)).toBe(false)
    for (const m of seated.filter(x => x.id !== p.leaderId).slice(0, 3)) expect(() => setPartyRole(w, p.id, 'deputy', m.id)).not.toThrow()
    expect(() => setPartyRole(w, p.id, 'deputy', c.id)).toThrow()
    expect(bureauSrc).toContain('partyMembers(g, p.id)')
  })
  it('only the chair can build institutions in career mode, paid in party funds and one action', () => {
    const w = start(); w.career61!.funds = 100
    expect(partyAccess(w, w.career!.partyId!).open).toBe(false)
    expect(() => nationAct(w, 'build', 'hq')).toThrow()
    const p = w.parties.find(x => x.id === w.career!.partyId)!; p.leaderId = w.career!.personId!
    const f0 = w.career61!.funds; const a0 = w.career61!.actionsLeft; const cap0 = w.nation!.capital
    nationAct(w, 'build', 'hq')
    expect(w.nation!.org.hq).toBe(1); expect(w.career61!.funds).toBe(f0 - 25); expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(w.nation!.capital).toBe(cap0)
    expect(orgFundsPerMonth(w)).toBeGreaterThan(0)
    w.career61!.funds = 1; expect(() => nationAct(w, 'build', 'region')).toThrow()
  })
  it('UI sources: org tab and list-method toggle are gated, signed numbers are LTR-isolated', () => {
    expect(orgSrc).toContain('org-locked'); expect(orgSrc).toContain('partyAccess(g, pid)')
    expect(campSrc).toContain('camp-list-locked'); expect(campSrc).toContain('disabled={!chair ||')
    expect(orgSrc).not.toMatch(/`\+\$\{o\./)
  })
})
