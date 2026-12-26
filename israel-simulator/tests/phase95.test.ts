import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { MR, roomOf, roomTarget, lastRoomOf, turnsLeft } from '../src/engine/meetingroom'
import { contactsOf } from '../src/engine/contactsRoster'
import { addFictional } from './helpers/fictional'
import { localMeetingReply, requestLiveMeetingReply, LiveMeetingAiSchema } from '../src/services/meetingAi'
import { saveNarrativeSettings } from '../src/narrative/store'
import { DEFAULT_NARRATIVE } from '../src/narrative/types'
import type { GameState } from '../src/types'

const begin = (seed = 95): GameState => { const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction' && g.government.coalitionPartyIds.includes(p.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world }
const mk = (w: GameState) => w.members.find(m => m.status === 'active' && m.id !== w.career!.personId && m.currentPartyId !== w.career!.partyId)!.id
const contact = (w: GameState, cat: string, real = false) => contactsOf(w).find(c => c.cat === cat && !!c.real === real)!.id
const open = (w: GameState, id: string) => applyAction(w, { type: 'MEETING_OPEN', targetId: id }).world
const turn = (w: GameState, id: string, o: Record<string, unknown> = {}) => applyAction(w, { type: 'MEETING_TURN', targetId: id, text: 'שלום, רציתי להכיר', reply: 'נעים מאוד, בוא נדבר.', trustDelta: 3, mood: 'warm', tags: [], source: 'local', ...o } as never).world

describe('phase 95: live meeting room', () => {
  it('unifies the 7 character types as meeting targets, real ones flagged', () => {
    const w = begin(); const cats = new Set<string>([roomTarget(w, mk(w))!.cat])
    for (const c of ['mayor', 'journalist', 'business', 'union_civic', 'influencer', 'former_mk', 'security', 'academia']) cats.add(roomTarget(w, contactsOf(w).find(x => x.cat === c)!.id)!.cat)
    expect([...cats].sort()).toEqual(['academia', 'business', 'former_mk', 'influencer', 'journalist', 'mayor', 'mk', 'security', 'union'])
    expect(roomTarget(w, contact(w, 'journalist', true))!.isReal).toBe(true); expect(roomTarget(w, contact(w, 'business', true))!.isReal).toBe(true); expect(roomTarget(w, addFictional(w, 'business').id)!.isReal).toBe(false)
  })
  it('opening costs nothing; the first message costs exactly one action; 4 messages max', () => {
    let w = begin(); const id = mk(w); const a0 = w.career61!.actionsLeft
    w = open(w, id); expect(w.career61!.actionsLeft).toBe(a0); expect(turnsLeft(roomOf(w, id))).toBe(MR.maxTurns)
    w = turn(w, id); expect(w.career61!.actionsLeft).toBe(a0 - 1); w = turn(w, id); w = turn(w, id); expect(w.career61!.actionsLeft).toBe(a0 - 1)
    w = turn(w, id); expect(roomOf(w, id)!.used).toBe(4); expect(() => turn(w, id)).toThrow()
  })
  it('leaving before speaking is free and leaves no summary; with messages a summary remains; same-month repeat is locked', () => {
    let w = begin(); const id = mk(w); const a0 = w.career61!.actionsLeft
    w = open(w, id); w = applyAction(w, { type: 'MEETING_END', targetId: id }).world; expect(w.career61!.actionsLeft).toBe(a0); expect(roomOf(w)).toBeUndefined(); expect(lastRoomOf(w)).toBeUndefined()
    w = open(w, id); w = turn(w, id); w = applyAction(w, { type: 'MEETING_END', targetId: id }).world
    expect(lastRoomOf(w)!.turns).toBe(1); expect(roomOf(w)).toBeUndefined()
    w = open(w, id); expect(roomOf(w, id)!.locked).toBe(true); expect(() => turn(w, id)).toThrow()
  })
  it('no actions left blocks the first message but not the opening', () => {
    let w = begin(); const id = mk(w); w.career61!.actionsLeft = 0; w = open(w, id); expect(() => turn(w, id)).toThrow()
  })
  it('trust delta is clamped to [-10, +12] for MKs and for contacts; contacts get met/lastMeet', () => {
    const w1 = begin(); const m = mk(w1); const before = roomTarget(open(w1, m), m)!.trust
    const hi = turn(open(w1, m), m, { trustDelta: 99 }); expect(hi.career61!.trust[m]).toBe(Math.min(100, before + MR.trustDeltaMax))
    const lo = turn(open(w1, m), m, { trustDelta: -99 }); expect(lo.career61!.trust[m]).toBe(Math.max(0, before + MR.trustDeltaMin))
    const c = contact(w1, 'mayor', true); let x = open(w1, c); const b0 = roomTarget(x, c)!.trust; x = turn(x, c, { trustDelta: 7 })
    expect(x.career61!.crm!.rel[c]).toBe(b0 + 7); expect(x.career61!.crm!.met![c]).toBe(x.career61!.month); expect(x.career61!.crm!.lastMeet[c]).toBe(x.career61!.month)
  })
  it('outcomes: right category, trust bar, positive delta, once; fictional-only money', () => {
    const w = begin(); const d = addFictional(w, 'business').id; w.career61!.crm!.rel[d] = 70; let x = open(w, d)
    const f0 = x.career61!.funds
    x = turn(x, d, { trustDelta: 4, outcome: { type: 'donation_unlocked' } }); expect(x.career61!.funds).toBe(f0 + 12); expect(roomOf(x, d)!.outcomes).toEqual(['donation_unlocked'])
    x = turn(x, d, { trustDelta: 4, outcome: { type: 'donation_unlocked' } }); expect(x.career61!.funds).toBe(f0 + 12) // once only
    let y = open(w, d)
    y = turn(y, d, { trustDelta: 4, outcome: { type: 'interview_booked' } }); expect(roomOf(y, d)!.outcomes).toEqual([]) // wrong category
    const w2 = begin(); addFictional(w2, 'business'); let z = open(w2, d); z = turn(z, d, { trustDelta: 4, outcome: { type: 'donation_unlocked' } }); expect(roomOf(z, d)!.outcomes).toEqual([]) // trust below the bar
    const j = contact(w, 'journalist', true); w.career61!.crm!.rel[j] = 80; let r = open(w, j)
    r = turn(r, j, { trustDelta: 5, outcome: { type: 'interview_booked' } }); expect(roomOf(r, j)!.outcomes).toEqual(['interview_booked'])
  })
  it('a commitment is recorded once (a pledge for MKs) and yields promise_recorded', () => {
    const w = begin(); const id = mk(w); let x = open(w, id); const n0 = x.career61!.pledges.length
    x = turn(x, id, { commitment: { kind: 'תקציב', text: 'התחייבתי: תקציב' } }); expect(x.career61!.pledges.length).toBe(n0 + 1); expect(roomOf(x, id)!.outcomes).toContain('promise_recorded')
    x = turn(x, id, { commitment: { kind: 'אחר', text: 'התחייבות שנייה' } }); expect(x.career61!.pledges.length).toBe(n0 + 1)
  })
  it('real characters: unsafe reply text is refused; the player line is checked too', () => {
    const w = begin(); const j = contact(w, 'journalist', true); const x = open(w, j)
    expect(() => turn(x, j, { reply: 'הוא נאשם בשוחד' })).toThrow(); expect(() => turn(x, j, { text: 'אתה גזען' })).not.toThrow()
  })
  it('local reply is dynamic (not a fixed script), deterministic, reacts to insults and to wants', () => {
    const w0 = begin(); const w = open(w0, addFictional(w0, 'business').id); const id = roomOf(w)!.targetId
    const a = localMeetingReply(w, id, 'היי, אשמח לדבר על תקציב ותרומה לקמפיין'); const b = localMeetingReply(w, id, 'היי, אשמח לדבר על תקציב ותרומה לקמפיין'); const c = localMeetingReply(w, id, 'אתה אידיוט שקרן')
    expect(a).toEqual(b); expect(c.trustDelta).toBeLessThan(0); expect(c.mood).toBe('offended'); expect(a.trustDelta).toBeGreaterThan(c.trustDelta); expect(a.source).toBe('local')
    const texts = new Set(['שלום', 'מה שלומך היום', 'אפשר לדבר על חינוך', 'נעים מאוד', 'איך העסקים'].map(t => localMeetingReply(w, id, t).reply)); expect(texts.size).toBeGreaterThan(2)
    for (const r of [a, b, c]) expect(r.reply).not.toMatch(/נכתב מראש|מתוסרט/)
    const wants = roomTarget(w, id)!.wants.split(/\s+/).find(x => x.length >= 4)!; expect(localMeetingReply(w, id, `חשוב לי ${wants}`).trustDelta).toBeGreaterThan(localMeetingReply(w, id, 'חבל על הזמן הזה כולו').trustDelta)
  })
  it('live service: valid Gemini JSON is used (clamped); bad JSON / HTTP error / unsafe text fall back to a local reply; no key = local', async () => {
    const w = open(begin(), mk(begin())); const targetId = roomOf(w)!.targetId
    const mkFetch = (status: number, text: string) => async () => ({ ok: status === 200, status, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) })
    await saveNarrativeSettings({ ...DEFAULT_NARRATIVE })
    const none = await requestLiveMeetingReply({ game: w, targetId, text: 'שלום, רציתי להכיר' }); expect('error' in none).toBe(false); expect((none as { source: string }).source).toBe('local')
    await saveNarrativeSettings({ ...DEFAULT_NARRATIVE, enabled: true, provider: 'gemini', geminiKey: 'test-key' })
    const ok = await requestLiveMeetingReply({ game: w, targetId, text: 'שלום, רציתי להכיר', fetchImpl: mkFetch(200, JSON.stringify({ reply: 'נעים מאוד, מה הצעתך?', trustDelta: 40, mood: 'warm', feedbackTags: ['פתוח/ה'], outcome: { type: 'none' } })) })
    expect(ok).toMatchObject({ source: 'llm', trustDelta: 12, mood: 'warm', tags: ['פתוח/ה'] }); expect((ok as { outcome?: unknown }).outcome).toBeUndefined()
    for (const f of [mkFetch(200, 'not json'), mkFetch(401, ''), mkFetch(200, JSON.stringify({ reply: 'אדם נאשם בשוחד כבר שנים', trustDelta: 1, mood: 'neutral' })), mkFetch(200, JSON.stringify({ reply: 'תשובה 😀', trustDelta: 1, mood: 'neutral' })), mkFetch(200, JSON.stringify({ reply: 'תשובה טובה', trustDelta: 1, mood: 'furious' }))]) {
      const r = await requestLiveMeetingReply({ game: w, targetId, text: 'שלום, רציתי להכיר', fetchImpl: f }) as { source: string; note?: string }; expect(r.source).toBe('local'); expect(r.note).toBeTruthy()
    }
    const bad = await requestLiveMeetingReply({ game: w, targetId, text: '' }); expect('error' in bad).toBe(true)
    await saveNarrativeSettings({ ...DEFAULT_NARRATIVE })
  })
  it('schema clamps the delta and rejects unknown moods', () => {
    expect(LiveMeetingAiSchema.parse({ reply: 'כן, בוא', trustDelta: -40.4, mood: 'offended' }).trustDelta).toBe(MR.trustDeltaMin)
    expect(LiveMeetingAiSchema.safeParse({ reply: 'כן, בוא', trustDelta: 1, mood: 'x' }).success).toBe(false)
  })
})
