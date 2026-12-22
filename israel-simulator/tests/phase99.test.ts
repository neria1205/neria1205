import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { startCampaign } from '../src/engine/campaign'
import { electionStage, formTargets, getEl } from '../src/engine/dirElection'
import { OFFER, emptyOffer, offerChance, normalizeOffer } from '../src/engine/formation61'
import { NG, strengthenChance, strengthenTargets } from '../src/engine/strengthen'
import { counterOf, demandWeight, isSenior, partnerChance, partnerRole, noteAiMandate } from '../src/engine/negotiation'
import { getPlayerCabinetRole, playerDomains } from '../src/engine/cabinet24'
import { invariantViolations } from '../src/engine/sim'
import type { GameState } from '../src/types'

const A = (w: GameState, a: object) => applyAction(w, a).world
const clone = (w: GameState) => JSON.parse(JSON.stringify(w)) as GameState
const formation = (seed = 7) => { let w = A(newDefaultGame('t', seed), { type: 'DIRECTOR_START' }); startCampaign(w, 'בדיקה'); w = A(w, { type: 'DIRECTOR_ELECTION', op: 'sync' }); for (let i = 0; i < 6 && electionStage(w) === 'campaign'; i++) w = A(w, { type: 'DIRECTOR_ELECTION', op: 'month' }); return A(w, { type: 'DIRECTOR_ELECTION', op: 'confirm' }) }
const coMk = (seed = 5, leader = false): GameState => {
  const g = newDefaultGame('t', seed); const pid = leader ? g.parties.find(p => p.seats > 5 && !g.government.coalitionPartyIds.includes(p.id) && p.kind !== 'faction')!.id : g.government.coalitionPartyIds.map(id => g.parties.find(p => p.id === id)!).find(p => p.seats > 6)!.id
  const w = A(g, { type: 'CAREER61_START', name: 'נועה לוי', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: pid }); w.career61!.actionsLeft = 6
  if (leader) w.parties.find(p => p.id === pid)!.leaderId = w.career!.personId ?? null
  return w
}
const freeMin = (w: GameState, senior = false) => w.government.ministries.find(m => m.active && m.ministerId !== w.government.primeMinisterId && isSenior(m) === senior && !w.politicians.some(p => p.id === m.ministerId && p.id === w.career!.personId))!

