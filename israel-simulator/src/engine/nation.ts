import { fatigueTick } from './realism4'
import cfgAll from '../../config/nation.json'
import foreignData from '../../data/foreign.json'
import localData from '../../data/localities.json'
import type { Advisor, AdvisorRole, Axis, ForeignRel, GameState, LocalityState, NationState } from '../types'
import { GameError } from '../types'
import { addMonths, clamp, round1 } from '../utils/misc'
import { logEvent } from './log'
import { Rng } from './rng'
import { applyEffect, scheduleEffects } from './economy'
import { blendPopularity } from './electorate'
import { worldRules } from './rules'
import { partyAccess } from './access'

/** National systems (docs/spec/09–12). All coefficients live in config/nation.json; design data in data/*.json (unverified). */
export const ncfg = cfgAll
export const FOREIGN_ACTORS = foreignData.actors as { id: string; name: string; iso: string; region: "west" | "me" | "asia"; tag: string; noVisit?: boolean; kind: string; relation: number; trade: number; coop: number; trust: number; weight: number }[]
export interface LocalityDef { id: string; name: string; kind: string; pop: number; x: number; y: number; leaning: Record<Axis, number>; challenge: string; mayor: string; budget: number }
export const LOCALITIES = localData.localities as LocalityDef[]
export const FRONT_LABEL: Record<string, string> = { north: 'חזית צפונית', south: 'חזית דרומית', east: 'חזית מזרחית', cyber: 'סייבר', distant: 'איום רחוק' }
export const ROLE_LABEL: Record<AdvisorRole, string> = { media: 'יועץ/ת תקשורת', strategist: 'אסטרטג/ית', chief: 'ראש/ת לשכה', campaign: 'מנהל/ת קמפיין', parliament: 'יועץ/ת פרלמנטרי/ת', legal: 'יועץ/ת משפטי/ת', economic: 'יועץ/ת כלכלי/ת' }
export const BUILDINGS: Record<string, string> = { hq: 'מטה ארצי', region: 'סניפים אזוריים', youth: 'תנועת נוער', volunteers: 'רשת מתנדבים', policy: 'צוותי מדיניות' }
const FIRST = ['נועם', 'מיכל', 'עידו', 'שירה', 'אורי', 'דנה', 'גל', 'רונית', 'יובל', 'תמר', 'אסף', 'ליאת', 'עמית', 'הילה']
const LAST = ['כהן', 'לוי', 'מזרחי', 'פרידמן', 'אברהם', 'שגב', 'דרור', 'ברק']
const ROLES = Object.keys(ROLE_LABEL) as AdvisorRole[]

