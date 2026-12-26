import type { AllyState, AllySummary, GameState } from '../types'
import { GameError } from '../types'
import cfg from '../../config/allies.json'
import { contactById, contactsOf, type Contact } from './contactsRoster'
import { logEvent } from './log'
import { Rng } from './rng'
import { trustOf } from './career61'
import { clamp, round1 } from '../utils/misc'

/** PHASE 96 – what an allied contact is worth. At trust ≥ 50 (תמיכה פעילה) / ≥ 75 (בעל ברית אסטרטגי) every category pays something each month
 *  (processed from `phase67Month` at the end of the month); donors / business allies also have active actions (warm intro, demands, one-off donation).
 *  All numbers: config/allies.json (verified:false). Journalists' outlet audiences are generic design labels, not claims about people. */
type Pair = [number, number]
export const AL = cfg as unknown as {
  tiers: { active: number; strategic: number }; followersNet: string
  mayor: { region: Pair; regionCap: number; spill: Pair; spillCap: number; affinityParties: Record<string, string[]>; spectrumAffinity: Record<string, Pair> }
  journalist: { segment: Pair; segmentCap: number; mediaTrust: Pair; mediaTrustCap: number; interviewReach: number; interviewGaffe: number; outletSegment: Record<string, string>; segmentGroups: Record<string, string[]>; segmentLabel: Record<string, string> }
  former_mk: { mkTrust: Pair; mkTrustCap: number; mkPool: number; network: Pair }
  security: { publicTrust: Pair }
  academia: { reputation: Pair }
  business: { intro: { minTrust: number; cooldownMonths: number; donorTrust: number; mkTrust: number; mkPool: number }; trustGainMultiplier: number; cash: Pair; demandEveryMonths: number; demandExpireMonths: number; acceptTrust: number; acceptPublicTrust: Pair; acceptIntegrityFactor: number; refuseTrust: number; big: { minTrust: number; cooldownMonths: number; funds: number; integrity: number }; demands: { id: string; text: string }[] }
  union_civic: { members: Pair; field: Pair; fieldCap: number; small: Pair; followers: Pair; campPowerPerMember: number }
  influencer: { followers: Pair; publicTrust: Pair; small: Pair }
}
export const ALLY_CATS = ['mayor', 'journalist', 'business', 'union_civic', 'influencer', 'former_mk', 'security', 'academia'] as const
export type AllyCat = (typeof ALLY_CATS)[number]
export const ALLY_ACTS = ['intro', 'accept', 'refuse', 'big'] as const
export type AllyAct = (typeof ALLY_ACTS)[number]

/** 0 = none, 1 = תמיכה פעילה, 2 = בעל ברית אסטרטגי */
export const allyTier = (rel: number): 0 | 1 | 2 => (rel >= AL.tiers.strategic ? 2 : rel >= AL.tiers.active ? 1 : 0)
const pick2 = (p: Pair, tier: 1 | 2) => p[tier - 1]
const relOf = (s: GameState, id: string) => s.career61?.crm?.rel[id] ?? 30
const crmOf = (s: GameState) => { const k = s.career61!; return (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }) }
export const allyOf = (s: GameState): AllyState => { const k = s.career61!; return (k.ally ??= { mediaTrust: 0, partyMembers: 0, fieldBoost: 0, carry: 0, introAt: {}, bigAt: {}, demandLast: {}, demands: {} }) }
const quiet = (s: GameState) => s.career61?.ally
export const mediaTrustOf = (s: GameState) => quiet(s)?.mediaTrust ?? 0
export const fieldBoostOf = (s: GameState) => quiet(s)?.fieldBoost ?? 0
/** business allies are harder to win over: positive trust gains from a call / meeting are scaled */
export const trustMult = (cat: string) => (cat === 'business' ? AL.business.trustGainMultiplier : 1)

const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
const side = (s: GameState, salt: string) => new Rng({ rngState: (((s.rngState ^ Math.imul(hash(salt) + 17, 2246822519)) + Math.imul((s.career61?.month ?? 0) + 3, 40503)) >>> 0) || 1 } as GameState)
const need = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }

