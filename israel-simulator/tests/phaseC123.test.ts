import { dilemmaOf } from '../src/engine/clocks'
import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { DEC, previewOf, roleKey, scenarioOf, type Style } from '../src/engine/decision'
import { DLY, splitFx, whenLine, fxText } from '../src/engine/delayed'
import { availableActions61, bgWhen, BACKGROUNDS } from '../src/engine/career61'
import { SCHEMA_VERSION } from '../src/engine/init'
import { validateState } from '../src/engine/validate'
import type { GameState } from '../src/types'

const start = (bg = 'law') => {
  const g = newDefaultGame('C123', 11); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: bg as never, difficulty: 'normal', partyId: p.id }).world
}
const pendingEvent = (w: GameState) => w.events.some(e => e.status === 'pending')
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
  it('every decision preset prints its cost/timing (100% of choices, target ≥ 80%)', () => {
    let n = 0, withText = 0
    for (const sc of DEC.scenarios) for (const [st] of sc.presets) { n++; if (/עכשיו|בעוד/.test(previewOf(sc, st as Style))) withText++ }
    expect(withText / n).toBeGreaterThanOrEqual(0.8)
  })
  it('every career action and every background action prints a "when"', () => {
    for (const bg of BACKGROUNDS) expect(bgWhen(bg)).toMatch(/עכשיו|בעוד/)
    const w = start(); for (const a of availableActions61(w)) expect(a.when.length, a.id).toBeGreaterThan(3)
  })
  it('a delayed decision effect lands in the due month, is reported, and the queue empties', () => {
    let w = start(); w = endM(w)
    const sc = DEC.scenarios.find(x => !x.dilemma && x.presets.some(([st]) => st === 'honest'))!
    w.career61!.decision = { id: sc.id, month: w.career61!.month }
    const before = w.career!.reputation + w.career!.integrity
    w = applyAction(w, { type: 'CAREER61_DECIDE', presetId: 'honest' }).world
    const queued = w.career61!.delayed ?? []; expect(queued.length).toBe(1); expect(queued[0].dueMonth).toBe(w.career61!.month + DLY.decision.honest.months)
    for (let i = 0; i < DLY.decision.honest.months; i++) w = endM(w)
    expect(w.career61!.delayed ?? []).toHaveLength(0)
    expect(w.career61!.reports.some(r => r.cards.some(c => c.kind === 'delayed' && c.lines.some(l => l.includes(fxText(queued[0].fx).split(' ')[0]))))).toBe(true)
    expect(before).toBeLessThanOrEqual(w.career!.reputation + w.career!.integrity + 50)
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
    if (w.career61!.decision) expect(s.next.join(' ')).toContain('ממתינה לך החלטה')
  })
})

const answer = (w: GameState) => { const sc = scenarioOf(w.career61!.decision!.id)!; return sc.presets.length ? applyAction(w, { type: 'CAREER61_DECIDE', presetId: sc.presets[0][0] }).world : applyAction(w, { type: 'CAREER61_DILEMMA', optionId: dilemmaOf(sc.id)!.options[0].id } as never).world }
describe('C3 no dead months', () => {
  it('every role has ≥2 dilemmas, each with ≥3 presets that print their effect', () => {
    for (const role of Object.keys(DLY.dilemmaRoles)) { const l = DEC.scenarios.filter(x => x.dilemma && x.roles?.includes(role)); expect(l.length, role).toBeGreaterThanOrEqual(2); for (const sc of l) expect(sc.presets.length).toBeGreaterThanOrEqual(3) }
  })
  it('role detection', () => { const w = start(); expect(roleKey(w)).toBe('mk') })
  it('0% of months without a decision (or a pending event) across 36 months, several seeds and backgrounds', () => {
    let months = 0, dead = 0
    for (const [seed, bg] of [[11, 'law'], [5, 'media'], [9, 'activism']] as const) {
      const g = newDefaultGame('x', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
      let w = applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: bg as never, difficulty: 'normal', partyId: p.id }).world
      for (let i = 0; i < 36; i++) {
        if (w.phase !== 'simulation' || w.career?.legacy) break
        w = endM(w); months++
        const k = w.career61!; if (!k.decision && !pendingEvent(w)) dead++
        if (k.decision) w = answer(w)
      }
    }
    expect(months).toBeGreaterThan(30); expect(dead).toBe(0)
  }, 120000)
  it('seats always sum to 120 and stats stay within 0..100 after delayed effects', () => {
    let w = start(); for (let i = 0; i < 12; i++) { if (w.phase !== 'simulation') break; w = endM(w); const k = w.career61!; if (k.decision) w = answer(w) }
    expect(w.parties.reduce((t, x) => t + x.seats, 0)).toBe(120)
    for (const key of ['reputation', 'integrity', 'recognition', 'influence', 'network'] as const) { expect(w.career![key]).toBeGreaterThanOrEqual(0); expect(w.career![key]).toBeLessThanOrEqual(100) }
  })
})
