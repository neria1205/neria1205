import { P1, repairCoalition } from './phase1'
import type { Agreement, Effect, EffectKey, GameState, GroupReaction, Indicators, Party, PartyReaction, Positions, Stance } from '../types'
import { GROUPS } from '../data/world'
import { INDICATOR_LABEL } from './economy'
import { clamp, round1, sum, avg } from '../utils/misc'
import { coalitionParties, derivedStatus, inCoalition, isExternal, majorityInfo, STATUS_LABEL } from './coalition'
import { stripPartyPosts } from './government'
import type { Rng } from './rng'

const AXES = ['security', 'economy', 'religion', 'judiciary'] as const

/** Agreement of a stance with a position vector: -1 (strongly opposed) .. +1 (strongly aligned). */
export function alignment(stance: Stance, pos: Positions): number {
  let num = 0, den = 0
  for (const a of AXES) {
    const s = stance[a]; if (s === undefined) continue
    const w = Math.abs(s) / 100 + 0.15
    const sal = Math.abs(pos[a]) / 100 + 0.3
    const c = clamp(1 - Math.abs(pos[a] - s) / 75, -1, 1)
    num += c * w * sal; den += w * sal
  }
  return den ? clamp(num / den, -1, 1) : 0
}

export type ReasonBag = Map<EffectKey, string[]>
export const addReason = (bag: ReasonBag, k: EffectKey, text: string) => { const a = bag.get(k) ?? []; if (!a.includes(text)) a.push(text); bag.set(k, a) }

export interface ReactionContext {
  actors: string[]            // involved party ids (care more)
  fulfills?: string           // agreement tag fulfilled by this action
  strength: number            // overall scaling (decision=1, policy~0.7, override~0.6)
  label: string               // short human description for reasons
}

const pushLog = (p: Party, date: string, text: string) => { p.reasonLog.unshift({ date, text }); p.reasonLog.length = Math.min(p.reasonLog.length, 20) }

/** Update every party's mood and return per-party reactions. Mutates the draft. */
export function reactParties(s: GameState, stance: Stance, ctx: ReactionContext, bag: ReasonBag): { coalition: PartyReaction[]; opposition: PartyReaction[]; oppositionHostility: number } {
  const coalition: PartyReaction[] = []; const opposition: PartyReaction[] = []
  const pleased: string[] = []; const upset: string[] = []
  let hostility = 0, oppSeats = 0
  for (const p of s.parties) {
    if (p.seats <= 0) continue
    const boost = ctx.actors.includes(p.id) ? 1.5 : 1
    const align = alignment(stance, p.positions)
    const before = p.status
    if (inCoalition(s, p.id)) {
      const redLine = Math.abs(align) > 0 && align < -0.55
      let satD = align * 7 * boost * ctx.strength
      let loyD = align < -0.35 ? align * 5 * boost * ctx.strength : align > 0.3 ? 1.5 * ctx.strength : 0
      let text = align > 0.3 ? `תומכת בהחלטה (${ctx.label}) שמתיישבת עם עמדותיה.` : align < -0.3 ? `מתנגדת להחלטה (${ctx.label}) שמנוגדת לעמדותיה.` : 'מגיבה בפושרות.'
      // agreements
      const agreements: Agreement[] = s.government.agreements.filter(a => ctx.fulfills && a.tag === ctx.fulfills && (a.partyId === null || a.partyId === p.id) && a.fulfilled === null)
      for (const a of agreements) {
        if (align >= -0.3) { a.fulfilled = true; satD += 6; text += ' ההסכם הקואליציוני יושם.' }
        else { a.fulfilled = false; satD -= 9; loyD -= 3; text += ' ההחלטה מפרה את ההסכם הקואליציוני.' }
      }
      if (redLine && p.ambition > 60) { loyD -= 2; text += ' מנהיגה שאפתן רואה הזדמנות לעמוד על העקרונות.' }
            p.satisfaction = clamp(p.satisfaction + satD); p.loyalty = clamp(p.loyalty + loyD)
      if (align < -0.6) p.unity = clamp(p.unity - 2 * ctx.strength)
      p.status = derivedStatus(p)
      if (p.status !== before) pushLog(p, s.currentDate, `${STATUS_LABEL[before]} → ${STATUS_LABEL[p.status]}: ${text}`)
      if (satD > 1) pleased.push(p.shortName); else if (satD < -1) upset.push(p.shortName)
      coalition.push({ partyId: p.id, coalition: true, alignment: round1(align), statusBefore: before, statusAfter: p.status, text })
    } else {
      // opposition / external supporters
      const eff = align - 0.25
      let text = eff < -0.4 ? 'פועלת נגד ההחלטה באולם ובתקשורת.' : eff < 0 ? 'מבקרת את ההחלטה.' : 'מגלה נכונות להסכים עם ההחלטה חלקית.'
      if (isExternal(s, p.id)) {
        p.loyalty = clamp(p.loyalty + align * 5 * ctx.strength)
        text = align > 0.2 ? 'תמיכתה החיצונית מתחזקת.' : align < -0.3 ? 'מאיימת להסיר את תמיכתה החיצונית.' : 'שומרת על תמיכה בתנאים.'
      }
      if (align > 0.55) p.loyalty = clamp(p.loyalty + 1)
      hostility += Math.max(0, -eff) * p.seats; oppSeats += p.seats
      opposition.push({ partyId: p.id, coalition: false, alignment: round1(align), statusBefore: before, statusAfter: p.status, text })
    }
  }
  if (upset.length) addReason(bag, 'coalitionStability', `שביעות הרצון ירדה אצל ${upset.join(', ')} בעקבות: ${ctx.label}`)
  if (pleased.length) addReason(bag, 'coalitionStability', `שביעות הרצון עלתה אצל ${pleased.join(', ')}`)
  return { coalition, opposition, oppositionHostility: oppSeats ? hostility / oppSeats : 0 }
}

