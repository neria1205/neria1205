import { describe, it, expect } from 'vitest'
import { newGame } from '../src/engine/init'
import { saveDraft, loadDraft, applyPreset, PRESETS, distribution, reviewCabinet } from '../src/engine/cabinet'
import { setPartyRole, setPartyStrategy, defectionRisk, holdInternalElection, partyMembers, validateMembers } from '../src/engine/members'
import { majorityInfo } from '../src/engine/coalition'
import { GameError } from '../src/types'

const fresh = () => newGame('t', 21)
describe('cabinet builder', () => {
  it('every preset yields a valid coalition and a PM from it', () => {
    for (const pr of PRESETS) {
      const s = fresh(); applyPreset(s, pr.id)
      expect(s.government.coalitionPartyIds.length).toBeGreaterThan(0)
      const pm = s.politicians.find(p => p.id === s.government.primeMinisterId)
      expect(pm && s.government.coalitionPartyIds.includes(pm.partyId!)).toBe(true)
    }
  })
  it('right-religious preset has a majority; minority preset reports an error until accepted', () => {
    const s = fresh(); applyPreset(s, 'right-religious'); expect(majorityInfo(s).paper).toBe(53)
    const t = fresh(); applyPreset(t, 'minority'); expect(reviewCabinet(t).errors.length).toBeGreaterThan(0)
  })
  it('saves and loads a draft', () => {
    const s = fresh(); applyPreset(s, 'unity'); saveDraft(s)
    const before = [...s.government.coalitionPartyIds]
    applyPreset(s, 'minority'); expect(s.government.coalitionPartyIds).not.toEqual(before)
    loadDraft(s); expect(s.government.coalitionPartyIds).toEqual(before)
    expect(() => loadDraft(fresh())).toThrow(GameError)
  })
  it('distribution covers every coalition party', () => {
    const s = fresh(); applyPreset(s, 'right-religious')
    expect(distribution(s).map(d => d.partyId).sort()).toEqual([...s.government.coalitionPartyIds].sort())
  })
})
describe('party war-room engine', () => {
  it('roles, strategy, defection risk and internal election keep data valid', () => {
    const s = fresh(); const p = s.parties.find(x => x.id === 'likud')!; const ms = partyMembers(s, p.id)
    setPartyRole(s, p.id, 'deputy', ms[1].id); expect(p.deputyId).toBe(ms[1].id)
    expect(() => setPartyRole(s, p.id, 'deputy', partyMembers(s, 'shas')[0].id)).toThrow(GameError)
    setPartyStrategy(s, p.id, { electoral: 'x' }, 'מצע'); expect(p.strategy?.electoral).toBe('x'); expect(p.platform).toBe('מצע')
    const r = defectionRisk(s, p.id); expect(r.length).toBe(ms.length - 1); expect(r.every(x => x.risk >= 0 && x.risk <= 100)).toBe(true)
    const res = holdInternalElection(s, p.id); expect(res.tally.reduce((t, x) => t + x.votes, 0)).toBe(ms.length)
    expect(validateMembers(s).errors).toEqual([])
  })
})

import { applyGovernment38 } from '../src/engine/scenario38'
import { validateMembers as vm } from '../src/engine/members'
import { checkConsistency } from '../src/engine/coalition'
describe('38th government scenario', () => {
  it('loads the sourced coalition, PM, ministers, rebels; keeps 120 seats', () => {
    const s = newGame('t', 5); const r = applyGovernment38(s)
    expect(r.unresolved).toEqual([])
    expect(s.government.primeMinisterId).toBe('p-eisenkot')
    expect(majorityInfo(s).paper).toBe(54)
    expect(s.government.externalSupportPartyIds).toEqual(['raam'])
    expect(s.parties.find(p => p.id === 'yashar')!.seats).toBe(27)
    expect(s.parties.find(p => p.id === 'yeshatid')!.seats).toBe(5)
    expect(s.parties.find(p => p.id === 'zehut')!.seats).toBe(1)
    expect(s.parties.find(p => p.id === 'rzp')!.seats).toBe(5)
    expect(majorityInfo(s).rebelMembers).toBe(4)
    const byName = (n: string) => s.government.ministries.find(m => m.name === n)!
    expect(s.politicians.find(p => p.id === byName('משרד האוצר').ministerId)!.name).toContain('אבישר')
    expect(s.politicians.find(p => p.id === byName('משרד הביטחון').ministerId)!.name).toContain('ליברמן')
    expect(vm(s).errors).toEqual([]); expect(checkConsistency(s)).toEqual([])
    expect(reviewCabinet(s).errors).toEqual([])
  })
})