describe('phase 99: negotiation – Mode A', () => {
  it('formation offers accept the six concession types and weigh senior ministries / extras', () => {
    const w = formation(); const tg = formTargets(w, 'invite')[0]; const base = offerChance(w, tg.id, emptyOffer()).p
    const sen = w.government.ministries.find(m => m.active && m.domainId === 'fin')!; const plain = w.government.ministries.find(m => m.active && m.domainId === 'culture')!
    const a = offerChance(w, tg.id, { ...emptyOffer(), portfolios: [sen.id] }).p; const b = offerChance(w, tg.id, { ...emptyOffer(), portfolios: [plain.id] }).p; expect(a).toBeGreaterThan(b); expect(b).toBeGreaterThan(base)
    const rich = offerChance(w, tg.id, { ...emptyOffer(), extra: { ministryIds: [], newMinistry: 'המשרד למורשת קהילתית', deputies: [{ ministryId: plain.id, ministerial: true }], committee: 'ועדה לחיזוק הצפון והדרום', sectoral: true, flagship: { topic: 'economy', template: 0 } } })
    expect(rich.p).toBeGreaterThan(b); expect(normalizeOffer({ ...emptyOffer(), extra: { ministryIds: [], sectoral: true } }).extra?.sectoral).toBe(true)
    expect(normalizeOffer({ ...emptyOffer(), extra: { ministryIds: [] } }).extra).toBeUndefined(); expect(NG.senior.domains).toContain('defense')
  })
  it('a signed formation deal creates the new ministry (with desk), the committee, the flagship obligation and the sectoral budget', () => {
    let done = false
    for (let seed = 7; seed < 40 && !done; seed++) {
      const w = formation(seed); const tg = formTargets(w, 'invite')[0]; const dep = w.government.ministries.find(m => m.active && m.domainId === 'culture')!; const def0 = w.economy.deficit
      const offer = { ...emptyOffer(), portfolios: [], extra: { ministryIds: [], newMinistry: 'המשרד לפיתוח הפריפריה', deputies: [{ ministryId: dep.id, ministerial: false }], committee: 'ועדת צעירים ודיור', sectoral: true, flagship: { topic: 'economy' as const, template: 0 } } }
      const x = A(clone(w), { type: 'DIRECTOR_ELECTION', op: 'offer', target: tg.id, offer }); const d = getEl(x)!.done.at(-1)!
      if (!d.ok) continue
      done = true
      expect(x.government.ministries.some(m => m.name === 'המשרד לפיתוח הפריפריה' && m.active)).toBe(true); expect(x.committees.some(c => c.name === 'ועדת צעירים ודיור')).toBe(true)
      expect(x.government.agreements.some(a => a.partyId === tg.id && a.tag === 'sectoral')).toBe(true); expect(x.government.agreements.some(a => a.partyId === tg.id && /^flagship-/.test(a.tag ?? ''))).toBe(true)
      expect(x.economy.deficit).toBeGreaterThan(def0); expect(invariantViolations(x)).toEqual([])
      expect(() => A(clone(w), { type: 'DIRECTOR_ELECTION', op: 'offer', target: tg.id, offer: { ...offer, extra: { ...offer.extra, newMinistry: 'x' } } })).toThrow()
    }
    expect(done).toBe(true); expect(OFFER.maxPortfolios).toBeGreaterThan(0)
  })
  it('mid-term strengthening: senior ministries lower the PM gate, sectoral budget is a costed concession', () => {
    const w = coMk(); w.government.primeMinisterId = w.career!.personId ?? null; const tg = strengthenTargets(w)[0]
    const sen = w.government.ministries.find(m => m.active && m.domainId === 'fin')!; const plain = w.government.ministries.find(m => m.active && m.domainId === 'culture')!
    const s1 = strengthenChance(w, tg.id, { ministryIds: [sen.id] }); const s2 = strengthenChance(w, tg.id, { ministryIds: [plain.id] })
    expect(s1.p).toBeGreaterThan(s2.p); expect(s1.pmApproval).toBeLessThan(s2.pmApproval)
    const sc = strengthenChance(w, tg.id, { ministryIds: [], sectoral: true }); expect(sc.tradeoffs.some(t => /תקציב מגזרי/.test(t.label))).toBe(true)
  })
})

