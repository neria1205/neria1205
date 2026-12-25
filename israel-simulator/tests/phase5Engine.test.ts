import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { getActiveCrisis, maybeTriggerEmergencyCrisis, isCabinetMember } from '../src/engine/emergencyCabinet'
import { getAvailableAspirations, aspirationRole, updateAspirationProgress } from '../src/engine/aspirations'
import { rivalPushbackMonth } from '../src/engine/ai'
import { getPublicRecord } from '../src/engine/publicRecord'
import { endMonth } from '../src/engine/career61'
import { migrate } from '../src/engine/validate'
import type { GameState } from '../src/types'

const start = (seed = 51): GameState => {
  const g = newDefaultGame('p5', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const makeMinister = (w: GameState) => { const m = w.government.ministries.find(x => x.active)!; m.ministerId = w.career!.personId ?? null; return w }

describe('5A emergency cabinet', () => {
  it('only ministers and the PM are eligible; the automatic roll respects the 8-month cooldown', () => {
    const w = start(); expect(isCabinetMember(w)).toBe(false); expect(maybeTriggerEmergencyCrisis(w)).toBeNull()
    makeMinister(w); expect(isCabinetMember(w)).toBe(true)
    w.indicators.coalitionStability = 0; w.indicators.securityCondition = 0; w.indicators.economyCondition = 0
    w.lastCrisisMonth = w.career61!.month - 3; expect(maybeTriggerEmergencyCrisis(w)).toBeNull() // cooldown
    w.lastCrisisMonth = w.career61!.month - 9; let hit = null; for (let i = 0; i < 60 && !hit; i++) { w.rngState = (w.rngState + 7919) >>> 0; hit = maybeTriggerEmergencyCrisis(w) }
    expect(hit).toBeTruthy(); expect(getActiveCrisis(w)).toBeTruthy()
  })
  it('3 stages via the architect trigger end in triumph (best path) and write an achievement', () => {
    let w = makeMinister(start()); w.career61!.funds = 100; w = applyAction(w, { type: 'ARCHITECT_ENTER' }).world
    w = applyAction(w, { type: 'ARCHITECT_CRISIS_TRIGGER', kind: 'security_escalation' }).world; expect(getActiveCrisis(w)!.stage).toBe(0)
    expect(() => applyAction(w, { type: 'ARCHITECT_CRISIS_TRIGGER', kind: 'national_strike' })).toThrow()
    const rep0 = w.career!.reputation
    for (let i = 0; i < 3; i++) w = applyAction(w, { type: 'CAREER61_CRISIS_DECIDE', optionId: 'balanced' }).world
    const c = w.activeCrisis!; expect(c.resolved).toBe(true); expect(c.history).toHaveLength(3); expect(c.outcome).toBe('triumph'); expect(getActiveCrisis(w)).toBeNull()
    expect(getPublicRecord(w).some(e => e.kind === 'achievement' && e.category === 'crisis_leadership')).toBe(true); expect(w.career!.reputation).toBeGreaterThan(rep0)
    expect(() => applyAction(w, { type: 'CAREER61_CRISIS_DECIDE', optionId: 'balanced' })).toThrow()
  })
  it('the evasive path ends in fallout and writes a scar; the trigger works regardless of cooldown', () => {
    let w = makeMinister(start()); w = applyAction(w, { type: 'ARCHITECT_ENTER' }).world; w.lastCrisisMonth = w.career61!.month
    w = applyAction(w, { type: 'ARCHITECT_CRISIS_TRIGGER', kind: 'national_strike' }).world; const rep0 = w.career!.reputation
    for (let i = 0; i < 3; i++) w = applyAction(w, { type: 'CAREER61_CRISIS_DECIDE', optionId: 'evasive' }).world
    expect(w.activeCrisis!.outcome).toBe('fallout'); expect(getPublicRecord(w).some(e => e.kind === 'scar' && e.category === 'crisis_leadership')).toBe(true); expect(w.career!.reputation).toBeLessThan(rep0)
  })
})

describe('5A annual aspirations', () => {
  it('offers three role-based aspirations; the role changes the list', () => {
    const w = start(); const a = getAvailableAspirations(w); expect(a).toHaveLength(3); expect(a.every(x => /[א-ת]/.test(x.title))).toBe(true)
    const r0 = aspirationRole(w); makeMinister(w); expect(aspirationRole(w)).toBe('minister'); expect(r0).not.toBe('minister'); expect(getAvailableAspirations(w).map(x => x.id)).not.toEqual(a.map(x => x.id))
  })
  it('pick, track and complete: rewards, a record achievement, then a new pick is allowed', () => {
    let w = start(); const k = w.career61!; const asp = getAvailableAspirations(w).find(x => x.targetType === 'grow_trust')!
    w = applyAction(w, { type: 'CAREER61_ASPIRATION_PICK', aspirationId: asp.id }).world; const a = w.annualAspiration!
    expect(a.status).toBe('active'); expect(a.dueMonth).toBe(a.startMonth + 12); expect(() => applyAction(w, { type: 'CAREER61_ASPIRATION_PICK', aspirationId: asp.id })).toThrow()
    updateAspirationProgress(w); expect(w.annualAspiration!.progress).toBe(0); const inf0 = w.career!.influence, rep0 = w.career!.reputation = 50
    w.career!.reputation = 100; w.career!.integrity = 100; w.career!.recognition = 100; void k; updateAspirationProgress(w)
    expect(w.annualAspiration!.status).toBe('completed'); expect(w.career!.reputation).toBeGreaterThan(rep0); expect(w.career!.influence).toBeGreaterThanOrEqual(inf0)
    expect(getPublicRecord(w).some(e => e.category === 'annual_aspiration')).toBe(true)
    const next = getAvailableAspirations(w)[0]; w = applyAction(w, { type: 'CAREER61_ASPIRATION_PICK', aspirationId: next.id }).world; expect(w.annualAspiration!.status).toBe('active')
  })
  it('an aspiration that is not met is marked missed at the deadline and the slot frees up', () => {
    let w = start(); const asp = getAvailableAspirations(w).find(x => x.targetType === 'pass_bills')!
    w = applyAction(w, { type: 'CAREER61_ASPIRATION_PICK', aspirationId: asp.id }).world; w.career61!.month = w.annualAspiration!.dueMonth; updateAspirationProgress(w)
    expect(w.annualAspiration!.status).toBe('missed'); w = applyAction(w, { type: 'CAREER61_ASPIRATION_PICK', aspirationId: asp.id }).world; expect(w.annualAspiration!.status).toBe('active')
    w = endMonth(w); expect(w.annualAspiration).toBeTruthy()
  })
})

describe('5A hard difficulty', () => {
  const run = (difficulty: 'normal' | 'hard') => {
    const w = start(); w.settings.difficulty = difficulty; const k = w.career61!; const me = w.parties.find(p => p.id === w.career!.partyId)!
    k.rivalBase = { seats: me.seats, month: k.month }; me.seats += 5; w.career!.integrity = 30
    const b = w.bills[0]; b.sponsorId = w.career!.personId ?? null; b.stage = 'committee'; b.delayTurns = 0
    for (let i = 0; i < 24; i++) { w.rngState = (w.rngState + 104729) >>> 0; rivalPushbackMonth(w); k.rivalBase = { seats: me.seats - 5, month: k.month } }
    return { moves: k.rivalMoves ?? 0, delay: b.delayTurns, notes: w.news.filter(n => n.outlet === 'הערכת מצב (בדיוני)' && /חסימה|מתקפה|לחץ/.test(n.headline)).length }
  }
  it('hard produces measurably more rival pushback than normal on the same seed, with Hebrew news notes', () => {
    const n = run('normal'), h = run('hard'); expect(n).toEqual({ moves: 0, delay: 0, notes: 0 })
    expect(h.moves).toBeGreaterThan(3); expect(h.delay).toBeGreaterThan(0); expect(h.notes).toBeGreaterThan(0)
  })
})

describe('5A legacy saves', () => {
  it('saves without activeCrisis / annualAspiration load and play on without errors', () => {
    const w = start(); delete (w as unknown as Record<string, unknown>).activeCrisis; delete (w as unknown as Record<string, unknown>).annualAspiration; delete (w as unknown as Record<string, unknown>).lastCrisisMonth
    const l = migrate(JSON.parse(JSON.stringify(w))) as unknown as GameState
    expect(getActiveCrisis(l)).toBeNull(); expect(() => updateAspirationProgress(l)).not.toThrow(); expect(() => endMonth(l)).not.toThrow(); expect(() => getAvailableAspirations(l)).not.toThrow()
  })
})
