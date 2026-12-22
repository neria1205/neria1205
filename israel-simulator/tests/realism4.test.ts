import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { agOpinion, agMult, fatigueTick, leakTick, respondLeak, maybeInterim, R4 } from '../src/engine/realism4'
import { Rng } from '../src/engine/rng'
import { ensureNation } from '../src/engine/nation'
import { applyAction } from '../src/engine/actions'
import { invariantViolations } from '../src/engine/sim'
import { enactLaw, freezeLaw, thawLaw } from '../src/engine/law61'
import type { Bill } from '../src/types'

describe('realism phase 4', () => {
  it('AG opinion follows the conflict score and scales the strike odds', () => {
    expect(agOpinion(10).opinion).toBe('support'); expect(agOpinion(40).opinion).toBe('reservations'); expect(agOpinion(80).opinion).toBe('opposed')
    expect(agMult(agOpinion(80)).strikeMult).toBeGreaterThan(agMult(agOpinion(10)).strikeMult)
  })
  it('an interim order freezes a rule law and thawing restores it', () => {
    const w = newDefaultGame('t', 3); const b = { id: 'b1', title: 'הצעת חוק הורדת אחוז החסימה', content: 'הורדת אחוז החסימה ל-2%', topic: 'judiciary', stance: {}, effects: [], cost: 0, history: [], x: {} } as unknown as Bill
    const before = w.settings.threshold; enactLaw(w, b); const after = w.settings.threshold
    if (after !== before) { expect(freezeLaw(w, b)).toBe(true); expect(w.settings.threshold).toBe(before); thawLaw(w, b); expect(w.settings.threshold).toBe(after) }
    expect(maybeInterim(w, b, new Rng(w), 99)).toBe(false) // no review: nothing to freeze
  })
  it('leaks fire weekly, stay bounded and the player can respond once', () => {
    const w = newDefaultGame('t', 3); const rng = new Rng(w); for (let i = 0; i < 400; i++) leakTick(w, rng)
    expect((w.leaks ?? []).length).toBeGreaterThan(0); expect((w.leaks ?? []).length).toBeLessThanOrEqual(R4.leak.max)
    expect(() => respondLeak(w, 'nope', 'deny')).toThrow()
    const l = w.leaks![0]; l.mine = false; expect(() => respondLeak(w, l.id, 'deny')).toThrow()
    expect(() => applyAction(w, { type: 'LEAK_RESPOND', id: l.id, choice: 'bad' } as never)).toThrow()
  })
  it('reserve fatigue builds while mobilized, hurts support past the warning and recovers', () => {
    const w = newDefaultGame('t', 3); const n = ensureNation(w); n.security.reserves = 100; const s0 = w.indicators.publicSupport
    for (let i = 0; i < 12; i++) fatigueTick(w, 1)
    expect(n.security.fatigue).toBeGreaterThanOrEqual(R4.fatigue.warn); expect(w.indicators.publicSupport).toBeLessThan(s0)
    expect(w.news.some(x => x.headline === R4.fatigue.newsHeadline)).toBe(true)
    n.security.reserves = 0; const f = n.security.fatigue!; for (let i = 0; i < 4; i++) fatigueTick(w, 1); expect(n.security.fatigue!).toBeLessThan(f)
    expect(invariantViolations(w)).toEqual([])
  })
  it('rally calms the coalition and decays faster under fatigue', () => {
    const a = newDefaultGame('t', 3), b = newDefaultGame('t', 3); for (const [w, fat] of [[a, 0], [b, 90]] as const) { const n = ensureNation(w); n.security.rally = 0.8; n.security.fatigue = fat; w.indicators.coalitionTension = 50; fatigueTick(w, 1) }
    expect(a.indicators.coalitionTension).toBeLessThan(50); expect(b.nation!.security.rally).toBeLessThan(a.nation!.security.rally)
  })
})
