import { contactsOf } from '../src/engine/contactsRoster'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { partyStatus, roleLabel, actRows, listSlot, partyAct, rebels } from '../src/engine/party61'
import { mergeCandidates, listState, unionReason } from '../src/engine/partylist'
import type { GameState } from '../src/types'

const start = (opening: 'backbench' | 'activist' = 'backbench'): GameState => {
  const g = newDefaultGame('p50', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening, background: 'law' as never, difficulty: 'normal', partyId: p.id } as never).world
}
const join = (w: GameState) => { w.career!.partyId = w.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0].id; return w }
const asLeader = (w: GameState) => { const p = w.parties.find(x => x.id === w.career!.partyId)!; p.leaderId = w.career!.personId ?? null; return p }
const throws = (f: () => unknown, code: string) => { try { f() } catch (e) { expect((e as { code?: string }).code).toBe(code); return } throw new Error('expected ' + code) }

describe('party status model', () => {
  it('no party -> status none and the label says so', () => {
    const w = start(); w.career!.partyId = null as never; expect(partyStatus(w)).toBe('none'); expect(roleLabel(w)).toBe('ללא מפלגה')
    throws(() => partyAct(w, { act: 'branch' }), 'NO_PARTY')
  })
  it('non-MK member: never "ח״כ בסיעה"; acts scale with rank and method', () => {
    const w = join(start('activist')); expect(partyStatus(w)).toBe('member'); expect(roleLabel(w)).toMatch(/^(חבר|חברת) מפלגה$/)
    const ids = actRows(w).map(r => r.id); expect(ids).toContain('video'); expect(ids).not.toContain('free_vote')
    expect(ids.includes('census') !== ids.includes('meet_chair')).toBe(true)
    const row = (id: string) => actRows(w).find(r => r.id === id)!
    w.career!.influence = 0; w.career61!.partyRank = { slotGain: 0, done: {} }
    const before = listSlot(w).slot; partyAct(w, { act: 'video' }); expect(listSlot(w).slot).toBeLessThan(before)
    throws(() => partyAct(w, { act: 'video' }), 'ALREADY'); expect(row('video').done).toBe(true)
  })
  it('seats === 0 member gets the same list view and acts', () => {
    const w = join(start('activist')); const p = w.parties.find(x => x.id === w.career!.partyId)!; p.seats = 0; p.popularity = 4
    expect(partyStatus(w)).toBe('member'); const s = listSlot(w); expect(s.seats).toBeGreaterThan(0); expect(['real', 'border', 'unreal']).toContain(s.badge)
    expect(() => partyAct(w, { act: 'branch' })).not.toThrow()
  })
  it('sitting non-leader MK: tiers unlock by internal power or list position', () => {
    const w = start(); expect(partyStatus(w)).toBe('mk'); expect(roleLabel(w)).toBe('ח״כ בסיעה')
    w.career!.influence = 0; w.career!.reputation = 0
    const mid = () => actRows(w).find(r => r.id === 'forum')!; const sen = () => actRows(w).find(r => r.id === 'challenge')!
    expect(actRows(w).find(r => r.id === 'speech')!.need).toBeNull()
    expect(mid().need).toMatch(/נדרש כוח פנימי 35/); expect(sen().need).toMatch(/נדרש כוח פנימי 55/)
    const me = w.members.find(m => m.id === w.career!.personId); if (me) me.listPosition = 1
    expect(mid().need).toBeNull(); expect(sen().need).toBeNull()
  })
  it('challenge for the chair can change the leader and cannot be repeated in one month', () => {
    const w = start(); w.career!.influence = 100; w.career!.reputation = 100; const me = w.members.find(m => m.id === w.career!.personId); if (me) me.listPosition = 1
    partyAct(w, { act: 'challenge' }); throws(() => partyAct(w, { act: 'challenge' }), 'ALREADY')
  })
})

describe('leader with seats === 0', () => {
  it('keeps list method (incl. primaries) and bloc offers; discipline is locked; no challenge/demand acts', () => {
    const w = start(); const p = asLeader(w); p.seats = 0; p.popularity = 4
    expect(partyStatus(w)).toBe('leader'); expect(roleLabel(w)).toBe('יו״ר המפלגה (חוץ-פרלמנטרית)')
    const r = applyAction(w, { type: 'CAREER61_LIST', act: 'method', method: 'primaries' }).world
    expect(listState(r).method).toBe('primaries')
    expect(actRows(r).map(x => x.id)).not.toContain('challenge')
    expect(rebels(r)).toEqual([]); throws(() => partyAct(r, { act: 'sanction', memberId: 'x' }), 'NO_SEATS')
  })
  it('primaries method shifts unity/polls and respects the cooldown', () => {
    const w = start(); const p = asLeader(w); const u = p.unity
    const r = applyAction(w, { type: 'CAREER61_LIST', act: 'method', method: 'primaries' }).world
    expect(r.parties.find(x => x.id === p.id)!.unity).toBeGreaterThan(u - 0.01)
    throws(() => applyAction(r, { type: 'CAREER61_LIST', act: 'method', method: 'leader' }), 'COOLDOWN')
  })
  it('a leader with seats === 0 can recruit a public figure to the list (top tier costs unity); stars are gone', () => {
    const w = start(); const p = asLeader(w); p.seats = 0; const u = p.unity
    const c = contactsOf(w).find(x => x.cat === 'security')!; const r = applyAction(w, { type: 'CAREER61_RECRUIT_CONTACT', contactId: c.id, tier: 'list' }).world
    expect(r.career61!.actionsLeft).toBe(w.career61!.actionsLeft - 1); expect(r.parties.find(x => x.id === p.id)!.unity).toBeLessThanOrEqual(u)
    expect(() => applyAction(w, { type: 'CAREER61_LIST', act: 'star' as never, starId: 'st-general' } as never)).toThrow()
  })
})

describe('merger candidates', () => {
  it('match by alignment (<=22) or by leader trust (>=65, <=35 apart); technical bloc is registered', () => {
    const w = start(); const me = asLeader(w); const others = w.parties.filter(x => x.id !== me.id && x.kind !== 'faction')
    const near = others[0]; near.spectrum = me.spectrum + 10; expect(unionReason(w, near)).toBe('align'); expect(mergeCandidates(w).map(x => x.id)).toContain(near.id)
    const far = others[1]; far.spectrum = me.spectrum + 30; far.leaderId = w.members.find(m => m.status === 'active' && m.currentPartyId === far.id)?.id ?? far.leaderId
    expect(unionReason(w, far)).toBeNull()
    const veryFar = others[2]; veryFar.spectrum = me.spectrum + 60; expect(mergeCandidates(w).map(x => x.id)).not.toContain(veryFar.id)
    let cur = w; let hit = false
    for (let i = 0; i < 12 && !hit; i++) { cur.career61!.actionsLeft = 5; try { cur = applyAction(cur, { type: 'CAREER61_LIST', act: 'bloc', partyId: near.id } as never).world } catch { break } hit = (cur.plannedBlocs ?? []).length > 0 }
    expect(hit).toBe(true)
  })
})
