import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/partylist.json'
import { partyAccess } from './access'
import { mergeParties } from './members'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import { trustOf } from './career61'
import { contactById, replaceContactWithFictionalSuccessor } from './contactsRoster'
import { recruitContactToParty } from './recruit'
import { crmRel, crmOf } from './phase67'
import { listSlot } from './members'

/** Phase 63-E: what a party LEADER can do to the list: how it is chosen, buying fictional "star" candidates, and joining with small parties. */
export const PL = cfgRaw as unknown as {
  method: { cooldownMonths: number; leader: Record<string, number>; committee: Record<string, number>; label: Record<Method, string>; blurb: Record<Method, string>; primaries: Record<string, number> }
  recruit: { cooldownMonths: number; refuseTrust: number; tiers: Record<RecruitTier, { label: string; prestige: number; slot: number; unityHit: number; popMult: number }>
    chance: { base: number; perTrust: number; idealDistance: number; perDistance: number; idealMin: number; idealMax: number; thresholdPop: number; strongPop: number; thresholdBonus: [number, number, number]; min: number; max: number }
    catBonus: Record<string, number>; pop: Record<string, number>; eligibleCats: string[] }
  merge: { smallSeats: number; base: number; spectrumWeight: number; influenceWeight: number; min: number; max: number; popBonus: number; trustUnion: number; trustSpectrum: number; alignSpectrum: number; trustWeight: number }
  bloc: { cost: number; popBonus: number }
}
export type Method = 'leader' | 'committee' | 'primaries'
export type RecruitTier = 'top' | 'realistic' | 'list'
export const RECRUIT_TIERS: RecruitTier[] = ['top', 'realistic', 'list']
export interface ListState { method: Method; changedMonth?: number; stars: string[]; merged: string[] }
export const listState = (s: GameState): ListState => (s.career61!.list ??= { method: 'leader', stars: [], merged: [] })

export function leaderParty(s: GameState) {
  const c = s.career; if (!s.career61 || !c) return undefined
  const p = s.parties.find(x => x.leaderId === c.personId && x.id === c.partyId)
  return p ?? s.parties.find(x => x.leaderId === c.personId)
}
export function mergeChance(s: GameState, otherId: string): { p: number; factors: { label: string; d: number }[] } {
  const me = leaderParty(s); const o = s.parties.find(x => x.id === otherId); if (!me || !o) return { p: 0, factors: [] }
  const M = PL.merge; const c = s.career!
  const f = [{ label: 'סיכוי בסיס', d: M.base }, { label: 'קרבה אידיאולוגית', d: round1((30 - Math.abs(me.spectrum - o.spectrum)) * M.spectrumWeight) }, { label: 'השפעתך', d: round1((c.influence - 50) * M.influenceWeight) }]
  if (o.leaderId) f.push({ label: 'יחסים בין היו"רים', d: round1((trustOf(s, o.leaderId) - 50) * M.trustWeight) })
  return { p: clamp(f.reduce((a, x) => a + x.d, 0), M.min, M.max), factors: f }
}
/** Why a union with `o` is on the table: ideological alignment (<= 22), or a strong personal tie between the two leaders (trust >= 65) even across a moderate distance (<= 35). */
export function unionReason(s: GameState, o: { id: string; spectrum: number; leaderId: string | null }): 'align' | 'trust' | null {
  const me = leaderParty(s); if (!me || o.id === me.id) return null
  const d = Math.abs(me.spectrum - o.spectrum); const M = PL.merge
  if (d <= M.alignSpectrum) return 'align'
  if (o.leaderId && d <= M.trustSpectrum && trustOf(s, o.leaderId) >= M.trustUnion) return 'trust'
  return null
}
export const mergeCandidates = (s: GameState) => { const me = leaderParty(s); return s.parties.filter(p => me && p.id !== me.id && p.kind !== 'faction' && unionReason(s, p) !== null) }

