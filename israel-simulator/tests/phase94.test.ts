import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { advanceTurn } from '../src/engine/turn'
import { BS, swanChance, triggerSwan, blackSwanTick } from '../src/engine/blackswan'
import { nemesisBook } from '../src/engine/nemesis'
import { enterArchitect } from '../src/engine/architect'
import type { GameState } from '../src/types'

const holder = vi.hoisted(() => ({ game: null as unknown }))
vi.mock('../src/store/gameStore', () => ({ useGame: () => ({ game: holder.game, architectOp: () => true }) }))
import ChaosDrawer from '../src/components/ChaosDrawer'

const seats = (g: GameState) => g.parties.reduce((a, p) => a + p.seats, 0)
const career = (seed = 94): GameState => { const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction' && g.government.coalitionPartyIds.includes(p.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world }
const arch = (g: GameState) => { const w = structuredClone(g); enterArchitect(w); return w }
const chaos = (w: GameState, kind: string) => applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'chaos', kind } }).world

describe('phase 94: black swans + chaos drawer', () => {
  it('chance rises after a long quiet streak and is capped', () => {
    expect(swanChance(0)).toBe(BS.baseChancePerWeek); expect(swanChance(BS.pityStartWeeks + 10)).toBeGreaterThan(swanChance(0)); expect(swanChance(100000)).toBe(BS.maxChancePerWeek)
  })
  it('each swan kind is deterministic, keeps 120 seats and one party per MK, logs a tagged event, starts a cooldown', () => {
    for (const kind of ['secret_bloc_deal', 'leader_resignation', 'leaked_recording'] as const) {
      const a = newDefaultGame('t', 7), b = newDefaultGame('t', 7)
      const ra = triggerSwan(a, kind), rb = triggerSwan(b, kind)
      expect(ra).toBeTruthy(); expect(ra).toEqual(rb); expect(seats(a)).toBe(120)
      expect(a.log!.some(e => e.kind === 'blackswan')).toBe(true); expect(a.blackSwan!.quiet).toBeLessThan(0); expect(a.blackSwan!.count).toBe(1)
      const ids = a.members.filter(m => m.status === 'active').map(m => m.id); expect(new Set(ids).size).toBe(ids.length)
    }
  })
  it('leader resignation installs an active member of the same party as leader', () => {
    const w = newDefaultGame('t', 3); const before = new Map(w.parties.map(p => [p.id, p.leaderId])); const r = triggerSwan(w, 'leader_resignation')!; expect(r.text).toContain('פרש/ה')
    const ch = w.parties.filter(p => p.leaderId !== before.get(p.id)); expect(ch.length).toBe(1)
    const m = w.members.find(x => x.id === ch[0].leaderId)!; expect(m.currentPartyId).toBe(ch[0].id); expect(m.status).toBe('active')
  })
  it('weekly tick never fires during cooldown, in architect mode, and happens eventually over many years', () => {
    const w = newDefaultGame('t', 5); w.blackSwan = { quiet: -5, last: null, count: 0, history: [] }; expect(blackSwanTick(w)).toEqual([]); expect(w.blackSwan.quiet).toBe(-4)
    const a = arch(w); a.blackSwan = { quiet: 999, last: null, count: 0, history: [] }; expect(blackSwanTick(a)).toEqual([])
    const s = newDefaultGame('t', 11); let n = 0; for (let i = 0; i < 300; i++) { s.currentTurn++; n += blackSwanTick(s).length } expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(40)
  })
  it('advanceTurn stays deterministic with swans in the mix', () => {
    const run = () => { const w = newDefaultGame('t', 21); w.blackSwan = { quiet: 5000, last: null, count: 0, history: [] }; for (let i = 0; i < 6; i++) advanceTurn(w, { force: true }); return JSON.stringify([w.blackSwan, w.parties.map(p => [p.id, p.leaderId, p.popularity])]) }
    expect(run()).toBe(run())
  })
  it('chaos ops need architect mode; crisis/swan/nemesis count as injections, polls/leader as overrides', () => {
    const base = career(); expect(() => chaos(base, 'crisis')).toThrow()
    const w = arch(base); const ev = w.storylines.length; const c = chaos(w, 'crisis'); expect(c.storylines.length).toBe(ev + 1); expect(c.architect!.overrides).toBe(0)
    const p = chaos(w, 'polls'); expect(p.architect!.overrides).toBe(1); expect(Math.round(p.parties.reduce((a, x) => a + x.popularity, 0))).toBe(100)
    const l = chaos(w, 'leader'); expect(l.parties.some(x => x.leaderId !== w.parties.find(y => y.id === x.id)!.leaderId)).toBe(true); expect(seats(l)).toBe(120)
    const sw = chaos(w, 'swan'); expect(sw.architect!.overrides).toBe(0); expect(sw.blackSwan!.count).toBe(1)
    expect(JSON.stringify(chaos(w, 'swan').parties)).toBe(JSON.stringify(sw.parties))
  })
  it('chaos nemesis creates an active nemesis in a career and is refused without one', () => {
    const w = arch(career()); const n = chaos(w, 'nemesis'); expect(nemesisBook(n)!.active.length).toBe(1)
    expect(() => chaos(arch(newDefaultGame('t', 2)), 'nemesis')).toThrow()
  })
  it('chaos drawer renders five one-tap buttons; nemesis disabled without career', () => {
    holder.game = newDefaultGame('t', 2); const h = renderToStaticMarkup(createElement(ChaosDrawer))
    for (const k of ['crisis', 'polls', 'leader', 'nemesis', 'swan']) expect(h).toContain(`chaos-${k}`)
    expect(h).toMatch(/data-testid="chaos-nemesis"[^>]*disabled|disabled[^>]*data-testid="chaos-nemesis"/)
  })
})