export function defaultNation(seed: number, date: string): NationState {
  const r = new Rng({ rngState: (seed ^ 0x5a5a5a5a) >>> 0 })
  const advisors: Advisor[] = []
  for (const role of ROLES) for (let k = 0; k < 2; k++) advisors.push({
    id: `adv-${role}-${k}`, role, name: `${r.pick(FIRST)} ${r.pick(LAST)}`, skill: Math.round(r.range(35, 85)), loyalty: Math.round(r.range(45, 85)),
    integrity: Math.round(r.range(40, 90)), salary: round1(ncfg.advisor.salaryBase * r.range(0.6, 1.6)), ambition: Math.round(r.range(20, 80)), hiredAt: null, status: 'candidate', advice: null,
  })
  return {
    capital: ncfg.organization.capitalBase,
    security: { threat: ncfg.security.baseThreat, readiness: 55, reserves: 0, confidence: 55, cabinetUnity: 65, rally: 0, blame: 0, fronts: Object.fromEntries(ncfg.security.fronts.map(f => [f, 0])), lastShock: null },
    foreign: Object.fromEntries(FOREIGN_ACTORS.map(a => [a.id, { relation: a.relation, trade: a.trade, coop: a.coop, trust: a.trust, pressure: 0, agreement: false, dispute: false, negotiating: 0 } as ForeignRel])),
    vote: null,
    media: {
      agenda: { security: 40, economy: 40, religion: 20, judiciary: 20 },
      credibility: { 'r-n12': 62, 'r-haaretz': 58, 'r-c14': 45, 'r-ynet': 50, 'r-walla': 35, 'r-kan': 55 },
      platforms: { 'p-short': 70, 'p-video': 60, 'p-forum': 40 }, spin: {},
    },
    local: Object.fromEntries(LOCALITIES.map(l => [l.id, { id: l.id, mayor: l.mayor, satisfaction: 50, budget: l.budget, relGov: 50, funded: 0, nextElection: addMonths(date, 12 * ncfg.local.electionYears - 6), lastChange: null } as LocalityState])),
    advisors, org: Object.fromEntries(Object.keys(BUILDINGS).map(b => [b, 0])), campaignBoost: {}, shocks: [], night: null,
  }
}
/** read-only accessor for UI: never mutates the game */
export function nationOf(s: GameState): NationState { return s.nation ?? defaultNation(s.seed, s.currentDate) }
export function ensureNation(s: GameState): NationState {
  if (!s.nation) s.nation = defaultNation(s.seed, s.currentDate)
  // additive back-fill: saves made before the 18-country list get the missing actors at their baseline (no schema bump)
  for (const a of FOREIGN_ACTORS) if (!s.nation.foreign[a.id]) s.nation.foreign[a.id] = { relation: a.relation, trade: a.trade, coop: a.coop, trust: a.trust, pressure: 0, agreement: false, dispute: false, negotiating: 0 } as ForeignRel
  for (const a of s.nation.advisors) if (a.name.endsWith('-בדיוני')) a.name = a.name.replace(/-בדיוני/g, '') // migration: the old fictional-suffix surnames
  return s.nation
}

export const PLATFORMS: Record<string, string> = { 'p-short': 'קצרצר (פלטפורמה בדיונית)', 'p-video': 'סרטוני (פלטפורמה בדיונית)', 'p-forum': 'פורום הקהילה (בדיוני)' }
export const FIELD_LABEL: Record<string, string> = { politics: 'פוליטיקה', media: 'תקשורת', strategy: 'אסטרטגיה פוליטית' }
export const FIELD_OF = Object.fromEntries(Object.entries(ncfg.advisor.fields).flatMap(([f, roles]) => (roles as string[]).map(r => [r, f]))) as Record<AdvisorRole, string>
/** A sitting MK may hold up to slotsByTier[2] advisors, a minister (not PM) slotsMinister; PM / leaders use the tier table. Director / no career: tier table. */
export function advisorSlots(s: GameState): number {
  const base = ncfg.advisor.slotsByTier[String(s.career?.tier ?? 3) as '1' | '2' | '3']
  if (s.career61 && s.career && s.career.tier === 2 && s.government.ministries.some(m => m.ministerId === s.career!.personId)) return Math.max(base, ncfg.advisor.slotsMinister)
  return base
}
/** career mode: monthly party-funds income (thousands of shekels) from the institutions the chair built */
export function orgFundsPerMonth(s: GameState): number {
  const n = ensureNation(s); const o = ncfg.organization
  return round1((n.org.hq * o.hq + n.org.region * o.region + n.org.volunteers * o.volunteers + n.org.policy * o.policy) * o.fundsPerPoint)
}
export function capitalRegen(s: GameState): number {
  const n = ensureNation(s); const o = ncfg.organization
  const org = n.org.hq * o.hq + n.org.region * o.region + n.org.volunteers * o.volunteers + n.org.policy * o.policy
  const chief = n.advisors.find(a => a.role === 'chief' && a.status === 'active')
  return o.capitalPerMonth * 0.3 + org + (chief ? (chief.skill / 100) * ncfg.advisor.skillEffect * 4 : 0)
}
const front = (n: NationState) => Object.values(n.security.fronts)
const coalitionPoll = (s: GameState) => round1(s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id)).reduce((a, p) => a + p.popularity, 0))

