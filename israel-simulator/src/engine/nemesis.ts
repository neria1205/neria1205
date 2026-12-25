import { nemesisCounterPlay } from './extras61'
import type { GameState, MemoryEntry, Politician } from '../types'
import cfg from '../../config/nemesis.json'
import c61 from '../../config/career61.json'
import { grievance, remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'

/** Active Nemesis (יריב מושבע): characters whose grievance toward the player crossed a threshold take deterministic hostile
 *  actions each month. Built on `grievance()`/`remember()` (memory.ts). State is additive on `career61.nemesis` (no schema bump).
 *  Real-person rules: every text is role-based and political (no criminal / personal content), every outlet is labelled fictional. */
export const NM = cfg as unknown as {
  enabled: boolean; maxActive: number; promoteAt: number; reconcileAt: number; levelAt: number[]; levelLabels: string[]; decayPerMonth: number
  promoteCooldownMonths: number; actionCooldownMonths: number; actionChanceBase: number; actionChancePerLevel: number
  weights: Record<NemesisAction, number>; leak: { reputationPerLevel: number; recognitionPerLevel: number }; media: { reputationPerLevel: number; partyPopularityPerLevel: number }
  rally: { membersBase: number; membersPerLevel: number; trustDropPerLevel: number; grudgeWeight: number }; block: { membersBase: number; membersPerLevel: number; trustDropPerLevel: number }
  grudges: { dismissed: number; replaced: number }; chat: { maxGrudges: number }; newsOutlet: string; historyKept: number
}
export type NemesisAction = 'leak' | 'media' | 'rally' | 'block'
export const ACTION_LABEL: Record<NemesisAction, string> = { leak: 'הדלפה', media: 'תקיפה תקשורתית', rally: 'גיוס מורדים', block: 'ברית חסימה' }
export interface NemesisEntry { id: string; since: number; level: 1 | 2 | 3; lastAction: number; actions: number; last?: string }
export interface NemesisBook { active: NemesisEntry[]; cool: Record<string, number>; history: { month: number; text: string }[]; reconciled: number }

const BAD = new Set<MemoryEntry['kind']>(['denied', 'dismissed', 'criticized', 'betrayed', 'excluded', 'broken_promise'])
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const side = (s: GameState, salt: number) => new Rng({ rngState: ((s.rngState ^ Math.imul(salt + 17, 2246822519)) >>> 0) || 1 } as GameState)
const book = (s: GameState): NemesisBook => { const k = s.career61!; return ((k as unknown as { nemesis?: NemesisBook }).nemesis ??= { active: [], cool: {}, history: [], reconciled: 0 }) }
export const nemesisBook = (s: GameState): NemesisBook | undefined => (s.career61 ? book(s) : undefined)
const playerId = (s: GameState) => s.career?.personId
const nameOf = (s: GameState, id: string) => s.politicians.find(p => p.id === id)?.name ?? s.members.find(m => m.id === id)?.fullName ?? 'ח"כ'
const levelOf = (g: number): 1 | 2 | 3 => (g >= NM.levelAt[2] ? 3 : g >= NM.levelAt[1] ? 2 : 1)
export const levelLabel = (l: number) => NM.levelLabels[Math.max(0, Math.min(2, l - 1))]

/** Net grievance of a character toward the player. */
export const playerGrievance = (s: GameState, p: Politician) => { const pid = playerId(s); return pid ? grievance(p, pid) : 0 }
/** The worst remembered grievances of a character against the player, heaviest first (exact texts). */
export function grudgesOf(s: GameState, personId: string, max = NM.chat.maxGrudges): string[] {
  const pid = playerId(s); const p = s.politicians.find(x => x.id === personId); if (!p || !pid) return []
  return (p.memory ?? []).filter(m => m.otherId === pid && BAD.has(m.kind)).sort((a, b) => b.weight - a.weight || b.date.localeCompare(a.date)).slice(0, max).map(m => m.text)
}
/** Record a grievance of `personId` against the player (e.g. dismissal). Used by cabinet / coalition code. */
export function grudge(s: GameState, personId: string | null | undefined, kind: 'dismissed' | 'denied' | 'criticized' | 'excluded', text: string, weight: number) {
  const pid = playerId(s); if (!pid || !personId || personId === pid || !s.career61) return
  remember(s, personId, { kind, otherId: pid, text, weight })
}
const defTrust = (s: GameState, id: string) => { const m = s.members.find(x => x.id === id); return m && s.career?.partyId && m.currentPartyId === s.career.partyId ? (c61 as { ownPartyBaseTrust: number }).ownPartyBaseTrust : (c61 as { otherBaseTrust: number }).otherBaseTrust }
const dropTrust = (s: GameState, id: string, d: number) => { const k = s.career61!; k.trust[id] = clamp((k.trust[id] ?? defTrust(s, id)) - d) }
const news = (s: GameState, headline: string, summary: string) => { s.news.unshift({ id: uid('news'), date: s.currentDate, headline, summary, category: 'politics', severity: 'moderate', partyIds: [], outlet: NM.newsOutlet }); if (s.news.length > 150) s.news.length = 150 }

const mkOf = (s: GameState, id: string) => s.members.find(m => m.id === id && m.status === 'active')
/** MKs of one party other than the player, stable order. */
const mksOf = (s: GameState, partyId: string | null | undefined) => s.members.filter(m => m.status === 'active' && m.currentPartyId === partyId && m.id !== playerId(s)).sort((a, b) => a.id.localeCompare(b.id))

function act(s: GameState, e: NemesisEntry, rng: Rng) {
  const k = s.career61!; const c = s.career!; const nm = nameOf(s, e.id); const mk = mkOf(s, e.id); const lv = e.level
  const kinds = (Object.keys(NM.weights) as NemesisAction[]).filter(a => a !== 'rally' || (mk && mksOf(s, mk.currentPartyId).length)).filter(a => a !== 'block' || s.parties.length > 2)
  const kind = rng.weighted(kinds.map(a => ({ item: a, weight: NM.weights[a] }))); if (!kind) return
  let text = ''
  if (kind === 'leak') {
    c.reputation = clamp(c.reputation - NM.leak.reputationPerLevel * lv); c.recognition = clamp(c.recognition + NM.leak.recognitionPerLevel * lv)
    text = `${nm} הדליפ/ה לתקשורת פרטים על חילוקי הדעות ביניכם`; news(s, `הדלפה: ${nm} נגד ${c.name}`, 'סיכום פנימי על המתיחות בין השניים הגיע לעיתונאים (בדיוני).')
  } else if (kind === 'media') {
    c.reputation = clamp(c.reputation - NM.media.reputationPerLevel * lv)
    const party = s.parties.find(p => p.id === c.partyId); if (party) party.popularity = Math.max(0, round1(party.popularity - NM.media.partyPopularityPerLevel * lv))
    text = `${nm} תקף/ה אותך בראיונות ובשידורים`; news(s, `${nm} תוקף/ת את ${c.name} בראיונות`, 'ביקורת חריפה בתקשורת על דרך הפעולה של השחקן (בדיוני).')
  } else if (kind === 'rally') {
    const pool = mksOf(s, mk!.currentPartyId).filter(m => m.id !== e.id); const n = Math.min(pool.length, NM.rally.membersBase + NM.rally.membersPerLevel * lv); const names: string[] = []
    for (let i = 0; i < n; i++) { const m = pool.splice(rng.int(0, pool.length - 1), 1)[0]; dropTrust(s, m.id, NM.rally.trustDropPerLevel * lv); remember(s, m.id, { kind: 'criticized', otherId: c.personId, text: `${nm} שכנע/ה אותי שההצעות שלך פוגעות בסיעה`, weight: NM.rally.grudgeWeight }); names.push(m.fullName) }
    const open = s.bills.filter(b => b.author === 'player' && !['passed', 'failed', 'withdrawn'].includes(b.stage))
    for (const b of open) b.history.push({ date: s.currentDate, text: `${nm} מגייס/ת התנגדות להצעה בתוך הסיעה` })
    text = `${nm} גייס/ה ${names.length} ח"כים נגד ${open.length ? 'ההצעות שלך' : 'היוזמות שלך'}`; news(s, `${nm} מגייס/ת מורדים נגד ${c.name}`, 'התנגדות פנימית גוברת ליוזמות השחקן (בדיוני).')
  } else {
    const other = s.parties.filter(p => p.id !== mk?.currentPartyId && p.id !== c.partyId && p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id)).slice(0, 3)
    const tg = other.length ? other[rng.int(0, other.length - 1)] : undefined
    const pool = tg ? mksOf(s, tg.id) : []; const n = Math.min(pool.length, NM.block.membersBase + NM.block.membersPerLevel * lv)
    for (let i = 0; i < n; i++) { const m = pool.splice(rng.int(0, pool.length - 1), 1)[0]; dropTrust(s, m.id, NM.block.trustDropPerLevel * lv) }
    text = tg ? `${nm} בונה ברית חסימה מול היוזמות שלך עם ${tg.hebrewName}` : `${nm} מנסה לבנות ברית חסימה נגדך`
    news(s, `ברית חסימה: ${nm}${tg ? ` ו${tg.hebrewName}` : ''} נגד ${c.name}`, 'מהלך מתואם להקשות על הקידום של יוזמות השחקן (בדיוני).')
  }
  e.lastAction = k.month; e.actions += 1; e.last = text
  const b = book(s); b.history.unshift({ month: k.month, text }); if (b.history.length > NM.historyKept) b.history.length = NM.historyKept
  logEvent(s, 'ai', 'nemesis', `יריב מושבע: ${text}`)
}

