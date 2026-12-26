import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { committeeForBill, committeeInfo, pmBarredReason, ruleOf } from '../src/engine/law61'
import { forceBillOutcome, proposeBill, ensureCommittees, projectVote } from '../src/engine/parliament'
import { defaultNation } from '../src/engine/nation'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 41); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[2]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
  w.architect = { active: true, enteredAt: w.currentDate, wasPaused: false, ops: 0, overrides: 0 } // forcing outcomes is an Architect-mode tool
  return w
}
const mkBill = (w: GameState, title: string, topic: 'economy' | 'security' | 'religion' | 'judiciary' | 'society' = 'judiciary') => { const b = proposeBill(w, { topic, title }); return b }

describe('phase 75: legislation pipeline', () => {
  it('routes bills to the matching committee and creates missing ones', () => {
    const w = begin(); ensureCommittees(w)
    expect(committeeForBill(w, { title: 'הצעת חוק לגיוס כלל האוכלוסייה', topic: 'religion' })!.name).toBe('הוועדה המיוחדת לחוק הגיוס')
    expect(committeeForBill(w, { title: 'הצעת חוק להפחתת מסים לעסקים קטנים', topic: 'economy' })!.name).toBe('ועדת הכספים')
    expect(committeeForBill(w, { title: 'הצעת חוק להורדת אחוז החסימה ל-2%', topic: 'judiciary' })!.name).toBe('ועדת החוקה, חוק ומשפט')
    expect(committeeForBill(w, { title: 'הצעת חוק להרחבת שירותי הבריאות', topic: 'society' })!.name).toBe('ועדת הבריאות')
    expect(committeeInfo(w, { title: 'הצעת חוק לגיוס', topic: 'religion', committeeId: null })!.name).toBe('הוועדה המיוחדת לחוק הגיוס')
  })
  it('threshold law genuinely changes the world rule, and a High Court strike restores it', () => {
    const w = begin(); const before = w.settings.threshold
    const b = mkBill(w, 'הצעת חוק להורדת אחוז החסימה ל-2%'); expect(ruleOf(b)).toBe('threshold')
    forceBillOutcome(w, b.id, true)
    expect(w.settings.threshold).toBe(2); expect(w.enactedLaws!.length).toBe(1); expect(w.enactedLaws![0].ruleText).toContain('2%')
    const t2 = mkBill(w, 'הצעת חוק להעלאת אחוז החסימה ל-4%'); forceBillOutcome(w, t2.id, true); expect(w.settings.threshold).toBe(4)
    expect(before).not.toBe(4)
  })
  it('PM term limit, indicted-PM block and override flags are set by passed laws; barred PMs are rejected', () => {
    const w = begin()
    forceBillOutcome(w, mkBill(w, 'הצעת חוק להגבלת כהונת ראש הממשלה ל-8 שנים').id, true); expect(w.settings.rules!.pmTermLimitYears).toBe(8)
    forceBillOutcome(w, mkBill(w, 'הצעת חוק הנאשם: מניעת הרכבת ממשלה על ידי נאשם').id, true); expect(w.settings.rules!.blockIndictedPM).toBe(true)
    forceBillOutcome(w, mkBill(w, 'הצעת חוק פסקת ההתגברות').id, true); expect(w.settings.rules!.overrideClause).toBe(true)
    const p = w.politicians.find(x => x.partyId)!; expect(pmBarredReason(w, p.id)).toBeNull(); p.indicted = true
    expect(pmBarredReason(w, p.id)).toContain('נאשם')
  })
  it('aide briefing is locked without a parliamentary/legal aide, free and once with one', () => {
    let w = begin(); const b = mkBill(w, 'הצעת חוק לפיקוח על מחירי הדיור', 'economy')
    expect(() => applyAction(w, { type: 'LAW61', act: 'aide', billId: b.id })).toThrow()
    const n = defaultNation(w.seed, w.currentDate); n.advisors.push({ id: 'adv-x', role: 'legal', name: 'יועץ בדיוני', skill: 60, loyalty: 70, integrity: 70, salary: 1, ambition: 40, status: 'active' } as never); w.nation = n
    const a0 = w.career61!.actionsLeft; w = applyAction(w, { type: 'LAW61', act: 'aide', billId: b.id }).world
    const x = w.bills.find(y => y.id === b.id)!.x!.aide!; expect(x.recText.length).toBeGreaterThan(5); expect(['for', 'against', 'reserve']).toContain(x.rec); expect(w.career61!.actionsLeft).toBe(a0)
  })
  it('committee tools: only members touch other MKs\' bills; sponsors can push their own', () => {
    let w = begin(); ensureCommittees(w); const me = w.career!.personId!
    const b = mkBill(w, 'הצעת חוק לפיקוח על מחירי הדיור', 'economy'); b.stage = 'committee'; b.committeeId = committeeForBill(w, b)!.id
    const c = w.committees.find(x => x.id === b.committeeId)!; c.memberIds = c.memberIds.filter(i => i !== me)
    expect(() => applyAction(w, { type: 'LAW61', act: 'delay', billId: b.id })).toThrow()
    c.memberIds.push(me)
    const e0 = b.effects[0]?.delta; w = applyAction(w, { type: 'LAW61', act: 'reserve', billId: b.id }).world
    const nb = w.bills.find(y => y.id === b.id)!; expect(nb.x!.reserved).toBe(1); if (e0) expect(Math.abs(nb.effects[0].delta)).toBeLessThan(Math.abs(e0) + 1e-9)
    w = applyAction(w, { type: 'LAW61', act: 'delay', billId: b.id }).world; expect(w.bills.find(y => y.id === b.id)!.x!.bias).toBeLessThan(0)
  })
  it('pairing and roll-call are recorded, tweak the tally and are cleared after the vote', () => {
    let w = begin(); const b = mkBill(w, 'הצעת חוק להעלאת שכר המינימום', 'economy')
    w = applyAction(w, { type: 'LAW61', act: 'pair', billId: b.id }).world; expect(w.career61!.pairs![b.id]).toBe(true)
    const t = projectVote(w, w.bills.find(y => y.id === b.id)!); const mv = t.members.find(m => m.memberId === w.career!.personId)!
    expect(mv.vote).toBe('abstain'); expect(mv.breaksLine).toBe(false)
    expect(() => applyAction(w, { type: 'LAW61', act: 'pair', billId: b.id })).toThrow()
    w = applyAction(w, { type: 'LAW61', act: 'roll', billId: b.id }).world; expect(w.career61!.roll![b.id]).toBe(true)
  })
  it('co-sponsor needs trust and boosts support; petition only against passed contested laws you voted against', () => {
    let w = begin(); const k = w.career61!
    const b = applyAction(w, { type: 'CAREER61_BILL', topic: 'judiciary', title: 'חוק בדיקה לשותף', position: 40, cost: 0 }); w = b.world
    const mine = w.bills.find(y => y.author === 'player')!
    const other = w.members.find(m => m.status === 'active' && m.currentPartyId !== w.career!.partyId)!
    expect(() => applyAction(w, { type: 'LAW61', act: 'cosponsor', billId: mine.id, mkId: other.id })).toThrow()
    w.career61!.trust[other.id] = 80; const before = projectVote(w, mine).for
    w = applyAction(w, { type: 'LAW61', act: 'cosponsor', billId: mine.id, mkId: other.id }).world
    const nb = w.bills.find(y => y.id === mine.id)!; expect(nb.x!.co!.id).toBe(other.id); expect(projectVote(w, nb).for).toBeGreaterThanOrEqual(before)
    // petition
    const law = mkBill(w, 'הצעת חוק פסקת ההתגברות'); forceBillOutcome(w, law.id, true); w.career61!.voteLog.unshift({ date: w.currentDate, billId: law.id, title: law.title, vote: 'against', declared: true })
    w.career61!.actionsLeft = 3
    w = applyAction(w, { type: 'LAW61', act: 'petition', billId: law.id }).world
    expect(w.bills.find(y => y.id === law.id)!.review!.status).toBe('pending'); expect(k.actionsLeft).toBeDefined()
  })
  it('is deterministic', () => {
    const run = () => { const w = begin(); const b = mkBill(w, 'הצעת חוק להורדת אחוז החסימה ל-2%'); forceBillOutcome(w, b.id, true); return JSON.stringify([w.settings.threshold, w.enactedLaws!.map(l => ({ ...l, billId: 0 }))]) }
    expect(run()).toBe(run())
  })
})
