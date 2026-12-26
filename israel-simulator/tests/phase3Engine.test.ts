import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { recordPublicMoment, getPublicRecord, getTopScars, getTopAchievements } from '../src/engine/publicRecord'
import { canStartDebate, startElectionDebate } from '../src/engine/debate'
import { getActionBudget, consumeAction } from '../src/engine/pools61'
import { streakMonth } from '../src/engine/momentum61'
import { getMomentumState } from '../src/engine/focus61'
import { counterOfferChance, inboxCandidates } from '../src/engine/inbox'
import { contactsOf } from '../src/engine/contactsRoster'
import { endMonth, publicTrust } from '../src/engine/career61'
import { migrate } from '../src/engine/validate'
import { settleMine, addPledge } from '../src/engine/pledges'
import type { GameState, DecisionState } from '../src/types'

const start = (seed = 33): GameState => {
  const g = newDefaultGame('p3', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const rec = (s: GameState, i: number, kind: 'scar' | 'achievement' = 'scar', weight: 1 | 2 | 3 = 2) => recordPublicMoment(s, { kind, category: kind === 'scar' ? 'pledge_broken' : 'flagship_bill', title: `רשומה ${i}`, quote: `ציטוט ${i}`, weight })

describe('3A public record', () => {
  it('records, dedups the same category+title within 60 days, caps at 20 keeping the heaviest', () => {
    const w = start(); expect(rec(w, 1)).toBeTruthy(); expect(rec(w, 1)).toBeUndefined(); expect(getPublicRecord(w)).toHaveLength(1)
    const later = recordPublicMoment(w, { kind: 'scar', category: 'pledge_broken', title: 'רשומה 1', quote: 'x', weight: 1, date: '2099-01-01' }); expect(later).toBeTruthy()
    rec(w, 2, 'scar', 3); for (let i = 3; i < 40; i++) rec(w, i, 'scar', 1)
    expect(getPublicRecord(w)).toHaveLength(20); expect(getPublicRecord(w).some(e => e.weight === 3)).toBe(true)
    expect(getTopScars(w, 2)[0].weight).toBe(3); expect(getTopAchievements(w)).toEqual([])
  })
  it('hooks: a broken player pledge becomes a scar', () => {
    const w = start(); const m = w.members.find(x => x.status === 'active' && x.id !== w.career!.personId)!
    const pl = addPledge(w, { memberId: m.id, dir: 'mine', kind: 'vote', text: 'לתמוך בחוק', dueDate: '2030-01-01', reliable: true }); settleMine(w, pl, false)
    expect(getPublicRecord(w).some(e => e.category === 'pledge_broken' && e.kind === 'scar')).toBe(true)
  })
  it('architect add/remove', () => {
    let w = start(); expect(() => applyAction(w, { type: 'ARCHITECT_RECORD_ADD', kind: 'scar', category: 'architect_custom', title: 'כתם' })).toThrow()
    w = applyAction(w, { type: 'ARCHITECT_ENTER' }).world; w = applyAction(w, { type: 'ARCHITECT_RECORD_ADD', kind: 'achievement', category: 'architect_custom', title: 'הישג מותאם', weight: 3 }).world
    const e = getPublicRecord(w)[0]; expect(e.kind).toBe('achievement'); w = applyAction(w, { type: 'ARCHITECT_RECORD_REMOVE', id: e.id }).world; expect(getPublicRecord(w)).toHaveLength(0)
    expect(() => applyAction(w, { type: 'ARCHITECT_RECORD_REMOVE', id: 'nope' })).toThrow()
  })
})

describe('3A debate', () => {
  const campaign = (w: GameState) => { w.phase = 'campaign'; w.activeDebate = null; return w }
  it('is only available during a campaign', () => { const w = start(); expect(canStartDebate(w)).toBe(false); expect(() => startElectionDebate(w)).toThrow(); expect(canStartDebate(campaign(w))).toBe(true) })
  it('3 rounds with a populated record: scars and an achievement are quoted, deltas bounded, completes after round 3', () => {
    let w = campaign(start()); rec(w, 1, 'scar', 3); rec(w, 2, 'scar', 2); rec(w, 3, 'achievement', 2)
    w = applyAction(w, { type: 'CAREER61_DEBATE_START' }).world; const d = w.activeDebate!; expect(d.rounds).toHaveLength(3)
    expect(d.rounds[0].question).toContain('רשומה 1'); expect(d.rounds[2].recordId).toBe(getTopAchievements(w, 1)[0].id); expect(d.rounds.every(r => r.attackerName.length > 1)).toBe(true)
    expect(canStartDebate(w)).toBe(false); const pt0 = w.indicators.publicTrust
    for (const t of ['own_it', 'counter_attack', 'pivot_achievement'] as const) {
      w = applyAction(w, { type: 'CAREER61_DEBATE_ANSWER', tactic: t }).world; const r = w.activeDebate!.rounds.find(x => x.chosen === t)!
      expect(r.trustDelta!).toBeGreaterThanOrEqual(-5); expect(r.trustDelta!).toBeLessThanOrEqual(6); expect(r.popDelta!).toBeGreaterThanOrEqual(-1.2); expect(r.popDelta!).toBeLessThanOrEqual(1.5)
    }
    expect(w.activeDebate!.completed).toBe(true); expect(w.indicators.publicTrust).not.toBe(pt0)
    expect(w.parties.reduce((n, p) => n + p.popularity, 0)).toBeGreaterThan(99); expect(w.parties.reduce((n, p) => n + p.popularity, 0)).toBeLessThan(101)
    expect(() => applyAction(w, { type: 'CAREER61_DEBATE_ANSWER', tactic: 'own_it' })).toThrow(); expect(getPublicRecord(w).some(e => e.usedInDebate)).toBe(true)
  })
  it('empty record falls back to macro questions; pivot without an achievement scores worse than a real pivot; deterministic', () => {
    const run = () => { let w = campaign(start()); w = applyAction(w, { type: 'CAREER61_DEBATE_START' }).world; expect(w.activeDebate!.rounds.every(r => !r.recordId)).toBe(true)
      return applyAction(w, { type: 'CAREER61_DEBATE_ANSWER', tactic: 'pivot_achievement' }).world.activeDebate!.rounds[0] }
    const a = run(); const b = run(); expect(a).toEqual(b)
    let w = campaign(start()); rec(w, 9, 'achievement', 3); w = applyAction(w, { type: 'CAREER61_DEBATE_START' }).world
    const withAch = applyAction(w, { type: 'CAREER61_DEBATE_ANSWER', tactic: 'pivot_achievement' }).world.activeDebate!.rounds[0]
    expect(withAch.trustDelta!).toBeGreaterThan(a.trustDelta!)
  })
})

describe('3B action budget', () => {
  it('2 strategic + 2 routine, actionsLeft stays the sum, pools are distinct', () => {
    const w = start(); const k = w.career61!; k.actionsMax = 4; k.actionsLeft = 4; k.strategicActionsLeft = undefined; k.routineActionsLeft = undefined; k.strategicActionsMax = undefined; k.routineActionsMax = undefined
    expect(getActionBudget(w)).toEqual({ strategicLeft: 2, strategicMax: 2, routineLeft: 2, routineMax: 2, totalLeft: 4 })
    consumeAction(w, 'routine'); consumeAction(w, 'routine'); expect(k.actionsLeft).toBe(2); expect(() => consumeAction(w, 'routine')).toThrow('נגמרו הפעולות השוטפות החודש')
    consumeAction(w, 'strategic'); consumeAction(w, 'strategic'); expect(k.actionsLeft).toBe(0); expect(() => consumeAction(w, 'strategic')).toThrow('נגמרו המהלכים האסטרטגיים החודש')
  })
  it('applyAction charges the right pool; an exhausted routine pool blocks routine acts while strategic remain', () => {
    let w = start(); const k = w.career61!; k.actionsMax = 4; k.actionsLeft = 4; k.funds = 500; const mk = w.members.find(m => m.status === 'active' && m.id !== w.career!.personId)!.id
    const talk = { type: 'CAREER61_ACT', act: 'talk', targetId: mk } as never
    w = applyAction(w, talk).world; w = applyAction(w, talk).world; const b = getActionBudget(w); expect(b.routineLeft).toBe(0); expect(b.strategicLeft).toBe(2); expect(w.career61!.actionsLeft).toBe(2)
    expect(() => applyAction(w, talk)).toThrow(/השוטפות/)
    w = applyAction(w, { type: 'CAREER61_CAMP', act: 'rally' } as never).world; expect(getActionBudget(w).strategicLeft).toBe(1); expect(w.career61!.actionsLeft).toBe(1)
    const e = endMonth(w); expect(getActionBudget(e)).toMatchObject({ strategicLeft: 2, routineLeft: 2, totalLeft: 4 })
  })
  it('legacy saves without the new fields initialize lazily from actionsLeft', () => {
    const w = start(); const k = w.career61!; k.actionsMax = 4; k.actionsLeft = 3
    for (const f of ['strategicActionsLeft', 'strategicActionsMax', 'routineActionsLeft', 'routineActionsMax', 'pools'] as const) delete (k as unknown as Record<string, unknown>)[f]
    const l = migrate(JSON.parse(JSON.stringify(w))) as unknown as GameState; const b = getActionBudget(l)
    expect(b.totalLeft).toBe(3); expect(b.strategicLeft + b.routineLeft).toBe(l.career61!.actionsLeft); expect(b.strategicMax + b.routineMax).toBe(4)
  })
})

describe('3B momentum', () => {
  const trend = (w: GameState, d: 'up' | 'down') => { const k = w.career61!; const now = publicTrust(w); k.popHistory = [{ trust: d === 'up' ? now - 8 : now + 8 } as never, { trust: now } as never] }
  it('three consecutive up months activate surge (+1 routine action), three down months activate slump', () => {
    const w = start(); const k = w.career61!; const base = getActionBudget(w).routineMax
    for (let i = 0; i < 3; i++) { trend(w, 'up'); k.month += 1; streakMonth(w) }
    expect(k.momentumStreak).toBe(3); expect(k.activeMomentumEffect).toBe('surge'); expect(getActionBudget(w).routineMax).toBe(base + 1); expect(w.career61!.actionsLeft).toBe(getActionBudget(w).totalLeft)
    expect(getMomentumState(w)).toMatchObject({ effect: 'surge', streak: 3 })
    const e = endMonth(w); expect(getActionBudget(e).routineMax).toBeLessThanOrEqual(base + 1)
    const s = start(); const u0 = s.parties.find(p => p.id === s.career!.partyId)!.unity
    for (let i = 0; i < 3; i++) { trend(s, 'down'); s.career61!.month += 1; streakMonth(s) }
    expect(s.career61!.momentumStreak).toBe(-3); expect(s.career61!.activeMomentumEffect).toBe('slump'); expect(s.parties.find(p => p.id === s.career!.partyId)!.unity).toBeLessThan(u0)
    s.career61!.popHistory = [{ trust: publicTrust(s) } as never]; streakMonth(s); expect(s.career61!.activeMomentumEffect).toBeNull(); expect(s.career61!.momentumStreak).toBe(-2)
  })
})

describe('3C counter-offers', () => {
  const withTrade = (w: GameState): DecisionState => {
    const ct = contactsOf(w).find(c => c.cat === 'union_civic')!; const k = w.career61!; (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }).rel[ct.id] = 60
    const d = { id: 'ib-c1', month: k.month, triggerType: 'union_civic_influencer_collab', senderType: 'contact', senderId: ct.id, senderName: ct.name, senderRole: ct.role, senderTrust: 60, title: 'שיתוף פעולה', body: 'b', contextReason: 'c', payload: { contactId: ct.id },
      choices: [{ id: 'collab', label: 'שיתוף פעולה', hint: 'h', tone: 'primary', costFunds: 10 }, { id: 'quiet', label: 'שקט', hint: 'h' }, { id: 'no', label: 'לא', hint: 'h' }] } as DecisionState
    k.decision = d; return d
  }
  it('chance is deterministic, bounded and rises with trust; ineligible messages give 0', () => {
    const w = start(); const d = withTrade(w); const a = counterOfferChance(w, d.id, 'soften_cost'); expect(a).toEqual(counterOfferChance(w, d.id, 'soften_cost')); expect(a.pct).toBeGreaterThanOrEqual(5); expect(a.pct).toBeLessThanOrEqual(90); expect(a.summary.length).toBeGreaterThan(5)
    expect(counterOfferChance(w, d.id, 'demand_endorsement').pct).toBeLessThanOrEqual(a.pct)
    const k = w.career61!; k.crm!.rel[d.senderId!] = 95; expect(counterOfferChance(w, d.id, 'soften_cost').pct).toBeGreaterThan(a.pct)
    expect(counterOfferChance(w, 'missing', 'soften_cost').pct).toBe(0); d.triggerType = 'mk_defect_offer'; expect(counterOfferChance(w, d.id, 'soften_cost').pct).toBe(0)
  })
  it('accept resolves on better terms; reject costs trust; a second counter on the same message is blocked', () => {
    let acc = 0, rej = 0
    for (let i = 0; i < 40 && (!acc || !rej); i++) {
      const w = start(); w.rngState = (w.rngState + i * 7919) >>> 0; const d = withTrade(w); const cid = d.senderId!; const rel0 = w.career61!.crm!.rel[cid]; w.career61!.funds = 100
      const r = applyAction(w, { type: 'CAREER61_INBOX_COUNTER', msgId: d.id, kind: 'soften_cost' }).world
      const log = r.career61!.decisionLog?.[0]
      if (log && log.lines.some(l => l.includes('העלות ירדה'))) { acc++; expect(r.career61!.decision).toBeUndefined(); expect(r.career61!.funds).toBeGreaterThan(100 - 10) }
      else { rej++; expect(r.career61!.crm!.rel[cid]).toBeLessThanOrEqual(rel0 - 3); const still = r.career61!.decision; if (still) { expect(still.countered).toBe(true); expect(() => applyAction(r, { type: 'CAREER61_INBOX_COUNTER', msgId: still.id, kind: 'demand_endorsement' })).toThrow(/כבר הגשתם/) } }
    }
    expect(acc).toBeGreaterThan(0); expect(rej).toBeGreaterThan(0)
  })
  it('a message that is not in the inbox cannot be countered', () => { const w = start(); expect(() => applyAction(w, { type: 'CAREER61_INBOX_COUNTER', msgId: 'zzz', kind: 'soften_cost' })).toThrow(); void inboxCandidates })
})
