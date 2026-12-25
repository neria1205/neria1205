import { recordPublicMoment } from './publicRecord'
import type { GameState, InternalFaction, KnessetMember, Party, Politician, Positions, Stance } from '../types'
import { generateUniqueIsraeliName } from '../utils/israeliNames'
import contactsCfg from '../../config/contactsRoster.json'
import PUBLIC_FIGURES from '../../config/public_figures_149.json'
import { GameError } from '../types'
import { ROSTER_26, ROSTER_SOURCE, type RosterEntry } from '../data/knesset26'
import { getMkProfileFor, axesOf } from './mkProfiles'
import { clamp, uid } from '../utils/misc'
import { Rng } from './rng'
import { alignment } from './politics'

/* Knesset members + parliamentary arithmetic. All functions mutate an (already cloned) draft state
 * and throw GameError on invalid input. party.seats is DERIVED from active members via syncSeats(),
 * except at election time where reconcileMembersToSeats() adapts members to the confirmed result. */

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
/** Deterministic FICTIONAL simulation attribute 0..99 – not a fact about any real person. */
const attr = (id: string, salt: string) => hash(id + salt) % 100

export const activeMembers = (s: GameState) => s.members.filter(m => m.status === 'active')
/** Strict list order (UI only, the engine order is untouched): MKs elected on the party's own list first by their original list slot, then MKs who joined from another list by their original slot. */
export const listSlot = (m: { originalListPosition: number; listPosition?: number }) => m.listPosition ?? m.originalListPosition
export function sortMksByListPosition<T extends { id: string; originalElectoralList: string; originalListPosition: number; listPosition?: number }>(mks: readonly T[], partyId?: string | null): T[] {
  const own = (m: T) => (partyId && m.originalElectoralList !== partyId ? 1 : 0)
  return mks.slice().sort((a, b) => listSlot(a) - listSlot(b) || own(a) - own(b) || a.originalListPosition - b.originalListPosition || a.id.localeCompare(b.id))
}
/** Clean 2-letter Hebrew initials: drops parenthetical nicknames and punctuation. */
export function mkInitials(name: string): string {
  const w = name.replace(/\([^)]*\)/g, ' ').replace(/[^א-תA-Za-z\s]/g, '').split(/\s+/).filter(Boolean)
  return w.length > 1 ? w[0][0] + w[w.length - 1][0] : (w[0] ?? '').slice(0, 2)
}
/** Display name of the party chair: the recorded leader, otherwise the head of the party's own list (kept even if they left the Knesset seat, e.g. under the Norwegian Law). Read-only. */
export function partyChairName(s: Pick<GameState, 'politicians' | 'members'>, p: { id: string; leaderId: string | null }): string {
  const rec = s.politicians.find(x => x.id === p.leaderId)?.name ?? s.members.find(x => x.id === p.leaderId)?.fullName
  if (rec) return rec
  const own = s.members.filter(m => m.originalElectoralList === p.id); const pool = own.length ? own : s.members.filter(m => m.currentPartyId === p.id)
  return pool.slice().sort((a, b) => listSlot(a) - listSlot(b) || a.id.localeCompare(b.id))[0]?.fullName ?? '-'
}
/** Phase 98: seated members + list candidates (recruits) – the roster views use this; seat arithmetic keeps using partyMembers */
export const partyRoster = (s: GameState, partyId: string) => s.members.filter(m => (m.status === 'active' || m.status === 'candidate') && m.currentPartyId === partyId)
export const partyMembers = (s: GameState, partyId: string) => activeMembers(s).filter(m => m.currentPartyId === partyId)
const party = (s: GameState, id: string): Party => {
  const p = s.parties.find(x => x.id === id); if (!p) throw new GameError('המפלגה לא נמצאה.', 'MISSING_PARTY'); return p
}
const member = (s: GameState, id: string): KnessetMember => {
  const m = s.members.find(x => x.id === id); if (!m) throw new GameError('חבר הכנסת לא נמצא.', 'MISSING_MEMBER'); return m
}
const log = (s: GameState, kind: 'coalition' | 'system', text: string) => s.timeline.push({ id: uid('tl'), date: s.currentDate, kind, text })

/** Phase 98: fictional MKs/candidates get a real-looking unique Israeli name (never a "candidate N" placeholder). */
const reservedNames = (): Set<string> => new Set<string>([...CONTACT_NAMES])
export const knownNames = (s: GameState): Set<string> => new Set<string>([...reservedNames(), ...s.members.map(m => m.fullName), ...s.politicians.map(p => p.name)])
export function placeholderMk(s: GameState, id: string, partyId: string, pos: number, used: Set<string>): KnessetMember {
  const g = generateUniqueIsraeliName(used, undefined, `${s.seed ?? 0}|${id}`); used.add(g.name)
  const m = baseMember(id, g.name, partyId, pos, 'elected', false); m.gender = g.gender; return m
}
export const PLACEHOLDER_RE = /מועמד\/ת בדיוני\/ת/
/** one-time hydration for old saves: every "מועמד/ת בדיוני/ת N" MK gets a deterministic unique Israeli name (idempotent) */
export function renamePlaceholderMks(s: GameState) {
  const bad = s.members.filter(m => PLACEHOLDER_RE.test(m.fullName)); if (!bad.length) return
  const used = knownNames(s)
  for (const m of bad) {
    const g = generateUniqueIsraeliName(used, undefined, `${s.seed ?? 0}|${m.id}`); used.add(g.name); m.fullName = g.name; m.gender = g.gender
    const pol = s.politicians.find(x => x.id === m.id); if (pol) pol.name = g.name
  }
  for (const p of s.politicians) if (PLACEHOLDER_RE.test(p.name)) { const g = generateUniqueIsraeliName(used, undefined, `${s.seed ?? 0}|${p.id}`); used.add(g.name); p.name = g.name }
}
const CONTACT_NAMES: string[] = (() => { const c = contactsCfg as unknown as { mayors: { name: string }[]; journalists: { name: string }[] }; return [...c.mayors, ...c.journalists, ...PUBLIC_FIGURES.figures].map(x => x.name) })()
export function baseMember(id: string, fullName: string, list: string, pos: number, entry: 'elected' | 'replacement', verified: boolean): KnessetMember {
  return {
    id, fullName, originalElectoralList: list, originalListPosition: pos, listPosition: pos, currentPartyId: list, currentFactionId: list,
    status: 'active', entry, isMinister: false, committeeAssignments: [],
    politicalInfluence: 20 + (attr(id, 'inf') % 60), leadershipAmbition: attr(id, 'amb'), loyaltyToLeader: 35 + (attr(id, 'loy') % 60),
    ideology: [], dataSource: verified ? 'verified' : 'fictional', lastVerified: verified ? ROSTER_SOURCE.retrieved : undefined,
  }
}
const fromRoster = (r: RosterEntry): KnessetMember => ({
  ...baseMember(r.id, r.name, r.list, r.pos, r.entry, true),
  listPosition: r.pos, status: r.status === 'resigned' ? 'resigned' : 'active', recordedRole: r.role, recordedFaction: r.obs, seniority: r.exp,
})

