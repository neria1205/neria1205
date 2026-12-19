import { describe, it, expect } from 'vitest'
import 'fake-indexeddb/auto'
import { newGame, SCHEMA_VERSION } from '../src/engine/init'
import { ROSTER_26 } from '../src/data/knesset26'
import { activeMembers, partyMembers, validateMembers, moveMember, splitParty, mergeParties, dissolveParty, createFaction, assignFaction, mergeFactions, dissolveFaction, setPartyLeader, applyRecordedFactions } from '../src/engine/members'
import { confirmElection } from '../src/engine/campaign'
import { splitParty as cmdSplit, mergeParties as cmdMerge } from '../src/engine/commands'
import { validateState, migrate } from '../src/engine/validate'
import { checkConsistency } from '../src/engine/coalition'
import { saveGame, loadGame, listSaves } from '../src/store/persistence'
import { clone, sum } from '../src/utils/misc'
import { GameError } from '../src/types'

const fresh = () => newGame('t', 11)
const seatsOk = (s: ReturnType<typeof fresh>) => { expect(sum(s.parties.map(p => p.seats))).toBe(120); expect(activeMembers(s).length).toBe(120); expect(validateMembers(s).errors).toEqual([]); expect(checkConsistency(s)).toEqual([]) }

describe('Knesset roster', () => {
  it('has 126 unique source records: 120 active + resigned, no duplicate names/ids', () => {
    expect(ROSTER_26.length).toBe(126)
    expect(new Set(ROSTER_26.map(r => r.id)).size).toBe(126)
    expect(new Set(ROSTER_26.map(r => r.name)).size).toBe(126)
    expect(ROSTER_26.filter(r => r.status === 'active').length).toBe(120)
  })
  it('active members per original list equal the election result', () => {
    const want: Record<string, number> = { likud: 27, yashar: 21, beyachad: 12, jointlist: 11, democrats: 8, raam: 8, beiteinu: 7, utj: 7, otzma: 7, shas: 6, rzp: 6 }
    for (const [k, v] of Object.entries(want)) expect(ROSTER_26.filter(r => r.list === k && r.status === 'active').length, k).toBe(v)
  })
  it('new game: 120 verified members, original list kept, no fictional fillers', () => {
    const s = fresh(); seatsOk(s)
    expect(s.members.filter(m => m.status === 'active' && m.dataSource === 'fictional').length).toBe(0)
    expect(validateMembers(s).warnings).toEqual([])
    for (const p of s.parties) expect(partyMembers(s, p.id).length).toBe(p.seats)
    expect(s.parties.find(p => p.id === 'likud')!.leaderId).toBe('p-netanyahu')
    expect(s.parties.find(p => p.id === 'jointlist')!.leaderId).not.toBe('p-odeh')
  })
})