/** Public groups react: alignment with their positions + sensitivity to indicator changes. */
export function reactGroups(s: GameState, stance: Stance, effects: Effect[], ctx: ReactionContext, _bag?: ReasonBag): GroupReaction[] {
  const out: GroupReaction[] = []
  for (const g of GROUPS) {
    const before = s.publicOpinion.groups[g.id] ?? 50
    let d = alignment(stance, g.positions) * 4 * ctx.strength
    const why: string[] = []
    if (Math.abs(d) > 0.8) why.push(d > 0 ? 'ההחלטה תואמת את עמדותיהם' : 'ההחלטה מנוגדת לעמדותיהם')
    for (const e of effects) {
      const w = g.sensitivity[e.key]; if (!w) continue
      const dd = w * e.delta; d += dd
      if (Math.abs(dd) > 0.4) why.push(`${dd > 0 ? 'שיפור' : 'פגיעה'} ב${INDICATOR_LABEL[e.key]}`)
    }
    // sector coalition affinity: coalition voters approve more when government does well
    const after = clamp(round1(before + d))
    s.publicOpinion.groups[g.id] = after
    const text = Math.abs(after - before) < 0.5 ? 'תגובה מאופקת.' : `${after > before ? 'התחזקות' : 'ירידה'} בתמיכה${why.length ? ` – ${why.slice(0, 2).join(', ')}` : ''}.`
    out.push({ groupId: g.id, before, after, text })
  }
  return out
}

const GROUP_WEIGHT: Record<string, number> = { general: 0.3, coalitionVoters: 0.14, oppositionVoters: 0.14, religious: 0.07, secular: 0.07, arab: 0.05, business: 0.07, workers: 0.08, localAuth: 0.04, civil: 0.04 }
export const weightedApproval = (s: Pick<GameState, 'publicOpinion'>) =>
  sum(Object.entries(GROUP_WEIGHT).map(([g, w]) => (s.publicOpinion.groups[g] ?? 50) * w)) / sum(Object.values(GROUP_WEIGHT))

/** Coalition stability/tension derived from party states and the majority margin. */
export function coalitionHealth(s: GameState): { stability: number; tension: number } {
  const co = coalitionParties(s)
  if (!co.length) return { stability: 0, tension: 100 }
  const seats = sum(co.map(p => p.seats))
  const mood = sum(co.map(p => ((p.loyalty * 0.5 + p.satisfaction * 0.5) * p.seats))) / seats
  const m = majorityInfo(s)
  const marginFactor = clamp(50 + m.margin * 4, 10, 100)
  const stability = clamp(round1(mood * 0.65 + marginFactor * 0.35 - (m.minority ? 15 : 0)))
  const angry = co.filter(p => ['demanding', 'threatening', 'rebellion'].includes(p.status)).length
  const pending = s.government.agreements.filter(a => a.fulfilled === null).length
  const tension = clamp(round1(100 - mood + angry * 8 + pending * 1.5 - 20))
  return { stability, tension }
}

