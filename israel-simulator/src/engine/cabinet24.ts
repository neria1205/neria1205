import type { Cabinet24, CabProposal, EffectKey, GameState, Ministry, Politician } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/ministries24.json'
import tune from '../../config/cabinet24.json'
import { applyEffect } from './economy'
import { appointMinister } from './government'
import { makeEnding } from './career61'
import { logEvent } from './log'
import { grudge, NM } from './nemesis'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'
import { ensureNation, FOREIGN_ACTORS } from './nation'

/** Phase 68: the 24 portfolio domains of the 38th government, layered over the game's ministry list (each existing ministry maps to a domain by exact name). */
export interface DomainAction { label: string; cost: number; score: number; p: number; q: number }
export interface Dilemma { t: string; o: { l: string; a: string }[] }
export interface Domain { id: string; name: string; cat: 'sec' | 'eco' | 'soc' | 'gov'; role: string; aliases: string[]; p: EffectKey; q: EffectKey; e?: [EffectKey, number]; kw: string[]; actions: DomainAction[]; dilemmas: Dilemma[] }
export const C24 = cfgRaw as unknown as { cats: Record<string, string>; arch: Record<string, { score: number; p?: number; q?: number; def?: number; coal?: number; trust?: number }>; domains: Domain[] }
export const T24 = tune as unknown as {
  startScore: number; meanRevert: number; competenceWeight: number; govWeight: number; noise: number; vacantDrift: number; indicatorPerScore: number; crisisBelow: number; crisisChance: number
  takeover: { partySat: number; loyalty: number; scoreBoost: number }; proposal: { score: number; p: number; q: number; def: number; coal: number; approveBase: number; approveCoal: number; rejectScore: number; rejectSat: number }
  funds: { sat: number; def: number; trust: number; overuseFrom: number; overuseTrust: number }; reconcile: { sat: number; coal: number; trust: number }; replace: { loseSat: number; gainSat: number }
  size: { merged: string[]; trust: number; def: number; sat: number; cooldownMonths: number }; visit: { relation: number; trust: number; intl: number; cooldownMonths: number }
  governor: { gdp: number; inflation: number; credit: number }
  meeting: { aiPerMonth: number; aiChance: number; forAbove: number; againstBelow: number; supportPartySat: number; pullPartySat: number }
  custom: { perHit: number; maxScore: number; pPerHit: number; costDef: number; noHit: { score: number; trust: number }; negFactor: number; pos: string[]; neg: string[]; cost: string[] }
  levers: { id: string; label: string; fx: Record<string, number>; free?: boolean }[]
  ui: { metricGood: number; metricMid: number; protestBad: number; protestMid: number; countryGood: number; countryMid: number; countryLow: number; urgentBrewMonths: number }
}
export const domainById = (id: string) => C24.domains.find(d => d.id === id)
const LEGACY = (C24 as unknown as { legacyAliases: Record<string, string> }).legacyAliases
/** Name → domain: full names (aliases) or the legacy short names; used only for old saves/imports and free-text ministries. Matching in play goes by Ministry.domainId. */
export const domainOfMinistry = (name: string) => C24.domains.find(d => d.aliases.includes(name)) ?? C24.domains.find(d => d.id === LEGACY[name])

export function cabOf(s: GameState): Cabinet24 {
  return s.cabinet24 ?? (s.cabinet24 = { scores: Object.fromEntries(C24.domains.map(d => [d.id, T24.startScore])), month: 0, used: {}, proposals: [], size: 'full', funds: {}, fundsMonth: 0, visits: {} })
}
const need = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }
export const spend = (s: GameState) => { const { k } = need(s); if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS'); k.actionsLeft -= 1 }
const pol = (s: GameState, id: string | null) => s.politicians.find(p => p.id === id) ?? null
export const hash = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }

