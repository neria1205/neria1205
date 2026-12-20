import type { GameState, Party } from '../types'
import cfg from '../../config/blackswan.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { setPartyLeader } from './members'
import { realNames } from './roster'
import { clamp, round1, uid } from '../utils/misc'

/** BLACK SWANS (Phase 94): rare, deterministic surprises that break predictable patterns even after many years.
 *  Weekly chance = base + "pity" growth after a long quiet stretch (so a decade never stays flat), with a cooldown after each swan.
 *  Uses a side RNG stream (the main sequence is untouched). Texts are role-based; nothing personal, criminal or invented about real people. */
export const BS = cfg as unknown as {
  enabled: boolean; baseChancePerWeek: number; pityStartWeeks: number; pityPerWeek: number; maxChancePerWeek: number; cooldownWeeks: number; minSeatsParty: number
  realLeaderWeight: number; weights: Record<SwanKind, number>; historyKept: number; newsOutlet: string
  secret_bloc_deal: { satisfactionDrop: number; loyaltyDrop: number; unityDrop: number; oppositionPopularityGain: number; coalitionStabilityDrop: number }
  leader_resignation: { unityDrop: number; ambitionGain: number; publicSupportDrop: number }
  leaked_recording: { unityDrop: number; popularityDrop: number; publicTrustDrop: number }
}
export type SwanKind = 'secret_bloc_deal' | 'leader_resignation' | 'leaked_recording'
export const SWAN_LABEL: Record<SwanKind, string> = { secret_bloc_deal: 'עסקה סודית בין גושים', leader_resignation: 'התפטרות פתאומית של יו"ר', leaked_recording: 'הקלטה שהודלפה' }

const sideRng = (s: GameState, salt: number) => new Rng({ rngState: (((s.rngState ^ Math.imul(salt + 31, 2246822519)) + Math.imul(s.currentTurn + 7, 40503)) >>> 0) || 1 } as GameState)
const book = (s: GameState) => (s.blackSwan ??= { quiet: 0, last: null, count: 0, history: [] })
const news = (s: GameState, headline: string, summary: string) => { s.news.unshift({ id: uid('news'), date: s.currentDate, headline, summary, category: 'politics', severity: 'high', partyIds: [], outlet: BS.newsOutlet }); if (s.news.length > 150) s.news.length = 150 }
const playerParty = (s: GameState) => s.career?.partyId ?? null
const bigParties = (s: GameState) => s.parties.filter(p => p.seats >= BS.minSeatsParty && p.id !== playerParty(s)).sort((a, b) => a.id.localeCompare(b.id))
const isCoalition = (s: GameState, p: Party) => !!s.government?.coalitionPartyIds.includes(p.id)

/** Weekly chance of a black swan given the quiet streak. */
export const swanChance = (quiet: number) => Math.min(BS.maxChancePerWeek, BS.baseChancePerWeek + Math.max(0, quiet - BS.pityStartWeeks) * BS.pityPerWeek)

