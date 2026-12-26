import type { GameState } from '../types'
import { GameError } from '../types'
import { z } from 'zod'
import cfg from '../../config/meetingroom.json'
import { logEvent } from './log'
import { blocked, isSafe } from './safety'
import { realNames } from './roster'
import { trustOf } from './career61'
import { contactById } from './contactsRoster'
import { addPledge } from './pledges'
import { trustMult } from './allies'
import { getMkNarrative } from './mkProfiles'
import { clamp, round1, addMonths } from '../utils/misc'

/** PHASE 95 – the live 1-on-1 meeting room. One unified target model for MKs / ministers, mayors, journalists, donors, business leaders, union chairs and influencers.
 *  The reply text, mood, trust delta and outcome come from the live AI (or the local fallback) through a Zod-validated action; the engine clamps the delta,
 *  checks every outcome against the category + trust bar + once-per-meeting, and applies deterministic effects from config. State: `career61.room` / `lastRoom` (additive). */
export const MR = cfg as unknown as {
  maxTurns: number; actionCostFirstMessage: number; trustDeltaMin: number; trustDeltaMax: number; outcomeMinTrust: number; outcomeMinDelta: number; maxPlayerChars: number; maxReplyChars: number
  historyKept: number; meetNetwork: number; commitmentMonths: number
  outcomes: Record<OutcomeType, { cats: RoomCat[]; fx: Record<string, number>; fictionalOnly?: boolean; label: string }>
  local: Record<string, number>
}
export type RoomCat = 'mk' | 'mayor' | 'journalist' | 'donor' | 'business' | 'union' | 'influencer' | 'former_mk' | 'security' | 'academia'
export type OutcomeType = 'bill_support' | 'alliance' | 'donation_unlocked' | 'interview_booked' | 'regional_support' | 'promise_recorded'
export const MOODS = ['warm', 'neutral', 'skeptical', 'impressed', 'offended'] as const
export type Mood = (typeof MOODS)[number]
export const OUTCOME_TYPES = Object.keys(MR.outcomes) as OutcomeType[]
export const CAT_LABEL: Record<RoomCat, string> = { mk: 'חבר/ת כנסת', mayor: 'ראש/ת עיר', journalist: 'עיתונאי/ת', donor: 'תורם/ת', business: 'איש/אשת עסקים', union: 'יו"ר ועד', influencer: 'משפיען/ית', former_mk: 'פוליטיקאי/ת לשעבר', security: 'בכיר/ה בביטחון לשעבר', academia: 'איש/ת אקדמיה' }

export interface RoomTarget {
  id: string; name: string; cat: RoomCat; role: string; subtitle: string; isReal: boolean; wants: string; persuasion: string
  party?: string; city?: string; outlet?: string; politicalAffinity?: string; declineKnessetRecruitment: boolean; trust: number; initials: string; kind: 'member' | 'contact'
  /** MK database (25.12.2026), only for MKs with a profile: leadership style, aspirations and expected game behaviour */
  style?: string; behavior?: string
}
export interface RoomMsg { role: 'player' | 'char'; text: string; mood?: Mood; tags?: string[]; delta?: number; outcome?: { type: OutcomeType; label?: string }; source?: 'llm' | 'local' }
export interface RoomSession { targetId: string; month: number; startedDate: string; msgs: RoomMsg[]; used: number; trustStart: number; trustNow: number; outcomes: OutcomeType[]; commitment?: { kind: string; text: string }; locked?: boolean }
export interface RoomSummary { targetId: string; name: string; month: number; turns: number; trustFrom: number; trustTo: number; outcomes: string[] }

const catOf = (c: string): RoomCat | null => c === 'mayor' ? 'mayor' : c === 'journalist' ? 'journalist' : c === 'donor' || c === 'business' ? 'business' : c === 'union_civic' || c === 'chair' || c === 'orgLeader' ? 'union' : c === 'influencer' ? 'influencer' : c === 'former_mk' ? 'former_mk' : c === 'security' ? 'security' : c === 'academia' ? 'academia' : null
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('')
const k61 = (s: GameState) => { const k = s.career61; if (!k || !s.career) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); return k }

