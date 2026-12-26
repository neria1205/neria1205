/** Phase 2: party-aware stance lines, "what does this character think of you", and binding promises evaluated monthly. */
import cfgRaw from '../../config/phase2.json'
import type { BindingPromise, GameState, Positions } from '../types'
import { logEvent } from './log'
import { remember, grievance } from './memory'
import { settleMine } from './pledges'
import { distance } from './analysis'
import { clamp } from '../utils/misc'

export const P2 = cfgRaw as unknown as {
  bands: { low: number; high: number }; topicDomain: Record<string, string>
  domains: Record<string, { label: string; axis: keyof Positions; low: string[]; mid: string[]; high: string[] }>
  opinion: { liked: number; disliked: number; grievanceBad: number; alignClose: number; alignFar: number }
  promises: { maxPending: number; actsKept: number; kinds: Record<string, { re: string; label: string; domain: string; breakOn?: string; keepOn?: string; dueMonths: number }> }
}
const hash = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h }
const month = (s: GameState) => s.career61?.month ?? 0

/* ───────── party-aware stance ───────── */
export type Band = 'low' | 'mid' | 'high'
export const bandOf = (v: number): Band => (v <= P2.bands.low ? 'low' : v >= P2.bands.high ? 'high' : 'mid')
export const domainOfTopic = (topicId: string) => P2.topicDomain[topicId]
/** A line in the voice of the party, chosen by where the party stands on the domain's ideology axis. Deterministic. */
export function stanceLine(positions: Positions | undefined, partyName: string, domainId: string, seed: string): string {
  const d = P2.domains[domainId]; if (!d || !positions) return ''
  const list = d[bandOf(positions[d.axis] ?? 0)]
  return list[hash(seed + domainId) % list.length].replaceAll('{p}', partyName && partyName !== 'ללא מפלגה' ? partyName : 'המפלגה שלי')
}

/* ───────── what the character thinks of you ───────── */
export interface Opinion { score: number; verdict: 'warm' | 'neutral' | 'cold'; label: string; lines: string[] }
export function opinionOf(s: GameState, charId: string): Opinion | null {
  const k = s.career61; const c = s.career; if (!k || !c) return null
  const m = s.members.find(x => x.id === charId); const p = s.politicians.find(x => x.id === charId); if (!m && !p) return null
  const trust = k.trust[charId] ?? 25; const lines: string[] = []; let score = trust
  const linked = new Set((s.promises ?? []).map(x => x.pledgeId)) // a chat promise is both a pledge and a binding promise: count it once
  const pl = k.pledges.filter(x => x.memberId === charId && x.dir === 'mine' && !linked.has(x.id)); const kept = pl.filter(x => x.status === 'kept').length; const broken = pl.filter(x => x.status === 'broken').length; const open = pl.filter(x => x.status === 'open').length
  const pr = (s.promises ?? []).filter(x => x.charId === charId); const pk = pr.filter(x => x.status === 'kept').length; const pb = pr.filter(x => x.status === 'broken').length; const pp = pr.filter(x => x.status === 'pending').length
  if (kept + pk) lines.push(`עמדת ב${kept + pk === 1 ? 'הבטחה אחת' : `${kept + pk} הבטחות`}: זה נזקף לזכותך.`)
  if (broken + pb) { lines.push(`הפרת ${broken + pb === 1 ? 'הבטחה אחת' : `${broken + pb} הבטחות`}: הוא/היא זוכר/ת.`); score -= 6 * (broken + pb) }
  if (open + pp) lines.push(`ממתינ${open + pp === 1 ? 'ה הבטחה אחת' : `ות ${open + pp} הבטחות`} שעוד לא נבדקו.`)
  if (p) { const gv = grievance(p, c.personId); if (gv >= P2.opinion.grievanceBad) { lines.push('יש תחושת פגיעה מהעבר, והיא מחלישה את האמון.'); score -= 4 } else if (gv < 0) { lines.push('יש רגשות טובים מפעולות קודמות שלך.'); score += 3 } }
  const mine = s.parties.find(x => x.id === c.partyId); const theirs = s.parties.find(x => x.id === (m?.currentPartyId ?? p?.partyId))
  if (mine && theirs) {
    if (mine.id === theirs.id) lines.push('אתם באותה מפלגה: יש בסיס משותף.')
    else { const dd = distance(mine, theirs); lines.push(dd <= P2.opinion.alignClose ? `עמדות ${theirs.shortName} קרובות לשלך.` : dd >= P2.opinion.alignFar ? `עמדות ${theirs.shortName} רחוקות מאוד משלך.` : `יש מרחק עמדות בינוני בין ${theirs.shortName} למפלגתך.`) }
  }
  const t = s.ai?.convos[charId]; if (t?.count) lines.push(`שוחחתם ${t.count === 1 ? 'פעם אחת' : `${t.count} פעמים`}.`)
  score = clamp(Math.round(score))
  const verdict = score >= P2.opinion.liked ? 'warm' : score < P2.opinion.disliked ? 'cold' : 'neutral'
  const label = { warm: 'רואה בך שותף/ה אפשרי/ת', neutral: 'עדיין לא החליט/ה לגביך', cold: 'לא סומך/ת עליך' }[verdict]
  if (!lines.length) lines.push('אין עדיין היסטוריה משותפת.')
  return { score, verdict, label, lines: lines.slice(0, 5) }
}