/** Knesset parties that a mayor's `politicalAffinity` points at ('X / Y' lists are split; independents match nothing) */
export function partiesOfAffinity(s: GameState, affinity?: string): { id: string; hebrewName: string }[] {
  if (!affinity) return []; const out = new Map<string, { id: string; hebrewName: string }>()
  const live = s.parties.filter(p => p.kind !== 'faction' && p.seats > 0)
  for (const tok of affinity.split('/').map(x => x.trim()).filter(Boolean)) {
    const words = AL.mayor.affinityParties[tok]; const band = AL.mayor.spectrumAffinity[tok]
    if (words) { for (const p of live) if (words.some(w => p.hebrewName.includes(w) || p.name.includes(w))) out.set(p.id, p) }
    else if (band) { for (const p of live) if (p.spectrum >= band[0] && p.spectrum <= band[1]) out.set(p.id, p) }
  }
  return [...out.values()].sort((a, b) => a.id.localeCompare(b.id))
}
export const segmentOfOutlet = (outletId?: string) => (outletId ? AL.journalist.outletSegment[outletId] : undefined)

export interface Benefit { tier: 1 | 2; text: string }
/** "תועלת בברית": what this contact's category unlocks at 50 / 75 (for the card and the sheet) */
export function allyBenefits(s: GameState, ct: Contact): { summary: string; tiers: [string, string] } | null {
  const C = ct.cat as AllyCat; if (!(ALLY_CATS as readonly string[]).includes(C)) return null
  const f = (n: number) => String(n)
  if (C === 'mayor') { const reg = ct.regionId ? (regionName(ct.regionId)) : 'האזור'; const ps = partiesOfAffinity(s, ct.politicalAffinity).map(p => p.hebrewName).slice(0, 2).join(' ו'); const sp = ps ? ` + חיזוק קשרים ב${ps}` : ''
    return { summary: `תמיכה באזור ${reg}${sp}`, tiers: [`תמיכה באזור ${reg} +${f(AL.mayor.region[0])}${ps ? ` · קשרים ב${ps} +${f(AL.mayor.spill[0])}` : ''}`, `תמיכה באזור +${f(AL.mayor.region[1])}${ps ? ` · קשרים ב${ps} +${f(AL.mayor.spill[1])}` : ''}`] } }
  if (C === 'journalist') { const seg = segmentOfOutlet(ct.outletId); const lab = seg ? AL.journalist.segmentLabel[seg] : 'קהל המשדר'
    return { summary: `תמיכה בקהל ${lab} + אמון בתקשורת`, tiers: [`${lab} +${f(AL.journalist.segment[0])} · אמון בתקשורת +${f(AL.journalist.mediaTrust[0])}`, `${lab} +${f(AL.journalist.segment[1])} · אמון בתקשורת +${f(AL.journalist.mediaTrust[1])}`] } }
  if (C === 'former_mk') return { summary: 'חום אצל ח"כים + קשרים', tiers: [`חום אצל ${AL.former_mk.mkPool} ח"כים קרובים +${AL.former_mk.mkTrust[0]} · קשרים +${AL.former_mk.network[0]}`, `חום אצל ${AL.former_mk.mkPool} ח"כים קרובים +${AL.former_mk.mkTrust[1]} · קשרים +${AL.former_mk.network[1]}`] }
  if (C === 'security') return { summary: 'אמון הציבור בנושאי ביטחון', tiers: [`אמון הציבור +${AL.security.publicTrust[0]}`, `אמון הציבור +${AL.security.publicTrust[1]}`] }
  if (C === 'academia') return { summary: 'מוניטין מקצועי', tiers: [`מוניטין +${AL.academia.reputation[0]}`, `מוניטין +${AL.academia.reputation[1]}`] }
  if (C === 'business') return { summary: 'מימון גבוה · דרישות גדולות · אמון איטי יותר', tiers: [`₪${f(AL.business.cash[0])}K לחודש · דרישות מדיניות · בקשת חיבור לתורם או ח"כ (אמון ${AL.business.intro.minTrust}+)`, `₪${f(AL.business.cash[1])}K לחודש · תרומה חד-פעמית גדולה`] }
  if (C === 'union_civic') return { summary: 'מתפקדים + שטח + תורמים קטנים + עוקבים', tiers: [`מתפקדים +${f(AL.union_civic.members[0])} · שטח +${Math.round(AL.union_civic.field[0] * 100)}% · ₪${f(AL.union_civic.small[0])}K · עוקבים +${f(AL.union_civic.followers[0])}`, `מתפקדים +${f(AL.union_civic.members[1])} · שטח +${Math.round(AL.union_civic.field[1] * 100)}% · ₪${f(AL.union_civic.small[1])}K · עוקבים +${f(AL.union_civic.followers[1])}`] }
  return { summary: 'עוקבים + אמון הציבור + תורמים קטנים', tiers: [`עוקבים +${AL.influencer.followers[0]} · אמון +${AL.influencer.publicTrust[0]} · ₪${AL.influencer.small[0]}K`, `עוקבים +${AL.influencer.followers[1]} · אמון +${AL.influencer.publicTrust[1]} · ₪${AL.influencer.small[1]}K`] }
}
import regionsCfg from '../../config/regions.json'
const regionName = (id: string) => (regionsCfg as { regions: { id: string; name: string }[] }).regions.find(r => r.id === id)?.name ?? id