function politicianFor(m: KnessetMember, p: Party): Politician {
  return {
    id: m.id, name: m.fullName, partyId: m.currentPartyId, position: m.recordedRole ?? 'חבר/ת כנסת', ambitions: 'קידום במפלגה',
    loyalty: m.loyaltyToLeader, popularity: 20 + Math.round(m.politicalInfluence / 2), influence: m.politicalInfluence,
    leadership: Math.round(40 + m.leadershipAmbition / 3), personality: 'מאפייני סימולציה בדיוניים (לא עובדה על האדם)',
    relationships: {}, rivalries: [], positions: { ...p.positions }, redLines: [], history: [], source: m.dataSource === 'verified' ? 'verified' : 'fictional',
  }
}
export function ensurePoliticians(s: GameState) {
  const have = new Set(s.politicians.map(p => p.id))
  for (const m of s.members) {
    if (have.has(m.id)) continue
    const p = s.parties.find(x => x.id === m.currentPartyId); if (!p) continue
    s.politicians.push(politicianFor(m, p)); have.add(m.id)
  }
}

/** Build members from the verified roster for parties whose id matches a roster list; fill with clearly
 *  flagged fictional candidates when a party has more seats than named members. Used for new games,
 *  migration of older saves and re-loading the verified roster. */
export function initMembers(s: GameState, setLeaders = true) {
  s.members = []; s.factions = s.factions ?? []
  const used = reservedNames(); for (const r of ROSTER_26) used.add(r.name)
  for (const p of s.parties) {
    const named = ROSTER_26.filter(r => r.list === p.id && r.status === 'active').sort((a, b) => a.pos - b.pos).slice(0, p.seats)
    for (const r of named) s.members.push(fromRoster(r))
    let pos = Math.max(0, ...named.map(r => r.pos), 0)
    for (let i = named.length; i < p.seats; i++) { pos++; s.members.push(placeholderMk(s, `mk-f-${p.id}-${pos}`, p.id, pos, used)) }
  }
  // resigned members recorded by the source (kept for history; they hold no seat)
  for (const r of ROSTER_26) if (r.status === 'resigned' && s.parties.some(p => p.id === r.list) && !s.members.some(m => m.id === r.id)) s.members.push(fromRoster(r))
  ensurePoliticians(s)
  // leaders: the list head recorded by the source (when it exists)
  if (setLeaders) for (const p of s.parties) {
    const head = ROSTER_26.find(r => r.list === p.id && r.head && s.members.some(m => m.id === r.id && m.status === 'active'))
    if (head) { p.leaderId = head.id; const pol = s.politicians.find(x => x.id === head.id); if (pol) { pol.position = 'יו"ר המפלגה'; pol.partyId = p.id } }
  }
  syncSeats(s)
}

/** An MK's personal position on the four axes (-100..100, same scale as party positions), from the MK database's 1-10 scores; undefined for MKs without a profile (fictional fillers). */
export function mkPositions(m: { id: string; fullName: string }): Positions | undefined {
  const a = axesOf(getMkProfileFor(m)); if (!a) return undefined
  const f = (v: number) => Math.round((v - 5.5) * (100 / 4.5))
  return { security: f(a.security), economy: f(a.economy), religion: f(a.religion), judiciary: f(a.judiciary) }
}
/** How much more (+) or less (-) this MK likes a bill than his own party does, -1..1; 0 when the MK has no profile. */
export function mkBillDelta(m: { id: string; fullName: string }, party: { positions: Positions }, stance: Stance): number {
  const pos = mkPositions(m); return pos ? clamp(alignment(stance, pos) - alignment(stance, party.positions), -1, 1) : 0
}

export function syncSeats(s: GameState) {
  const count = new Map<string, number>()
  for (const m of s.members) if (m.status === 'active') count.set(m.currentPartyId, (count.get(m.currentPartyId) ?? 0) + 1)
  for (const p of s.parties) p.seats = count.get(p.id) ?? 0
  const posts = new Map<string, string>()
  for (const mi of s.government.ministries) if (mi.active && mi.ministerId && !posts.has(mi.ministerId)) posts.set(mi.ministerId, mi.name)
  if (s.government.primeMinisterId) posts.set(s.government.primeMinisterId, 'ראש הממשלה')
  for (const m of s.members) {
    m.currentFactionId = m.currentPartyId
    m.isMinister = posts.has(m.id); m.governmentRole = posts.get(m.id)
    const pol = s.politicians.find(x => x.id === m.id)
    if (pol && m.status === 'active') pol.partyId = m.currentPartyId
  }
}

