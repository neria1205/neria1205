import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { fieldAct, fieldMonth, fieldBlocked, FLD, billBoost, movementJoinBonus } from '../src/engine/field61'
import { endMonth } from '../src/engine/career61'
import type { GameState } from '../src/types'

const start = (opening: 'backbench' | 'activist' = 'backbench') => {
  const g = newDefaultGame('F61', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening, background: 'activism' as never, difficulty: 'normal', partyId: opening === 'backbench' ? p.id : undefined }).world
}
const clone = (w: GameState) => JSON.parse(JSON.stringify(w)) as GameState

describe('שטח ופעילות ציבורית', () => {
  it('every move costs one action and applies its effects through the action pipeline', () => {
    let w = start(); const left = w.career61!.actionsLeft; const rec = w.career!.recognition
    w = applyAction(w, { type: 'CAREER61_FIELD', act: 'demo' }).world
    expect(w.career61!.actionsLeft).toBe(left - 1); expect(w.career!.recognition).toBeGreaterThan(rec - 2)
    expect(() => applyAction(w, { type: 'CAREER61_FIELD', act: 'nope' })).toThrow()
  })
  it('house meeting needs a region and raises regional support', () => {
    const w = start(); expect(() => applyAction(w, { type: 'CAREER61_FIELD', act: 'houseMeeting' })).toThrow()
    const r = applyAction(w, { type: 'CAREER61_FIELD', act: 'houseMeeting', region: 'north' }).world
    expect(r.career61!.regionBonus?.north).toBeGreaterThan(0); expect(r.career61!.funds).toBe(w.career61!.funds + FLD.acts.houseMeeting.funds)
  })
  it('petition runs two months; reaching the target gives a headline and a bill boost', () => {
    const w = clone(start()); w.career!.recognition = 60; w.career!.network = 40
    fieldAct(w, 'petition', { topic: 'housing' }); expect(w.career61!.field!.petition).toBeTruthy()
    expect(fieldBlocked(w, 'petition')).toMatch(/כבר/)
    const news = w.news.length; w.career61!.month += 1; fieldMonth(w); expect(w.career61!.field!.petition).toBeTruthy()
    w.career61!.month += 1; const lines = fieldMonth(w)
    expect(w.career61!.field!.petition).toBeUndefined(); expect(lines.join()).toMatch(/חצתה/); expect(w.news.length).toBe(news + 1)
    expect(billBoost(w, 'society')).toBeGreaterThan(0); expect(billBoost(w, 'religion')).toBe(0)
  })
  it('a weak petition fails without a boost', () => {
    const w = clone(start()); w.career!.recognition = 0; w.career!.network = 0
    fieldAct(w, 'petition', { topic: 'cost' }); w.career61!.month += 2; fieldMonth(w); fieldMonth(w)
    expect(billBoost(w, 'economy')).toBe(0)
  })
  it('solidarity visit gives more during an active event', () => {
    const calm = clone(start()); calm.events = []; const a = calm.career!.recognition; fieldAct(calm, 'solidarity'); const dCalm = calm.career!.recognition - a
    const hot = clone(start()); hot.events = [{ ...(calm.events[0] ?? {}), id: 'e1', title: 'משבר', status: 'ongoing' } as never]; const b = hot.career!.recognition; fieldAct(hot, 'solidarity'); expect(hot.career!.recognition - b).toBeGreaterThan(dCalm)
  })
  it('court petition hurts coalition relations only for coalition members', () => {
    const w = clone(start()); const inCo = w.government.coalitionPartyIds.includes(w.career!.partyId!); const c0 = w.career!.closeness
    fieldAct(w, 'court'); if (inCo) expect(w.career!.closeness).toBeLessThan(c0 + 1); else expect(w.career!.closeness).toBe(c0)
  })
  it('fundraiser adds funds; conference builds a statesman image', () => {
    const w = clone(start()); const f0 = w.career61!.funds; fieldAct(w, 'fundraiser'); expect(w.career61!.funds).toBe(f0 + FLD.acts.fundraiser.funds)
    fieldAct(w, 'conference', { topic: 'econ' }); expect(w.career61!.field!.statesman).toBe(1)
  })
  it('the movement is only for non-MKs without a party; momentum grows and converts on joining', () => {
    expect(fieldBlocked(start('backbench'), 'movement')).toMatch(/מחוץ לכנסת/)
    const w = clone(start('activist')); expect(fieldBlocked(w, 'movement')).toBe('')
    fieldAct(w, 'movement'); const m0 = w.career61!.field!.movement!.momentum; w.career61!.month += 1; fieldMonth(w)
    expect(w.career61!.field!.movement!.momentum).toBeGreaterThan(m0); expect(fieldBlocked(w, 'movement')).toMatch(/כבר/)
    const inf = w.career!.influence; expect(movementJoinBonus(w)).toMatch(/בונוס/); expect(w.career!.influence).toBeGreaterThan(inf); expect(w.career61!.field!.movement).toBeUndefined()
  })
  it('a full month still ends cleanly after field activity and the state survives JSON', () => {
    let w = start(); w = applyAction(w, { type: 'CAREER61_FIELD', act: 'petition', topic: 'draft' }).world
    w = endMonth(clone(w)); w = endMonth(clone(w)); expect(JSON.parse(JSON.stringify(w.career61!.field))).toBeTruthy()
  })
})