describe('member moves & party operations keep 120 seats', () => {
  it('moveMember updates seats, keeps original list', () => {
    const s = fresh(); const m = partyMembers(s, 'likud').find(x => x.id !== 'p-netanyahu')!
    moveMember(s, m.id, 'shas'); seatsOk(s)
    expect(s.parties.find(p => p.id === 'likud')!.seats).toBe(26); expect(s.parties.find(p => p.id === 'shas')!.seats).toBe(7)
    expect(m.originalElectoralList).toBe('likud'); expect(m.currentPartyId).toBe('shas')
    expect(() => moveMember(s, m.id, 'shas')).toThrow(GameError)
  })
  it('splits a party (faction + list) with live seat counts and no loss', () => {
    const s = fresh(); const ids = partyMembers(s, 'likud').slice(10, 18).map(m => m.id)
    const np = splitParty(s, { partyId: 'likud', memberIds: ids, name: 'פלג בדיקה', color: '#112233', type: 'list', coalition: 'opposition' })
    seatsOk(s); expect(np.seats).toBe(8); expect(s.parties.find(p => p.id === 'likud')!.seats).toBe(19)
    expect(np.originId).toBe('likud'); expect(np.kind).toBe('list')
    const s2 = fresh(); const np2 = splitParty(s2, { partyId: 'yashar', memberIds: partyMembers(s2, 'yashar').slice(0, 3).map(m => m.id).filter(id => id !== 'p-eisenkot'), name: 'סיעת בדיקה', color: '#445566', type: 'faction' })
    seatsOk(s2); expect(np2.kind).toBe('faction')
  })
  it('rejects bad splits', () => {
    const s = fresh()
    expect(() => splitParty(s, { partyId: 'likud', memberIds: [], name: 'א', color: '#112233', type: 'list' })).toThrow(GameError)
    expect(() => splitParty(s, { partyId: 'likud', memberIds: partyMembers(s, 'likud').map(m => m.id), name: 'אבגד', color: '#112233', type: 'list' })).toThrow(/חייב להישאר/)
    expect(() => splitParty(s, { partyId: 'likud', memberIds: partyMembers(s, 'shas').map(m => m.id), name: 'אבגד', color: '#112233', type: 'list' })).toThrow(GameError)
    expect(() => splitParty(s, { partyId: 'likud', memberIds: [partyMembers(s, 'likud')[3].id], name: 'אבגד', color: 'red', type: 'list' })).toThrow(/צבע/)
    seatsOk(s)
  })
  it('splitting a coalition party can keep or drop the new party from the coalition', () => {
    const s = fresh(); s.government.coalitionPartyIds = ['likud', 'shas']
    const a = splitParty(s, { partyId: 'likud', memberIds: partyMembers(s, 'likud').slice(5, 8).map(m => m.id), name: 'נשארת', color: '#101010', type: 'faction' })
    const b = splitParty(s, { partyId: 'likud', memberIds: partyMembers(s, 'likud').slice(6, 8).map(m => m.id), name: 'עוזבת', color: '#202020', type: 'faction', coalition: 'opposition' })
    expect(s.government.coalitionPartyIds).toContain(a.id); expect(s.government.coalitionPartyIds).not.toContain(b.id); seatsOk(s)
  })
  it('merges and dissolves parties, repairing coalition and references', () => {
    const s = fresh(); s.government.coalitionPartyIds = ['otzma', 'rzp']
    mergeParties(s, 'rzp', 'otzma', { name: 'הציונות הדתית-עוצמה' }); seatsOk(s)
    expect(s.parties.find(p => p.id === 'rzp')!.seats).toBe(13); expect(s.parties.some(p => p.id === 'otzma')).toBe(false)
    expect(s.government.coalitionPartyIds).toEqual(['rzp'])
    dissolveParty(s, 'shas', 'utj'); seatsOk(s); expect(s.parties.find(p => p.id === 'utj')!.seats).toBe(13)
    expect(() => mergeParties(s, 'utj', 'utj')).toThrow(GameError)
  })
  it('seat-based omnipotent commands stay consistent with members', () => {
    const s = fresh()
    const r = cmdSplit(s, 'likud', 5, 'פלג מנדטים', '#334455'); seatsOk(r.state)
    expect(r.state.parties.find(p => p.hebrewName === 'פלג מנדטים')!.seats).toBe(5)
    const m = cmdMerge(s, 'shas', 'utj', 'חרדים', '#775533'); seatsOk(m.state)
  })
  it('recorded-faction scenario: 6 Beyachad-list MKs to Yashar, 5 to Yesh Atid, Bennett stays', () => {
    const s = fresh(); const moved = applyRecordedFactions(s); seatsOk(s)
    expect(moved).toBe(11)
    expect(s.parties.find(p => p.id === 'yashar')!.seats).toBe(27); expect(s.parties.find(p => p.id === 'yeshatid')!.seats).toBe(5); expect(s.parties.find(p => p.id === 'beyachad')!.seats).toBe(1)
    for (const m of s.members.filter(x => x.currentPartyId === 'yeshatid')) expect(m.originalElectoralList).toBe('beyachad')
  })
  it('internal factions and leader changes', () => {
    const s = fresh(); const f = createFaction(s, 'likud', 'אגף א'); const g = createFaction(s, 'likud', 'אגף ב')
    const ms = partyMembers(s, 'likud'); assignFaction(s, ms[2].id, f.id); assignFaction(s, ms[3].id, g.id)
    expect(() => assignFaction(s, ms[2].id, 'nope')).toThrow(GameError)
    mergeFactions(s, g.id, f.id); expect(ms[3].internalFactionId).toBe(f.id)
    dissolveFaction(s, f.id); expect(ms[2].internalFactionId).toBeUndefined()
    setPartyLeader(s, 'likud', ms[4].id); expect(s.parties.find(p => p.id === 'likud')!.leaderId).toBe(ms[4].id)
    expect(() => setPartyLeader(s, 'likud', partyMembers(s, 'shas')[0].id)).toThrow(GameError)
  })
  it('election result changes reconcile members (flagged fictional fillers, no real names invented)', () => {
    const s = fresh(); const res = Object.fromEntries(s.parties.map(p => [p.id, p.seats])); res.likud = 30; res.shas = 4; res.rzp = 5; 
    confirmElection(s, res); seatsOk(s)
    expect(partyMembers(s, 'likud').filter(m => m.dataSource === 'fictional').length).toBe(3)
    expect(partyMembers(s, 'shas').length).toBe(4); expect(partyMembers(s, 'rzp').length).toBe(5)
  })
})

