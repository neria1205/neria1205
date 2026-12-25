import { richBudget } from './helpers/actions'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { activistsOf } from '../src/engine/activists61'
import { taskDone } from '../src/engine/tasks61'
import { SOC } from '../src/engine/social'
import type { GameState } from '../src/types'

const begin0 = (bio?: { age?: string; city?: string; why?: string }): GameState => {
  const g = newDefaultGame('t', 41); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[2]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id, ...(bio ? { bio } : {}) }).world
}
const begin = (...a: Parameters<typeof begin0>) => richBudget(begin0(...a))
describe('phase 73: personal MK month', () => {
  it('checklist: post, bill draft and activist meeting tick the three tasks', () => {
    let w = begin(); const done = () => (['meet', 'law', 'post'] as const).filter(t => taskDone(w, t)).length
    expect(done()).toBe(0)
    const net = Object.keys(SOC.networks)[0]; const fmt = Object.keys(SOC.networks[net].formats)[0]
    w = applyAction(w, { type: 'CAREER61_SOCIAL', net, format: fmt, topic: 'economy' }).world; expect(taskDone(w, 'post')).toBe(true)
    w = applyAction(w, { type: 'CAREER61_BILL', topic: 'economy', title: 'חוק בדיקה לשבוע', position: 30, cost: 0.1 }).world; expect(taskDone(w, 'law')).toBe(true)
    const a0 = w.career61!.actionsLeft; const a = activistsOf(w)
    expect(a.length).toBe(6); expect(a.every(x => x.id.startsWith('act-'))).toBe(true)
    w = applyAction(w, { type: 'CAREER61_ACTIVIST', id: a[0].id }).world
    expect(taskDone(w, 'meet')).toBe(true); expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(w.career61!.activists![a[0].id]).toBeGreaterThan(a[0].rel)
    expect(done()).toBe(3)
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(done()).toBe(0) // a new month resets the checklist
  })
  it('plenum speech with tones, once a month; convention + recruit work for party members; history grows', () => {
    let w = begin(); const h0 = w.career!.history.length
    w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'plenum', topic: 'economy', tone: 'viral' }).world
    expect(() => applyAction(w, { type: 'CAREER61_SPEECH', kind: 'plenum', topic: 'economy', tone: 'state' })).toThrow()
    w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'convention', topic: 'economy' }).world
    w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'recruit' }).world
    expect(w.career!.history.length).toBeGreaterThanOrEqual(h0 + 3)
  })
  it('custom bio from the setup modal is stored; real MK bio is not invented', () => {
    const w = begin({ age: '39', city: 'חיפה', why: 'פעילה חברתית' }); expect(w.career61!.bio).toEqual({ age: '39', city: 'חיפה', why: 'פעילה חברתית' })
    const g = newDefaultGame('t', 3)
    const r = applyAction(g, { type: 'CAREER61_START', name: 'x yy', opening: 'realMk', personId: g.government.primeMinisterId!, background: 'law', difficulty: 'normal', bio: { age: '99' } }).world
    expect(r.career61!.bio).toBeUndefined()
  })
  it('determinism: same start twice gives identical activists and speech result', () => {
    const run = () => { let w = begin(); w = applyAction(w, { type: 'CAREER61_SPEECH', kind: 'plenum', topic: 'security', tone: 'firm' }).world; return JSON.stringify([activistsOf(w), w.career!.recognition, w.career61!.speeches]) }
    expect(run()).toBe(run())
  })
})