/** After an election result is confirmed: members follow the party seat counts. Losing parties drop their
 *  lowest-ranked members; gaining parties get flagged fictional candidates (never invented "real" names). */
export function reconcileMembersToSeats(s: GameState) {
  for (const p of s.parties) {
    const mine = partyMembers(s, p.id).sort((a, b) => (a.id === p.leaderId ? -1 : 0) - (b.id === p.leaderId ? -1 : 0) || listSlot(a) - listSlot(b))
    if (mine.length > p.seats) for (const m of mine.slice(p.seats)) m.status = 'replaced'
    else {
      let pos = Math.max(0, ...s.members.filter(m => m.originalElectoralList === p.id).map(m => m.originalListPosition))
      // Phase 98: recruits on the list enter first, by list position
      const cands = s.members.filter(m => m.status === 'candidate' && m.currentPartyId === p.id).sort((a, b) => listSlot(a) - listSlot(b))
      let have = mine.length; for (const m of cands) { if (have >= p.seats) break; m.status = 'active'; m.entry = 'elected'; have++ }
      for (let i = have; i < p.seats; i++) {
        pos++; const id = `mk-f-${p.id}-${pos}`
        if (!s.members.some(m => m.id === id)) s.members.push(placeholderMk(s, id, p.id, pos, knownNames(s)))
        else { const m = member(s, id); m.status = 'active'; m.currentPartyId = p.id }
      }
    }
  }
  ensurePoliticians(s); syncSeats(s)
}

const pickLeader = (s: GameState, partyId: string, exclude: string[] = []): string | null => {
  const c = partyMembers(s, partyId).filter(m => !exclude.includes(m.id)).sort((a, b) => b.politicalInfluence - a.politicalInfluence)[0]
  return c ? c.id : null
}

export function moveMember(s: GameState, memberId: string, toPartyId: string, note = true) {
  const m = member(s, memberId); const to = party(s, toPartyId); const from = party(s, m.currentPartyId)
  if (m.status !== 'active') throw new GameError('אפשר להעביר רק חבר/ת כנסת מכהן/ת.', 'MEMBER_INACTIVE')
  if (from.id === to.id) throw new GameError('חבר הכנסת כבר בסיעה זו.', 'SAME_PARTY')
  const wasLeader = from.leaderId === m.id
  if (s.career && m.id === s.career.personId) recordPublicMoment(s, { kind: 'scar', category: 'party_defection', title: `עזב/ה את ${from.shortName || from.hebrewName}`, quote: `${m.fullName} עבר/ה מ${from.shortName || from.hebrewName} ל${to.shortName || to.hebrewName}`, weight: 2 })
  m.currentPartyId = to.id; m.currentFactionId = to.id; m.internalFactionId = undefined; m.rebel = false
  if (wasLeader) from.leaderId = pickLeader(s, from.id)
  const pol = s.politicians.find(p => p.id === m.id); if (pol) pol.partyId = to.id
  syncSeats(s)
  if (note) log(s, 'coalition', `${m.fullName} עבר/ה מסיעת ${from.shortName} אל ${to.shortName}`)
}

export interface NewPartySpec {
  name: string; shortName?: string; color: string; ideology?: string; platform?: string
  leaderId?: string | null; memberIds?: string[]; kind?: 'list' | 'faction'; originId?: string
  coalition?: 'same' | 'opposition' | 'coalition'
  id?: string
}
const slug = (s: GameState, name: string) => { let n = 0; let id = ''; do { id = 'party-' + hash(name + n++).toString(36) } while (s.parties.some(p => p.id === id)); return id }