/** Introduce a security shock (also used by the sim experiments and Architect injections). */
export function securityShock(s: GameState, rng: Rng, frontId?: string, size?: number) {
  const n = ensureNation(s); const c = ncfg.security
  const f = frontId ?? rng.pick(c.fronts); const amt = size ?? Math.round(rng.range(c.shockMin, c.shockMax))
  n.security.fronts[f] = clamp((n.security.fronts[f] ?? 0) + amt)
  n.security.rally = clamp(n.security.rally + c.rallyOnShock * (amt / c.shockMax), 0, 1)
  n.security.confidence = clamp(n.security.confidence - amt * 0.9 * (1 - n.security.readiness / 130))
  n.security.lastShock = `${FRONT_LABEL[f]}: הסלמה (+${amt})`
  n.media.agenda.security = clamp(n.media.agenda.security + ncfg.media.agendaFromEvent)
  n.shocks.push({ date: s.currentDate, kind: 'security', text: n.security.lastShock, coalitionPoll: coalitionPoll(s) }); n.shocks = n.shocks.slice(-30)
  s.indicators.securityCondition = clamp(round1(s.indicators.securityCondition - amt * 0.25))
  logEvent(s, 'system', 'security', `אירוע ביטחוני מופשט – ${n.security.lastShock}`)
}
export function economicShock(s: GameState, size: number, text: string) {
  const n = ensureNation(s); const e = s.economy
  e.gdpGrowth = clamp(round1(e.gdpGrowth - size), -8, 9); e.unemployment = clamp(round1(e.unemployment + size * 0.5), 1.5, 25); e.investment = clamp(round1(e.investment - size * 4))
  n.media.agenda.economy = clamp(n.media.agenda.economy + ncfg.media.agendaFromEvent)
  n.shocks.push({ date: s.currentDate, kind: 'economy', text, coalitionPoll: coalitionPoll(s) }); n.shocks = n.shocks.slice(-30)
  logEvent(s, 'system', 'economy', `זעזוע כלכלי – ${text}`)
}

function securityTick(s: GameState, months: number, rng: Rng) {
  const n = ensureNation(s); const c = ncfg.security; const sec = n.security
  if (!s.architect?.active && rng.chance(Math.min(0.9, c.shockChancePerMonth * months))) securityShock(s, rng)
  for (const k of Object.keys(sec.fronts)) sec.fronts[k] = round1(sec.fronts[k] * Math.pow(1 - c.frontDecay, months))
  const f = front(n); const fmax = Math.max(...f), fmean = f.reduce((a, b) => a + b, 0) / f.length
  const tTarget = clamp(c.baseThreat + 0.6 * fmax + 0.3 * fmean - 10)
  sec.threat = round1(clamp(sec.threat + (tTarget - sec.threat) * Math.min(1, c.meanReversion * 3 * months)))
  const rTarget = clamp(20 + s.economy.defenseSpend * c.readinessSpendWeight + sec.reserves * 0.2 + c.reserveReadiness * (sec.reserves > 0 ? 1 : 0))
  sec.readiness = round1(sec.readiness + (rTarget - sec.readiness) * Math.min(1, c.readinessSpeed * months))
  const cTarget = clamp(60 + (sec.readiness - 50) * 0.4 - (sec.threat - 40) * 0.6 + (sec.cabinetUnity - 50) * 0.1)
  sec.confidence = round1(sec.confidence + (cTarget - sec.confidence) * Math.min(1, c.confidenceSpeed * months))
  sec.blame = round1(sec.confidence < c.blameFloor ? clamp(sec.blame + (c.blameFloor - sec.confidence) * 0.5 * months) : sec.blame * Math.pow(0.85, months))
  sec.rally = round1(sec.rally * Math.pow(1 - c.rallyDecay, months) * 100) / 100
  sec.cabinetUnity = round1(sec.cabinetUnity + ((100 - s.indicators.coalitionTension) - sec.cabinetUnity) * c.cabinetUnityDrift * months)
  const iTarget = clamp(0.5 * sec.confidence + 0.3 * sec.readiness + 0.2 * (100 - sec.threat))
  s.indicators.securityCondition = clamp(round1(s.indicators.securityCondition + (iTarget - s.indicators.securityCondition) * Math.min(1, c.securityIndicatorSpeed * months)))
  fatigueTick(s, months)
  if (sec.reserves > 0) { s.economy.investment = clamp(round1(s.economy.investment - c.reserveDrain * (sec.reserves / 100) * months)) }
}