/** Who can be met: an MK / minister (member) or one of the roster contacts. */
export function roomTarget(s: GameState, id: string): RoomTarget | null {
  const m = s.members.find(x => x.id === id && x.status === 'active')
  if (m) {
    const party = s.parties.find(p => p.id === m.currentPartyId); const pol = s.politicians.find(p => p.id === id)
    const nar = getMkNarrative(m)
    const role = m.governmentRole ?? (m.isMinister ? 'שר/ה' : 'חבר/ת כנסת'); const coal = !!party && s.government.coalitionPartyIds.includes(party.id)
    return { id, name: m.fullName, cat: 'mk', role, subtitle: `${role} · ${party?.hebrewName ?? 'ללא מפלגה'}`, isReal: realNames(s).has(m.fullName), kind: 'member', party: party?.hebrewName, politicalAffinity: party?.ideology,
      wants: nar?.aspiration ? `שאיפה: ${nar.aspiration.replace(/\.$/, '')}` : pol?.ambitions ? `שאיפה: ${pol.ambitions}` : coal ? 'להראות הישגים לבוחרים מהקואליציה' : 'להבליט עמדה ברורה מול הממשלה',
      persuasion: nar?.style ? `שיחה ישירה וכבוד לעמדותיו/ה. סגנון: ${nar.style.replace(/\.$/, '')}` : 'שיחה ישירה, כבוד לעמדותיו/ה, ורגישות לדרישות המפלגה',
      declineKnessetRecruitment: false, trust: trustOf(s, id), initials: initials(m.fullName), style: nar?.style, behavior: nar?.behavior }
  }
  const c = contactById(s, id); const cat = c ? catOf(c.cat) : null; if (!c || !cat || c.status !== 'active') return null
  const rel = s.career61?.crm?.rel[id] ?? 30
  const subtitle = cat === 'mayor' ? c.role : cat === 'journalist' ? `${c.beat ?? 'עיתונאי/ת'} · ${c.outletName ?? c.outlet ?? ''}`.trim() : `${c.role} · ${c.sector}`
  return { id, name: c.name, cat, role: c.role, subtitle, isReal: !!(c.real || c.isRealPerson), wants: c.want, persuasion: c.persuade, city: c.city, outlet: c.outletName ?? c.outlet, politicalAffinity: c.politicalAffinity,
    declineKnessetRecruitment: !!c.declineKnessetRecruitment, trust: rel, initials: initials(c.name), kind: 'contact' }
}
const setTrust = (s: GameState, t: RoomTarget, v: number) => { const k = k61(s); if (t.kind === 'member') k.trust[t.id] = clamp(v); else { const crm = (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }); crm.rel[t.id] = clamp(v) } }
export const roomOf = (s: GameState, id?: string): RoomSession | undefined => { const r = (s.career61 as unknown as { room?: RoomSession } | undefined)?.room; return r && (!id || r.targetId === id) ? r : undefined }
export const lastRoomOf = (s: GameState): RoomSummary | undefined => (s.career61 as unknown as { lastRoom?: RoomSummary } | undefined)?.lastRoom
const metMonth = (s: GameState, id: string) => (s.career61 as unknown as { roomMet?: Record<string, number> }).roomMet?.[id]
export const turnsLeft = (r?: RoomSession) => MR.maxTurns - (r?.used ?? 0)

