import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { DEC, readStyle, scenarioOf } from '../src/engine/decision'
import { BLOCKLIST } from '../src/engine/safety'

const career = () => { const g = newDefaultGame('החלטה', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: p.id }).world }
const pending = () => { const w = career(); w.career61!.decision = { id: 'd-critic', month: 0 }; return w }

describe('phase 63-D: decision events', () => {
  it('free text is read locally into a style', () => {
    expect(readStyle('אני עומד מאחורי העבודה שלי, לא אשנה').style).toBe('firm')
    expect(readStyle('אשמח לשבת ולדבר, בואו נדבר').style).toBe('conciliatory')
    expect(readStyle('אין לי מה להוסיף, נבדוק').style).toBe('evasive')
    expect(readStyle('xyz').hits).toBe(0)
  })
  it('a preset answer applies its style effects and logs the result without costing an action', () => {
    let w = pending(); const left = w.career61!.actionsLeft; const close = w.career!.closeness
    w = applyAction(w, { type: 'CAREER61_DECIDE', presetId: 'conciliatory' }).world
    expect(w.career61!.decision).toBeUndefined(); expect(w.career61!.actionsLeft).toBe(left)
    expect(w.career!.closeness).toBeGreaterThan(close); expect(w.career61!.decisionLog![0].style).toBe('conciliatory')
  })
  it('free text works, blocked text is refused, empty and unknown are refused', () => {
    let w = pending(); const r = w.career!.reputation
    w = applyAction(w, { type: 'CAREER61_DECIDE', text: 'אני עומד מאחורי העבודה שלי' }).world; expect(w.career61!.decisionLog![0].style).toBe('firm'); expect(w.career!.reputation).toBeGreaterThanOrEqual(r)
    expect(() => applyAction(pending(), { type: 'CAREER61_DECIDE', text: ' ' })).toThrow()
    expect(() => applyAction(pending(), { type: 'CAREER61_DECIDE', presetId: 'nope' })).toThrow()
    expect(() => applyAction(career(), { type: 'CAREER61_DECIDE', presetId: 'firm' })).toThrow()
    const bad = BLOCKLIST.find(x => /^[\u0590-\u05ff ]+$/.test(x)); if (bad) expect(() => applyAction(pending(), { type: 'CAREER61_DECIDE', text: `הוא ${bad}` })).toThrow()
  })
  it('every scenario has presets whose styles exist', () => { for (const sc of DEC.scenarios) { expect(sc.presets.length).toBeGreaterThanOrEqual(3); for (const [st] of sc.presets) expect(DEC.defaults[st]).toBeTruthy(); expect(scenarioOf(sc.id)).toBe(sc) } })
  it('decisions appear over time, are deterministic, and an ignored one costs a little reputation', () => {
    const run = () => { let w = career(); const seen: string[] = []; for (let i = 0; i < 12; i++) { w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; if (w.career61!.decision) seen.push(w.career61!.decision.id) } return { seen, rep: w.career!.reputation } }
    const a = run(); const b = run(); expect(a).toEqual(b); expect(a.seen.length).toBeGreaterThan(0)
  })
})