function foreignTick(s: GameState, months: number, rng: Rng) {
  const n = ensureNation(s); const c = ncfg.foreign
  let wsum = 0, rel = 0
  for (const a of FOREIGN_ACTORS) {
    const r = n.foreign[a.id]
    if (!r) continue
    r.relation = clamp(round1(r.relation + (a.relation - r.relation) * c.drift * months * 0.5 + (r.agreement ? 0.15 * months : 0) - (r.dispute ? 0.8 * months : 0) - Math.max(0, r.pressure - 60) * 0.03 * months))
    r.trust = clamp(round1(r.trust + (a.trust - r.trust) * c.trustDecay * months + (r.agreement ? 0.1 : 0)))
    if (a.kind === 'ally' || a.kind === 'bloc') r.pressure = clamp(round1(r.pressure + (n.security.threat - 50) * 0.02 * months))
    r.pressure = clamp(round1(r.pressure * Math.pow(1 - c.pressureDecay, months)))
    if (r.negotiating > 0) {
      r.negotiating -= months
      if (r.negotiating <= 0) {
        r.negotiating = 0
        const p = clamp((r.trust / 100) * 0.55 + (r.relation / 200) + (r.dispute ? 0 : 0.1), 0.05, 0.9)
        if (rng.chance(p)) { r.agreement = true; r.dispute = false; r.relation = clamp(r.relation + c.dealRelationGain); r.trade = clamp(r.trade + 6); r.coop = clamp(r.coop + 5); logEvent(s, 'system', 'foreign', `הושג הסכם עם ${a.name}`) }
        else { r.trust = clamp(r.trust - 4); logEvent(s, 'system', 'foreign', `המשא ומתן עם ${a.name} נכשל`) }
      }
    }
    if (!r.dispute && a.kind !== 'rival' && rng.chance(c.crisisChancePerMonth * months * 0.5)) { r.dispute = true; logEvent(s, 'system', 'foreign', `סכסוך דיפלומטי מול ${a.name}`) }
    wsum += a.weight; rel += a.weight * r.relation
  }
  const avg = rel / (wsum || 1)
  s.indicators.intlRelations = clamp(round1(s.indicators.intlRelations + (avg + 8 - s.indicators.intlRelations) * Math.min(1, c.intlIndicatorSpeed * months)))
}

function mediaTick(s: GameState, months: number) {
  const n = ensureNation(s); const c = ncfg.media; const ag = n.media.agenda
  const target: Record<string, number> = {
    security: n.security.threat * 0.8 + n.security.blame * 0.3, economy: 100 - s.indicators.economyCondition + s.economy.inflation * 2,
    religion: 100 - s.indicators.socialCohesion - 20, judiciary: 100 - s.indicators.publicTrust - 25,
  }
  for (const k of Object.keys(ag)) ag[k] = clamp(round1(ag[k] + (target[k] - ag[k]) * Math.min(1, (c.agendaDecay + c.agendaFromState) * months)))
  for (const k of Object.keys(n.media.spin)) { n.media.spin[k] = round1(n.media.spin[k] * Math.pow(0.8, months)); if (Math.abs(n.media.spin[k]) < 0.1) delete n.media.spin[k] }
  for (const k of Object.keys(n.media.credibility)) n.media.credibility[k] = clamp(round1(n.media.credibility[k] + (s.indicators.publicTrust - n.media.credibility[k]) * c.credibilityDrift * months))
  for (const k of Object.keys(n.media.platforms)) n.media.platforms[k] = clamp(round1(n.media.platforms[k] + ((ag.security + ag.economy) / 2 - 50) * c.platformAgendaWeight * months + (50 - n.media.platforms[k]) * c.platformDrift * months))
  for (const k of Object.keys(n.campaignBoost)) { n.campaignBoost[k] = round1(n.campaignBoost[k] * Math.pow(0.9, months)); if (Math.abs(n.campaignBoost[k]) < 0.05) delete n.campaignBoost[k] }
}

