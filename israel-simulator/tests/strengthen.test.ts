import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { flagshipOptions, canNegotiate, offerablePortfolios, strengthenChance, strengthenTargets, ST } from '../src/engine/strengthen'
import { inCoalition } from '../src/engine/coalition'
import { partyChairName } from '../src/engine/members'
import type { GameState } from '../src/types'

const begin = (asPm: boolean): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction' && g.government.coalitionPartyIds.includes(p.id))[0]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
  w.career61!.actionsLeft = 5; if (asPm) w.government.primeMinisterId = w.career!.personId ?? null; return w
}
describe('phase 82: strengthening the coalition with portfolio offers', () => {
  it('a regular MK is locked out', () => {
    const w = begin(false); expect(canNegotiate(w).ok).toBe(false)
    const t = strengthenTargets(w)[0]
    expect(() => applyAction(w, { type: 'CAREER61_STRENGTHEN', partyId: t.id, ministryIds: [] })).toThrow()
  })
  it('portfolios raise the chance and are capped', () => {
    const w = begin(true); const t = strengthenTargets(w)[0]; const ms = offerablePortfolios(w).map(m => m.id)
    const a = strengthenChance(w, t.id, []).p; const b = strengthenChance(w, t.id, ms.slice(0, 2)).p; const c = strengthenChance(w, t.id, ms.slice(0, 6))
    expect(b).toBeGreaterThanOrEqual(a); expect(c.picked.length).toBeLessThanOrEqual(ST.maxPortfolios); expect(c.paperAfter).toBe(strengthenChance(w, t.id, []).paperAfter)
  })
  it('on success the party joins and the offered portfolio moves to its member (deterministic)', () => {
    let joined: GameState | null = null
    for (let i = 0; i < 40 && !joined; i++) {
      const w = begin(true); w.rngState = (w.rngState + i * 7919) >>> 0; const t = strengthenTargets(w)[0]; const ms = offerablePortfolios(w).slice(0, 2).map(m => m.id)
      const r = applyAction(w, { type: 'CAREER61_STRENGTHEN', partyId: t.id, ministryIds: ms }).world
      expect(r.career61!.actionsLeft).toBe(4)
      if (inCoalition(r, t.id)) { joined = r; const held = r.government.ministries.filter(m => ms.includes(m.id) && r.politicians.find(p => p.id === m.ministerId)?.partyId === t.id); expect(held.length).toBeGreaterThan(0); expect(r.government.coalitionPartyIds.filter(x => x === t.id)).toHaveLength(1) }
    }
    expect(joined).not.toBeNull()
  })
  it('same state + same action = same outcome', () => {
    const a = begin(true), b = begin(true); const t = strengthenTargets(a)[0]
    const act = { type: 'CAREER61_STRENGTHEN' as const, partyId: t.id, ministryIds: [] as string[] }
    const pick = (w: GameState) => JSON.stringify([w.government.coalitionPartyIds, w.government.ministries.filter(m => m.ministerId).length, w.rngState])
    expect(pick(applyAction(a, act).world)).toBe(pick(applyAction(b, act).world))
  })
  it('Yesh Atid chair shows Yair Lapid', () => {
    const g = newDefaultGame('t', 5); const p = g.parties.find(x => x.id === 'yeshatid')!
    expect(partyChairName(g, p)).toBe('יאיר לפיד')
    const m = g.members.find(x => x.fullName === 'יאיר לפיד')!; m.status = 'resigned' as never
    expect(partyChairName(g, p)).toBe('יאיר לפיד')
  })
})

describe('phase 83: coalition concessions', () => {
  const fresh = () => { const w = begin(true); const t = strengthenTargets(w)[0]; return { w, t } }
  it('each concession raises the chance', () => {
    const { w, t } = fresh(); const base = strengthenChance(w, t.id, { ministryIds: [] }).p; const mid = w.government.ministries.find(m => m.active)!.id
    for (const o of [{ ministryIds: [], newMinistry: 'המשרד לפיתוח הפריפריה' }, { ministryIds: [], deputies: [{ ministryId: mid, ministerial: false }] }, { ministryIds: [], deputies: [{ ministryId: mid, ministerial: true }] }, { ministryIds: [], committee: 'ועדה לחיזוק הצפון והדרום' }])
      expect(strengthenChance(w, t.id, o).p).toBeGreaterThanOrEqual(base)
    expect(strengthenChance(w, t.id, { ministryIds: [], newMinistry: 'המשרד לפיתוח הפריפריה' }).p).toBeGreaterThan(base)
  })
  it('a successful deal creates ministry, deputies, committee and flagship bill', () => {
    let ok: GameState | null = null; let tid = ''
    for (let i = 0; i < 80 && !ok; i++) {
      const { w, t } = fresh(); w.rngState = (w.rngState + i * 104729) >>> 0; const mid = w.government.ministries.find(m => m.active)!.id; const fo = flagshipOptions(w, t.id)
      const tpl = fo.templates[0]; const n = w.government.ministries.length
      const r = applyAction(w, { type: 'CAREER61_STRENGTHEN', partyId: t.id, ministryIds: [], newMinistry: 'המשרד לשוויון וחדשנות', deputies: [{ ministryId: mid, ministerial: false }], committee: 'ועדת צעירים ודיור', flagship: tpl ? { topic: tpl.topic, template: tpl.template } : undefined }).world
      if (inCoalition(r, t.id)) { ok = r; tid = t.id; expect(r.government.ministries.length).toBe(n + 1) }
    }
    expect(ok).not.toBeNull()
    const nm = ok!.government.ministries.find(m => m.name === 'המשרד לשוויון וחדשנות')!
    expect(ok!.politicians.find(p => p.id === nm.ministerId)?.partyId).toBe(tid)
    expect(ok!.government.ministries.some(m => (m.deputyIds ?? []).length > 0)).toBe(true)
    expect(JSON.stringify(ok)).toContain('ועדת צעירים ודיור')
  })
  it('rejects too-short or duplicate names', () => {
    const { w, t } = fresh()
    expect(() => applyAction(w, { type: 'CAREER61_STRENGTHEN', partyId: t.id, ministryIds: [], newMinistry: w.government.ministries[0].name })).toThrow()
    expect(() => applyAction(w, { type: 'CAREER61_STRENGTHEN', partyId: t.id, ministryIds: [], newMinistry: 'אב' })).toThrow()
  })
})
