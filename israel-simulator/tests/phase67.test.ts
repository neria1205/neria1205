import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { migrate } from '../src/engine/validate'
import { SCHEMA_VERSION } from '../src/engine/init'
import { gnd } from '../src/utils/gender'
import { P67, alignedMks, callsLeft, campOf } from '../src/engine/phase67'
import type { GameState } from '../src/types'

const begin = (bg: 'law' | 'economist' | 'media' = 'law', gender?: 'm' | 'f'): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: bg, difficulty: 'normal', partyId: party.id, gender }).world
}

describe('phase 67', () => {
  it('gnd applies Hebrew gender forms', () => {
    expect(gnd('אלוף/ה במילואים', 'f')).toBe('אלופה במילואים'); expect(gnd('אלוף/ה במילואים', 'm')).toBe('אלוף במילואים')
    expect(gnd('פעיל/ה חברתי/ת', 'f')).toBe('פעילה חברתית'); expect(gnd('כלכלן/ית', 'f')).toBe('כלכלנית'); expect(gnd('עורך/ת דין', 'f')).toBe('עורכת דין'); expect(gnd('עורך/ת דין', undefined)).toBe('עורך/ת דין')
  })
  it('backgrounds: economist and media perks, gender stored', () => {
    const e = begin('economist', 'f'); expect(e.career61!.gender).toBe('f'); expect(e.career61!.funds).toBeGreaterThan(begin('law').career61!.funds)
    expect(Object.keys(begin('media').career61!.social?.gained ?? {}).length).toBeGreaterThan(0)
  })
  it('v13 save migrates to v14 with camp, crm, brewing', () => {
    const g = begin(); const raw = JSON.parse(JSON.stringify(g)); raw.schemaVersion = 13; delete raw.career61.camp; delete raw.career61.crm; delete raw.career61.brewing
    const m = migrate(raw) as unknown as GameState; expect(m.schemaVersion).toBe(SCHEMA_VERSION); expect(m.career61!.camp!.power).toBe(20); expect(m.career61!.crm!.callsUsed).toBe(0); expect(m.career61!.brewing).toEqual([])
  })
  it('rally costs 1 action + funds; ultimatum locked without aligned MKs; calls are free up to 3', () => {
    let w = begin(); w.career61!.funds = 100; const a0 = w.career61!.actionsLeft; const p0 = campOf(w).power
    w = applyAction(w, { type: 'CAREER61_CAMP', act: 'rally' }).world
    expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(w.career61!.funds).toBe(100 - P67.camp.rallyCostFunds); expect(w.career61!.camp!.power).toBeGreaterThan(p0)
    if (alignedMks(w).length < P67.camp.ultimatumAligned) expect(() => applyAction(w, { type: 'CAREER61_CAMP', act: 'ultimatum' })).toThrow()
    const id = P67.contacts[0].id; const a1 = w.career61!.actionsLeft
    for (let i = 0; i < 3; i++) w = applyAction(w, { type: 'CAREER61_CRM', contactId: id, act: 'call' }).world
    expect(w.career61!.actionsLeft).toBe(a1); expect(callsLeft(w)).toBe(0); expect(() => applyAction(w, { type: 'CAREER61_CRM', contactId: id, act: 'call' })).toThrow()
    w = applyAction(w, { type: 'CAREER61_CRM', contactId: id, act: 'meet' }).world; expect(w.career61!.actionsLeft).toBe(a1 - 1)
  })
  it('brewing: a storyline appears at month end, can be intervened on, and erupts/defuses on schedule', () => {
    let w = begin(); w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    const b = w.career61!.brewing!.find(x => !x.done)!; expect(b).toBeTruthy(); expect(b.eruptMonth - b.startMonth).toBeGreaterThanOrEqual(P67.brewing.durMin)
    w = applyAction(w, { type: 'CAREER61_BREW', id: b.id }).world; expect(w.career61!.brewing!.find(x => x.id === b.id)!.intervened).toBe(true)
    for (let i = 0; i < 5; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(w.career61!.brewing!.find(x => x.id === b.id)!.done).toBe('defused')
  })
})
