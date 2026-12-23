import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { roleKey } from '../src/engine/decision'
import { splitFx, whenLine } from '../src/engine/delayed'
import { availableActions61, bgWhen, BACKGROUNDS } from '../src/engine/career61'
import { SCHEMA_VERSION } from '../src/engine/init'
import { validateState } from '../src/engine/validate'
import type { GameState } from '../src/types'

const start = (bg = 'law') => {
  const g = newDefaultGame('C123', 11); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: bg as never, difficulty: 'normal', partyId: p.id }).world
}
const endM = (w: GameState) => applyAction(w, { type: 'CAREER61_END_MONTH' }).world

describe('C2 delayed effects', () => {
  it('splitFx keeps the total and delays only stats (never money)', () => {
    const { now, later } = splitFx({ reputation: 2, funds: -3, integrity: 1 }, 0.5)
    expect(now.reputation! + later.reputation!).toBeCloseTo(2, 5); expect(later.funds).toBeUndefined(); expect(now.funds).toBe(-3)
  })
  it('printed line says what and when', () => {
    expect(whenLine({ reputation: 1 }, { reputation: 1 }, 3)).toBe('עכשיו: מוניטין ↑+1 · בעוד 3 חודשים: מוניטין ↑+1')
    expect(whenLine({}, {}, 0)).toBe('ללא השפעה ישירה')
  })
  it('every career action and every background action prints a "when"', () => {
    for (const bg of BACKGROUNDS) expect(bgWhen(bg)).toMatch(/עכשיו|בעוד/)
    const w = start(); for (const a of availableActions61(w)) expect(a.when.length, a.id).toBeGreaterThan(3)
  })
  it('old saves (no delayed field) load unchanged', () => {
    const w = start(); const raw = JSON.parse(JSON.stringify(w)); delete raw.career61.delayed; raw.schemaVersion = SCHEMA_VERSION
    expect(() => validateState(raw)).not.toThrow()
  })
})

describe('C1 monthly summary', () => {
  it('each end of month yields a short summary with ≤3 headlines, a poll line and next-month items', () => {
    let w = start(); for (let i = 0; i < 4; i++) { w = endM(w); const s = w.career61!.report!.summary!; expect(s).toBeTruthy(); expect(s.headlines.length).toBeGreaterThan(0); expect(s.headlines.length).toBeLessThanOrEqual(3); expect(s.poll).toMatch(/%/) }
  })
  it('summary mentions a pending decision next', () => {
    let w = start(); w = endM(w); const s = w.career61!.report!.summary!
    if (w.career61!.decision) expect(s.next.join(' ')).toContain('ממתינה לך פנייה')
  })
})

const answer = (w: GameState) => applyAction(w, { type: 'CAREER61_INBOX', choiceId: w.career61!.decision!.choices![0].id }).world
describe('C3 roles and inbox answers', () => {
  it('role detection', () => { const w = start(); expect(roleKey(w)).toBe('mk') })
  it('seats always sum to 120 and stats stay within 0..100 after delayed effects', () => {
    let w = start(); for (let i = 0; i < 12; i++) { if (w.phase !== 'simulation') break; w = endM(w); const k = w.career61!; if (k.decision?.triggerType) w = answer(w) }
    expect(w.parties.reduce((t, x) => t + x.seats, 0)).toBe(120)
    for (const key of ['reputation', 'integrity', 'recognition', 'influence', 'network'] as const) { expect(w.career![key]).toBeGreaterThanOrEqual(0); expect(w.career![key]).toBeLessThanOrEqual(100) }
  })
})
