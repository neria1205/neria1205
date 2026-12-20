import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { partyMembers, sortMksByListPosition, mkInitials } from '../src/engine/members'

describe('phase 78: MK list order', () => {
  it('every party sorts by original list slot, own list first, nothing added or dropped', () => {
    const g = newDefaultGame('t', 3)
    for (const p of g.parties) {
      const raw = partyMembers(g, p.id); const s = sortMksByListPosition(raw, p.id)
      expect(s).toHaveLength(raw.length); expect(new Set(s.map(m => m.id)).size).toBe(raw.length)
      const own = s.filter(m => m.originalElectoralList === p.id); const rest = s.slice(own.length)
      expect(rest.every(m => m.originalElectoralList !== p.id)).toBe(true)
      for (const grp of [own, rest]) for (let i = 1; i < grp.length; i++) expect(grp[i].originalListPosition).toBeGreaterThanOrEqual(grp[i - 1].originalListPosition)
    }
    const likud = sortMksByListPosition(partyMembers(g, 'likud'), 'likud'); expect(likud[0].fullName).toBe('בנימין נתניהו'); expect(likud[26].fullName).toBe('ארז תדמור')
  })
  it('initials drop nicknames and punctuation', () => { expect(mkInitials('יאיא (יאיר) פינק')).toBe('יפ'); expect(mkInitials('מנסור עבאס')).toBe('מע') })
})