/** Recompute derived indicators; accumulates reasons. */
export function recomputeDerived(s: GameState, prev: Indicators, bag: ReasonBag, approvalBefore: number) {
  const i = s.indicators
  const h = coalitionHealth(s)
  i.coalitionStability = round1(clamp(prev.coalitionStability * 0.35 + h.stability * 0.65))
  i.coalitionTension = round1(clamp(prev.coalitionTension * 0.35 + h.tension * 0.65))
  const approvalNow = weightedApproval(s)
  const dApp = approvalNow - approvalBefore
  i.publicSupport = round1(clamp(prev.publicSupport + dApp))
  if (Math.abs(dApp) > 0.3) addReason(bag, 'publicSupport', `שינוי משוקלל בתמיכת קבוצות האוכלוסייה (${dApp > 0 ? '+' : ''}${round1(dApp)})`)
  const perf = 0.25 * i.economyCondition + 0.2 * i.securityCondition + 0.1 * i.healthcare + 0.1 * i.education + 0.08 * i.infrastructure + 0.1 * i.socialCohesion + 0.1 * i.publicTrust + 0.07 * i.intlRelations
  i.governmentPerformance = round1(clamp(prev.governmentPerformance * 0.5 + perf * 0.5))
  if (Math.abs(i.governmentPerformance - prev.governmentPerformance) > 0.4) addReason(bag, 'governmentPerformance', 'שקלול מחדש של מצב הכלכלה, הביטחון והשירותים')
  if (Math.abs(i.coalitionTension - prev.coalitionTension) > 0.4) addReason(bag, 'coalitionTension', 'תגובות השותפים, פערי הסכמים והמרווח הפרלמנטרי')
  if (Math.abs(i.coalitionStability - prev.coalitionStability) > 0.4) addReason(bag, 'coalitionStability', 'מצב רוח השותפים והמרווח הפרלמנטרי')
}

export function leaveProb(p: Party): number {
  const pollGain = p.popularity > (p.seats / 120) * 100 ? 0.08 : 0
  return clamp(0.25 + (p.ambition - 50) / 200 + (p.status === 'rebellion' ? 0.3 : 0) + pollGain + (1 - p.unity / 100) * 0.1, 0.1, 0.9)
}
/** Likelihood (0..1) the party's MPs rebel in a vote – driven by disloyalty and weak unity. */
export function rebellionProb(p: Party): number {
  return clamp((60 - p.loyalty) / 100 + (1 - p.unity / 100) * 0.5 + (p.status === 'rebellion' ? 0.3 : p.status === 'threatening' ? 0.15 : 0), 0, 0.95)
}

/**
 * Departures: only a party that was already threatening/rebelling can leave, and only with a
 * reasoned cause (ambition, poll gain, humiliation). Returns explanations.
 */
export function checkDepartures(s: GameState, rng: Rng, prevStatus: Record<string, Party['status']>): string[] {
  const out: string[] = []
  for (const p of [...coalitionParties(s)]) {
    if (s.government.coalitionPartyIds.length <= 1) break
    if (s.government.primeMinisterId && s.politicians.find(x => x.id === s.government.primeMinisterId)?.partyId === p.id) continue
    const wasBad = prevStatus[p.id] === 'threatening' || prevStatus[p.id] === 'rebellion'
    const bad = p.status === 'threatening' || p.status === 'rebellion'
    if (!(wasBad && bad)) continue
    const co = coalitionParties(s).reduce((t, x) => t + x.seats, 0)
    // a departure that would topple a majority into a minority is much less likely (AI partners prefer to stay at 61+)
    const prob = leaveProb(p) * (co >= 61 && co - p.seats < 61 ? P1.coalitionRepair.departureDamp : 1)
    if (rng.chance(prob)) {
      const cause = p.satisfaction < p.loyalty ? 'אי-יישום הסכמים ודרישות שלא נענו' : 'פער עמדות מהותי מול ראש הממשלה'
      leaveCoalition(s, p.id, `${p.shortName} עזבה את הקואליציה בעקבות ${cause}.`)
      out.push(`${p.shortName} עזבה את הקואליציה – ${cause} (${p.seats} מנדטים).`)
      out.push(...repairCoalition(s))
    }
  }
  return out
}

export function leaveCoalition(s: GameState, partyId: string, text: string) {
  const p = s.parties.find(x => x.id === partyId); if (!p) return
  s.government.coalitionPartyIds = s.government.coalitionPartyIds.filter(x => x !== partyId)
  stripPartyPosts(s, partyId)
  p.status = 'left'; pushLog(p, s.currentDate, text)
  s.timeline.push({ id: `tl-${s.timeline.length + 1}-${partyId}`, date: s.currentDate, kind: 'coalition', text })
  s.news.unshift({ id: `news-${s.news.length + 1}-${partyId}`, date: s.currentDate, headline: `${p.shortName} פורשת מהממשלה`, summary: text, category: 'politics', severity: 'high', partyIds: [partyId], outlet: 'כל המדיה (בדיוני)' })
}

export { avg }