/* ───────────── monthly ───────────── */
export function allyMonth(s: GameState): AllySummary | undefined {
  const k = s.career61; if (!k || !s.career) return
  const st = allyOf(s); const sum: AllySummary = { month: k.month, allies: 0, cash: 0, region: 0, warmth: 0, followers: 0, members: 0, media: 0, segment: 0, publicTrust: 0, field: 0 }
  let cash = 0; let field = 0; const rb = (k.regionBonus ??= {}); const gb = (k.groupBonus ??= {}); const crm = crmOf(s)
  for (const ct of contactsOf(s)) {
    const C = ct.cat as AllyCat; if (!(ALLY_CATS as readonly string[]).includes(C)) continue
    const rel = relOf(s, ct.id); const tier = allyTier(rel); if (!tier) { delete st.demands[ct.id]; continue }
    sum.allies += 1
    if (C === 'mayor') {
      if (ct.regionId) { const d = pick2(AL.mayor.region, tier); const before = rb[ct.regionId] ?? 0; rb[ct.regionId] = round1(clamp(before + d, 0, AL.mayor.regionCap)); sum.region += round1(rb[ct.regionId] - before) }
      for (const p of partiesOfAffinity(s, ct.politicalAffinity)) for (const m of s.members) {
        if (m.status !== 'active' || m.currentPartyId !== p.id || m.id === s.career!.personId) continue
        const cur = trustOf(s, m.id); const d = Math.min(pick2(AL.mayor.spill, tier), Math.max(0, AL.mayor.spillCap - cur)); if (d > 0) { k.trust[m.id] = clamp(cur + d); sum.warmth += d }
      }
    } else if (C === 'journalist') {
      const J = AL.journalist; const seg = segmentOfOutlet(ct.outletId); const d = pick2(J.segment, tier)
      for (const g of seg ? J.segmentGroups[seg] ?? [] : []) { const before = gb[g] ?? 0; gb[g] = round1(Math.min(J.segmentCap, before + d)); sum.segment += round1(gb[g] - before) }
      const mt = pick2(J.mediaTrust, tier); const before = st.mediaTrust; st.mediaTrust = round1(Math.min(J.mediaTrustCap, before + mt)); sum.media += round1(st.mediaTrust - before)
    } else if (C === 'business') {
      cash += pick2(AL.business.cash, tier); const B = AL.business; const pend = st.demands[ct.id]
      if (pend && k.month - pend.month >= B.demandExpireMonths) { crm.rel[ct.id] = clamp(rel + B.refuseTrust); delete st.demands[ct.id]; logEvent(s, 'ai', 'ally', `${ct.name}: הדרישה לא נענתה בזמן ונגרם נזק ליחסים`) }
      else if (!pend && k.month - (st.demandLast[ct.id] ?? -99) >= B.demandEveryMonths) { const dm = B.demands[hash(`${ct.id}|${k.month}`) % B.demands.length]; st.demands[ct.id] = { ...dm, month: k.month }; st.demandLast[ct.id] = k.month; logEvent(s, 'ai', 'ally', `${ct.name} שולח/ת דרישה: ${dm.text}`) }
    } else if (C === 'union_civic') {
      const U = AL.union_civic; const mem = pick2(U.members, tier); st.partyMembers += mem; sum.members += mem; cash += pick2(U.small, tier); field += pick2(U.field, tier)
      const fl = pick2(U.followers, tier); sum.followers += fl
      const camp = (k.camp ??= { power: 0, rallies: 0, ultimatums: 0, listProgress: 0 }); camp.power = round1(Math.min(100, camp.power + mem * U.campPowerPerMember))
    } else if (C === 'former_mk') {
      const F = AL.former_mk; const d = pick2(F.mkTrust, tier); const spec = (m: { currentPartyId: string | null }) => s.parties.find(p => p.id === m.currentPartyId)?.spectrum ?? 50
      const near = s.members.filter(m => m.status === 'active' && m.id !== s.career!.personId).sort((x, y) => Math.abs(spec(x) - ct.lean) - Math.abs(spec(y) - ct.lean) || x.id.localeCompare(y.id)).slice(0, F.mkPool)
      for (const m of near) { const cur = trustOf(s, m.id); const dd = Math.min(d, Math.max(0, F.mkTrustCap - cur)); if (dd > 0) { k.trust[m.id] = clamp(cur + dd); sum.warmth += dd } }
      const nw = pick2(F.network, tier); s.career!.network = round1(clamp(s.career!.network + nw)); sum.network = round1((sum.network ?? 0) + nw)
    } else if (C === 'security') {
      const pt = pick2(AL.security.publicTrust, tier); s.indicators.publicTrust = clamp(round1(s.indicators.publicTrust + pt)); sum.publicTrust += pt
    } else if (C === 'academia') {
      const rp = pick2(AL.academia.reputation, tier); s.career!.reputation = round1(clamp(s.career!.reputation + rp)); sum.reputation = round1((sum.reputation ?? 0) + rp)
    } else {
      const I = AL.influencer; const fl = pick2(I.followers, tier); sum.followers += fl; cash += pick2(I.small, tier)
      const pt = pick2(I.publicTrust, tier); s.indicators.publicTrust = clamp(round1(s.indicators.publicTrust + pt)); sum.publicTrust += pt
    }
  }
  st.fieldBoost = round1(Math.min(AL.union_civic.fieldCap, field) * 100) / 100; sum.field = st.fieldBoost
  if (sum.followers) { const soc = (k.social ??= { gained: {}, last: {}, visits: {} }); soc.gained[AL.followersNet] = (soc.gained[AL.followersNet] ?? 0) + sum.followers }
  const total = st.carry + cash; const whole = Math.floor(total + 1e-9); st.carry = Math.round((total - whole) * 100) / 100; k.funds += whole; sum.cash = round1(cash)
  sum.region = round1(sum.region); sum.warmth = round1(sum.warmth); sum.media = round1(sum.media); sum.segment = round1(sum.segment)
  st.last = sum; if (sum.allies) logEvent(s, 'ai', 'ally', `תרומת הקשרים: ${allySummaryLines(sum).join(' · ') || 'ללא'}`)
  return sum
}
/** label + signed figure pairs (figures are rendered `dir="ltr"` in the UI) */
export function allySummaryItems(m: AllySummary): [string, string][] {
  const sg = (n: number, pre = '', suf = '') => `${n > 0 ? '+' : '−'}${pre}${Math.abs(n)}${suf}`; const out: [string, string][] = []
  if (m.cash) out.push(['כסף', sg(m.cash, '₪', 'K')]); if (m.region) out.push(['תמיכה אזורית', sg(m.region)]); if (m.warmth) out.push(['חום מפלגתי', sg(m.warmth)])
  if (m.segment) out.push(['תמיכה בקהל התקשורת', sg(m.segment)]); if (m.media) out.push(['אמון בתקשורת', sg(m.media)]); if (m.followers) out.push(['עוקבים', sg(m.followers)])
  if (m.members) out.push(['מתפקדים', sg(m.members)]); if (m.publicTrust) out.push(['אמון הציבור', sg(round1(m.publicTrust))]); if (m.network) out.push(['קשרים', sg(m.network)]); if (m.reputation) out.push(['מוניטין', sg(m.reputation)]); if (m.field) out.push(['בונוס שטח', `+${Math.round(m.field * 100)}%`])
  return out
}
export const allySummaryLines = (m: AllySummary): string[] => allySummaryItems(m).map(([l, v]) => `${l} ${v}`)