/** Monthly tick: cool old grudges, reconcile, promote, act. Deterministic (side-stream seeded from the world seed, month and ids). */
export function nemesisMonth(s: GameState) {
  const k = s.career61; const pid = playerId(s); if (!NM.enabled || !k || !pid) return
  const b = book(s)
  for (const p of s.politicians) for (const m of p.memory ?? []) if (m.otherId === pid && BAD.has(m.kind)) m.weight = Math.round(m.weight * (1 - NM.decayPerMonth) * 1000) / 1000
  for (const e of [...b.active]) {
    const p = s.politicians.find(x => x.id === e.id); const g = p ? playerGrievance(s, p) : 0
    if (!p || !mkOf(s, e.id) || g < NM.reconcileAt) {
      b.active = b.active.filter(x => x !== e); b.cool[e.id] = k.month; b.reconciled += 1
      const t = p && mkOf(s, e.id) ? `${nameOf(s, e.id)} מרגיע/ה את הטונים - היריבות נחלשה` : `${nameOf(s, e.id)} כבר לא יריב/ה פעיל/ה`
      b.history.unshift({ month: k.month, text: t }); logEvent(s, 'ai', 'nemesis', t); continue
    }
    e.level = levelOf(g)
  }
  if (b.active.length < NM.maxActive) {
    const cands = s.politicians.filter(p => p.id !== pid && mkOf(s, p.id) && !b.active.some(x => x.id === p.id) && k.month - (b.cool[p.id] ?? -999) >= NM.promoteCooldownMonths)
      .map(p => ({ p, g: playerGrievance(s, p) })).filter(x => x.g >= NM.promoteAt).sort((a, b2) => b2.g - a.g || a.p.id.localeCompare(b2.p.id))
    for (const x of cands) {
      if (b.active.length >= NM.maxActive) break
      b.active.push({ id: x.p.id, since: k.month, level: levelOf(x.g), lastAction: k.month, actions: 0 })
      const t = `${x.p.name} הפך/ה ליריב/ה מושבע/ת שלך`; b.history.unshift({ month: k.month, text: t }); logEvent(s, 'ai', 'nemesis', t); news(s, `${x.p.name} מכריז/ה על קו עוין כלפי ${s.career!.name}`, 'יריבות אישית ופוליטית נולדה בעולם המשחק (בדיוני).')
    }
  }
  for (const e of b.active) {
    if (k.month - e.lastAction < NM.actionCooldownMonths) continue
    const rng = side(s, hash(s.seed + e.id) + k.month)
    if (rng.chance(NM.actionChanceBase + NM.actionChancePerLevel * (e.level - 1))) { act(s, e, rng); nemesisCounterPlay(s, nameOf(s, e.id), rng) }
  }
  if (b.history.length > NM.historyKept) b.history.length = NM.historyKept
}