export function createParty(s: GameState, spec: NewPartySpec): Party {
  const name = spec.name.trim(); if (name.length < 2) throw new GameError('יש להזין שם למפלגה.', 'BAD_NAME')
  if (!/^#[0-9a-f]{6}$/i.test(spec.color)) throw new GameError('צבע לא תקין (נדרש #RRGGBB).', 'BAD_COLOR')
  if (s.parties.some(p => p.hebrewName === name || p.shortName === (spec.shortName ?? name))) throw new GameError('כבר קיימת מפלגה בשם זה.', 'DUP_NAME')
  const origin = spec.originId ? s.parties.find(p => p.id === spec.originId) : undefined
  const ids = spec.memberIds ?? []
  const base = origin ?? s.parties[0]
  const np: Party = {
    id: spec.id ?? slug(s, name), name, shortName: spec.shortName?.trim() || name, hebrewName: name, leaderId: null, color: spec.color, seats: 0,
    ideology: spec.ideology ?? origin?.ideology ?? 'לא הוגדר', spectrum: origin?.spectrum ?? 50, positions: { ...base.positions },
    popularity: 0, unity: 70, loyalty: origin?.loyalty ?? 60, satisfaction: origin?.satisfaction ?? 60, ambition: 60, status: 'supportive',
    history: [], reasonLog: [], source: 'player', kind: spec.kind ?? 'list', originId: spec.originId, platform: spec.platform,
  }
  s.parties.push(np)
  for (const id of ids) moveMember(s, id, np.id, false)
  np.leaderId = spec.leaderId && ids.includes(spec.leaderId) ? spec.leaderId : (ids.length ? pickLeader(s, np.id) : spec.leaderId ?? null)
  if (np.leaderId) { const pol = s.politicians.find(p => p.id === np.leaderId); if (pol) pol.position = 'יו"ר המפלגה' }
  np.history.push({ knesset: s.currentKnesset, seats: np.seats, source: 'player' })
  if (spec.coalition === 'coalition') s.government.coalitionPartyIds.push(np.id)
  syncSeats(s)
  return np
}

export interface SplitSpec extends Omit<NewPartySpec, 'memberIds' | 'originId'> { partyId: string; memberIds: string[]; type: 'faction' | 'list' }

/** Divide a party. 'faction' = parliamentary faction split (members keep seats; the new group does not run
 *  separately at the next election); 'list' = the electoral party itself divides and may run independently. */
export function splitParty(s: GameState, spec: SplitSpec): Party {
  const origin = party(s, spec.partyId)
  if (s.career && spec.memberIds.includes(s.career.personId ?? '')) recordPublicMoment(s, { kind: 'scar', category: 'party_defection', title: `פיצול מ${origin.shortName || origin.hebrewName}`, quote: `${s.career.name} הוביל/ה פיצול מ${origin.hebrewName}`, weight: 2 })
  const mine = partyMembers(s, origin.id); const ids = [...new Set(spec.memberIds)]
  if (!ids.length) throw new GameError('יש לבחור לפחות חבר כנסת אחד.', 'EMPTY_SPLIT')
  if (ids.some(id => !mine.some(m => m.id === id))) throw new GameError('חברי הכנסת שנבחרו אינם כולם בסיעה המפוצלת.', 'BAD_SPLIT')
  if (ids.length >= mine.length) throw new GameError('חייב להישאר לפחות חבר כנסת אחד בסיעה המקורית (אפשר להעביר את כולם בעזרת איחוד).', 'FULL_SPLIT')
  const total = mine.length; const share = ids.length / total
  const wasCoalition = s.government.coalitionPartyIds.includes(origin.id)
  const wasExternal = s.government.externalSupportPartyIds.includes(origin.id)
  const np = createParty(s, { ...spec, memberIds: ids, originId: origin.id, kind: spec.type, coalition: 'same' })
  if (wasCoalition && spec.coalition !== 'opposition') s.government.coalitionPartyIds.push(np.id)
  if (wasExternal && !s.government.coalitionPartyIds.includes(np.id)) s.government.externalSupportPartyIds.push(np.id)
  const moved = Math.round(origin.popularity * share * 10) / 10
  origin.popularity = Math.max(0, Math.round((origin.popularity - moved) * 10) / 10); np.popularity = moved
  origin.unity = clamp(Math.round(origin.unity - 12 - share * 40)); np.unity = clamp(Math.round(55 + (1 - share) * 20))
  origin.satisfaction = clamp(origin.satisfaction - 8); np.satisfaction = clamp(origin.satisfaction + 5)
  const rel = spec.coalition === 'opposition' && wasCoalition ? 'עברה לאופוזיציה' : 'נשארה בקואליציה'
  const txt = `${spec.type === 'list' ? 'פיצול מפלגה' : 'פיצול סיעה'}: ${np.hebrewName} (${np.seats}) נפרדה מ${origin.hebrewName} (${origin.seats}); הסיעה החדשה ${rel}`
  origin.reasonLog.push({ date: s.currentDate, text: txt }); np.reasonLog.push({ date: s.currentDate, text: txt })
  log(s, 'coalition', txt)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `סערה פוליטית: ${np.hebrewName} פורשת מ${origin.hebrewName}`, summary: txt, category: 'politics', severity: share > 0.3 ? 'high' : 'moderate', partyIds: [origin.id, np.id], outlet: 'o-channel' })
  return np
}

export function mergeParties(s: GameState, keepId: string, absorbId: string, opts: { name?: string; color?: string } = {}) {
  if (keepId === absorbId) throw new GameError('לא ניתן לאחד מפלגה עם עצמה.', 'SAME_PARTY')
  const keep = party(s, keepId); const ab = party(s, absorbId)
  const ka = keep.seats; const kb = ab.seats
  for (const m of partyMembers(s, ab.id)) moveMember(s, m.id, keep.id, false)
  // recruited candidates (not yet seated) follow the surviving party, after its current last list slot
  let slot = Math.max(0, ...s.members.filter(m => m.currentPartyId === keep.id && m.status !== 'replaced').map(m => listSlot(m)))
  for (const m of s.members.filter(x => x.status === 'candidate' && x.currentPartyId === ab.id).sort((x, y) => listSlot(x) - listSlot(y))) {
    m.currentPartyId = keep.id; m.currentFactionId = keep.id; m.listPosition = ++slot
    const pol = s.politicians.find(x => x.id === m.id); if (pol) pol.partyId = keep.id
  }
  const w = ka + kb || 1
  for (const k of ['security', 'economy', 'religion', 'judiciary'] as const) keep.positions[k] = Math.round((keep.positions[k] * ka + ab.positions[k] * kb) / w)
  keep.popularity = Math.round((keep.popularity + ab.popularity) * 10) / 10
  keep.unity = clamp(Math.round((keep.unity * ka + ab.unity * kb) / w - 6))
  if (opts.name?.trim()) { keep.name = keep.hebrewName = opts.name.trim(); keep.shortName = opts.name.trim() }
  if (opts.color && /^#[0-9a-f]{6}$/i.test(opts.color)) keep.color = opts.color
  removeParty(s, ab.id, keep.id)
  const txt = `איחוד: ${ab.hebrewName} אוחדה לתוך ${keep.hebrewName} (${keep.seats} מנדטים)`
  keep.reasonLog.push({ date: s.currentDate, text: txt }); log(s, 'coalition', txt)
  syncSeats(s)
}

/** Remove an (already emptied) party and repair every reference to it. */
function removeParty(s: GameState, id: string, replacement: string) {
  const g = s.government
  const wasCo = g.coalitionPartyIds.includes(id); const wasExt = g.externalSupportPartyIds.includes(id)
  g.coalitionPartyIds = g.coalitionPartyIds.filter(x => x !== id); g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== id)
  if (wasCo && !g.coalitionPartyIds.includes(replacement)) { g.coalitionPartyIds.push(replacement); g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== replacement) }
  else if (wasExt && !g.coalitionPartyIds.includes(replacement) && !g.externalSupportPartyIds.includes(replacement)) g.externalSupportPartyIds.push(replacement)
  for (const a of g.agreements) if (a.partyId === id) a.partyId = replacement
  for (const p of s.parties) if (p.originId === id) p.originId = replacement
  s.factions = s.factions.filter(f => f.partyId !== id)
  s.parties = s.parties.filter(p => p.id !== id)
  for (const pol of s.politicians) if (pol.partyId === id) pol.partyId = replacement
}