export function openRoom(s: GameState, targetId: string): RoomSession {
  const k = k61(s); const t = roomTarget(s, targetId); if (!t) throw new GameError('הדמות אינה זמינה לפגישה.', 'NO_TARGET')
  if (s.career!.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const cur = roomOf(s); if (cur && cur.targetId === targetId) return cur
  if (cur) endRoom(s, cur.targetId)
  const room: RoomSession = { targetId, month: k.month, startedDate: s.currentDate, msgs: [], used: 0, trustStart: t.trust, trustNow: t.trust, outcomes: [], locked: metMonth(s, targetId) === k.month }
  ;(k as unknown as { room?: RoomSession }).room = room; return room
}

export const MeetingTurnSchema = z.object({
  targetId: z.string().min(1).max(80), text: z.string().trim().min(1).max(MR.maxPlayerChars), reply: z.string().trim().min(2).max(MR.maxReplyChars),
  trustDelta: z.number().finite(), mood: z.enum(MOODS), tags: z.array(z.string().trim().min(1).max(40)).max(2).default([]),
  outcome: z.object({ type: z.enum(Object.keys(MR.outcomes) as [OutcomeType, ...OutcomeType[]]), label: z.string().max(60).optional() }).optional(),
  commitment: z.object({ kind: z.string().min(1).max(30), text: z.string().min(2).max(120) }).optional(),
  source: z.enum(['llm', 'local']).default('local'),
})
export type MeetingTurnInput = z.infer<typeof MeetingTurnSchema>

function applyFx(s: GameState, fx: Record<string, number>) {
  const c = s.career!; const k = s.career61!
  for (const [key, v] of Object.entries(fx)) { if (key === 'funds') k.funds = Math.max(0, k.funds + Math.round(v)); else { const kk = key as 'network' | 'recognition' | 'reputation' | 'localStanding' | 'influence'; c[kk] = round1(clamp(c[kk] + v)) } }
}
/** Is this outcome allowed right now? (category, trust bar, positive delta, once per meeting, fictional-only money) */
export function outcomeAllowed(t: RoomTarget, room: RoomSession, type: OutcomeType, trustAfter: number, delta: number, hasCommitment: boolean): boolean {
  const o = MR.outcomes[type]; if (!o || !o.cats.includes(t.cat) || room.outcomes.includes(type)) return false
  if (o.fictionalOnly && t.isReal) return false
  if (type === 'promise_recorded') return hasCommitment
  return trustAfter >= MR.outcomeMinTrust && delta >= MR.outcomeMinDelta
}

/** One exchange: the player's line + the (live or local) reply. First message spends one action. */
export function meetingTurn(s: GameState, raw: MeetingTurnInput) {
  const k = k61(s); const a = MeetingTurnSchema.parse(raw); const t = roomTarget(s, a.targetId); if (!t) throw new GameError('הדמות אינה זמינה לפגישה.', 'NO_TARGET')
  const room = roomOf(s, a.targetId); if (!room) throw new GameError('הפגישה לא נפתחה.', 'NO_ROOM')
  if (room.locked) throw new GameError('כבר נפגשתם החודש.', 'ALREADY')
  if (room.used >= MR.maxTurns) throw new GameError('נגמרו ההודעות בפגישה הזו.', 'NO_TURNS')
  if (!isSafe(`${a.text}\n${a.reply}\n${a.tags.join(' ')}`, s) || (t.isReal && blocked(`${a.reply}\n${a.tags.join(' ')}`).length)) throw new GameError('התוכן נחסם: הוא אינו עומד בכללי הבטיחות על אנשים אמיתיים.', 'unsafe')
  if (room.used === 0) {
    if (k.actionsLeft < MR.actionCostFirstMessage) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
    k.actionsLeft -= MR.actionCostFirstMessage
    ;((k as unknown as { roomMet?: Record<string, number> }).roomMet ??= {})[t.id] = k.month
    if (t.kind === 'contact') { const crm = (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }); crm.lastMeet[t.id] = k.month; (crm.met ??= {})[t.id] ??= k.month; s.career!.network = round1(clamp(s.career!.network + MR.meetNetwork)) }
  }
  let delta = Math.round(clamp(a.trustDelta, MR.trustDeltaMin, MR.trustDeltaMax)); if (delta > 0 && t.kind === 'contact') delta = Math.round(delta * trustMult(t.cat === 'union' ? 'union_civic' : t.cat)); const before = room.trustNow; const after = clamp(before + delta); setTrust(s, t, after); room.trustNow = after
  let commitment = false
  if (a.commitment && !room.commitment) {
    room.commitment = a.commitment; commitment = true
    if (t.kind === 'member') addPledge(s, { memberId: t.id, dir: 'mine', kind: 'favor', text: a.commitment.text, dueDate: addMonths(s.currentDate, MR.commitmentMonths), reliable: true })
  }
  let out: MeetingTurnInput['outcome']
  if (a.outcome && a.outcome.type !== 'promise_recorded' && outcomeAllowed(t, room, a.outcome.type, after, delta, !!room.commitment)) { out = { type: a.outcome.type, label: MR.outcomes[a.outcome.type].label }; room.outcomes.push(out.type); applyFx(s, MR.outcomes[out.type].fx) }
  else if (commitment && outcomeAllowed(t, room, 'promise_recorded', after, delta, true)) { out = { type: 'promise_recorded', label: MR.outcomes.promise_recorded.label }; room.outcomes.push('promise_recorded') }
  room.msgs.push({ role: 'player', text: a.text }, { role: 'char', text: a.reply, mood: a.mood, tags: a.tags, delta, outcome: out, source: a.source }); room.used += 1
  logEvent(s, 'player', 'meeting', `פגישה עם ${t.name}: אמון ${before}→${after}${out ? ` · ${out.label}` : ''}`)
}

export function endRoom(s: GameState, targetId?: string) {
  const k = s.career61; const room = roomOf(s, targetId); if (!k || !room) return
  const t = roomTarget(s, room.targetId)
  if (room.used > 0) (k as unknown as { lastRoom?: RoomSummary }).lastRoom = { targetId: room.targetId, name: t?.name ?? 'דמות', month: room.month, turns: room.used, trustFrom: room.trustStart, trustTo: room.trustNow, outcomes: room.outcomes.map(o => MR.outcomes[o].label) }
  delete (k as unknown as { room?: RoomSession }).room
}