/* ───────── binding promises ───────── */
export const promiseKindOf = (text: string): string => { for (const [id, d] of Object.entries(P2.promises.kinds)) if (id !== 'stay_in_touch' && new RegExp(d.re).test(text)) return id; return 'stay_in_touch' }
/** record a national action the promises are judged by (called from applyAction) */
export function recordPromiseAct(s: GameState, key: string) {
  const list = (s.promiseActs ??= []); list.push({ month: month(s), key }); if (list.length > P2.promises.actsKept) list.splice(0, list.length - P2.promises.actsKept)
}
export function makePromise(s: GameState, charId: string, text: string, pledgeId?: string): BindingPromise | null {
  const k = s.career61; if (!k) return null
  const name = s.members.find(x => x.id === charId)?.fullName ?? s.politicians.find(x => x.id === charId)?.name; if (!name) return null
  const list = (s.promises ??= [])
  if (list.filter(x => x.status === 'pending').length >= P2.promises.maxPending) return null
  const kind = promiseKindOf(text); const d = P2.promises.kinds[kind]
  const dup = list.find(x => x.status === 'pending' && x.charId === charId && x.kind === kind); if (dup) return dup
  const pr: BindingPromise = { id: `bp-${list.length + 1}-${month(s)}-${charId}`.slice(0, 80), charId, charName: name, kind, domain: d.domain, label: d.label, text: text.slice(0, 140), madeOn: s.currentDate, madeMonth: k.month, dueMonth: k.month + d.dueMonths, status: 'pending', ...(pledgeId ? { pledgeId } : {}) }
  list.unshift(pr); if (list.length > 40) list.length = 40
  return pr
}
function verdictFor(s: GameState, p: BindingPromise): 'kept' | 'broken' | null {
  const k = s.career61!; const d = P2.promises.kinds[p.kind]; const acts = (s.promiseActs ?? []).filter(a => a.month >= p.madeMonth)
  if (d.breakOn && acts.some(a => a.key === d.breakOn)) return 'broken'
  if (d.keepOn === 'voteFor') { if (k.voteLog.some(v => v.date >= p.madeOn && v.vote === 'for')) return 'kept' }
  else if (d.keepOn === 'meet') { if ((k.crm?.lastMeet?.[p.charId] ?? -1) > p.madeMonth || (k.meets?.[p.charId] ?? 0) > 0) return 'kept' }
  else if (d.keepOn && acts.some(a => a.key === d.keepOn)) return 'kept'
  if (k.month >= p.dueMonth) return d.breakOn && !d.keepOn ? 'kept' : 'broken'
  return null
}
function settle(s: GameState, p: BindingPromise, v: 'kept' | 'broken') {
  const k = s.career61!; const c = s.career!; p.status = v
  const pl = p.pledgeId ? k.pledges.find(x => x.id === p.pledgeId) : undefined
  if (pl && pl.status === 'open') settleMine(s, pl, v === 'kept')
  else {
    const t = k.trust[p.charId] ?? 25; k.trust[p.charId] = clamp(t + (v === 'kept' ? 6 : -18))
    c.integrity = clamp(c.integrity + (v === 'kept' ? 1 : -2)); remember(s, p.charId, v === 'kept' ? { kind: 'supported', otherId: c.personId, text: `${c.name} עמד/ה בהבטחה: ${p.label}`, weight: 0.5 } : { kind: 'broken_promise', otherId: c.personId, text: `${c.name} הפר/ה הבטחה: ${p.label}`, weight: 0.9 })
  }
  p.note = v === 'kept' ? 'קוימה לפי מה שעשית בפועל' : 'לא קוימה'
  logEvent(s, 'player', 'promise', `${v === 'kept' ? 'קיימת' : 'הפרת'} הבטחה ל${p.charName}: ${p.label}`)
}
/** monthly: judge every pending promise against the player's real actions (runs before pledge expiry) */
export function promisesTick(s: GameState): BindingPromise[] {
  if (!s.career61 || !s.career || !s.promises?.length) return []
  const done: BindingPromise[] = []
  for (const p of s.promises) { if (p.status !== 'pending') continue; const v = verdictFor(s, p); if (v) { settle(s, p, v); done.push(p) } }
  return done
}
export const promiseStats = (s: GameState, charId?: string) => { const l = (s.promises ?? []).filter(x => !charId || x.charId === charId); return { pending: l.filter(x => x.status === 'pending').length, kept: l.filter(x => x.status === 'kept').length, broken: l.filter(x => x.status === 'broken').length } }