export const domainOfMin = (s: GameState, m: Ministry) => { const o = m.domainId ?? s.cabinet24?.map?.[m.id]; return o ? domainById(o) : domainOfMinistry(m.name) }
export const holdersOf = (s: GameState, d: Domain): Ministry[] => s.government.ministries.filter(m => m.active && domainOfMin(s, m)?.id === d.id)
export function ministerOf(s: GameState, d: Domain): Politician | null { for (const m of holdersOf(s, d)) { const p = pol(s, m.ministerId); if (p) return p } return null }
export const isPM = (s: GameState) => !!s.career?.personId && s.government.primeMinisterId === s.career.personId
/** domains the player may act in: the ones he/she holds a portfolio of, the PM's own office, and the one taken over this month */
/** Single source of truth for the player's executive role (derived, so dismissal/resignation revert automatically). */
export function getPlayerCabinetRole(s: GameState): { isPM: boolean; ministries: Ministry[]; roleTitle: string; key: string } {
  const id = s.career?.personId; const f = s.career61?.gender === 'f'
  if (!id || !s.career61) return { isPM: false, ministries: [], roleTitle: 'ח"כ מן השורה', key: '' }
  const pm = s.government.primeMinisterId === id
  const ministries = s.government.ministries.filter(m => m.active && m.ministerId === id)
  const nm = (m: Ministry) => { const n = m.name; if (n.startsWith('המשרד ')) return (f ? 'השרה ' : 'השר ') + n.slice(6); if (n.startsWith('משרד ')) return (f ? 'שרת ' : 'שר ') + n.slice(5); return (f ? 'שרת ' : 'שר ') + n }
  const roleTitle = pm ? (f ? 'ראשת הממשלה' : 'ראש הממשלה') : ministries.length ? ministries.map((m, i) => (i ? nm(m).replace(/^(השרה|השר|שרת|שר) /, 'ו') : nm(m))).join('') : s.career?.subStage === '2.3' ? 'סגן/ית שר' : 'ח"כ מן השורה'
  return { isPM: pm, ministries, roleTitle, key: `${pm ? 'pm' : ''}|${ministries.map(m => m.id).join(',')}` }
}
/** Open dilemmas on the player's desk this month. */
export const pendingDesk = (s: GameState) => playerDomains(s).length ? deskView(s).items.filter(i => i.picked === undefined).length : 0

export function playerDomains(s: GameState): string[] {
  const id = s.career?.personId; if (!id || !s.career61) return []
  const out = C24.domains.filter(d => holdersOf(s, d).some(m => m.ministerId === id) || (d.id === 'pm' && isPM(s))).map(d => d.id)
  const t = s.cabinet24?.take; if (t && t.month === s.cabinet24!.month && !out.includes(t.domain)) out.push(t.domain)
  return out
}
const assertDomain = (s: GameState, id: string) => { const d = domainById(id); if (!d) throw new GameError('תחום לא מוכר.', 'NO_DOMAIN'); if (!playerDomains(s).includes(id)) throw new GameError('התחום הזה לא בתיק שלכם.', 'NOT_YOURS'); return d }
const assertPM = (s: GameState) => { need(s); if (!isPM(s)) throw new GameError('הפעולה שמורה לראש הממשלה.', 'NOT_PM') }

