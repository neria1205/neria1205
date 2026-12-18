import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { OUT, relOf, canAsk, fit } from '../src/engine/outside'

const career = () => { const g = newDefaultGame('בחוץ', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'local', difficulty: 'normal', partyId: p.id }).world }
const meet = (w: ReturnType<typeof career>, id: string) => applyAction(w, { type: 'CAREER61_OUTSIDE', entityId: id, act: 'meet' }).world

describe('phase 63-A: the outside world', () => {
  it('all entities are fictional and unverified', () => { expect(OUT.entities.length).toBeGreaterThanOrEqual(10); expect((OUT as unknown as { verified: boolean }).verified).toBe(false); for (const e of OUT.entities) expect(OUT.gain[e.kind]).toBeTruthy() })
  it('a meeting costs one action, builds the relationship, once a month per entity', () => {
    let w = career(); const id = OUT.entities[0].id; const left = w.career61!.actionsLeft; const r0 = relOf(w, id)
    w = meet(w, id); expect(w.career61!.actionsLeft).toBe(left - 1); expect(relOf(w, id)).toBeGreaterThan(r0)
    expect(() => meet(w, id)).toThrow()
  })
  it('asking for support needs a good relationship, pays out, spends the relationship and has a cooldown', () => {
    let w = career(); const e = OUT.entities.find(x => x.kind === 'business')!; const ask = (x: typeof w) => applyAction(x, { type: 'CAREER61_OUTSIDE', entityId: e.id, act: 'ask' }).world
    expect(() => ask(w)).toThrow()
    w.career61!.outside = { rel: { [e.id]: 80 }, lastMeet: {}, lastAsk: {} }; const funds = w.career61!.funds
    const after = ask(w); expect(after.career61!.funds).toBeGreaterThan(funds); expect(relOf(after, e.id)).toBeLessThan(80); expect(canAsk(after, e.id).ok).toBe(false)
    expect(fit(w, e.id)).toBeGreaterThanOrEqual(0)
  })
  it('is deterministic and survives the month (relations decay)', () => {
    const run = () => { let w = career(); w = meet(w, OUT.entities[2].id); return JSON.stringify(w.career61!.outside) }
    expect(run()).toBe(run())
    let w = career(); w = meet(w, OUT.entities[2].id); const r = relOf(w, OUT.entities[2].id); w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(relOf(w, OUT.entities[2].id)).toBeLessThan(r)
  })
  it('refused without a career or an unknown entity', () => {
    const g = newDefaultGame('x', 1); expect(() => applyAction(g, { type: 'CAREER61_OUTSIDE', entityId: 'o-harbor', act: 'meet' })).toThrow()
    expect(() => meet(career(), 'nope')).toThrow()
  })
})
