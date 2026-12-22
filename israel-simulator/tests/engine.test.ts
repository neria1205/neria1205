import { describe, it, expect } from 'vitest'
import 'fake-indexeddb/auto'
import { newGame } from '../src/engine/init'
import { validateElection, allocateSeats, hemicycle } from '../src/engine/seats'
import { majorityInfo, checkConsistency, coalitionSeats, oppositionSeats } from '../src/engine/coalition'
import { appointMinister, dismissMinister, createMinistry, renameMinistry, mergeMinistries, setPrimeMinister, createPolitician } from '../src/engine/government'
import { checkFormation, confirmGovernment } from '../src/engine/formation'
import { processDecision } from '../src/engine/consequences'
import { advanceTurn } from '../src/engine/turn'
import { confirmElection, runCampaign } from '../src/engine/campaign'
import { createParty, mergeParties, splitParty, setCoalition, dissolveKnesset, removeParty } from '../src/engine/commands'
import { exportSave, parseSaveFile, validateState } from '../src/engine/validate'
import { saveGame, loadGame, listSaves } from '../src/store/persistence'
import { clone, sum } from '../src/utils/misc'
import { colorMap } from '../src/utils/partyColors'
import { applyPolicy } from '../src/engine/policy'
import { CUSTOM_OPTION_SUFFIX } from '../src/engine/eventgen'
import type { GameState } from '../src/types'

function formed(seed = 7): GameState {
  const g = newGame('t', seed)
  const res = Object.fromEntries(g.parties.map(p => [p.id, p.seats]))
  confirmElection(g, res)
  setPrimeMinister(g, 'p-netanyahu')
  g.government.coalitionPartyIds = ['likud', 'shas', 'utj', 'otzma', 'rzp', 'beiteinu', 'beyachad']
  appointMinister(g, 'min-2', 'p-smotrich')
  confirmGovernment(g)
  return g
}

describe('elections', () => {
  it('default seats total 120', () => { const g = newGame('t', 1); expect(sum(g.parties.map(p => p.seats))).toBe(120) })
  it('validates totals and threshold', () => {
    const g = newGame('t', 1)
    expect(validateElection(g.parties, g.settings).valid).toBe(true)
    const bad = clone(g.parties); bad[0].seats += 3
    const v = validateElection(bad, g.settings); expect(v.valid).toBe(false); expect(v.total).toBe(123)
    const low = clone(g.parties); low[0].seats -= 2; low[1].seats = 2 + low[1].seats - 0
    low[2].seats = 1; low[0].seats += 11 - 0; // total drifts; just check threshold message
    expect(validateElection([{ id: 'a', name: 'A', seats: 3 }, { id: 'b', name: 'B', seats: 117 }], { threshold: 3.25, omnipotent: false }).errors.some(e => e.includes('אחוז החסימה'))).toBe(true)
    expect(validateElection([{ id: 'a', name: 'A', seats: 3 }, { id: 'b', name: 'B', seats: 117 }], { threshold: 3.25, omnipotent: true }).valid).toBe(true)
  })
  it('allocates exactly 120', () => { const a = allocateSeats({ a: 33.3, b: 33.3, c: 33.4, d: 1 }, 3.25); expect(sum(Object.values(a))).toBe(120); expect(a.d).toBeUndefined() })
  it('hemicycle has n seats', () => { for (const n of [1, 7, 120]) expect(hemicycle(n).length).toBe(n) })
  it('adds, merges, splits, removes parties keeping 120', () => {
    let g = newGame('t', 1)
    g = createParty(g, { name: 'New', hebrewName: 'חדשה', color: '#123456', seats: 5, takeSeatsFrom: 'likud' }).state
    expect(sum(g.parties.map(p => p.seats))).toBe(120)
    const id = g.parties[g.parties.length - 1].id
    g = splitParty(g, 'yashar', 4, 'פלג', '#abcdef').state
    expect(sum(g.parties.map(p => p.seats))).toBe(120)
    g = mergeParties(g, 'shas', 'utj', 'חרדים', '#654321').state
    expect(g.parties.find(p => p.id === 'shas')!.seats).toBe(13)
    expect(g.parties.some(p => p.id === 'utj')).toBe(false)
    expect(() => removeParty(clone(g), id)).not.toThrow()
    expect(() => createParty(g, { name: 'x', hebrewName: 'x', color: 'bad', seats: 0 })).toThrow()
  })
})