function alignment(s: GameState, l: LocalityDef): number {
  const gov = s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id) && p.seats > 0)
  if (!gov.length) return 0
  const w = gov.reduce((a, p) => a + p.seats, 0)
  const axes = Object.keys(l.leaning) as Axis[]
  const d = gov.reduce((a, p) => a + p.seats * axes.reduce((x, k) => x + Math.abs(p.positions[k] - l.leaning[k]), 0) / axes.length, 0) / w
  return clamp(1 - d / 100, 0, 1) * 2 - 1 // -1..1
}
function localTick(s: GameState, months: number, rng: Rng) {
  const n = ensureNation(s); const c = ncfg.local
  for (const l of LOCALITIES) {
    const st = n.local[l.id]; if (!st) continue
    const al = alignment(s, l)
    st.relGov = clamp(round1(st.relGov + (50 + al * 25 + st.funded * 0.1 - st.relGov) * c.satisfactionDrift * months * 2))
    st.funded = round1(st.funded * Math.pow(0.9, months))
    const target = 50 + (s.indicators.economyCondition - 60) * 0.3 + (st.relGov - 50) * c.govEffect * 3 + (s.indicators.infrastructure - 55) * 0.2
    st.satisfaction = clamp(round1(st.satisfaction + (target - st.satisfaction) * c.satisfactionDrift * months * 2))
    if (st.satisfaction < 42 && rng.chance(0.04 * months)) logEvent(s, 'ai', 'local', `${l.mayor} (${l.name}) מבקר/ת את הממשלה וקורא/ת להגדלת תקציב`)
    if (s.currentDate >= st.nextElection) {
      const out = st.satisfaction < 45 || rng.chance(c.defectionChance)
      if (out) { st.mayor = `ראש הרשות החדש/ה (בדיוני) ${l.name}`; st.lastChange = s.currentDate; st.satisfaction = clamp(st.satisfaction + 10); logEvent(s, 'system', 'local', `בחירות מקומיות ב${l.name}: התחלפות בראשות הרשות`) }
      else logEvent(s, 'system', 'local', `בחירות מקומיות ב${l.name}: ${st.mayor} נבחר/ת מחדש`)
      st.nextElection = addMonths(s.currentDate, 12 * worldRules(s).localElectionYears)
    }
  }
}