function secretDeal(s: GameState, rng: Rng): string | undefined {
  const coal = bigParties(s).filter(p => isCoalition(s, p)); const opp = bigParties(s).filter(p => !isCoalition(s, p)); if (!coal.length || !opp.length) return
  const a = coal[rng.int(0, coal.length - 1)]; const b = opp[rng.int(0, opp.length - 1)]; const c = BS.secret_bloc_deal
  a.satisfaction = clamp(round1(a.satisfaction - c.satisfactionDrop)); a.loyalty = clamp(round1(a.loyalty - c.loyaltyDrop)); a.unity = clamp(round1(a.unity - c.unityDrop))
  b.popularity = round1(b.popularity + c.oppositionPopularityGain); s.indicators.coalitionStability = clamp(round1(s.indicators.coalitionStability - c.coalitionStabilityDrop))
  a.reasonLog.unshift({ date: s.currentDate, text: `נחשף מגע סודי עם ${b.hebrewName} מעבר לקו הגוש` }); a.reasonLog.length = Math.min(20, a.reasonLog.length)
  news(s, `מגעים סודיים בין ${a.hebrewName} ל${b.hebrewName}`, 'דיווח על שיחות מאחורי הקלעים בין גושים יריבים טלטל את הקואליציה (בדיוני).')
  return `עסקה סודית: ${a.hebrewName} נחשפה במגעים עם ${b.hebrewName}`
}
function resignation(s: GameState, rng: Rng): string | undefined {
  const real = realNames(s); const c = BS.leader_resignation
  const cands = bigParties(s).filter(p => p.leaderId && s.members.filter(m => m.status === 'active' && m.currentPartyId === p.id && m.id !== p.leaderId).length > 0)
  const pick = rng.weighted(cands.map(p => ({ item: p, weight: real.has(s.members.find(m => m.id === p.leaderId)?.fullName ?? '') ? BS.realLeaderWeight : 1 }))); if (!pick) return
  const pool = s.members.filter(m => m.status === 'active' && m.currentPartyId === pick.id && m.id !== pick.leaderId && m.id !== s.career?.personId)
  if (!pool.length) return
  const infl = (id: string) => s.politicians.find(x => x.id === id)?.influence ?? 0
  const heir = [...pool].sort((x, y) => infl(y.id) - infl(x.id) || x.id.localeCompare(y.id))[0]
  const old = s.members.find(m => m.id === pick.leaderId)?.fullName ?? 'היו"ר'
  setPartyLeader(s, pick.id, heir.id)
  pick.unity = clamp(round1(pick.unity - c.unityDrop)); pick.ambition = clamp(round1(pick.ambition + c.ambitionGain)); s.indicators.publicSupport = clamp(round1(s.indicators.publicSupport - c.publicSupportDrop))
  news(s, `${pick.hebrewName}: היו"ר פורש/ת בהפתעה`, `${old} הודיע/ה על פרישה מההנהגה; ${heir.fullName} נכנס/ת לתפקיד (בדיוני).`)
  return `${old} פרש/ה מראשות ${pick.hebrewName}; ${heir.fullName} מחליף/ה`
}
function leak(s: GameState, rng: Rng): string | undefined {
  const ps = bigParties(s); if (!ps.length) return; const p = ps[rng.int(0, ps.length - 1)]; const c = BS.leaked_recording
  p.unity = clamp(round1(p.unity - c.unityDrop)); p.popularity = Math.max(0, round1(p.popularity - c.popularityDrop)); s.indicators.publicTrust = clamp(round1(s.indicators.publicTrust - c.publicTrustDrop))
  p.reasonLog.unshift({ date: s.currentDate, text: 'הקלטה מישיבה פנימית הודלפה לתקשורת' }); p.reasonLog.length = Math.min(20, p.reasonLog.length)
  news(s, `הקלטה מישיבת סיעה של ${p.hebrewName} הודלפה`, 'ויכוח פנימי על כיוון המפלגה הגיע לתקשורת וחידד מחלוקות (בדיוני).')
  return `הקלטה מישיבה פנימית של ${p.hebrewName} הודלפה`
}
const DO: Record<SwanKind, (s: GameState, rng: Rng) => string | undefined> = { secret_bloc_deal: secretDeal, leader_resignation: resignation, leaked_recording: leak }

/** Trigger a specific/random swan right now (Architect "ברבור שחור עכשיו" and the weekly tick). Returns the text or undefined when nothing fit. */
export function triggerSwan(s: GameState, kind?: SwanKind, salt = 0): { kind: SwanKind; text: string } | undefined {
  const rng = sideRng(s, 94 + salt); const order = kind ? [kind] : (Object.keys(BS.weights) as SwanKind[])
  const tries = kind ? [kind] : []
  while (!kind && order.length) { const k = rng.weighted(order.map(x => ({ item: x, weight: BS.weights[x] }))); if (!k) break; tries.push(k); order.splice(order.indexOf(k), 1) }
  for (const k of tries) {
    const text = DO[k](s, rng); if (!text) continue
    const b = book(s); b.quiet = -BS.cooldownWeeks; b.last = s.currentDate; b.count += 1; b.history.unshift({ date: s.currentDate, kind: k, text }); if (b.history.length > BS.historyKept) b.history.length = BS.historyKept
    logEvent(s, 'ai', 'blackswan', `ברבור שחור · ${SWAN_LABEL[k]}: ${text}`)
    return { kind: k, text }
  }
}
/** Weekly hook from `advanceTurn`. */
export function blackSwanTick(s: GameState): string[] {
  if (!BS.enabled || s.phase !== 'simulation' || s.architect?.active) return []
  const b = book(s); b.quiet += 1; if (b.quiet < 0) return []
  if (!sideRng(s, 93).chance(swanChance(b.quiet))) return []
  const r = triggerSwan(s); return r ? [`ברבור שחור: ${r.text}`] : []
}