describe('phase 99: negotiation – Mode B (partner / MK)', () => {
  it('roles: MK in the coalition and leader of an opposition party may talk; PM and opposition MK may not', () => {
    expect(partnerRole(coMk()).kind).toBe('mk'); const l = coMk(5, true); expect(partnerRole(l).kind).toBe('leader'); expect(partnerRole(l).inCo).toBe(false)
    const pm = coMk(); pm.government.primeMinisterId = pm.career!.personId ?? null; expect(partnerRole(pm).kind).toBe('blocked')
    const g = newDefaultGame('t', 5); const op = g.parties.find(p => p.seats > 6 && !g.government.coalitionPartyIds.includes(p.id) && p.kind !== 'faction')!
    const m = A(g, { type: 'CAREER61_START', name: 'דנה', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: op.id }); expect(partnerRole(m).kind).toBe('blocked'); expect(() => A(m, { type: 'PARTNER_TALK', op: 'request', ministryIds: [freeMin(m).id] })).toThrow()
  })
  it('chance grows with internal rank and trust and falls with heavier or senior asks', () => {
    const w = coMk(); const lo = partnerChance(w, { ministryIds: [freeMin(w).id] }).p; const w2 = clone(w); w2.career61!.camp = { ...(w2.career61!.camp ?? { power: 0 }), power: 90 } as never
    const hi = partnerChance(w2, { ministryIds: [freeMin(w2).id] }).p; expect(hi).toBeGreaterThanOrEqual(lo)
    const heavy = partnerChance(w2, { ministryIds: [freeMin(w2, true).id], committee: 'ועדת צעירים ודיור', sectoral: true }).p; expect(heavy).toBeLessThan(hi)
    expect(demandWeight(w2, { ministryIds: [freeMin(w2, true).id] })).toBeGreaterThan(demandWeight(w2, { ministryIds: [freeMin(w2).id] }))
  })
  it('an MK requests a portfolio, enters the government and unlocks "השולחן שלך"', () => {
    let ok = false
    for (let seed = 5; seed < 45 && !ok; seed++) {
      const w = coMk(seed); w.career61!.camp = { ...(w.career61!.camp ?? {}), power: 100 } as never; const me = w.career!.personId!; const pm = w.politicians.find(p => p.id === w.government.primeMinisterId)!; pm.relationships[me] = 80
      expect(playerDomains(w).length).toBe(0); const m = freeMin(w)
      const x = A(clone(w), { type: 'PARTNER_TALK', op: 'request', ministryIds: [m.id] }); const last = x.career61!.neg!.last!
      if (last.status !== 'accepted') { expect(['counter', 'rejected']).toContain(last.status); expect(x.career61!.actionsLeft).toBe(w.career61!.actionsLeft - 1); continue }
      ok = true; expect(getPlayerCabinetRole(x).ministries.map(q => q.id)).toContain(m.id); expect(playerDomains(x).length).toBeGreaterThan(0); expect(invariantViolations(x)).toEqual([])
      expect(JSON.stringify(A(clone(w), { type: 'PARTNER_TALK', op: 'request', ministryIds: [m.id] }).career61!.neg)).toBe(JSON.stringify(x.career61!.neg))
    }
    expect(ok).toBe(true)
  })
  it('a too-heavy ask from a small partner leader gets a lighter counter-offer that can be accepted or walked away from', () => {
    let seen = false
    for (let seed = 5; seed < 60 && !seen; seed++) {
      const w = coMk(seed, true); const ask = { ministryIds: [freeMin(w, true).id], newMinistry: 'המשרד למורשת קהילתית', committee: 'ועדת צעירים ודיור', sectoral: true }
      const c0 = partnerChance(w, ask); if (c0.p < NG.partner.counterMin) continue
      const x = A(clone(w), { type: 'PARTNER_TALK', op: 'request', ...ask }); const neg = x.career61!.neg!
      if (neg.last?.status !== 'counter') continue
      seen = true; expect(neg.counter).toBeTruthy(); const lighter = counterOf(w, ask); expect(demandWeight(w, lighter)).toBeLessThan(demandWeight(w, ask))
      const y = A(clone(x), { type: 'PARTNER_TALK', op: 'accept' }); expect(y.career61!.neg!.counter).toBeUndefined(); expect(y.government.coalitionPartyIds).toContain(partnerRole(y).party!.id)
      expect(getPlayerCabinetRole(y).ministries.length + y.government.ministries.filter(m => m.deputyIds.includes(y.career!.personId!)).length).toBeGreaterThan(0)
      const z = A(clone(x), { type: 'PARTNER_TALK', op: 'walk' }); expect(z.career61!.neg!.counter).toBeUndefined(); expect(z.government.coalitionPartyIds).not.toContain(partnerRole(z).party!.id)
      expect(() => A(z, { type: 'PARTNER_TALK', op: 'accept' })).toThrow()
    }
    expect(seen).toBe(true)
  })
  it('an AI mandate is announced (news + notice) so the player can negotiate', () => {
    const w = coMk(); const p = w.parties.find(x => x.id === w.government.coalitionPartyIds[0])!; const n0 = w.news.length; noteAiMandate(w, p.id, 'לפי המלצות המפלגות בכנסת')
    expect(w.career61!.neg!.mandate).toMatchObject({ partyId: p.id, days: NG.mandateDays }); expect(w.news.length).toBe(n0 + 1); expect(w.news[0].headline).toMatch(/המנדט/)
  })
})