export interface NemesisView { id: string; name: string; party: string; real: boolean; level: number; label: string; grudges: string[]; last?: string; actions: number; grievance: number }
export function nemesisView(s: GameState, realSet?: Set<string>): NemesisView[] {
  const b = nemesisBook(s); if (!b) return []
  return b.active.map(e => { const p = s.politicians.find(x => x.id === e.id); const party = s.parties.find(x => x.id === p?.partyId)
    return { id: e.id, name: nameOf(s, e.id), party: party?.hebrewName ?? '', real: !!realSet?.has(nameOf(s, e.id)), level: e.level, label: levelLabel(e.level), grudges: grudgesOf(s, e.id), last: e.last, actions: e.actions, grievance: p ? round1(playerGrievance(s, p)) : 0 } })
}
/** For AI chat context: is this character an active nemesis, and which exact betrayals do they cite. */
export function nemesisContext(s: GameState, charId: string): { level: string; grudges: string[] } | undefined {
  const e = nemesisBook(s)?.active.find(x => x.id === charId); if (!e) return undefined
  return { level: levelLabel(e.level), grudges: grudgesOf(s, charId) }
}

/** Architect "צור יריב מושבע": a random eligible MK (not the player, not already a nemesis) gets a grudge above the promotion bar and is promoted at once
 *  (replacing the weakest active one when full). Deterministic via a side stream. Returns the name, or undefined without a career. */
export function forceNemesis(s: GameState, salt = 0): string | undefined {
  const k = s.career61; const pid = playerId(s); if (!k || !pid) return
  const b = book(s); const rng = side(s, 94 + salt)
  const cands = s.politicians.filter(p => p.id !== pid && mkOf(s, p.id) && !b.active.some(x => x.id === p.id)).sort((a, c) => a.id.localeCompare(c.id)); if (!cands.length) return
  const p = cands[rng.int(0, cands.length - 1)]
  remember(s, p.id, { kind: 'criticized', otherId: pid, text: 'נפגעתי מהדרך שבה פעלת מולי', weight: NM.promoteAt + 0.5 })
  if (b.active.length >= NM.maxActive) { const weakest = [...b.active].sort((a, c) => a.level - c.level || a.since - c.since)[0]; b.active = b.active.filter(x => x !== weakest) }
  const lv = levelOf(playerGrievance(s, p))
  b.active.push({ id: p.id, since: k.month, level: lv, lastAction: k.month, actions: 0 })
  const t = `${nameOf(s, p.id)} הפך/ה ליריב/ה מושבע/ת (${levelLabel(lv)})`; b.history.unshift({ month: k.month, text: t }); logEvent(s, 'ai', 'nemesis', t)
  return nameOf(s, p.id)
}