/* ───────────── active actions ───────────── */
export function introLeft(s: GameState, id: string): number { const k = s.career61; const at = k?.ally?.introAt[id]; return at === undefined || !k ? 0 : Math.max(0, AL.business.intro.cooldownMonths - (k.month - at)) }
export function bigLeft(s: GameState, id: string): number { const k = s.career61; const at = k?.ally?.bigAt[id]; return at === undefined || !k ? 0 : Math.max(0, AL.business.big.cooldownMonths - (k.month - at)) }
export function allyAction(s: GameState, a: { contactId: string; act: AllyAct; target?: 'donor' | 'mk' }) {
  const { k, c } = need(s); const ct = contactById(s, a.contactId); if (!ct || ct.status !== 'active') throw new GameError('איש קשר לא מוכר.', 'NO_TARGET')
  const st = allyOf(s); const crm = crmOf(s); const rel = relOf(s, ct.id); const rng = side(s, `${ct.id}|${a.act}`)
  if (a.act === 'intro') {
    if (ct.cat !== 'business') throw new GameError('בקשת חיבור זמינה מול אנשי עסקים ותורמים.', 'BAD_CAT')
    const I = AL.business.intro; if (rel < I.minTrust) throw new GameError(`בקשת חיבור נפתחת באמון ${I.minTrust}+.`, 'LOCKED')
    const left = introLeft(s, ct.id); if (left > 0) throw new GameError(`אפשר שוב בעוד ${left} חודשים.`, 'COOLDOWN')
    const target = a.target ?? 'donor'
    if (target === 'donor') {
      const pool = contactsOf(s).filter(x => x.cat === 'business' && x.id !== ct.id).sort((x, y) => x.id.localeCompare(y.id)); if (!pool.length) throw new GameError('אין אנשי עסקים נוספים.', 'NO_TARGET')
      const d = pool[rng.int(0, pool.length - 1)]; crm.rel[d.id] = clamp(relOf(s, d.id) + I.donorTrust); logEvent(s, 'player', 'ally', `${ct.name} הציג/ה אותך ל${d.name}: אמון +${I.donorTrust}`)
    } else {
      const spec = (m: { currentPartyId: string | null }) => s.parties.find(p => p.id === m.currentPartyId)?.spectrum ?? 50
      const mks = s.members.filter(m => m.status === 'active' && m.id !== c.personId).sort((x, y) => Math.abs(spec(x) - ct.lean) - Math.abs(spec(y) - ct.lean) || x.id.localeCompare(y.id)).slice(0, I.mkPool)
      if (!mks.length) throw new GameError('אין ח"כ מתאים.', 'NO_TARGET')
      const m = mks[rng.int(0, mks.length - 1)]; k.trust[m.id] = clamp(trustOf(s, m.id) + I.mkTrust); logEvent(s, 'player', 'ally', `${ct.name} הציג/ה אותך ל${m.fullName}: אמון +${I.mkTrust}`)
    }
    st.introAt[ct.id] = k.month; return
  }
  if (ct.cat !== 'business') throw new GameError('הפעולה זמינה מול אנשי עסקים.', 'BAD_CAT'); const B = AL.business
  if (a.act === 'big') {
    if (rel < B.big.minTrust) throw new GameError(`תרומה גדולה נפתחת באמון ${B.big.minTrust}+.`, 'LOCKED'); const left = bigLeft(s, ct.id); if (left > 0) throw new GameError(`אפשר שוב בעוד ${left} חודשים.`, 'COOLDOWN')
    k.funds += B.big.funds; c.integrity = round1(clamp(c.integrity + B.big.integrity)); st.bigAt[ct.id] = k.month; logEvent(s, 'player', 'ally', `תרומה גדולה מ${ct.name}: ₪${B.big.funds}K, פגיעה קלה ביושרה`); return
  }
  const dm = st.demands[ct.id]; if (!dm) throw new GameError('אין דרישה פתוחה.', 'NO_DEMAND')
  if (a.act === 'accept') {
    const pt = B.acceptPublicTrust[0] + Math.floor(rng.next() * (B.acceptPublicTrust[1] - B.acceptPublicTrust[0] + 1)); s.indicators.publicTrust = clamp(round1(s.indicators.publicTrust + pt)); c.integrity = round1(clamp(c.integrity + pt * B.acceptIntegrityFactor))
    crm.rel[ct.id] = clamp(rel + B.acceptTrust); logEvent(s, 'player', 'ally', `נענית לדרישת ${ct.name}: אמון הציבור ${pt}, המימון ממשיך`)
  } else { crm.rel[ct.id] = clamp(rel + B.refuseTrust); logEvent(s, 'player', 'ally', `דחית את דרישת ${ct.name}: אמון ${B.refuseTrust}`) }
  delete st.demands[ct.id]
}