export function dissolveParty(s: GameState, id: string, toPartyId: string) {
  if (id === toPartyId) throw new GameError('יש לבחור מפלגה אחרת לקליטת החברים.', 'SAME_PARTY')
  const p = party(s, id); const to = party(s, toPartyId)
  for (const m of partyMembers(s, id)) moveMember(s, m.id, toPartyId, false)
  removeParty(s, id, toPartyId)
  log(s, 'coalition', `${p.hebrewName} פורקה וחבריה עברו ל${to.hebrewName}`)
  syncSeats(s)
}

export function renameParty(s: GameState, id: string, name: string, shortName?: string) {
  const p = party(s, id); const n = name.trim(); if (n.length < 2) throw new GameError('שם קצר מדי.', 'BAD_NAME')
  if (s.parties.some(x => x.id !== id && (x.hebrewName === n))) throw new GameError('כבר קיימת מפלגה בשם זה.', 'DUP_NAME')
  p.name = p.hebrewName = n; p.shortName = shortName?.trim() || n
}
export function setPartyColor(s: GameState, id: string, color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new GameError('צבע לא תקין (נדרש #RRGGBB).', 'BAD_COLOR'); party(s, id).color = color
}
export function setPartyLeader(s: GameState, id: string, memberId: string) {
  const p = party(s, id); const m = member(s, memberId)
  if (m.currentPartyId !== id || m.status !== 'active') throw new GameError('היו"ר חייב להיות חבר כנסת מכהן במפלגה.', 'BAD_LEADER')
  p.leaderId = memberId; p.reasonLog.push({ date: s.currentDate, text: `${m.fullName} נבחר/ה ליו"ר ${p.hebrewName}` })
  log(s, 'coalition', `${m.fullName} נבחר/ה ליו"ר ${p.hebrewName}`)
}

/* ---- internal factions ---- */
export function createFaction(s: GameState, partyId: string, name: string): InternalFaction {
  party(s, partyId); const n = name.trim(); if (n.length < 2) throw new GameError('יש להזין שם לאגף.', 'BAD_NAME')
  if (s.factions.some(f => f.partyId === partyId && f.name === n)) throw new GameError('כבר קיים אגף בשם זה במפלגה.', 'DUP_NAME')
  const f = { id: uid('fac'), partyId, name: n }; s.factions.push(f); return f
}
export function renameFaction(s: GameState, id: string, name: string) { const f = s.factions.find(x => x.id === id); if (!f) throw new GameError('אגף לא נמצא.'); if (name.trim().length < 2) throw new GameError('שם קצר מדי.'); f.name = name.trim() }
export function assignFaction(s: GameState, memberId: string, factionId: string | null) {
  const m = member(s, memberId)
  if (factionId) { const f = s.factions.find(x => x.id === factionId); if (!f || f.partyId !== m.currentPartyId) throw new GameError('האגף אינו שייך למפלגת חבר הכנסת.', 'BAD_FACTION') }
  m.internalFactionId = factionId ?? undefined
}
export function dissolveFaction(s: GameState, id: string) {
  s.factions = s.factions.filter(f => f.id !== id); for (const m of s.members) if (m.internalFactionId === id) m.internalFactionId = undefined
}
export function mergeFactions(s: GameState, fromId: string, intoId: string) {
  if (fromId === intoId) throw new GameError('לא ניתן לאחד אגף עם עצמו.')
  const a = s.factions.find(f => f.id === fromId); const b = s.factions.find(f => f.id === intoId)
  if (!a || !b || a.partyId !== b.partyId) throw new GameError('אפשר לאחד רק אגפים של אותה מפלגה.')
  for (const m of s.members) if (m.internalFactionId === fromId) m.internalFactionId = intoId
  s.factions = s.factions.filter(f => f.id !== fromId)
}

/** A party that splits off an origin party takes a seat-proportional share of the origin's polling support (the caller normalizes afterwards). */
export function splitPopularity(s: GameState, originId: string, np: Party, originSeatsBefore: number) {
  const o = s.parties.find(p => p.id === originId); if (!o || originSeatsBefore <= 0 || np.seats <= 0) return
  const share = Math.round(o.popularity * Math.min(1, np.seats / originSeatsBefore) * 10) / 10
  np.popularity = share; o.popularity = Math.max(0.1, Math.round((o.popularity - share) * 10) / 10)
}

/** Apply the faction arrangement recorded by the sources at retrieval (six members elected on the Beyachad
 *  list sit in Yashar!, five in a separate Yesh Atid faction, one remains in Beyachad). */
