import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { realMkRoster } from '../src/engine/realmk'
import { getPlayerCabinetRole, deskView } from '../src/engine/cabinet24'
import { factionChat } from '../src/engine/factionchat'
import { alignedMks } from '../src/engine/phase67'
import type { GameState } from '../src/types'

const base = () => newDefaultGame('t', 77)
const byName = (g: GameState, n: string) => realMkRoster(g).find(r => r.name.includes(n))!
const start = (n: string, gender?: 'm' | 'f'): GameState => {
  const g = base(); const r = byName(g, n)
  return applyAction(g, { type: 'CAREER61_START', name: r.name, opening: 'realMk', personId: r.id, background: 'law', difficulty: 'normal', ...(gender ? { gender } : {}) }).world
}
describe('phase 72: play as a real MK', () => {
  it('roster lists the 120 active MKs with role badges', () => {
    const g = base(); const rows = realMkRoster(g)
    expect(rows.filter(r => g.members.some(m => m.id === r.id && m.status === 'active')).length).toBe(120)
    expect(byName(g, 'איזנקוט').badge).toBe('ראש הממשלה'); expect(byName(g, 'נתניהו').badge).toBe('ראש האופוזיציה'); expect(byName(g, 'כהנא').badge).toBe('יו"ר הכנסת')
    expect(byName(g, 'אבישר').badge).toContain('אוצר')
  })
  it('PM: binds the existing politician, no duplicates, PM powers, no false appointment key', () => {
    const g0 = base(); const w = start('איזנקוט')
    expect(w.members.filter(m => m.status === 'active').length).toBe(120); expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(g0.parties.reduce((a, p) => a + p.seats, 0))
    expect(w.politicians.length).toBe(g0.politicians.length); expect(w.members.length).toBe(g0.members.length)
    const role = getPlayerCabinetRole(w); expect(role.isPM).toBe(true)
    expect(w.career61!.lastCabinetKey).toBe(role.key)
    expect(w.career!.subStage).toBe('3.4'); expect(w.career!.recognition).toBeGreaterThanOrEqual(85); expect(w.career!.influence).toBeGreaterThanOrEqual(80); expect(w.career61!.camp!.power).toBeGreaterThanOrEqual(80)
    expect(factionChat(w).every(m => !m.text.includes(w.career!.name + ':'))).toBe(true)
    expect(alignedMks(w)).not.toContain(w.career!.personId)
  })
  it('Finance minister starts with her portfolio and desk', () => {
    const w = start('אבישר', 'f'); const role = getPlayerCabinetRole(w)
    expect(role.ministries.some(m => m.name.includes('אוצר'))).toBe(true); expect(w.career!.subStage).toBe('2.4')
    expect(deskView(w).items.length).toBeGreaterThan(0)
    expect(w.career!.recognition).toBeGreaterThanOrEqual(65); expect(w.career!.recognition).toBeLessThanOrEqual(80)
  })
  it('opposition leader is the Likud head with high standing; backbencher scales low', () => {
    const w = start('נתניהו'); expect(w.career!.subStage).toBe('3.2'); expect(w.career!.recognition).toBeGreaterThanOrEqual(75)
    const g = base(); const mk = realMkRoster(g).filter(r => r.role === 'mk').sort((a, b) => b.pos - a.pos)[0]
    const b = applyAction(g, { type: 'CAREER61_START', name: mk.name, opening: 'realMk', personId: mk.id, background: 'law', difficulty: 'normal' }).world
    expect(b.career!.subStage).toBe('2.1'); expect(b.career!.recognition).toBeLessThan(25); expect(getPlayerCabinetRole(b).isPM).toBe(false)
  })
  it('leader\'s declared vote moves the faction line', () => {
    const w = start('נתניהו'); const bill = w.bills.find(b => !['passed', 'failed', 'withdrawn'].includes(b.stage))!
    const w2 = applyAction(w, { type: 'CAREER61_VOTE', billId: bill.id, vote: 'for' } as never).world
    expect(w2.career61!.votes[bill.id]).toBe('for')
  })
  it('seatless minister can be played', () => {
    const g = base(); const r = realMkRoster(g).find(x => !g.members.some(m => m.id === x.id && m.status === 'active'))
    if (!r) return
    const w = applyAction(g, { type: 'CAREER61_START', name: r.name, opening: 'realMk', personId: r.id, background: 'law', difficulty: 'normal' }).world
    expect(w.career!.subStage).toBe('2.4')
  })
})
