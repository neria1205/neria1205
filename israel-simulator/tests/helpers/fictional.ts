import type { GameState } from '../../src/types'
import { rosterOf, type Contact } from '../../src/engine/contactsRoster'

/** The authored roster no longer holds invented contacts (25.12.2026). Tests that exercise the legacy trust-gated recruit flow
 *  or fictional-only rules inject a clearly fictional contact into the live roster (the same place fictional mayor/journalist successors live). */
export function addFictional(w: GameState, cat = 'business', lean = 50): Contact {
  const r = rosterOf(w); const n = r.added.length + 1
  const c: Contact = { id: `x-test-${n}`, name: `דמות בדיונית לבדיקה ${n}`, role: 'תפקיד בדיוני', cat, sector: 'בדיון', lean, want: 'סביבה יציבה', persuade: 'תוכנית כתובה', real: false, isRealPerson: false, status: 'active' }
  r.added.push(c); return c
}