export function applyRecordedFactions(s: GameState) {
  const wanted = new Map<string, string>(); let yaSplit: { seatsBefore: number } | undefined
  for (const r of ROSTER_26) if (r.status === 'active') wanted.set(r.id, r.obs)
  if (!s.parties.some(p => p.id === 'yeshatid') && [...wanted.values()].includes('yeshatid')) {
    createParty(s, { id: 'yeshatid', name: 'יש עתיד', color: '#3FA9F5', ideology: 'מרכז-ליברלי (מפלגה עצמאית שהתפצלה מרשימת ביחד)', kind: 'list', originId: 'beyachad' })
    yaSplit = { seatsBefore: s.parties.find(p => p.id === 'beyachad')?.seats ?? 0 }
  }
  let moved = 0
  for (const m of s.members) {
    const target = wanted.get(m.id); if (!target || m.status !== 'active' || m.currentPartyId === target) continue
    if (!s.parties.some(p => p.id === target)) continue
    moveMember(s, m.id, target, false); moved++
  }
  // resigned (Norwegian-law) MKs keep their ministries but belong to the faction the sources record: Turner and Avishar Ben-Horin to Yashar, Lapid and Tibon back to Yesh Atid
  for (const r of ROSTER_26) { if (r.status !== 'resigned') continue; const m = s.members.find(x => x.id === r.id); if (!m || m.status !== 'resigned' || m.currentPartyId === r.obs || !s.parties.some(p => p.id === r.obs)) continue
    m.currentPartyId = r.obs; m.currentFactionId = r.obs; const pol = s.politicians.find(x => x.id === m.id); if (pol) pol.partyId = r.obs }
  const ya = s.parties.find(p => p.id === 'yeshatid')
  if (ya && yaSplit) {
    const lapid = s.members.find(m => m.id === 'mk-23594' && (m.status === 'resigned' || (m.status === 'active' && m.currentPartyId === 'yeshatid')))
    if (lapid && s.politicians.some(p => p.id === lapid.id)) ya.leaderId = lapid.id
    if (!ya.leaderId) ya.leaderId = pickLeader(s, 'yeshatid')
    ya.spectrum = 48
    splitPopularity(s, 'beyachad', ya, yaSplit.seatsBefore)
  }
  log(s, 'system', `הוחל הרכב הסיעות כפי שנרשם במקורות (${moved} מעברים)`)
  return moved
}

/** After the faction arrangement of the Government-38 scenario (Beyachad -> Yashar!/Yesh Atid, Zehut out of the Religious Zionists, replacements) every MK takes the slot recorded in the roster's `listPosition`. */
export function applyListPositions(s: GameState) {
  const slots = new Map(ROSTER_26.map(r => [r.id, r.listPosition] as const))
  for (const m of s.members) { const v = slots.get(m.id); if (v !== undefined) m.listPosition = v }
}

/* ---- validation ---- */
export interface MemberValidation { ok: boolean; errors: string[]; warnings: string[]; info: string[] }
export function validateMembers(s: GameState): MemberValidation {
  const errors: string[] = []; const warnings: string[] = []; const info: string[] = []
  const ids = new Set<string>(); const names = new Map<string, number>()
  const pids = new Set(s.parties.map(p => p.id))
  for (const m of s.members) {
    if (ids.has(m.id)) errors.push(`מזהה חבר כנסת כפול: ${m.id}`); ids.add(m.id)
    names.set(m.fullName, (names.get(m.fullName) ?? 0) + 1)
    if (m.status === 'active' && !pids.has(m.currentPartyId)) errors.push(`${m.fullName}: סיעה לא קיימת (${m.currentPartyId})`)
    if (m.currentFactionId !== m.currentPartyId) errors.push(`${m.fullName}: סיעה נוכחית לא עקבית`)
    if (m.originalListPosition < 1) errors.push(`${m.fullName}: מקום ברשימה לא תקין`)
  }
  for (const [n, c] of names) if (c > 1) errors.push(`שם כפול במאגר: ${n}`)
  const active = activeMembers(s)
  if (active.length !== 120) errors.push(`מספר חברי הכנסת הפעילים ${active.length} ≠ 120`)
  for (const p of s.parties) {
    const c = active.filter(m => m.currentPartyId === p.id).length
    if (c !== p.seats) errors.push(`${p.hebrewName}: ${p.seats} מנדטים אך ${c} חברי כנסת משויכים`)
    if (p.leaderId && !s.politicians.some(x => x.id === p.leaderId)) errors.push(`${p.hebrewName}: יו"ר לא קיים במאגר`)
  }
  const pol = new Set(s.politicians.map(p => p.id))
  for (const m of s.members) if (!pol.has(m.id)) errors.push(`${m.fullName}: חסר רישום פוליטיקאי`)
  const fict = s.members.filter(m => m.dataSource === 'fictional' && m.status === 'active').length
  if (fict) warnings.push(`${fict} חברי כנסת הם מועמדים בדיוניים (נוצרו כי מספר המנדטים עולה על הרשימה המאומתת).`)
  const orig = new Map<string, number>()
  for (const m of s.members) if (m.entry === 'elected' && m.dataSource === 'verified') orig.set(m.originalElectoralList, (orig.get(m.originalElectoralList) ?? 0) + 1)
  info.push(`מקור הנתונים: ${ROSTER_SOURCE.url} (אומת מול ${ROSTER_SOURCE.cross}, נשלף ${ROSTER_SOURCE.retrieved}). אתר הכנסת הרשמי לא היה נגיש לקריאה אוטומטית – תפקידים רשמיים לא אומתו מולו.`)
  info.push('פער ידוע: המקור אינו מונה את כל מי שהתפטר (למשל ש"ס, מקומות 1, 6, 7), ולכן רק התפטרויות שהמקור מציין נרשמו.')
  info.push(`נרשמו ${s.members.filter(m => m.status === 'resigned').length} חברי כנסת שהתפטרו ו-${s.members.filter(m => m.entry === 'replacement' && m.status === 'active').length} שנכנסו כמחליפים.`)
  return { ok: errors.length === 0, errors, warnings, info }
}