export function scoreOf(s: GameState, id: string) { return Math.round(s.cabinet24?.scores[id] ?? T24.startScore) }
export function addScore(s: GameState, id: string, d: number) { const c = cabOf(s); c.scores[id] = round1(clamp((c.scores[id] ?? T24.startScore) + d)) }
export function fx(s: GameState, key: string, delta: number, reason: string) {
  if (!delta) return
  if (key === 'creditScore') { s.economy.creditScore = clamp(round1(s.economy.creditScore + delta)); return }
  applyEffect(s, { key: key as EffectKey, delta, reason })
}
function headline(s: GameState, d: Domain, text: string) {
  const m = ministerOf(s, d) ?? pol(s, s.career?.personId ?? null)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${d.name}${m ? ` (${m.name})` : ''}: ${text}`, summary: 'החלטה ממשלתית (בדיונית).', category: d.cat === 'sec' ? 'security' : d.cat === 'eco' ? 'economy' : d.cat === 'soc' ? 'society' : 'politics', severity: 'moderate', partyIds: m?.partyId ? [m.partyId] : [], outlet: 'המשחק' })
  if (s.news.length > 1500) s.news.length = 1500
}

/* ───────── the desk: dilemmas, actions, custom, proposals ───────── */
/** Read-only view of this month's desk (never mutates state; safe for render). */
export function deskView(s: GameState) {
  const c = cabOf(s); if (c.desk && c.desk.month === c.month) return c.desk
  return buildDesk(s, c)
}
export function deskOf(s: GameState) {
  const c = cabOf(s); if (c.desk && c.desk.month === c.month) return c.desk
  return (c.desk = buildDesk(s, c))
}
function buildDesk(s: GameState, c: Cabinet24) {
  const items: { domain: string; idx: number; picked?: number }[] = []
  for (const id of playerDomains(s)) { const d = domainById(id)!; const base = hash(`${s.id}|${id}|${c.month}`) % d.dilemmas.length; const n = id === 'pm' ? Math.min(3, d.dilemmas.length) : Math.min(2, d.dilemmas.length); for (let i = 0; i < n; i++) items.push({ domain: id, idx: (base + i) % d.dilemmas.length }) }
  return { month: c.month, items }
}
export function dilemmaChoice(s: GameState, domain: string, idx: number, choice: number) {
  const d = assertDomain(s, domain); const desk = deskOf(s); const it = desk.items.find(x => x.domain === domain && x.idx === idx)
  if (!it) throw new GameError('הדילמה הזו לא על שולחנכם החודש.', 'NO_DILEMMA'); if (it.picked !== undefined) throw new GameError('כבר החלטתם בדילמה הזו.', 'ALREADY')
  const dl = d.dilemmas[idx]; const o = dl.o[choice]; if (!o) throw new GameError('בחירה לא תקפה.', 'BAD_CHOICE')
  const a = C24.arch[o.a]; it.picked = choice
  addScore(s, domain, a.score); fx(s, d.p, a.p ?? 0, d.name); fx(s, d.q, a.q ?? 0, d.name); fx(s, 'deficit', a.def ?? 0, d.name); fx(s, 'coalitionStability', a.coal ?? 0, d.name); fx(s, 'publicTrust', a.trust ?? 0, d.name)
  headline(s, d, `${dl.t} ${o.l}`); logEvent(s, 'player', 'cabinet', `${d.name}: ${dl.t} ← ${o.l}`)
}
export function domainAction(s: GameState, domain: string, idx: number) {
  const d = assertDomain(s, domain); const a = d.actions[idx]; if (!a) throw new GameError('פעולה לא קיימת.', 'NO_ACTION')
  const c = cabOf(s); const key = `${domain}:${idx}`; if (c.used[key] === c.month) throw new GameError('כבר בוצעה החודש. אפשר שוב בחודש הבא.', 'ALREADY')
  spend(s); c.used[key] = c.month
  addScore(s, domain, a.score); fx(s, d.p, a.p, d.name); fx(s, d.q, a.q, d.name); if (d.e) fx(s, d.e[0], 0.3 * d.e[1], d.name); fx(s, 'deficit', a.cost, d.name)
  headline(s, d, a.label); logEvent(s, 'player', 'cabinet', `${d.name}: ${a.label}`)
}
export function customDecision(s: GameState, domain: string, text: string) {
  const d = assertDomain(s, domain); const t = text.trim(); if (t.length < 6) throw new GameError('נסחו החלטה של כמה מילים.', 'SHORT')
  const K = T24.custom; spend(s)
  const hits = d.kw.filter(w => t.includes(w)).length; const neg = K.neg.some(w => t.includes(w)); const costHits = K.cost.filter(w => t.includes(w)).length
  if (!hits) { addScore(s, domain, K.noHit.score); fx(s, 'publicTrust', K.noHit.trust, d.name) }
  else { const f = neg ? K.negFactor : 1; addScore(s, domain, Math.min(K.maxScore, hits * K.perHit) * f); fx(s, d.p, hits * K.pPerHit * f, d.name); fx(s, 'deficit', costHits * K.costDef, d.name) }
  headline(s, d, `החלטת ממשלה: ${t.slice(0, 60)}`); logEvent(s, 'player', 'cabinet', `${d.name}: החלטה עצמאית "${t.slice(0, 60)}"`)
}
/** Same maths as customDecision, without touching the world: lets the composer preview a decision before it is spent. */
export function previewCustom(domain: string, text: string) {
  const d = domainById(domain); const t = text.trim(); const K = T24.custom
  if (!d || t.length < 6) return null
  const hits = d.kw.filter(w => t.includes(w)).length; const neg = K.neg.some(w => t.includes(w)); const costHits = K.cost.filter(w => t.includes(w)).length
  if (!hits) return { hits, score: K.noHit.score, p: 0, def: 0, trust: K.noHit.trust }
  const f = neg ? K.negFactor : 1
  return { hits, score: Math.min(K.maxScore, hits * K.perHit) * f, p: hits * K.pPerHit * f, def: costHits * K.costDef, trust: 0 }
}
export function submitProposal(s: GameState, domain: string, title: string) {
  const d = assertDomain(s, domain); const t = title.trim(); if (t.length < 6) throw new GameError('נסחו כותרת להצעה.', 'SHORT')
  const c = cabOf(s); if (c.proposals.some(p => p.domain === domain && p.status === 'pending')) throw new GameError('כבר הגשתם הצעה בתחום הזה. היא ממתינה לישיבה.', 'ALREADY')
  c.proposals.push({ id: uid('prop'), domain, title: t.slice(0, 100), by: s.career!.personId!, month: c.month, status: 'pending' })
  logEvent(s, 'player', 'cabinet', `${d.name}: הוגשה לישיבת הממשלה "${t}"`)
}
function decideProposal(s: GameState, p: CabProposal, approve: boolean) {
  const d = domainById(p.domain)!; const P = T24.proposal; p.status = approve ? 'approved' : 'rejected'
  if (approve) { addScore(s, p.domain, P.score); fx(s, d.p, P.p, d.name); fx(s, d.q, P.q, d.name); fx(s, 'deficit', P.def, d.name); fx(s, 'coalitionStability', P.coal, d.name); headline(s, d, `הממשלה אישרה: ${p.title}`) }
  else { addScore(s, p.domain, P.rejectScore); const m = ministerOf(s, d); const party = s.parties.find(x => x.id === m?.partyId); if (party) party.satisfaction = clamp(party.satisfaction + P.rejectSat); headline(s, d, `הממשלה דחתה: ${p.title}`) }
  logEvent(s, 'ai', 'cabinet', `${d.name}: "${p.title}" ${approve ? 'אושרה' : 'נדחתה'}`)
}
export function cabinetVote(s: GameState, id: string, approve: boolean) {
  assertPM(s); const p = cabOf(s).proposals.find(x => x.id === id); if (!p || p.status !== 'pending') throw new GameError('אין הצעה כזו בסדר היום.', 'NO_PROP')
  if (!p.ai && p.month >= cabOf(s).month) throw new GameError('ההצעה תעלה לסדר היום בחודש הבא.', 'NOT_YET'); decideProposal(s, p, approve)
  if (approve && p.ai) { const m = ministerOf(s, domainById(p.domain)!); const party = s.parties.find(x => x.id === m?.partyId); if (party) party.satisfaction = clamp(party.satisfaction + T24.meeting.supportPartySat) }
}

/* ───────── C4: the cabinet meeting ───────── */
const hash32 = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
export interface Whip { for: number; against: number; abstain: number; parties: { id: string; name: string; color: string; for: number; against: number; abstain: number }[] }
/** Every minister's lean on a proposal (deterministic): the proposer's own party votes for; others by party satisfaction, coalition stability and a stable hash. */
/** one minister's default lean on a proposal (deterministic) */
export function leanOf(s: GameState, p: CabProposal, ministerId: string): 'for' | 'against' | 'abstain' {
  const M = T24.meeting; const prop = domainById(p.domain); const proposer = prop ? ministerOf(s, prop) : null; const mp = pol(s, ministerId); if (!mp) return 'abstain'
  const party = s.parties.find(x => x.id === mp.partyId)
  if (ministerId === p.by || mp.id === proposer?.id || (proposer?.partyId && mp.partyId === proposer.partyId)) return 'for'
  const v = ((party?.satisfaction ?? 50) - 50) / 100 + (s.indicators.coalitionStability - 50) / 200 + (hash32(`${p.id}|${ministerId}`) % 100) / 250 - 0.2
  return v > M.forAbove ? 'for' : v < M.againstBelow ? 'against' : 'abstain'
}
export function whipOf(s: GameState, p: CabProposal): Whip {
  const byParty = new Map<string, Whip['parties'][number]>()
  const w: Whip = { for: 0, against: 0, abstain: 0, parties: [] }
  for (const m of s.government.ministries) {
    if (!m.active || !m.ministerId) continue; const mp = pol(s, m.ministerId); if (!mp) continue
    const party = s.parties.find(x => x.id === mp.partyId)
    const vote = leanOf(s, p, m.ministerId)
    w[vote]++
    const key = party?.id ?? 'none'; let row = byParty.get(key); if (!row) { row = { id: key, name: party?.shortName ?? 'ללא סיעה', color: party?.color ?? '#64748b', for: 0, against: 0, abstain: 0 }; byParty.set(key, row) }
    row[vote]++
  }
  w.parties = [...byParty.values()].sort((a, b) => (b.for + b.against + b.abstain) - (a.for + a.against + a.abstain)); return w
}
/** at the month turn: AI ministers bring proposals from their own ministry (the player's own domains are the player's to propose). */
function aiProposals(s: GameState, c: Cabinet24, rng: Rng) {
  const M = T24.meeting; const mine = new Set(playerDomains(s)); const merged = new Set(c.size === 'merged' ? T24.size.merged : [])
  const open = new Set(c.proposals.filter(p => p.status === 'pending').map(p => p.domain)); let made = 0
  const cands = C24.domains.filter(d => d.id !== 'pm' && !mine.has(d.id) && !merged.has(d.id) && !open.has(d.id) && ministerOf(s, d))
  while (made < M.aiPerMonth && cands.length && (made === 0 || rng.chance(M.aiChance))) { // the meeting always has at least one item; a second comes by chance
    const d = cands.splice(rng.int(0, cands.length - 1), 1)[0]; const m = ministerOf(s, d)!; const a = d.actions[rng.int(0, d.actions.length - 1)]; if (!a) continue
    c.proposals.push({ id: uid('prop'), domain: d.id, title: `תוכנית ${d.name}: ${a.label}`.slice(0, 100), by: m.id, month: c.month, status: 'pending', ai: true }); made++
  }
}
/** the PM pulls an item off the agenda: no vote, a small bruise for the proposing party. */
export function cabinetPull(s: GameState, id: string) {
  assertPM(s); const p = cabOf(s).proposals.find(x => x.id === id); if (!p || p.status !== 'pending') throw new GameError('אין הצעה כזו בסדר היום.', 'NO_PROP')
  const d = domainById(p.domain)!; p.status = 'pulled'; const m = ministerOf(s, d); const party = s.parties.find(x => x.id === m?.partyId); if (party) party.satisfaction = clamp(party.satisfaction + T24.meeting.pullPartySat)
  logEvent(s, 'player', 'cabinet', `${d.name}: "${p.title}" ירדה מסדר היום`)
}

/* ───────── PM tools ───────── */
export function takeOver(s: GameState, domain: string) {
  assertPM(s); const d = domainById(domain); if (!d || domain === 'pm') throw new GameError('תחום לא תקף.', 'NO_DOMAIN'); const c = cabOf(s)
  if (c.takeUsed === c.month) throw new GameError('כבר לקחתם תיק החודש.', 'ALREADY'); if (playerDomains(s).includes(domain)) throw new GameError('התיק כבר אצלכם.', 'MINE')
  spend(s); c.take = { domain, month: c.month }; c.takeUsed = c.month; addScore(s, domain, T24.takeover.scoreBoost)
  const m = ministerOf(s, d); if (m) { const party = s.parties.find(p => p.id === m.partyId); if (party && s.government.coalitionPartyIds.includes(party.id)) party.satisfaction = clamp(party.satisfaction + T24.takeover.partySat); m.loyalty = clamp(m.loyalty + T24.takeover.loyalty) }
  c.desk = undefined; headline(s, d, 'ראש הממשלה לקח את התיק לחודש'); logEvent(s, 'player', 'cabinet', `לקחתם את ${d.name} לחודש`)
}
export function replaceMinister(s: GameState, ministryId: string, politicianId: string) {
  assertPM(s); const m = s.government.ministries.find(x => x.id === ministryId); const np = pol(s, politicianId); if (!m || !m.active || !np) throw new GameError('משרד או מועמד לא תקפים.', 'BAD')
  if (m.ministerId === politicianId) throw new GameError('זה כבר השר/ה במשרד.', 'SAME'); spend(s)
  const old = pol(s, m.ministerId); if (old) grudge(s, old.id, 'dismissed', `פיטרת אותי מתפקיד שר ${m.name}`, NM.grudges.replaced)
  appointMinister(s, m.id, politicianId, { allowOutsideCoalition: true, allowMultiple: true })
  const co = (id?: string | null) => !!id && s.government.coalitionPartyIds.includes(id)
  const po = s.parties.find(p => p.id === old?.partyId); const pn = s.parties.find(p => p.id === np.partyId)
  if (po && co(po.id) && po.id !== pn?.id) po.satisfaction = clamp(po.satisfaction + T24.replace.loseSat)
  if (pn && co(pn.id) && po?.id !== pn.id) pn.satisfaction = clamp(pn.satisfaction + T24.replace.gainSat)
  const d = domainOfMin(s, m); if (d) headline(s, d, `${np.name} מונה/תה לשר/ה במקום ${old?.name ?? 'התפקיד הפנוי'}`)
  logEvent(s, 'player', 'cabinet', `החלפת שר ב${m.name}: ${old?.name ?? '-'} ← ${np.name}`)
}
export function setSize(s: GameState, mode: 'full' | 'merged') {
  assertPM(s); const c = cabOf(s); if (c.size === mode) throw new GameError('זה כבר המצב הנוכחי.', 'SAME')
  if (c.sizeMonth !== undefined && c.month - c.sizeMonth < T24.size.cooldownMonths) throw new GameError(`אפשר לשנות שוב בעוד ${T24.size.cooldownMonths - (c.month - c.sizeMonth)} חודשים.`, 'COOLDOWN')
  const k = mode === 'merged' ? 1 : -1; c.size = mode; c.sizeMonth = c.month
  fx(s, 'publicTrust', k * T24.size.trust, 'גודל הממשלה'); fx(s, 'deficit', k * T24.size.def, 'גודל הממשלה')
  for (const id of s.government.coalitionPartyIds) { const p = s.parties.find(x => x.id === id); if (p) p.satisfaction = clamp(p.satisfaction + k * T24.size.sat) }
  logEvent(s, 'player', 'cabinet', mode === 'merged' ? 'אוחדו משרדים משניים' : 'הממשלה חזרה ל-24 משרדים')
}
export function reconcile(s: GameState) {
  assertPM(s); const c = cabOf(s); if (c.reconUsed === c.month) throw new GameError('כבר כונסה ישיבת פיוס החודש.', 'ALREADY'); spend(s); c.reconUsed = c.month
  for (const id of s.government.coalitionPartyIds) { const p = s.parties.find(x => x.id === id); if (p) p.satisfaction = clamp(p.satisfaction + T24.reconcile.sat) }
  fx(s, 'coalitionStability', T24.reconcile.coal, 'ישיבת פיוס'); fx(s, 'publicTrust', T24.reconcile.trust, 'ישיבת פיוס'); logEvent(s, 'player', 'cabinet', 'ישיבה מיוחדת לפיוס השותפות')
}
export function coalitionFunds(s: GameState, partyId: string) {
  if (!isPM(s) && !playerDomains(s).includes('fin')) throw new GameError('כספים קואליציוניים שמורים לראש הממשלה ולשר האוצר.', 'NOT_YOURS'); if (!s.government.coalitionPartyIds.includes(partyId)) throw new GameError('רק שותפה בקואליציה.', 'NOT_PARTNER'); const c = cabOf(s)
  if (c.fundsMonth !== c.month) { c.fundsMonth = c.month; c.funds = {} }
  const used = Object.values(c.funds).reduce((a, b) => a + b, 0); const p = s.parties.find(x => x.id === partyId)!
  p.satisfaction = clamp(p.satisfaction + T24.funds.sat); fx(s, 'deficit', T24.funds.def, 'כספים קואליציוניים'); fx(s, 'publicTrust', T24.funds.trust + (used >= T24.funds.overuseFrom ? T24.funds.overuseTrust : 0), 'כספים קואליציוניים')
  c.funds[partyId] = (c.funds[partyId] ?? 0) + 1; logEvent(s, 'player', 'cabinet', `כספים קואליציוניים ל${p.hebrewName}`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: used >= T24.funds.overuseFrom ? `ביקורת על חלוקת כספים קואליציוניים ל${p.hebrewName}` : `כספים קואליציוניים הועברו ל${p.hebrewName}`, summary: 'פוליטיקה (בדיונית).', category: 'politics', severity: 'moderate', partyIds: [partyId], outlet: 'המשחק' })
}
export function resignPM(s: GameState) { assertPM(s); spend(s); makeEnding(s, 'retire'); logEvent(s, 'player', 'cabinet', 'התפטרות מראשות הממשלה') }

/* ───────── finance desk, foreign desk ───────── */
export function financeLever(s: GameState, idx: number) {
  const d = assertDomain(s, 'fin'); const l = T24.levers[idx]; if (!l) throw new GameError('מנוף לא קיים.', 'NO_LEVER'); const c = cabOf(s)
  if (c.lever === c.month) throw new GameError('כבר הפעלתם מנוף כלכלי החודש.', 'ALREADY'); if (!l.free) spend(s)
  c.lever = c.month; for (const [k, v] of Object.entries(l.fx)) fx(s, k, v, l.label); addScore(s, 'fin', l.free ? 0 : 6); headline(s, d, l.label); logEvent(s, 'player', 'cabinet', `מנוף כלכלי: ${l.label}`)
}
export function pressGovernor(s: GameState) {
  const d = assertDomain(s, 'fin'); const c = cabOf(s); if (c.governorUsed === c.month) throw new GameError('כבר לחצתם על הנגיד החודש.', 'ALREADY'); spend(s); c.governorUsed = c.month
  fx(s, 'gdpGrowth', T24.governor.gdp, 'לחץ על הנגיד'); fx(s, 'inflation', T24.governor.inflation, 'לחץ על הנגיד'); fx(s, 'creditScore', T24.governor.credit, 'לחץ על הנגיד'); headline(s, d, 'לחץ פומבי על נגיד בנק ישראל להוריד ריבית'); logEvent(s, 'player', 'cabinet', 'לחץ על הנגיד להוריד ריבית')
}
export function officialVisit(s: GameState, actorId: string) {
  if (!playerDomains(s).includes('foreign') && !isPM(s)) throw new GameError('ביקור רשמי שמור לשר החוץ ולראש הממשלה.', 'NOT_YOURS')
  if (FOREIGN_ACTORS.find(a => a.id === actorId)?.noVisit) throw new GameError('אין יחסים דיפלומטיים: אי אפשר לבקר.', 'NO_RELATIONS'); const rel = ensureNation(s).foreign[actorId]; if (!rel) throw new GameError('גורם לא מוכר.', 'NO_TARGET'); const c = cabOf(s); const last = c.visits[actorId]
  if (last !== undefined && c.month - last < T24.visit.cooldownMonths) throw new GameError(`אפשר שוב בעוד ${T24.visit.cooldownMonths - (c.month - last)} חודשים.`, 'COOLDOWN')
  spend(s); c.visits[actorId] = c.month; rel.relation = clamp(rel.relation + T24.visit.relation); rel.trust = clamp(rel.trust + T24.visit.trust); fx(s, 'intlRelations', T24.visit.intl, 'ביקור רשמי'); addScore(s, 'foreign', 4)
  headline(s, domainById('foreign')!, 'ביקור רשמי בחו"ל'); logEvent(s, 'player', 'cabinet', 'ביקור רשמי')
}

/* ───────── monthly: NPC ministers drift, indicators feel the scores, organic crises, cabinet meeting ───────── */
export function cabinetMonth(s: GameState) {
  const c = cabOf(s); c.month += 1; const rng = new Rng({ rngState: ((s.rngState ^ Math.imul(c.month + 3, 104729)) >>> 0) || 1 } as GameState) // side stream
  c.desk = undefined; c.take = c.take && c.take.month === c.month ? c.take : undefined
  const merged = new Set(c.size === 'merged' ? T24.size.merged : [])
  for (const d of C24.domains) {
    if (merged.has(d.id)) continue
    const m = ministerOf(s, d); const comp = m ? (m.leadership - 50) * T24.competenceWeight : T24.vacantDrift
    const drift = comp + (s.indicators.governmentPerformance - 50) * T24.govWeight + (T24.startScore - (c.scores[d.id] ?? T24.startScore)) * T24.meanRevert + rng.range(-T24.noise, T24.noise)
    addScore(s, d.id, drift)
    const f = ((c.scores[d.id] - 50) / 50) * T24.indicatorPerScore
    fx(s, d.p, f, d.name); fx(s, d.q, f * 0.5, d.name); if (d.e) fx(s, d.e[0], f * d.e[1] * 0.5, d.name)
    if (c.scores[d.id] < T24.crisisBelow && rng.chance(T24.crisisChance)) { headline(s, d, 'משבר במשרד: ביצועים נמוכים מעוררים ביקורת'); logEvent(s, 'ai', 'cabinet', `משבר ב${d.name}`) }
  }
  // cabinet meeting: last month's proposals reach the agenda; the PM votes, otherwise the cabinet decides by coalition mood
  const pmPlayer = isPM(s) && !!s.career61
  for (const p of c.proposals.filter(x => x.status === 'pending' && x.month < c.month)) {
    // the player-PM keeps a month to vote on their own proposals; anything still open at month end closes on the current whip count
    if (pmPlayer && !p.ai && c.month - p.month < 2) continue
    if (p.ai || pmPlayer) { const w = whipOf(s, p); decideProposal(s, p, w.for > w.against); continue }
    const m = ministerOf(s, domainById(p.domain)!); const party = s.parties.find(x => x.id === m?.partyId)
    decideProposal(s, p, rng.chance(clamp(T24.proposal.approveBase + s.indicators.coalitionStability * T24.proposal.approveCoal + (party ? party.satisfaction / 400 : 0), 0.1, 0.9)))
  }
  aiProposals(s, c, rng)
  if (playerDomains(s).length) deskOf(s) // fresh desk items waiting at the start of every month
  if (c.proposals.length > 30) c.proposals = c.proposals.filter(p => p.status === 'pending').concat(c.proposals.filter(p => p.status !== 'pending').slice(-15))
}
/** the four most struggling domains, for the PM's situation room */
export const situationRoom = (s: GameState) => [...C24.domains].filter(d => d.id !== 'pm').sort((a, b) => scoreOf(s, a.id) - scoreOf(s, b.id)).slice(0, 4)