describe('persistence & migration of member data', () => {
  it('save/load round-trips members and validates', async () => {
    const s = fresh(); moveMember(s, partyMembers(s, 'likud')[5].id, 'shas'); await saveGame(s)
    const l = await loadGame(s.id); expect(l.members.length).toBe(s.members.length); expect(validateMembers(l).errors).toEqual([])
  })
  it('migrates a v2 save (no members) and backs the old one up', async () => {
    const s = clone(fresh()) as unknown as Record<string, unknown>
    delete s.members; delete s.factions; delete s.govDraft; delete s.govProfile; delete s.intl; s.schemaVersion = 2; s.id = 'oldsave'
    const migrated = validateState(clone(s)); expect(migrated.schemaVersion).toBe(SCHEMA_VERSION); expect(migrated.members.length).toBeGreaterThanOrEqual(120)
    expect(validateMembers(migrated).errors).toEqual([])
    // raw v2 row in IndexedDB → load makes a backup
    const idb = await import('../src/store/persistence')
    const req = indexedDB.open('israel-sim', 1)
    await new Promise<void>((res, rej) => { req.onsuccess = () => { const db = req.result; const t = db.transaction('saves', 'readwrite'); t.objectStore('saves').put({ id: 'oldsave', name: 'old', updatedAt: new Date().toISOString(), date: '2026-12-15', turn: 0, phase: 'election', state: s }); t.oncomplete = () => { db.close(); res() }; t.onerror = () => rej(t.error) }; req.onerror = () => rej(req.error) })
    const loaded = await idb.loadGame('oldsave'); expect(loaded.schemaVersion).toBe(SCHEMA_VERSION)
    expect((await listSaves()).some(m => m.id === 'oldsave-backup-v2')).toBe(true)
    expect(migrate({ schemaVersion: 2, economy: {}, campaign: null } as never).schemaVersion).toBe(SCHEMA_VERSION)
  })
})

describe('rebel MKs', () => {
  it('marks coalition rebels, lowers reliable support, blocks ministers, resets on move', async () => {
    const { setRebel } = await import('../src/engine/members')
    const { majorityInfo } = await import('../src/engine/coalition')
    const { applyPreset } = await import('../src/engine/cabinet')
    const s = fresh(); applyPreset(s, 'right-religious')
    const before = majorityInfo(s)
    const mk = partyMembers(s, 'likud').find(m => m.id !== s.parties.find(p => p.id === 'likud')!.leaderId)!
    setRebel(s, mk.id, true)
    const after = majorityInfo(s)
    expect(after.paper).toBe(before.paper); expect(after.rebelMembers).toBe(1); expect(after.reliable).toBeLessThan(before.reliable)
    expect(() => setRebel(s, partyMembers(s, 'yashar')[0].id, true)).toThrow(GameError)
    const pm = s.politicians.find(p => p.id === s.government.primeMinisterId)!
    expect(() => setRebel(s, pm.id, true)).toThrow(GameError)
    moveMember(s, mk.id, 'yashar'); expect(s.members.find(m => m.id === mk.id)!.rebel).toBe(false)
    seatsOk(s)
  })
})