const ADVICE: Record<AdvisorRole, (s: GameState) => { text: string; reason: string } | null> = {
  economic: s => s.economy.inflation > 4 ? { text: 'לצמצם הוצאה ולהאט את הגירעון', reason: `האינפלציה ${s.economy.inflation}% מעל היעד` } : s.economy.unemployment > 5 ? { text: 'להשקיע בתשתיות ובתעסוקה', reason: `האבטלה ${s.economy.unemployment}%` } : null,
  media: s => ensureNation(s).security.blame > 20 ? { text: 'לפתוח מסע הסברה בנושא ביטחון', reason: 'האשמה ציבורית בממשלה גוברת' } : s.indicators.publicTrust < 40 ? { text: 'לחזק שקיפות מול התקשורת', reason: `אמון הציבור ${s.indicators.publicTrust}` } : null,
  strategist: s => ({ text: 'להתמקד בנושא שבראש סדר היום', reason: `סדר היום: ${Object.entries(ensureNation(s).media.agenda).sort((a, b) => b[1] - a[1])[0][0]}` }),
  chief: s => ensureNation(s).capital < 3 ? { text: 'לחסוך הון פוליטי לקראת משבר', reason: 'ההון הפוליטי נמוך' } : null,
  campaign: s => s.phase === 'campaign' ? { text: 'להגדיל השקעה בקמפיין', reason: 'הקמפיין פעיל' } : null,
  parliament: s => s.indicators.coalitionStability < 55 ? { text: 'לדון עם שותפות קואליציה לפני הצבעה', reason: `יציבות הקואליציה ${s.indicators.coalitionStability}` } : null,
  legal: s => s.indicators.publicTrust < 35 ? { text: 'להימנע מצעדים שנויים במחלוקת משפטית', reason: 'אמון הציבור נמוך' } : null,
}
function advisorTick(s: GameState, months: number, rng: Rng) {
  const n = ensureNation(s); const c = ncfg.advisor
  for (const a of n.advisors.filter(x => x.status === 'active')) {
    if (s.currentTurn % Math.max(1, Math.round(c.recommendEveryMonths / months)) === 0) {
      const adv = ADVICE[a.role](s)
      if (adv) a.advice = { date: s.currentDate, ...adv }
    }
    if (a.integrity < c.quitIntegrity || a.loyalty < 15) { a.status = 'quit'; logEvent(s, 'ai', 'advisor', `${a.name} (${ROLE_LABEL[a.role]}) התפטר/ה`) }
    else if (a.loyalty < 40 && rng.chance(c.leakChance * months)) { a.status = 'leaked'; const pid = s.career?.partyId; if (pid) n.media.spin[pid] = (n.media.spin[pid] ?? 0) - 4; logEvent(s, 'ai', 'advisor', `${a.name} (${ROLE_LABEL[a.role]}) הדליפ/ה מידע לתקשורת`) }
    else a.loyalty = clamp(round1(a.loyalty + (s.indicators.publicSupport > 50 ? 0.3 : -0.4) * months))
  }
}

/** One national-systems tick. Called from advanceTurn after the economy. */
export function nationTick(s: GameState, months: number, rng: Rng) {
  const n = ensureNation(s)
  securityTick(s, months, rng); foreignTick(s, months, rng); mediaTick(s, months)
  const pid = s.career?.partyId
  if (pid) { const o = ncfg.organization; n.campaignBoost[pid] = round1((n.campaignBoost[pid] ?? 0) + (n.org.youth * o.youth + n.org.volunteers * o.volunteers) * o.campaignBoost * 0.2 * months) }
  blendPopularity(s, months, rng)
  // polls drive the coalition: parties that sink below their seat share lose loyalty
  for (const p of s.parties.filter(x => s.government.coalitionPartyIds.includes(x.id) && x.seats > 0)) {
    const ratio = p.popularity / ((p.seats / 120) * 100)
    p.loyalty = clamp(round1(p.loyalty + clamp((ratio - 0.95) * 10, -3, 0.5) * months))
  }
  localTick(s, months, rng); advisorTick(s, months, rng)
  n.capital = clamp(round1(n.capital + capitalRegen(s) * months), 0, ncfg.organization.capitalMax)
  if (s.career61) s.career61.funds = round1(s.career61.funds + orgFundsPerMonth(s) * months)
}