describe('coalition & government', () => {
  it('computes majority, minority and rebel-adjusted support', () => {
    const g = formed()
    const m = majorityInfo(g); expect(m.paper).toBe(72); expect(m.hasMajority).toBe(true)
    expect(coalitionSeats(g) + oppositionSeats(g)).toBe(120)
    const g2 = setCoalition(setCoalition(g, 'beiteinu', false).state, 'beyachad', false).state; expect(majorityInfo(g2).paper).toBe(53); expect(majorityInfo(g2).minority).toBe(true)
    expect(checkConsistency(g2)).toEqual([])
  })
  it('requires explicit minority acceptance', () => {
    const g = newGame('t', 1); confirmElection(g, Object.fromEntries(g.parties.map(p => [p.id, p.seats])))
    setPrimeMinister(g, 'p-netanyahu'); g.government.coalitionPartyIds = ['likud']
    expect(checkFormation(g).ok).toBe(false)
    g.government.minorityAccepted = true; expect(checkFormation(g).ok).toBe(true)
  })
  it('appoints, dismisses, forbids double portfolios, merges and renames ministries', () => {
    const g = formed()
    expect(() => appointMinister(g, 'min-3', 'p-smotrich')).toThrow(/כבר מכהן/)
    appointMinister(g, 'min-3', 'p-smotrich', { allowMultiple: true })
    dismissMinister(g, 'min-3'); expect(g.government.ministries.find(m => m.id === 'min-3')!.ministerId).toBeNull()
    expect(() => appointMinister(g, 'min-4', 'p-golan')).toThrow(/אינה בקואליציה/)
    const m = createMinistry(g, 'משרד בדיקה'); renameMinistry(g, m.id, 'משרד חדש'); expect(g.government.ministries.at(-1)!.name).toBe('משרד חדש')
    mergeMinistries(g, 'min-3', 'min-2'); expect(g.government.ministries.find(x => x.id === 'min-3')!.active).toBe(false)
    expect(() => createPolitician(g, { name: '', partyId: null })).toThrow()
  })
})

describe('simulation', () => {
  it('formation starts turn 1 with exactly four options', () => {
    const g = formed(); expect(g.phase).toBe('simulation'); const e = g.events.find(x => x.id === g.currentEventId)!
    expect(e.availableDecisions).toHaveLength(4); expect(e.availableDecisions[3].kind).toBe('custom')
  })
  it('processes decisions: explained changes, no mutation of input, can persist crises', () => {
    const g = formed(); const snap = JSON.stringify(g)
    const e = g.events.find(x => x.id === g.currentEventId)!
    const { state, report } = processDecision(g, { optionId: e.availableDecisions[0].id })
    expect(JSON.stringify(g)).toBe(snap)
    expect(state.historicalDecisions).toHaveLength(1); expect(report.changes.every(c => c.reasons.length > 0)).toBe(true)
    expect(['resolved', 'ongoing']).toContain(state.events.find(x => x.id === e.id)!.status)
    expect(() => processDecision(state, { optionId: e.availableDecisions[0].id })).toThrow(/כבר התקבלה/)
  })
  it('custom decisions require text and are interpreted', () => {
    const g = formed(); const e = g.events.find(x => x.id === g.currentEventId)!
    expect(() => processDecision(g, { optionId: e.id + CUSTOM_OPTION_SUFFIX, customText: '' })).toThrow()
    const r = processDecision(g, { optionId: e.availableDecisions[3].id, customText: 'להוריד מסים ולהגדיל השקעות בתשתיות', extraInstructions: 'בהדרגה' })
    expect(r.report.interpretation).toContain('הפחתת מסים'); expect(r.state.historicalDecisions[0].customText).toBeTruthy()
  })
  it('requires a decision before advancing; advances the date and keeps history', () => {
    let g = formed(); expect(() => advanceTurn(g)).toThrow(/החלטה/)
    const e = g.events.find(x => x.id === g.currentEventId)!
    g = processDecision(g, { optionId: e.availableDecisions[1].id }).state
    const before = g.currentDate; const r = advanceTurn(g)
    expect(r.state.currentDate > before).toBe(true); expect(r.state.currentTurn).toBe(2)
    expect(r.state.events.length).toBeGreaterThanOrEqual(2); expect(r.state.events.find(x => x.id === e.id)).toBeTruthy()
  })
  it('long run keeps invariants, ≤5 ongoing, and is reproducible by seed', () => {
    const run = (seed: number) => {
      let g = formed(seed)
      for (let i = 0; i < 30 && g.phase === 'simulation'; i++) {
        const e = g.events.find(x => x.id === g.currentEventId)!
        g = processDecision(g, { optionId: e.availableDecisions[i % 3].id }).state
        if (g.phase !== 'simulation') break
        g = advanceTurn(g).state
        expect(checkConsistency(g)).toEqual([])
        expect(g.events.filter(x => x.status === 'ongoing' && x.id !== g.currentEventId).length).toBeLessThanOrEqual(5)
        for (const k of Object.values(g.indicators)) { expect(k).toBeGreaterThanOrEqual(0); expect(k).toBeLessThanOrEqual(100) }
        if (g.phase === 'simulation') { const ad = g.events.find(x => x.id === g.currentEventId)!.availableDecisions; expect(ad.length).toBeGreaterThanOrEqual(4); expect(ad[ad.length - 1].kind).toBe('custom') }
      }
      return JSON.stringify(g.indicators) + g.currentDate
    }
    expect(run(11)).toBe(run(11))
  })
  it('economic policy schedules delayed effects', () => {
    const g = formed(); const r = applyPolicy(g, 'infra'); expect(r.state.scheduled.length).toBe(2)
    expect(r.report.changes.length).toBeGreaterThan(0)
  })
  it('dissolving the Knesset opens a campaign; election resets government', () => {
    let g = formed(); g = dissolveKnesset(g).state; expect(g.phase).toBe('campaign')
    const d0 = g.currentDate; runCampaign(g, 4); expect(g.currentDate > d0).toBe(true); expect(g.campaign!.weeksLeft).toBe(8)
    const res = Object.fromEntries(g.parties.map(p => [p.id, p.seats])); res.likud = 20; res.yashar = 28
    confirmElection(g, res); expect(g.phase).toBe('formation'); expect(g.currentKnesset).toBe(27); expect(g.government.coalitionPartyIds).toEqual([])
    expect(g.electionHistory).toHaveLength(2)
  })
})