describe('rebels topple the government', () => {
  it('38th government: opposition + 5 rebels pass a no-confidence motion; without rebels it fails; coalition bloc rejected', async () => {
    const { applyGovernment38 } = await import('../src/engine/scenario38')
    const { confirmGovernment } = await import('../src/engine/formation')
    const { tallyNoConfidence, submitNoConfidence, setRebel } = await import('../src/engine/members')
    const s = fresh(); applyGovernment38(s); confirmGovernment(s)
    const opp = s.parties.filter(p => p.seats > 0 && !s.government.coalitionPartyIds.includes(p.id) && !s.government.externalSupportPartyIds.includes(p.id)).map(p => p.id)
    const t = tallyNoConfidence(s, opp); expect(t.rebels).toBe(5); expect(t.for).toBe(62); expect(t.passes).toBe(true)
    expect(t.for + t.against + t.abstain).toBe(120)
    for (const m of s.members.filter(x => x.rebel)) setRebel(s, m.id, false)
    const t2 = submitNoConfidence(s, opp); expect(t2.for).toBe(57); expect(t2.passes).toBe(false)
    expect(() => submitNoConfidence(s, ['yashar'])).toThrow(GameError)
  })
})

describe('alternative government & clear', () => {
  it('rebels + opposition form an alternative government without elections', async () => {
    const { newDefaultGame } = await import('../src/engine/scenario38')
    const { formAlternativeGovernment, clearGovernment, tallyNoConfidence } = await import('../src/engine/members')
    const { majorityInfo } = await import('../src/engine/coalition')
    const s = newDefaultGame('t', 9)
    expect(s.phase).toBe('simulation'); expect(s.government.primeMinisterId).toBe('p-eisenkot')
    const opp = s.parties.filter(p => p.seats > 0 && !s.government.coalitionPartyIds.includes(p.id) && !s.government.externalSupportPartyIds.includes(p.id)).map(p => p.id)
    expect(tallyNoConfidence(s, opp).passes).toBe(true)
    formAlternativeGovernment(s, opp)
    expect(s.phase).toBe('formation')
    expect(s.government.coalitionPartyIds).toContain('rebels')
    expect(s.parties.find(p => p.id === 'rebels')!.seats).toBe(5)
    expect(s.government.ministries.every(m => !m.ministerId)).toBe(true)
    expect(s.government.primeMinisterId).toBe('p-netanyahu')
    expect(majorityInfo(s).paper).toBe(62); seatsOk(s)
    clearGovernment(s, 'all'); expect(s.government.coalitionPartyIds).toEqual([]); expect(s.government.primeMinisterId).toBeNull()
    expect(() => formAlternativeGovernment(newDefaultGame('t', 9), ['likud'])).toThrow(GameError)
  })
  it('clearing posts in a running government keeps coalition and PM', async () => {
    const { newDefaultGame } = await import('../src/engine/scenario38')
    const { clearGovernment } = await import('../src/engine/members')
    const s = newDefaultGame('t', 3); const co = [...s.government.coalitionPartyIds]
    clearGovernment(s, 'posts'); expect(s.government.coalitionPartyIds).toEqual(co); expect(s.government.primeMinisterId).toBe('p-eisenkot')
    expect(s.government.ministries.every(m => !m.ministerId && m.deputyIds.length === 0)).toBe(true)
    expect(() => clearGovernment(s, 'all')).toThrow(GameError)
  })
})
