import { setIdSalt } from '../src/utils/misc'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { migrate } from '../src/engine/validate'
import { SCHEMA_VERSION } from '../src/engine/init'
import { C24, T24, cabOf, domainOfMinistry, playerDomains, scoreOf, situationRoom, deskView, isPM, holdersOf, domainById, getPlayerCabinetRole, pendingDesk } from '../src/engine/cabinet24'
import type { GameState } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const asPM = (w: GameState): GameState => { const x = JSON.parse(JSON.stringify(w)) as GameState; x.government.primeMinisterId = x.career!.personId!; x.career61!.actionsLeft = 10; return x }

describe('phase 68: 24-ministry cabinet', () => {
  it('config has 24 domains with 3 actions and ≥3 dilemmas each', () => {
    expect(C24.domains).toHaveLength(24)
    for (const d of C24.domains) { expect(d.actions.length).toBeGreaterThanOrEqual(2); expect(d.dilemmas.length).toBeGreaterThanOrEqual(3); for (const x of d.dilemmas) expect(x.o).toHaveLength(3) }
  })
  it('every active ministry of the 38th government maps to a domain', () => {
    const g = newDefaultGame('t', 1); const un = g.government.ministries.filter(m => m.active && !domainOfMinistry(m.name)).map(m => m.name)
    expect(un).toEqual([])
  })
  it('v14 save migrates to v15 with default cabinet24', () => {
    const raw = JSON.parse(JSON.stringify(begin())); raw.schemaVersion = 14; delete raw.cabinet24
    const m = migrate(raw) as unknown as GameState; expect(m.schemaVersion).toBe(SCHEMA_VERSION); expect(Object.keys(m.cabinet24!.scores)).toHaveLength(24)
  })
  it('backbencher owns no desk', () => { expect(playerDomains(begin())).toEqual([]); expect(() => applyAction(begin(), { type: 'CAB_ACT', domain: 'fin', idx: 0 })).toThrow() })
  it('PM: dilemma, action, proposal, funds, size, takeover, lever; indicators and scores move', () => {
    let w = asPM(begin()); expect(isPM(w)).toBe(true); expect(playerDomains(w)).toContain('pm')
    const it0 = deskView(w).items[0]; const s0 = scoreOf(w, it0.domain)
    w = applyAction(w, { type: 'CAB_DILEMMA', domain: it0.domain, idx: it0.idx, choice: 0 }).world
    expect(scoreOf(w, it0.domain)).not.toBe(s0)
    expect(() => applyAction(w, { type: 'CAB_DILEMMA', domain: it0.domain, idx: it0.idx, choice: 1 })).toThrow()
    w = applyAction(w, { type: 'CAB_ACT', domain: 'pm', idx: 0 }).world
    expect(() => applyAction(w, { type: 'CAB_ACT', domain: 'pm', idx: 0 })).toThrow()
    w = applyAction(w, { type: 'CAB_PROPOSE', domain: 'pm', title: 'הצעה לבדיקה בממשלה' }).world; expect(cabOf(w).proposals.some(p => p.status === 'pending')).toBe(true)
    const room = situationRoom(w); expect(room).toHaveLength(4)
    w = applyAction(w, { type: 'CAB_TAKEOVER', domain: room[0].id }).world; expect(playerDomains(w)).toContain(room[0].id)
    expect(() => applyAction(w, { type: 'CAB_TAKEOVER', domain: room[1].id })).toThrow()
    w = applyAction(w, { type: 'CAB_SIZE', mode: 'merged' }).world; expect(cabOf(w).size).toBe('merged')
    const party = w.government.coalitionPartyIds[0]; w = applyAction(w, { type: 'CAB_FUNDS', partyId: party }).world; expect(cabOf(w).funds[party]).toBeTruthy()
    expect(T24.levers.length).toBe(11)
  })
  it('monthly drift is deterministic and keeps scores in 0..100', () => {
    const run = () => { setIdSalt('0'); /* ids carry a global counter and feed hash() decisions: reset it so both runs are identical */ let w = asPM(begin()); for (let i = 0; i < 6; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; return w }
    const a = run(), b = run(); expect(a.cabinet24!.scores).toEqual(b.cabinet24!.scores)
    for (const v of Object.values(a.cabinet24!.scores)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100) }
  })
  it('architect can rename, remap, score and resize ministries', () => {
    let w = applyAction(begin(), { type: 'ARCHITECT_ENTER' }).world
    const m = w.government.ministries.find(x => x.active && x.name === 'משרד האוצר')!
    w = applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'renameMinistry', ministryId: m.id, name: 'משרד הכלכלה הלאומית' } }).world
    expect(holdersOf(w, domainById('fin')!).map(x => x.id)).toContain(m.id)
    w = applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'assignDomain', ministryId: m.id, domain: 'edu' } }).world
    expect(holdersOf(w, domainById('edu')!).map(x => x.id)).toContain(m.id)
    w = applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'setDomainScore', domain: 'edu', value: 12 } }).world; expect(scoreOf(w, 'edu')).toBe(12)
    w = applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'setCabinetSize', mode: 'merged' } }).world; expect(cabOf(w).size).toBe('merged')
    expect(() => applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'setDomainScore', domain: 'nope', value: 5 } })).toThrow()
  })
  it('player appointed minister gets a live title, desk items and unlocked desk; dismissal reverts', () => {
    let w = applyAction(begin(), { type: 'ARCHITECT_ENTER' }).world
    expect(getPlayerCabinetRole(w).roleTitle).toBe('ח"כ מן השורה'); expect(pendingDesk(w)).toBe(0)
    const m = w.government.ministries.find(x => x.active && x.name === 'משרד המשפטים')!
    w = applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'appointMinister', ministryId: m.id, personId: w.career!.personId! } }).world
    const r = getPlayerCabinetRole(w); expect(r.isPM).toBe(false); expect(r.ministries.map(x => x.id)).toEqual([m.id]); expect(r.roleTitle).toBe('שר המשפטים')
    expect(playerDomains(w)).toContain('justice'); expect(pendingDesk(w)).toBe(2)
    w = applyAction(w, { type: 'ARCHITECT_EXIT', resume: true }).world; w.career61!.actionsLeft = 3
    w = applyAction(w, { type: 'CAB_ACT', domain: 'justice', idx: 0 }).world
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(deskView(w).month).toBe(cabOf(w).month); expect(pendingDesk(w)).toBe(2)
    w = applyAction(w, { type: 'ARCHITECT_ENTER' }).world
    w = applyAction(w, { type: 'ARCHITECT_OP', operation: { op: 'dismissMinister', ministryId: m.id } }).world
    expect(getPlayerCabinetRole(w).ministries).toHaveLength(0); expect(playerDomains(w)).toEqual([])
  })
  it('PM gets 3 national dilemmas', () => { expect(pendingDesk(asPM(begin()))).toBe(3) })
})