export function listAction(s: GameState, a: { act: 'method' | 'merge' | 'bloc'; method?: Method; partyId?: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const me = leaderParty(s); if (!me) throw new GameError('רק יו"ר מפלגה בונה את הרשימה.', 'NOT_LEADER')
  if (!partyAccess(s, me.id).open) throw new GameError('רק יו"ר מפלגה בונה את הרשימה.', 'NOT_LEADER')
  const st = listState(s)
  if (a.act === 'method') {
    if (!a.method || !(a.method in PL.method.label)) throw new GameError('שיטה לא מוכרת.', 'BAD_METHOD')
    if (st.method === a.method) throw new GameError('זו השיטה הנוכחית.', 'SAME')
    if (st.changedMonth !== undefined && k.month - st.changedMonth < PL.method.cooldownMonths) throw new GameError(`אפשר לשנות שוב בעוד ${PL.method.cooldownMonths - (k.month - st.changedMonth)} חודשים.`, 'COOLDOWN')
    const fx = PL.method[a.method] as Record<string, number>; me.unity = clamp(me.unity + (fx.unity ?? 0)); c.influence = round1(clamp(c.influence + (fx.influence ?? 0)))
    if (a.method === 'primaries') { me.popularity = round1(me.popularity + (fx.pop ?? 0)); c.reputation = round1(clamp(c.reputation + (fx.reputation ?? 0))); normalizePopularity(s) }
    st.method = a.method; st.changedMonth = k.month
    logEvent(s, 'player', 'list', `שיטת בחירת הרשימה: ${PL.method.label[a.method]}`); return
  }
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const other = mergeCandidates(s).find(p => p.id === a.partyId); if (!other) throw new GameError('אפשר להציע איחוד למפלגה קרובה אידיאולוגית, או כזו שיו"ר שלה סומך עליכם מאוד.', 'BAD_TARGET')
  if (a.act === 'bloc') {
    if ((s.plannedBlocs ?? []).some(b => b.includes(me.id) || b.includes(other.id))) throw new GameError('כבר נרשם בלוק טכני לאחת המפלגות.', 'ALREADY')
    k.actionsLeft -= PL.bloc.cost; const ch = mergeChance(s, other.id)
    if (new Rng(s).chance(Math.min(0.95, ch.p / 100 + 0.2))) { (s.plannedBlocs ??= []).push([me.id, other.id]); me.popularity = round1(me.popularity + PL.bloc.popBonus); normalizePopularity(s); logEvent(s, 'player', 'list', `בלוק טכני לבחירות נרשם: ${me.hebrewName} + ${other.hebrewName}`) }
    else logEvent(s, 'player', 'list', `${other.hebrewName} דחתה את הצעת הבלוק הטכני`)
    return
  }
  const ch = mergeChance(s, other.id); k.actionsLeft -= 1
  if (new Rng(s).chance(ch.p / 100)) {
    const name = other.hebrewName; mergeParties(s, me.id, other.id); st.merged.push(name); me.popularity = round1(me.popularity + PL.merge.popBonus); normalizePopularity(s)
    logEvent(s, 'player', 'list', `איחוד: ${name} הצטרפה לרשימה המשותפת של ${me.hebrewName}`)
  } else logEvent(s, 'player', 'list', `${other.hebrewName} דחתה את הצעת הרשימה המשותפת`)
}

/* ───────── direct recruitment of a public figure (any trust level) ───────── */
export type RecruitContactState = 'ineligible' | 'notLeader' | 'done' | 'cooldown' | 'open'
const recruitedMap = (s: GameState) => s.career61?.crm?.recruited ?? {}
/** months left on the refusal cooldown (0 = none) */
export function recruitCooldownLeft(s: GameState, id: string): number { const k = s.career61; const until = k?.crm?.recruitCd?.[id]; return until === undefined || !k ? 0 : Math.max(0, until - k.month) }
export function recruitContactState(s: GameState, contactId: string): RecruitContactState {
  const ct = contactById(s, contactId); const R = PL.recruit
  if (!ct || ct.status !== 'active' || !R.eligibleCats.includes(ct.cat) || ct.declineKnessetRecruitment) return 'ineligible'
  if (recruitedMap(s)[contactId] !== undefined) return 'done'
  if (!leaderParty(s)) return 'notLeader'
  if (recruitCooldownLeft(s, contactId) > 0) return 'cooldown'
  return 'open'
}
/** Pure, explainable odds that a public figure accepts a slot: trust, ideological distance, slot prestige, the party's threshold odds and the category. Never zero, never locked behind a trust level. */
export function recruitContactChance(s: GameState, contactId: string, tier: RecruitTier): { pct: number; factors: string[] } {
  const ct = contactById(s, contactId); const me = leaderParty(s); const Q = PL.recruit.chance
  if (!ct || !me) return { pct: 0, factors: [] }
  const rel = crmRel(s, contactId); const dist = Math.abs(me.spectrum - ct.lean)
  const trustPts = rel * Q.perTrust; const idealPts = clamp((Q.idealDistance - dist) * Q.perDistance, Q.idealMin, Q.idealMax); const prestige = PL.recruit.tiers[tier].prestige
  const pop = me.popularity; const thr = pop < Q.thresholdPop ? Q.thresholdBonus[0] : pop < Q.strongPop ? Q.thresholdBonus[1] : Q.thresholdBonus[2]
  const cat = PL.recruit.catBonus[ct.cat] ?? 0
  const sg = (n: number) => `${n >= 0 ? '+' : '-'}${Math.abs(Math.round(n))}`
  const factors = [`סיכוי בסיס ${Q.base}`, `אמון ${Math.round(rel)}/100 (${sg(trustPts)})`, `קרבה אידיאולוגית, מרחק ${Math.round(dist)} (${sg(idealPts)})`, `${PL.recruit.tiers[tier].label} (${sg(prestige)})`,
    `סיכוי לעבור את אחוז החסימה, ${round1(pop)}% בסקר (${sg(thr)})`]
  if (cat) factors.push(`סוג איש הקשר (${sg(cat)})`)
  return { pct: Math.round(clamp(Q.base + trustPts + idealPts + prestige + thr + cat, Q.min, Q.max)), factors }
}
/** CAREER61_RECRUIT_CONTACT: offer a public figure a slot. Open at ANY trust level; the odds do the gating. Refusal = 3-month cooldown, never a permanent lock. */
export function recruitContactAction(s: GameState, a: { contactId: string; tier: RecruitTier }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const st = recruitContactState(s, a.contactId); const ct = contactById(s, a.contactId)
  if (!ct || st === 'ineligible') throw new GameError('אי אפשר להציע לדמות הזו להצטרף למפלגה.', 'NO_RECRUIT')
  if (st === 'notLeader') throw new GameError('רק יו"ר מפלגה מציע/ה מקומות ברשימה.', 'NOT_LEADER')
  if (st === 'done') throw new GameError('הדמות כבר ברשימת המפלגה.', 'ALREADY')
  if (st === 'cooldown') throw new GameError(`הדמות דחתה לאחרונה. אפשר שוב בעוד ${recruitCooldownLeft(s, ct.id)} חודשים.`, 'COOLDOWN')
  if (!(RECRUIT_TIERS as string[]).includes(a.tier)) throw new GameError('סוג מקום לא מוכר.', 'BAD_TIER')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const me = leaderParty(s)!; const T = PL.recruit.tiers[a.tier]; const odds = recruitContactChance(s, ct.id, a.tier); const crm = crmOf(s)
  k.actionsLeft -= 1
  if (!new Rng(s).chance(odds.pct / 100)) {
    ;(crm.recruitCd ??= {})[ct.id] = k.month + PL.recruit.cooldownMonths; crm.rel[ct.id] = clamp(crmRel(s, ct.id) + PL.recruit.refuseTrust)
    logEvent(s, 'player', 'crm', `${ct.name} דחה/תה את ההצעה (${T.label}, סיכוי ${odds.pct}%). אפשר לנסות שוב בעוד ${PL.recruit.cooldownMonths} חודשים`); return
  }
  const m = recruitContactToParty(s, ct.id, me.id, crmRel(s, ct.id))
  // slot: shift the members at / below the offered slot and place the recruit there (the end of the list for the plain tier)
  const slotNow = listSlot(m); const want = Math.min(T.slot, slotNow)
  if (want < slotNow) { for (const x of s.members) if (x.id !== m.id && x.currentPartyId === me.id && (x.status === 'active' || x.status === 'candidate') && listSlot(x) >= want) x.listPosition = listSlot(x) + 1; m.listPosition = want }
  ;(crm.recruited ??= {})[ct.id] = k.month; delete crm.recruitCd?.[ct.id]
  const boost = round1((PL.recruit.pop[ct.cat] ?? PL.recruit.pop.default) * T.popMult); me.popularity = round1(me.popularity + boost); normalizePopularity(s); me.unity = clamp(me.unity + T.unityHit)
  logEvent(s, 'player', 'crm', `${ct.name} הצטרף/ה למפלגה ${me.hebrewName} (${T.label}, סיכוי ${odds.pct}%): +${boost} נק' בסקר`)
  ;(crm.hist ??= {})[ct.id] = [{ m: k.month, t: 'recruit' as const, d: 0 }, ...((crm.hist[ct.id]) ?? [])].slice(0, 6)
  replaceContactWithFictionalSuccessor(s, ct.id, 'entered_politics') // real public figures just leave the contact list; mayors get a fictional successor in their slot
}