/* ---- party war-room helpers ---- */
export function setPartyRole(s: GameState, partyId: string, role: 'deputy' | 'secretaryGeneral', memberId: string | null) {
  const p = party(s, partyId)
  if (memberId) { const m = member(s, memberId); if (m.currentPartyId !== partyId || m.status !== 'active') throw new GameError('התפקיד שייך לחבר כנסת מכהן במפלגה.', 'BAD_ROLE') }
  if (role === 'deputy') p.deputyId = memberId; else p.secretaryGeneralId = memberId
}
export function setPartyStrategy(s: GameState, partyId: string, patch: Partial<NonNullable<Party['strategy']>>, platform?: string) {
  const p = party(s, partyId)
  p.strategy = { electoral: '', coalition: '', opposition: '', messaging: '', ...p.strategy, ...patch }
  if (platform !== undefined) p.platform = platform.slice(0, 1200)
}
/** Members with the highest simulated risk of defecting: ambitious, weakly loyal, in a party with low unity. */
export function defectionRisk(s: GameState, partyId: string): { member: KnessetMember; risk: number }[] {
  const p = party(s, partyId)
  return partyMembers(s, partyId).filter(m => m.id !== p.leaderId)
    .map(m => ({ member: m, risk: Math.round(clamp(m.leadershipAmbition * 0.45 + (100 - m.loyaltyToLeader) * 0.4 + (100 - p.unity) * 0.35 - 12)) }))
    .sort((a, b) => b.risk - a.risk)
}
/** Simulated internal leadership election: weighted by influence and ambition, with party unity limiting the margin. */
export function holdInternalElection(s: GameState, partyId: string): { winner: KnessetMember; changed: boolean; tally: { member: KnessetMember; votes: number }[] } {
  const p = party(s, partyId); const mine = partyMembers(s, partyId)
  if (mine.length < 2) throw new GameError('נדרשים לפחות שני חברי כנסת לבחירות פנימיות.', 'TOO_FEW')
  const cands = [...mine].sort((a, b) => (b.politicalInfluence + b.leadershipAmbition) - (a.politicalInfluence + a.leadershipAmbition)).slice(0, 3)
  const rng = new Rng(s)
  const tally = cands.map(m => ({ member: m, votes: 0 }))
  for (const v of mine) {
    const weights = cands.map(c => (c.id === p.leaderId ? 1 + v.loyaltyToLeader / 60 : 0.6 + (100 - v.loyaltyToLeader) / 90) * (0.5 + c.politicalInfluence / 100))
    const pick = rng.weighted(weights.map((w, i) => ({ item: i, weight: w })))
    tally[pick ?? 0].votes++
  }
  tally.sort((a, b) => b.votes - a.votes)
  const winner = tally[0].member; const changed = winner.id !== p.leaderId
  if (changed) setPartyLeader(s, partyId, winner.id)
  p.unity = clamp(Math.round(p.unity + (changed ? -8 : 4)))
  const txt = `בחירות פנימיות ב${p.hebrewName}: ${winner.fullName} ${changed ? 'נבחר/ה ליו"ר' : 'המשיך/ה כיו"ר'} (${tally.map(t => `${t.member.fullName} ${t.votes}`).join(' · ')})`
  p.reasonLog.push({ date: s.currentDate, text: txt }); log(s, 'coalition', txt)
  return { winner, changed, tally }
}

/** Mark / unmark a coalition MP as a rebel: stays in the faction but does not support the government.
 *  Ministers are bound by collective responsibility and cannot be marked. Costs the party some unity. */
export function setRebel(s: GameState, memberId: string, rebel: boolean) {
  const m = member(s, memberId)
  if (m.status !== 'active') throw new GameError('אפשר לסמן רק חבר/ת כנסת מכהן/ת.', 'MEMBER_INACTIVE')
  if (!!m.rebel === rebel) return
  const p = party(s, m.currentPartyId)
  if (rebel) {
    if (!s.government.coalitionPartyIds.includes(p.id)) throw new GameError('מרידה רלוונטית רק לחברי כנסת של מפלגות הקואליציה.', 'NOT_COALITION')
    if (m.isMinister || s.government.primeMinisterId === m.id || s.government.ministries.some(x => x.active && (x.ministerId === m.id || x.deputyIds.includes(m.id))))
      throw new GameError('שר/ה או סגן/ית שר כבולים באחריות קולקטיבית – יש לפטר מהתפקיד לפני סימון כמורד/ת.', 'IS_MINISTER')
    m.rebel = true; p.unity = clamp(Math.round(p.unity - 3))
    const txt = `${m.fullName} (${p.shortName}) הודיע/ה שלא תתמוך בממשלה`; p.reasonLog.push({ date: s.currentDate, text: txt }); log(s, 'coalition', txt)
  } else {
    m.rebel = false
    const txt = `${m.fullName} (${p.shortName}) חזר/ה לתמוך בממשלה`; p.reasonLog.push({ date: s.currentDate, text: txt }); log(s, 'coalition', txt)
  }
}

/* ---- no-confidence vote driven by coalition rebels ---- */
export interface ConfidenceTally { for: number; against: number; abstain: number; rebels: number; needed: number; passes: boolean }
/** Tally a no-confidence motion. `votingFor` = non-coalition party ids that vote for the motion (opposition
 *  and/or external supporters withdrawing support); marked rebel MKs of coalition parties vote for it too.
 *  Remaining non-coalition parties that are external supporters vote against; other opposition parties abstain. */