// ---------- player / Architect actions ----------
export interface NationActionDef { id: string; group: 'economy' | 'security' | 'foreign' | 'local' | 'media' | 'org' | 'advisor'; label: string; cost: number; target?: 'actor' | 'locality' | 'party' | 'building' | 'front' | 'advisor' }
const K = ncfg.actions.costs
export const NATION_ACTIONS: NationActionDef[] = [
  { id: 'taxCut', group: 'economy', label: 'הפחתת מסים', cost: K.taxCut }, { id: 'taxRise', group: 'economy', label: 'העלאת מסים', cost: K.taxRise },
  { id: 'spendUp', group: 'economy', label: 'הגדלת הוצאה ציבורית', cost: K.spend }, { id: 'spendDown', group: 'economy', label: 'צמצום הוצאה', cost: K.spend },
  { id: 'infra', group: 'economy', label: 'תוכנית תשתיות', cost: K.infra }, { id: 'reform', group: 'economy', label: 'רפורמה מבנית', cost: K.reform }, { id: 'subsidy', group: 'economy', label: 'סבסוד יוקר המחיה', cost: K.subsidy },
  { id: 'mobilize', group: 'security', label: 'גיוס מילואים', cost: K.mobilize }, { id: 'demobilize', group: 'security', label: 'שחרור מילואים', cost: 0 },
  { id: 'readiness', group: 'security', label: 'תקציב כשירות', cost: K.readiness }, { id: 'deescalate', group: 'security', label: 'הרגעת חזית', cost: K.deescalate, target: 'front' },
  { id: 'cabinet', group: 'security', label: 'כינוס הקבינט המדיני-ביטחוני', cost: 1 },
  { id: 'negotiate', group: 'foreign', label: 'פתיחת משא ומתן', cost: K.negotiate, target: 'actor' }, { id: 'pressure', group: 'foreign', label: 'הפעלת לחץ דיפלומטי', cost: K.pressure, target: 'actor' },
  { id: 'fund', group: 'local', label: 'מענק לרשות מקומית', cost: K.fund, target: 'locality' },
  { id: 'spin', group: 'media', label: 'מסע הסברה למפלגה', cost: K.spin, target: 'party' },
  { id: 'build', group: 'org', label: 'בניית/שדרוג מוסד ארגוני', cost: ncfg.organization.buildingCost, target: 'building' },
  { id: 'hire', group: 'advisor', label: 'העסקת יועץ/ת', cost: K.hire, target: 'advisor' }, { id: 'fire', group: 'advisor', label: 'פיטורי יועץ/ת', cost: K.fire, target: 'advisor' },
]
const eff = (s: GameState, key: Parameters<typeof applyEffect>[1]['key'], d: number) => applyEffect(s, { key, delta: d, reason: 'מדיניות לאומית' })
export function nationAct(s: GameState, act: string, target?: string) {
  const n = ensureNation(s); const rng = new Rng(s)
  const def = NATION_ACTIONS.find(a => a.id === act); if (!def) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (def.target && !target) throw new GameError('בחרו יעד לפעולה.', 'NO_TARGET')
  let cost = def.cost
  if (act === 'build') { const lvl = n.org[target!]; if (lvl === undefined) throw new GameError('מוסד לא מוכר.', 'BAD_TARGET'); if (lvl >= ncfg.organization.maxLevel) throw new GameError('המוסד כבר ברמה המרבית.', 'MAX_LEVEL'); cost = ncfg.organization.buildingCost * (lvl + 1) }
  if (act === 'build' && s.career61 && s.career) {
    // career mode has ONE currency: party funds (thousands of shekels) plus one monthly action; only the party chair builds institutions
    const k = s.career61; const pid = s.career.partyId
    if (!pid || !partyAccess(s, pid).open) throw new GameError('הקמת ושדרוג מוסדות המפלגה פתוחים ליו"ר המפלגה בלבד.', 'NOT_LEADER')
    if (s.career.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
    const fcost = ncfg.organization.buildingFunds * ((n.org[target!] ?? 0) + 1)
    if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש.', 'NO_ACTIONS')
    if (k.funds < fcost) throw new GameError(`אין מספיק כסף (נדרש ₪${fcost}K).`, 'NO_FUNDS')
    k.funds -= fcost; k.actionsLeft -= 1; n.org[target!] += 1
    logEvent(s, 'player', 'nation', `${def.label} (${target}) · ₪${fcost}K`); return
  }
  if (n.capital < cost) throw new GameError(`אין מספיק הון פוליטי (נדרש ${cost}, יש ${round1(n.capital)}).`, 'NO_CAPITAL')
  const econ = n.advisors.find(a => a.role === 'economic' && a.status === 'active')
  const sched = (label: string, key: Parameters<typeof applyEffect>[1]['key'], d: number) => scheduleEffects(s, label, [{ key, reason: label, delta: round1(d * rng.range(0.75 + (econ ? econ.skill / 400 : 0), 1.25)) }], 3 + rng.int(0, 3), `nat-${s.currentTurn}-${act}-${key}`)
  switch (act) {
    case 'taxCut': eff(s, 'taxRevenue', -1.2); sched('הפחתת מסים – השפעה על השקעות', 'investment', 6); break
    case 'taxRise': eff(s, 'taxRevenue', 1.2); sched('העלאת מסים – השפעה על השקעות', 'investment', -4); break
    case 'spendUp': eff(s, 'expenditure', 1.2); sched('הגדלת הוצאה – השפעה על אינפלציה', 'inflation', 0.4); break
    case 'spendDown': eff(s, 'expenditure', -1.2); eff(s, 'publicTrust', -1); break
    case 'infra': eff(s, 'expenditure', 0.6); sched('תשתיות – שיפור התשתיות', 'infrastructure', 6); sched('תשתיות – השקעות', 'investment', 4); break
    case 'reform': eff(s, 'publicTrust', -2); sched('רפורמה – צמיחה', 'gdpGrowth', 0.6); sched('רפורמה – השקעות', 'investment', 6); break
    case 'subsidy': eff(s, 'costOfLiving', -1.5); eff(s, 'expenditure', 0.5); break
    case 'mobilize': n.security.reserves = clamp(n.security.reserves + 40); n.security.confidence = clamp(n.security.confidence + 4); break
    case 'demobilize': n.security.reserves = clamp(n.security.reserves - 40); break
    case 'readiness': eff(s, 'defenseSpend', 0.3); break
    case 'deescalate': { const f = target!; if (!(f in n.security.fronts)) throw new GameError('חזית לא מוכרת.', 'BAD_TARGET'); n.security.fronts[f] = clamp(n.security.fronts[f] - 25); break }
    case 'cabinet': n.security.cabinetUnity = clamp(n.security.cabinetUnity + 10); n.security.confidence = clamp(n.security.confidence + 2); break
    case 'negotiate': { const r = n.foreign[target!]; if (!r) throw new GameError('גורם זר לא מוכר.', 'BAD_TARGET'); r.negotiating = ncfg.foreign.negotiationMonths; break }
    case 'pressure': { const r = n.foreign[target!]; if (!r) throw new GameError('גורם זר לא מוכר.', 'BAD_TARGET'); r.pressure = clamp(r.pressure + 15); r.relation = clamp(r.relation - 3); break }
    case 'fund': { const l = n.local[target!]; if (!l) throw new GameError('רשות לא מוכרת.', 'BAD_TARGET'); l.funded = clamp(l.funded + ncfg.local.fundGain * 3); l.satisfaction = clamp(l.satisfaction + ncfg.local.fundGain); eff(s, 'expenditure', 0.05); break }
    case 'spin': { if (!s.parties.some(p => p.id === target)) throw new GameError('מפלגה לא מוכרת.', 'BAD_TARGET'); const m = n.advisors.find(a => a.role === 'media' && a.status === 'active'); n.media.spin[target!] = round1((n.media.spin[target!] ?? 0) + ncfg.media.spinGain * (1 + (m ? m.skill / 100 : 0))); break }
    case 'build': n.org[target!] += 1; break
    case 'hire': {
      const a = n.advisors.find(x => x.id === target && x.status === 'candidate'); if (!a) throw new GameError('מועמד/ת לא זמין/ה.', 'BAD_TARGET')
      if (n.advisors.some(x => x.status === 'active' && x.role === a.role)) throw new GameError('כבר יש יועץ/ת בתפקיד זה.', 'ROLE_TAKEN')
      if (n.advisors.filter(x => x.status === 'active').length >= advisorSlots(s)) throw new GameError('אין משבצת יועץ פנויה בשלב הקריירה הנוכחי.', 'NO_SLOT')
      a.status = 'active'; a.hiredAt = s.currentDate; break
    }
    case 'fire': { const a = n.advisors.find(x => x.id === target && x.status === 'active'); if (!a) throw new GameError('יועץ/ת לא פעיל/ה.', 'BAD_TARGET'); a.status = 'quit'; break }
  }
  n.capital = round1(n.capital - cost)
  logEvent(s, 'player', 'nation', `${def.label}${target ? ` (${target})` : ''}`)
}