describe('colours', () => {
  it('registry returns each party its own colour', () => { const g = newGame('t', 1); const m = colorMap(g.parties); expect(m.likud).toBe('#2364AA'); expect(m.otzma).toBe('#E6B52D') })
})

describe('persistence', () => {
  it('saves, loads, lists via IndexedDB', async () => {
    const g = formed(); await saveGame(g); const l = await loadGame(g.id)
    expect(l.currentTurn).toBe(g.currentTurn); expect((await listSaves()).length).toBe(1)
  })
  it('export/import roundtrip and invalid saves are rejected', () => {
    const g = formed(); const back = parseSaveFile(exportSave(g)); expect(back.id).toBe(g.id)
    expect(() => parseSaveFile('not json')).toThrow(/JSON/)
    expect(() => parseSaveFile('{"format":"x"}')).toThrow()
    const bad = JSON.parse(exportSave(g)); bad.state.parties[0].seats += 1; expect(() => parseSaveFile(JSON.stringify(bad))).toThrow(/120/)
    const dup = JSON.parse(exportSave(g)); dup.state.parties[1].id = dup.state.parties[0].id; expect(() => parseSaveFile(JSON.stringify(dup))).toThrow(/כפול/)
    const ref = JSON.parse(exportSave(g)); ref.state.government.coalitionPartyIds.push('ghost'); expect(() => parseSaveFile(JSON.stringify(ref))).toThrow(/שאינה קיימת/)
    const missing = JSON.parse(exportSave(g)); delete missing.state.economy; expect(() => validateState(missing.state)).toThrow(/חובה/)
  })
  it('migrates v1 saves', () => {
    const g = JSON.parse(JSON.stringify(formed())); g.schemaVersion = 1; delete g.economy.budgetOverdueMonths
    expect(validateState(g).economy.budgetOverdueMonths).toBe(0)
  })
})

describe('fuzz', () => {
  it('survives many seeds with random decisions, policies and commands', () => {
    const { POLICIES } = policyMod
    for (let seed = 1; seed <= 12; seed++) {
      let g = formed(seed * 13)
      g.settings.turnLength = (['week', 'month', 'quarter', 'halfyear'] as const)[seed % 4]
      for (let t = 0; t < 40; t++) {
        if (g.phase === 'campaign') {
          const proposal = (() => { const c = clone(g); holdElectionFor(c); return c.campaign!.proposal! })()
          confirmElection(g, proposal)
          g.government.primeMinisterId = null
          setPrimeMinister(g, 'p-eisenkot'); g.government.coalitionPartyIds = g.parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats).slice(0, 5).map(p => p.id)
          g.government.minorityAccepted = true
          confirmGovernment(g); continue
        }
        const e = g.events.find(x => x.id === g.currentEventId)!
        const idx = (seed + t) % 4
        const r = processDecision(g, { optionId: e.availableDecisions[idx].id, customText: idx === 3 ? 'להגדיל תקציב הבריאות ולפתוח במשא ומתן' : undefined })
        g = r.state
        if (t % 7 === 3 && g.phase === 'simulation') g = applyPolicy(g, POLICIES[t % POLICIES.length].id).state
        if (t % 11 === 5 && g.phase === 'simulation' && g.parties.some(p => p.id === 'utj')) g = setCoalition(g, 'utj', false).state
        if (g.phase === 'simulation') g = advanceTurn(g).state
        expect(checkConsistency(g)).toEqual([])
        expect(() => validateState(JSON.parse(JSON.stringify(g)))).not.toThrow()
        for (const v of Object.values(g.indicators)) expect(Number.isFinite(v)).toBe(true)
        for (const v of Object.values(g.economy)) expect(typeof v === 'boolean' || typeof v === 'object' || Number.isFinite(v)).toBe(true)
        const co = new Set(g.government.coalitionPartyIds); expect(g.government.externalSupportPartyIds.some(x => co.has(x))).toBe(false)
      }
    }
  }, 60000)
})
import { holdElection as holdElectionFor } from '../src/engine/campaign'
import * as policyMod from '../src/engine/policy'