export function tallyNoConfidence(s: GameState, votingFor: string[], defectors: string[] = []): ConfidenceTally {
  const co = new Set(s.government.coalitionPartyIds); const ext = new Set(s.government.externalSupportPartyIds)
  let f = 0, a = 0, ab = 0; let rebels = 0
  for (const p of s.parties) {
    if (p.seats <= 0) continue
    if (co.has(p.id) && defectors.includes(p.id)) f += p.seats
    else if (co.has(p.id)) { const r = s.members.filter(m => m.rebel && m.status === 'active' && m.currentPartyId === p.id).length; rebels += r; f += r; a += p.seats - r }
    else if (votingFor.includes(p.id)) f += p.seats
    else if (ext.has(p.id)) a += p.seats
    else ab += p.seats
  }
  return { for: f, against: a, abstain: ab, rebels, needed: 61, passes: f >= 61 }
}
/** Submit the motion. If it passes the government falls and the Knesset is dissolved (caller starts the campaign). */
export function submitNoConfidence(s: GameState, votingFor: string[]): ConfidenceTally {
  if (s.phase !== 'simulation') throw new GameError('אפשר להגיש אי-אמון רק כשיש ממשלה מכהנת.', 'BAD_PHASE')
  const co = new Set(s.government.coalitionPartyIds)
  if (votingFor.some(id => co.has(id))) throw new GameError('מפלגות הקואליציה אינן מצביעות כגוש נגד הממשלה – יש לסמן חברי כנסת מורדים.', 'COALITION_BLOC')
  const t = tallyNoConfidence(s, votingFor)
  const txt = `הצבעת אי-אמון: בעד ${t.for} (מתוכם ${t.rebels} מורדים מהקואליציה), נגד ${t.against}, נמנעו ${t.abstain}`
  log(s, 'coalition', txt)
  if (!t.passes) {
    for (const p of s.parties.filter(x => co.has(x.id))) if (s.members.some(m => m.rebel && m.currentPartyId === p.id)) { p.unity = clamp(Math.round(p.unity - 4)); p.reasonLog.push({ date: s.currentDate, text: 'מורדים בסיעה הצביעו נגד הממשלה והצעת האי-אמון לא עברה' }) }
  }
  return t
}

/* ---- constructive no-confidence: alternative government, and clear-and-rearrange ---- */
function resetPosts(s: GameState, keepMinistries = true) {
  const g = s.government
  for (const m of g.ministries) { m.ministerId = null; m.deputyIds = [] }
  g.extraPositions = g.extraPositions.map(e => ({ ...e, holderId: null }))
  if (!keepMinistries) g.ministries = g.ministries.filter(m => m.active)
}

/** After a successful no-confidence motion: instead of dissolving the Knesset, form an alternative government.
 *  The marked rebels leave their factions and form one parliamentary bloc ("מורדי הקואליציה") that joins the
 *  alternative coalition together with the parties that voted for the motion. All appointments are cleared and the
 *  game returns to the formation phase; the player picks the PM, assigns portfolios and confirms. */
export function formAlternativeGovernment(s: GameState, votingFor: string[], defectors: string[] = []) {
  if (s.phase !== 'simulation') throw new GameError('אפשר להרכיב ממשלה חלופית רק כשיש ממשלה מכהנת.', 'BAD_PHASE')
  const t = tallyNoConfidence(s, votingFor, defectors)
  if (!t.passes) throw new GameError(`להצעה ${t.for} קולות בלבד – נדרשים 61 להרכבת ממשלה חלופית.`, 'NO_MAJORITY')
  const co = new Set(s.government.coalitionPartyIds)
  const rebels = s.members.filter(m => m.rebel && m.status === 'active' && co.has(m.currentPartyId) && !defectors.includes(m.currentPartyId))
  const alt = [...votingFor]
  if (rebels.length) {
    let bloc = s.parties.find(p => p.id === 'rebels')
    if (!bloc) bloc = createParty(s, { id: 'rebels', name: 'מורדי הקואליציה', color: '#9CA3AF', ideology: 'סיעה שהתפלגה מהקואליציה בהצבעת אי-אמון', kind: 'faction', originId: rebels[0].currentPartyId })
    for (const m of rebels) { m.rebel = false; moveMember(s, m.id, bloc.id, false) }
    alt.push(bloc.id)
  }
  const old = s.government.primeMinisterId
  const g = s.government
  resetPosts(s)
  g.coalitionPartyIds = alt; g.externalSupportPartyIds = []; g.agreements = []; g.formationDate = null; g.minorityAccepted = false
  const lead = s.parties.filter(p => alt.includes(p.id)).sort((a, b) => b.seats - a.seats)[0]
  g.primeMinisterId = lead?.leaderId ?? null
  for (const p of s.parties) p.status = 'supportive'
  s.phase = 'formation'; s.currentEventId = null; s.formationReport = null
  syncSeats(s)
  log(s, 'coalition', `הממשלה נפלה בהצבעת אי-אמון (${t.for} בעד). מורכבת ממשלה חלופית${old ? '' : ''} – ראש ממשלה מוצע: ${s.politicians.find(x => x.id === g.primeMinisterId)?.name ?? 'טרם נבחר'}`)
  return t
}

/** Delete everything and start arranging again. In the formation phase this also empties the coalition and the PM
 *  seat; in a running government only the appointments (ministers, deputies, extra posts) are cleared. */
export function clearGovernment(s: GameState, scope: 'posts' | 'all') {
  const g = s.government
  resetPosts(s)
  if (scope === 'all') {
    if (s.phase === 'simulation') throw new GameError('בממשלה מכהנת אפשר לנקות רק מינויים (שרים וסגנים).', 'BAD_PHASE')
    g.coalitionPartyIds = []; g.externalSupportPartyIds = []; g.primeMinisterId = null; g.agreements = []; g.minorityAccepted = false
  }
  syncSeats(s)
  log(s, 'coalition', scope === 'all' ? 'הממשלה נוקתה לגמרי – מתחילים הרכבה מחדש' : 'כל המינויים בממשלה נוקו')
}
