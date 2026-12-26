import { describe, it, expect } from 'vitest'
import decisionsCfg from '../config/decisions.json'
import inboxSrc from '../src/engine/inbox.ts?raw'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { inboxCandidates, inboxMonth, leaderOf, INBOX_TRIGGERS } from '../src/engine/inbox'
import { clearLegacyDecision } from '../src/engine/validate'
import { contactsOf } from '../src/engine/contactsRoster'
import type { GameState, DecisionState } from '../src/types'

const start = (seed = 5): GameState => {
  const g = newDefaultGame('inbox', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const makeLeader = (w: GameState) => { const p = w.parties.find(x => x.id === w.career!.partyId)!; p.leaderId = w.career!.personId!; return p }
const LEADER_ONLY = ['mk_defect_offer', 'contact_slot_request', 'mk_faction_ultimatum', 'party_leader_merger_offer']
/** engineer a state where every leader-only precondition holds */
const rig = (w: GameState) => {
  const me = w.parties.find(x => x.id === w.career!.partyId)!; const k = w.career61!
  const other = w.parties.filter(x => x.id !== me.id && x.kind !== 'faction' && x.seats >= 3 && x.leaderId).sort((a, b) => Math.abs(a.spectrum - me.spectrum) - Math.abs(b.spectrum - me.spectrum))[0]
  other.spectrum = me.spectrum + 5; other.popularity = 4; me.popularity = 7
  for (const x of w.parties) if (x.id !== me.id && x.id !== other.id) x.spectrum = me.spectrum + 60 /* keep `other` the only merger candidate */
  const mk = w.members.find(m => m.status === 'active' && m.currentPartyId === other.id && m.id !== other.leaderId)!; mk.loyaltyToLeader = 10; k.trust[mk.id] = 70
  const own = w.members.find(m => m.status === 'active' && m.currentPartyId === me.id && m.id !== w.career!.personId)!; own.loyaltyToLeader = 10; own.isMinister = false; w.government.ministries.forEach(x => { if (x.ministerId === own.id) x.ministerId = null as never }); w.committees.forEach(c => { if (c.chairId === own.id) c.chairId = null }); if (w.government.primeMinisterId === own.id) w.government.primeMinisterId = null as never
  const ct = contactsOf(w).find(c => ['union_civic', 'influencer', 'former_mk', 'security', 'academia'].includes(c.cat) && !c.declineKnessetRecruitment && Math.abs(me.spectrum - c.lean) <= 25)!
  ;(k.crm ??= { rel: {}, callsMonth: 0, callsUsed: 0, lastMeet: {} }).rel[ct.id] = 80; ;(k.crm.met ??= {})[ct.id] = 1
  return { me, other, mk, own, ct }
}
const open = (w: GameState, trigger: string): DecisionState => {
  const c = inboxCandidates(w).find(x => x.m.triggerType === trigger); expect(c, trigger).toBeTruthy()
  const d = { id: 'ib-test', month: w.career61!.month, ...c!.m } as DecisionState; w.career61!.decision = d; return d
}

describe('state-driven character inbox', () => {
  it('a non-leader never gets leader-only messages, even when the rest of the state invites them', () => {
    const w = start(); rig(w); const me = w.parties.find(x => x.id === w.career!.partyId)!; if (me.leaderId === w.career!.personId) me.leaderId = w.members.find(m => m.currentPartyId === me.id && m.id !== w.career!.personId)!.id
    expect(leaderOf(w)).toBeUndefined()
    for (const c of inboxCandidates(w)) expect(LEADER_ONLY).not.toContain(c.m.triggerType)
    for (let i = 0; i < 6; i++) { inboxMonth(w); const t = w.career61!.decision?.triggerType; if (t) expect(LEADER_ONLY).not.toContain(t); w.career61!.month += 1; w.career61!.decision = undefined }
  })
  it('a leader receives all four leader-only messages from named, existing characters', () => {
    const w = start(); makeLeader(w); rig(w); const types = new Set(inboxCandidates(w).map(c => c.m.triggerType))
    for (const t of LEADER_ONLY) expect(types.has(t as never), t).toBe(true)
    for (const c of inboxCandidates(w)) { expect(c.m.senderName).toBeTruthy(); expect(c.m.senderRole).toBeTruthy(); expect(c.m.contextReason).toBeTruthy(); expect(INBOX_TRIGGERS).toContain(c.m.triggerType); expect(c.m.choices!.length).toBeGreaterThanOrEqual(2)
      const id = c.m.senderId!; expect(w.members.some(m => m.id === id) || w.politicians.some(p => p.id === id) || contactsOf(w).some(x => x.id === id) || (w.nation?.advisors ?? []).some(a => a.id === id)).toBe(true) }
  })
  it('accepting mk_defect_offer moves the MK into the player\'s party', () => {
    let w = start(); makeLeader(w); const r = rig(w); open(w, 'mk_defect_offer'); const before = w.members.find(m => m.id === r.mk.id)!.currentPartyId
    w = applyAction(w, { type: 'CAREER61_INBOX', choiceId: 'accept' }).world
    expect(before).toBe(r.other.id); expect(w.members.find(m => m.id === r.mk.id)!.currentPartyId).toBe(r.me.id); expect(w.politicians.find(p => p.id === r.mk.id)!.partyId).toBe(r.me.id)
    expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(120); expect(w.career61!.decision).toBeUndefined()
  })
  it('accepting the full merger merges the two parties with combined seats and members', () => {
    let w = start(); makeLeader(w); const r = rig(w); const meId = r.me.id, oId = r.other.id; const seats = r.me.seats + r.other.seats; const memberIds = w.members.filter(m => m.status === 'active' && [meId, oId].includes(m.currentPartyId)).map(m => m.id)
    const d = open(w, 'party_leader_merger_offer'); expect(d.choices!.map(c => c.id)).toContain('merge'); expect(d.choices!.map(c => c.id)).toContain('bloc')
    const meLeads = !!d.payload!.meLeads; w = applyAction(w, { type: 'CAREER61_INBOX', choiceId: 'merge' }).world
    const keep = w.parties.find(p => p.id === (meLeads ? meId : oId))!; expect(w.parties.some(p => p.id === (meLeads ? oId : meId))).toBe(false)
    expect(keep.seats).toBe(seats); expect(w.members.filter(m => m.status === 'active' && m.currentPartyId === keep.id).map(m => m.id).sort()).toEqual(memberIds.sort()); expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(120)
    expect(w.career!.partyId).toBe(keep.id)
  })
  it('the technical-bloc choice registers a bloc that the next campaign picks up', () => {
    let w = start(); makeLeader(w); const r = rig(w); open(w, 'party_leader_merger_offer'); w = applyAction(w, { type: 'CAREER61_INBOX', choiceId: 'bloc' }).world
    expect(w.plannedBlocs).toEqual([[r.me.id, r.other.id]])
  })
  it('real consequences: pledge, funds, recruitment and pairing are actually recorded', () => {
    let w = start(); makeLeader(w); const r = rig(w); const ucp = open(w, 'contact_slot_request'); const cid = String(ucp.payload!.contactId); const name = ucp.senderName!
    w = applyAction(w, { type: 'CAREER61_INBOX', choiceId: 'slot' }).world; expect(w.members.some(m => m.fullName === name && m.currentPartyId === r.me.id)).toBe(true); expect(contactsOf(w).some(c => c.id === cid)).toBe(false)
    const w2 = start(); makeLeader(w2); const r2 = rig(w2); const u = open(w2, 'mk_faction_ultimatum'); const pledges = w2.career61!.pledges.length
    const w3 = applyAction(w2, { type: 'CAREER61_INBOX', choiceId: 'promise' }).world; expect(w3.career61!.pledges.length).toBe(pledges + 1); expect(w3.members.find(m => m.id === u.senderId)!.loyaltyToLeader).toBeGreaterThan(r2.own.loyaltyToLeader >= 0 ? 10 : 0)
  })
  it('no anonymous legacy text is left in the decision flow, and an old anonymous decision is cleared on load', () => {
    expect((decisionsCfg as { scenarios: unknown[] }).scenarios).toEqual([])
    const src = inboxSrc as string; expect(src).not.toMatch(/מועמד\/ת (בדיוני|מבטיח)/); expect(src).not.toContain('נכתב מראש')
    const w = start(); w.career61!.decision = { id: 'd-critic', month: 0 }; clearLegacyDecision(w); expect(w.career61!.decision).toBeUndefined()
    const w2 = start(); makeLeader(w2); rig(w2); open(w2, 'mk_defect_offer'); clearLegacyDecision(w2); expect(w2.career61!.decision).toBeDefined()
  })
  it('cooldown: the same sender and trigger does not repeat within 6 months; at most 2 per month; deterministic', () => {
    const run = () => { const w = start(); makeLeader(w); rig(w); inboxMonth(w); const first = w.career61!.decision!; const q = w.career61!.inboxQueue ?? []; expect(1 + q.length).toBeLessThanOrEqual(2)
      w.career61!.month += 1; w.career61!.decision = undefined; w.career61!.inboxQueue = undefined; inboxMonth(w)
      const again = w.career61!.decision as DecisionState | undefined; if (again) expect(`${again.triggerType}|${again.senderId}`).not.toBe(`${first.triggerType}|${first.senderId}`); return first.id + first.senderId }
    expect(run()).toBe(run())
  })
})
