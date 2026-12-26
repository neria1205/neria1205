import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { newGame } from '../src/engine/init'
import { partyMembers, sortMksByListPosition, listSlot, mkInitials } from '../src/engine/members'

const SPEC: Record<string, string[]> = {
  yashar: ['גדי איזנקוט', 'יורם כהן', 'אורית פרקש הכהן', 'רון ברקאי', 'מתן כהנא', 'ניר חג\'בי'],
  yeshatid: ['אמיר סטרוגו', 'מירב בן ארי', 'נאור שירי', 'מירב כהן', 'רם בן ברק'],
  rzp: ['בצלאל סמוטריץ\'', 'אורית מלכה סטרוק', 'שמחה רוטמן', 'צבי מור', 'איתמר איתם'],
}
describe('list position order', () => {
  for (const mk of [newDefaultGame, newGame]) it(`${mk.name}: 120 seats, strict slots, no duplicates`, () => {
    const g = mk('t', 5)
    expect(g.parties.reduce((a, p) => a + p.seats, 0)).toBe(120)
    for (const p of g.parties) {
      const l = sortMksByListPosition(partyMembers(g, p.id), p.id); expect(l.length).toBe(p.seats)
      const slots = l.map(listSlot); expect(slots).toEqual([...slots].sort((a, b) => a - b)); expect(new Set(slots).size).toBe(slots.length)
      expect(new Set(l.map(m => m.id)).size).toBe(l.length)
      if (mk === newDefaultGame && SPEC[p.id]) expect(l.map(m => m.fullName).slice(0, SPEC[p.id].length)).toEqual(SPEC[p.id])
    }
    if (mk !== newDefaultGame) return
    const y = sortMksByListPosition(partyMembers(g, 'yashar'), 'yashar'); expect(y.slice(-6).map(listSlot)).toEqual([22, 23, 24, 25, 26, 27])
    expect(y[5].fullName).toBe('ניר חג\'בי')
  })
  it('initials strip nicknames', () => { expect(mkInitials('יאיא (יאיר) פינק')).toBe('יפ') })
})
