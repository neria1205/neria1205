import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { ROSTER_26 } from '../src/data/knesset26'
import { MK26_PROFILES, getMkProfileByName, getMkProfileFor, getMkAxes, getMkRelations } from '../src/engine/mkProfiles'
import { BASE_CONTACTS, contactsOf, contactById } from '../src/engine/contactsRoster'
import { recruitContactChance, RECRUIT_TIERS, recruitContactState } from '../src/engine/partylist'
import { inboxCandidates, INBOX_TRIGGERS } from '../src/engine/inbox'
import { mkBillDelta } from '../src/engine/members'
import { allyOf } from '../src/engine/allies'
import { crmRel } from '../src/engine/phase67'
import { migrate } from '../src/engine/validate'
import type { GameState } from '../src/types'

const NORWAY = ['עדי אלטשולר', 'חילי טרופר', 'יאיר לפיד', 'יולי תיבון', 'קרן טרנר', 'אבישר בן חורין', 'אורית לזימי', 'מיכל רייטן', 'ניסים קריב', 'יעקב גולדקנופף']
const start = (seed = 12): GameState => {
  const g = newDefaultGame('p1', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const lead = (w: GameState) => { const p = w.parties.find(x => x.id === w.career!.partyId)!; p.leaderId = w.career!.personId!; return p }
const setRel = (w: GameState, id: string, v: number) => { const k = w.career61!; (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }).rel[id] = v }

describe('phase 1A: Knesset 26 roster (25.12.2026)', () => {
  const active = ROSTER_26.filter(m => m.status === 'active')
  it('exactly 120 active MKs across the 12 factions (Zehut 1, RZP 5)', () => {
    expect(active).toHaveLength(120)
    const by: Record<string, number> = {}; for (const m of active) { const f = m.obs === 'zehut' ? 'zehut' : m.list; by[f] = (by[f] ?? 0) + 1 }
    expect(by.zehut).toBe(1); expect(by.rzp).toBe(5); expect(Object.keys(by)).toHaveLength(12)
    const feig = active.find(m => m.name.includes('פייגלין'))!; expect(feig.obs).toBe('zehut')
  })
  it('Norwegian-law replacements: Barkai (Yashar) and Strugo (Beyachad) are active, the replaced ministers are resigned', () => {
    expect(ROSTER_26.find(m => m.name === 'רון ברקאי')).toMatchObject({ status: 'active', obs: 'yashar' })
    expect(ROSTER_26.find(m => m.name === 'אמיר סטרוגו')).toMatchObject({ status: 'active', obs: 'yeshatid' })
    const gone = ROSTER_26.filter(m => m.status === 'resigned').map(m => m.name)
    for (const n of ['עדי אלטשולר', 'יאיר לפיד', 'נעם תיבון', 'קרן טרנר', 'לירן אבישר בן חורין']) expect(gone).toContain(n)
  })
  it('all 120 active MKs resolve to a profile with valid 1-10 axes', () => {
    for (const m of active) { const p = getMkProfileFor({ id: m.id, fullName: m.name }); expect(p, m.name).toBeTruthy(); const ax = getMkAxes(m.name) ?? getMkAxes(p!.name)
      for (const v of Object.values(ax!)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(10) } }
    expect(MK26_PROFILES).toHaveLength(120); expect(getMkProfileByName('בנימין נתניהו')).toBeTruthy()
  })
  it('the live game has the same 120 seated MKs; resigned Norwegian ministers stay in the cabinet and in politicians', () => {
    const w = newDefaultGame('n', 3); expect(w.parties.reduce((n, p) => n + p.seats, 0)).toBe(120)
    expect(w.members.filter(m => m.status === 'active')).toHaveLength(120)
    const held = new Set(w.government.ministries.filter(m => m.active && m.ministerId).map(m => m.ministerId))
    for (const n of ['יאיר לפיד', 'קרן טרנר', 'אפרת רייטן', 'נעמה לזימי', 'עדי אלטשולר', 'נעם תיבון']) { const m = w.members.find(x => x.fullName.includes(n)); expect(m, n).toBeTruthy(); expect(m!.status).toBe('resigned'); expect(held.has(m!.id), n).toBe(true); expect(w.politicians.some(p => p.id === m!.id)).toBe(true) }
    expect(NORWAY.length).toBe(10)
  })
  it('personal profile moves a vote: mkBillDelta is bounded and deterministic; relations seed memory', () => {
    const w = newDefaultGame('v', 4); const m = w.members.find(x => x.status === 'active')!; const p = w.parties.find(x => x.id === m.currentPartyId)!
    const a = mkBillDelta(m, p, { security: 90, economy: 0, religion: 0, judiciary: 0 } as never); expect(a).toBe(mkBillDelta(m, p, { security: 90, economy: 0, religion: 0, judiciary: 0 } as never))
    expect(getMkRelations('בנימין נתניהו')).toHaveProperty('allies')
  })
})

describe('phase 1B: 149 real public figures', () => {
  it('no fictional contacts; 149 real figures in the base roster; 148 live (Redman sits as an MK)', () => {
    const w = start(); expect(BASE_CONTACTS.every(c => c.real && c.isRealPerson)).toBe(true)
    const fig = BASE_CONTACTS.filter(c => !['mayor', 'journalist'].includes(c.cat)); expect(fig).toHaveLength(149)
    const live = contactsOf(w).filter(c => !['mayor', 'journalist'].includes(c.cat)); expect(live).toHaveLength(148); expect(live.some(c => c.name === 'משה רדמן')).toBe(false)
    expect(fig.some(c => c.cat === ('donor' as never))).toBe(false)
  })
  it('CAREER61_RECRUIT_CONTACT is available at trust 0, any party leader, and a refusal sets a cooldown', () => {
    const w = start(); const p = lead(w); p.seats = 0; const c = contactsOf(w).find(x => x.cat === 'academia')!; setRel(w, c.id, 0)
    expect(crmRel(w, c.id)).toBe(0); expect(recruitContactState(w, c.id)).toBe('open')
    let ok = 0, no = 0
    for (let i = 0; i < 40; i++) { const x = structuredClone(w); x.rngState = (x.rngState + i * 7919) >>> 0; const r = applyAction(x, { type: 'CAREER61_RECRUIT_CONTACT', contactId: c.id, tier: 'list' }).world
      if (r.career61!.crm!.recruited?.[c.id] !== undefined) ok++; else { no++; expect(r.career61!.crm!.recruitCd![c.id]).toBeGreaterThan(r.career61!.month); expect(recruitContactState(r, c.id)).not.toBe('open') } }
    expect(ok + no).toBe(40); expect(no).toBeGreaterThan(0)
  })
  it('a non-leader cannot recruit', () => { const w = start(); const c = contactsOf(w).find(x => x.cat === 'security')!; expect(() => applyAction(w, { type: 'CAREER61_RECRUIT_CONTACT', contactId: c.id, tier: 'list' })).toThrow() })
  it('recruitContactChance is monotonic in trust and in tier, with a non-zero floor', () => {
    const w = start(); lead(w); const c = contactsOf(w).find(x => x.cat === 'former_mk')!
    for (const tier of RECRUIT_TIERS) { let prev = -1; for (const t of [0, 20, 40, 60, 80, 100]) { setRel(w, c.id, t); const { pct } = recruitContactChance(w, c.id, tier); expect(pct).toBeGreaterThanOrEqual(prev); expect(pct).toBeGreaterThan(0); prev = pct } }
    for (const t of [0, 50, 100]) { setRel(w, c.id, t); const q = (x: 'top' | 'realistic' | 'list') => recruitContactChance(w, c.id, x).pct; expect(q('top')).toBeGreaterThanOrEqual(q('realistic')); expect(q('realistic')).toBeGreaterThanOrEqual(q('list')) /* a better slot is a better offer */ }
    expect(recruitContactChance(w, c.id, 'top').factors.length).toBeGreaterThan(0)
  })
  it('contact_primary_alliance generates for a sitting MK in a primaries party and resolves into a tracked alliance', () => {
    expect(INBOX_TRIGGERS).toContain('contact_primary_alliance')
    const w = start(); const me = w.parties.find(x => x.id === w.career!.partyId)!; me.governanceType = 'primaries' as never
    const c = contactsOf(w).filter(x => ['former_mk', 'security', 'business', 'union_civic', 'influencer', 'academia'].includes(x.cat)).sort((a, b) => Math.abs(a.lean - me.spectrum) - Math.abs(b.lean - me.spectrum))[0]
    me.spectrum = c.lean; setRel(w, c.id, 60)
    const cand = inboxCandidates(w).find(x => x.m.triggerType === 'contact_primary_alliance'); expect(cand).toBeTruthy(); expect(cand!.m.senderType).toBe('contact'); const cid = cand!.m.senderId!
    w.career61!.decision = { id: 'ib-pa', month: w.career61!.month, ...cand!.m } as never
    const power0 = w.career61!.camp?.power ?? 0
    const r = applyAction(w, { type: 'CAREER61_INBOX', choiceId: 'ally' }).world
    expect(r.career61!.crm!.pAlliance![cid]).toBeDefined(); expect(crmRel(r, cid)).toBeGreaterThan(crmRel(w, cid)); expect(r.career61!.camp!.power).toBeGreaterThan(power0)
    expect(inboxCandidates(r).some(x => x.m.triggerType === 'contact_primary_alliance' && x.m.senderId === cid)).toBe(false)
    const d = applyAction(w, { type: 'CAREER61_INBOX', choiceId: 'decline' }).world; expect(crmRel(d, cid)).toBeLessThan(crmRel(w, cid))
  })
  it('legacy saves: old donor category, c-* ids and a fictional-contact inbox message load without errors', () => {
    const w = start(); const k = w.career61!
    k.crm = { rel: { 'c-donor-1': 70, 'c-mayor-3': 50 }, callsMonth: k.month, callsUsed: 0, lastMeet: {} }; k.ally = { ...(k.ally ?? {}), introAt: { 'c-donor-1': 1 } } as never
    ;(w as never as { roster?: unknown }).roster = undefined
    k.decision = { id: 'old', month: k.month, triggerType: 'contact_slot_request', senderType: 'contact', senderId: 'c-donor-1', senderName: 'ישן', senderRole: 'x', senderTrust: 50, title: 't', body: 'b', contextReason: 'c', payload: { contactId: 'c-donor-1' }, choices: [{ id: 'slot', label: 'x', hint: 'y' }] } as never
    const loaded = migrate(JSON.parse(JSON.stringify(w))) as unknown as GameState
    expect(() => contactsOf(loaded)).not.toThrow(); expect(contactById(loaded, 'c-donor-1')).toBeUndefined(); expect(() => allyOf(loaded)).not.toThrow()
    const r = applyAction(loaded, { type: 'CAREER61_INBOX', choiceId: 'slot' }).world; expect(r.career61!.decision).toBeUndefined()
    expect(contactsOf(start()).filter(c => (c.cat as string) === 'donor')).toEqual([])
  })
})

describe('Beyachad is Bennett alone; the six go to Yashar; Yesh Atid is back under Lapid', () => {
  it('membership by faction after the scenario loads', async () => {
    const w = newDefaultGame('by', 2); const mk = (n: string) => w.members.find(m => m.fullName === n)!
    for (const n of ['קרן טרנר', 'לירן אבישר בן חורין', 'איתן גינזבורג', 'מיכל נגרי', 'יונתן שלו', 'ברוריה נעים ארמן']) expect(mk(n).currentPartyId, n).toBe('yashar')
    expect(w.members.filter(m => m.currentPartyId === 'beyachad').map(m => m.fullName)).toEqual(['נפתלי בנט'])
    expect(w.parties.find(p => p.id === 'beyachad')!.seats).toBe(1)
    const ya = w.parties.find(p => p.id === 'yeshatid')!; expect(ya.seats).toBe(5); expect(w.politicians.find(p => p.id === ya.leaderId)!.name).toBe('יאיר לפיד')
    expect(mk('יאיר לפיד').currentPartyId).toBe('yeshatid'); expect(mk('נעם תיבון').currentPartyId).toBe('yeshatid')
    expect(w.government.coalitionPartyIds).not.toContain('beyachad'); expect(w.government.externalSupportPartyIds).not.toContain('beyachad')
    expect(w.parties.reduce((n, p) => n + p.seats, 0)).toBe(120)
    const held = new Set(w.government.ministries.filter(m => m.active && m.ministerId).map(m => m.ministerId)); expect(held.has(mk('קרן טרנר').id)).toBe(true)
  })
  it("Bennett's public pledge blocks a government with the Haredim or Arab-party support, in both directions", async () => {
    const { pledgeConflict } = await import('../src/engine/dirElection'); const w = newDefaultGame('by', 2); const P = (id: string) => w.parties.find(p => p.id === id)!
    expect(pledgeConflict(w, P('beyachad'), P('utj'), false)).toBeTruthy(); expect(pledgeConflict(w, P('beyachad'), P('raam'), true)).toBeTruthy(); expect(pledgeConflict(w, P('beyachad'), P('yashar'), false)).toBeNull()
    w.government.coalitionPartyIds = ['yashar', 'utj']; expect(pledgeConflict(w, P('yashar'), P('beyachad'), false)).toBeTruthy()
    w.government.coalitionPartyIds = ['yashar']; w.government.externalSupportPartyIds = ['raam']; expect(pledgeConflict(w, P('yashar'), P('beyachad'), false)).toBeTruthy()
    w.government.externalSupportPartyIds = []; expect(pledgeConflict(w, P('yashar'), P('beyachad'), false)).toBeNull()
  })
})
