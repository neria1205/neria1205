import type { BillTopic, GameState } from '../types'
import { bioMod, BIO } from './biographyTraits'
import { fieldBoostOf } from './allies'
import { GameError } from '../types'
import cfgRaw from '../../config/field.json'
import { REG } from './regions'
import { applyFx, FX_HE as STAT_HE, type Fx } from './delayed'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** "שטח ופעילות ציבורית": field activity outside the Knesset. All numbers in config/field.json; every act costs 1 monthly action. */
type Fxn = Record<string, number>
export const FLD = cfgRaw as unknown as {
  regionCap: number
  acts: {
    demo: { fx: Fxn; risk: Risk }; ngo: { fx: Fxn }; houseMeeting: { fx: Fxn; funds: number; regionGain: number }
    petition: { funds: number; months: number; target: number; perMonthBase: number; perRecognition: number; perNetwork: number; bonus: number; bonusMonths: number; successFx: Fxn; failFx: Fxn; startFx: Fxn }
    solidarity: { calm: Fxn; crisis: Fxn }; court: { fx: Fxn; coalition: { closeness: number; trust: number } }
    fundraiser: { fx: Fxn; funds: number; risk: Risk }; conference: { fx: Fxn; statesman: number; statesmanRep: number }
    digital: { fx: Fxn; funds: number }; crowdfund: { fx: Fxn; funds: number }; policyForum: { fx: Fxn; funds: number; statesman: number }
    movementLink: { fx: Fxn; risk: { chance: number; closeness: number } }; students: { fx: Fxn; groups: Record<string, number> }; volunteers: { fx: Fxn; campPower: number }
    movement: { fx: Fxn; funds: number; momentumStart: number; momentumPerMonth: number; momentumPerRecognition: number; momentumCap: number; joinInfluence: number; joinList: number }
  }
  topics: { id: string; he: string; bill: BillTopic }[]; conferenceKinds: { id: string; he: string }[]
}
interface Risk { chance: number; integrity: number; recognition: number }
export type FieldId = 'demo' | 'ngo' | 'houseMeeting' | 'petition' | 'solidarity' | 'court' | 'fundraiser' | 'conference' | 'movement' | 'digital' | 'crowdfund' | 'policyForum' | 'movementLink' | 'students' | 'volunteers'
export const FIELD_IDS: FieldId[] = ['demo', 'ngo', 'houseMeeting', 'petition', 'solidarity', 'court', 'fundraiser', 'conference', 'movement', 'digital', 'crowdfund', 'policyForum', 'movementLink', 'students', 'volunteers']
export interface FieldState {
  petition?: { topic: string; start: number; due: number; signatures: number; target: number }
  boosts?: Partial<Record<BillTopic, { value: number; until: number }>>
  movement?: { start: number; momentum: number }
  statesman?: number; uses?: Record<string, number>
}
const st = (s: GameState): FieldState => (s.career61!.field ??= {})
export const isMkNow = (s: GameState) => !!s.career && s.members.some(m => m.id === s.career!.personId && m.status === 'active')

/** the headline crisis of the month (an open event), if any */
export function activeCrisis(s: GameState): string | null { const e = s.events.find(x => x.status === 'ongoing' || x.status === 'pending'); return e ? e.title : null }
/** why a field move is unavailable right now ('' = available) */
export function fieldBlocked(s: GameState, id: FieldId): string {
  const k = s.career61; const c = s.career; if (!k || !c) return 'אין קריירה פעילה'
  const f = st(s); const A = FLD.acts
  const need = (n: number) => (k.funds < n ? `חסרים ${n - k.funds} כסף` : '')
  if (id === 'houseMeeting') return need(-A.houseMeeting.funds)
  if (id === 'digital') return need(-A.digital.funds)
  if (id === 'policyForum') return need(-A.policyForum.funds)
  if ((id === 'movementLink' || id === 'students' || id === 'volunteers') && !isMkNow(s)) return 'זמין רק לח"כ מכהן'
  if (id === 'petition') return f.petition ? 'כבר יש עצומה פעילה' : need(-A.petition.funds)
  if (id === 'movement') return isMkNow(s) ? 'זמין רק מחוץ לכנסת' : c.partyId ? 'כבר משויכים למפלגה' : f.movement ? 'התנועה כבר קמה' : need(-A.movement.funds)
  return ''
}
export function petitionPace(s: GameState): number { const c = s.career!; return Math.round(FLD.acts.petition.perMonthBase + c.recognition * FLD.acts.petition.perRecognition + c.network * FLD.acts.petition.perNetwork) }

export function fieldAct(s: GameState, id: string, p: { region?: string; topic?: string } = {}) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (!FIELD_IDS.includes(id as FieldId)) throw new GameError('פעולה לא מוכרת.', 'BAD_ACT')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS')
  const why = fieldBlocked(s, id as FieldId); if (why) throw new GameError(why + '.', 'BLOCKED')
  const f = st(s); const A = FLD.acts; const rng = new Rng(s); const fid = id as FieldId
  const before = { ...c } as Record<string, unknown>; const fundsBefore = k.funds // Phase 87: biography bonuses scale the positive gains of this action
  const say = (fx: Fx) => Object.entries(fx).filter(([, v]) => v).map(([key, v]) => `${STAT_HE[key] ?? key} ${v > 0 ? '+' : '−'}${Math.abs(v)}`).join(', ')
  const risky = (r: Risk, what: string) => { if (rng.chance(r.chance)) { applyFx(s, { integrity: r.integrity, recognition: r.recognition }); logEvent(s, 'player', 'career', `${what}: ביקורת תקשורתית פגעה ביושרה`) } }
  const fundsFx = (n: number) => { if (n) k.funds = Math.max(0, k.funds + n) }
  if (fid === 'demo') { applyFx(s, A.demo.fx); risky(A.demo.risk, 'הפגנה'); logEvent(s, 'player', 'career', `הפגנה ומחאה ציבורית: ${say(A.demo.fx)}`) }
  else if (fid === 'ngo') { applyFx(s, A.ngo.fx); logEvent(s, 'player', 'career', `פעילות בעמותה: ${say(A.ngo.fx)}`) }
  else if (fid === 'houseMeeting') {
    const r = REG.regions.find(x => x.id === p.region); if (!r) throw new GameError('בחרו אזור.', 'NO_TARGET')
    applyFx(s, A.houseMeeting.fx); fundsFx(A.houseMeeting.funds)
    const rb = (k.regionBonus ??= {}); const gain = round1(A.houseMeeting.regionGain * rng.range(0.85, 1.15)); rb[r.id] = round1(Math.min(FLD.regionCap, (rb[r.id] ?? 0) + gain))
    logEvent(s, 'player', 'career', `חוג בית ב${r.name}: תמיכה אזורית +${gain}, ${say(A.houseMeeting.fx)}`)
  } else if (fid === 'petition') {
    const t = FLD.topics.find(x => x.id === p.topic); if (!t) throw new GameError('בחרו נושא לעצומה.', 'NO_TARGET')
    fundsFx(A.petition.funds); applyFx(s, A.petition.startFx)
    f.petition = { topic: t.id, start: k.month, due: k.month + A.petition.months, signatures: 0, target: A.petition.target }
    logEvent(s, 'player', 'career', `הושקה עצומה ציבורית בנושא ${t.he}`)
  } else if (fid === 'solidarity') {
    const ev = activeCrisis(s); const fx = ev ? A.solidarity.crisis : A.solidarity.calm; applyFx(s, fx)
    logEvent(s, 'player', 'career', ev ? `ביקור הזדהות באזור משבר (${ev}): ${say(fx)}` : `ביקור הזדהות: ${say(fx)}`)
  } else if (fid === 'court') {
    applyFx(s, A.court.fx)
    const gov = s.government; const inCo = !!c.partyId && gov.coalitionPartyIds.includes(c.partyId)
    if (inCo) { applyFx(s, { closeness: A.court.coalition.closeness }); for (const m of s.members) if (m.status === 'active' && m.id !== c.personId && m.currentPartyId && gov.coalitionPartyIds.includes(m.currentPartyId)) k.trust[m.id] = clamp((k.trust[m.id] ?? 50) + A.court.coalition.trust) }
    logEvent(s, 'player', 'career', `עתירה לבג"ץ / פנייה למבקר המדינה: ${say(A.court.fx)}${inCo ? ' · פגיעה ביחסים עם שותפי הקואליציה' : ''}`)
  } else if (fid === 'fundraiser') { applyFx(s, A.fundraiser.fx); fundsFx(A.fundraiser.funds); risky(A.fundraiser.risk, 'ערב התרמה'); logEvent(s, 'player', 'career', `ערב התרמה: כסף +${A.fundraiser.funds}`) }
  else if (fid === 'conference') {
    applyFx(s, A.conference.fx); f.statesman = round1((f.statesman ?? 0) + A.conference.statesman)
    logEvent(s, 'player', 'career', `ועידה מקצועית (${FLD.conferenceKinds.find(x => x.id === p.topic)?.he ?? 'כללית'}): ${say(A.conference.fx)}`)
  } else if (fid === 'digital') { applyFx(s, A.digital.fx); fundsFx(A.digital.funds); logEvent(s, 'player', 'career', `קמפיין דיגיטל ושלטי חוצות: ${say(A.digital.fx)}`) }
  else if (fid === 'crowdfund') { applyFx(s, A.crowdfund.fx); fundsFx(A.crowdfund.funds); logEvent(s, 'player', 'career', `מימון המונים ציבורי: כסף +${A.crowdfund.funds}`) }
  else if (fid === 'policyForum') { applyFx(s, A.policyForum.fx); fundsFx(A.policyForum.funds); f.statesman = round1((f.statesman ?? 0) + A.policyForum.statesman); logEvent(s, 'player', 'career', `פורום מדיניות: ${say(A.policyForum.fx)}`) }
  else if (fid === 'movementLink') { applyFx(s, A.movementLink.fx); const gotRisk = rng.chance(A.movementLink.risk.chance); if (gotRisk) applyFx(s, { closeness: A.movementLink.risk.closeness }); logEvent(s, 'player', 'career', `חיבור לתנועת שטח: ${say(A.movementLink.fx)}${gotRisk ? ' · מתיחות בסיעה' : ''}`) }
  else if (fid === 'students') { applyFx(s, A.students.fx); const gb = (k.groupBonus ??= {}); for (const [gid, v] of Object.entries(A.students.groups)) gb[gid] = round1(Math.min(FLD.regionCap, (gb[gid] ?? 0) + v)); logEvent(s, 'player', 'career', 'שיתוף פעולה עם אגודת סטודנטים') }
  else if (fid === 'volunteers') { applyFx(s, A.volunteers.fx); k.camp ??= { power: 0, rallies: 0, ultimatums: 0 }; k.camp.power = round1(k.camp.power + A.volunteers.campPower); logEvent(s, 'player', 'career', 'גויסו מתנדבים למטה האישי') }
  else if (fid === 'movement') {
    applyFx(s, A.movement.fx); fundsFx(A.movement.funds); f.movement = { start: k.month, momentum: A.movement.momentumStart }
    logEvent(s, 'player', 'career', 'הוקמה תנועה אזרחית')
  }
  { const fb = bioMod(s, 'fieldActionBonus') * BIO.field.effectScale + fieldBoostOf(s)
    if (fb) for (const key of ['recognition', 'network', 'influence', 'localStanding', 'closeness', 'activity', 'reputation'] as const) { const d = (c[key] as number) - (before[key] as number); if (d > 0) c[key] = round1(clamp(c[key] + d * fb)) }
    const fr = fid === 'fundraiser' || fid === 'crowdfund' ? bioMod(s, 'fundraisingBonus') : 0; if (fr && k.funds > fundsBefore) k.funds = Math.round(k.funds + (k.funds - fundsBefore) * fr) }
  ;(f.uses ??= {})[fid] = k.month; k.actionsLeft -= 1
}

/** month turn (after month += 1): petition signatures, movement momentum, expiry of bill boosts. Returns report lines. */
export function fieldMonth(s: GameState): string[] {
  const k = s.career61; const c = s.career; const f = k?.field; if (!k || !c || !f) return []
  const lines: string[] = []; const A = FLD.acts
  if (f.petition) {
    f.petition.signatures += petitionPace(s)
    if (k.month >= f.petition.due) {
      const t = FLD.topics.find(x => x.id === f.petition!.topic); const ok = f.petition.signatures >= f.petition.target
      if (ok && t) {
        applyFx(s, A.petition.successFx); (f.boosts ??= {})[t.bill] = { value: A.petition.bonus, until: k.month + A.petition.bonusMonths }
        const headline = `עצומה בנושא ${t.he} חצתה את היעד: ${f.petition.signatures} חתימות`
        s.news.unshift({ id: `news-pet-${k.month}`, date: s.currentDate, headline, summary: `${c.name} הובילה/ה את העצומה. תמיכה ציבורית בהצעת חוק בנושא תתקבל בקלות רבה יותר.`, category: 'society', severity: 'low', partyIds: [], outlet: 'חדשות' })
        lines.push(`${headline}. בונוס תמיכה בהצעת חוק עתידית`); logEvent(s, 'player', 'career', headline)
      } else { applyFx(s, A.petition.failFx); lines.push(`העצומה בנושא ${t?.he ?? ''} הסתיימה בלי להגיע ליעד (${f.petition.signatures}/${f.petition.target})`) }
      delete f.petition
    }
  }
  if (f.movement) f.movement.momentum = round1(Math.min(A.movement.momentumCap, f.movement.momentum + A.movement.momentumPerMonth + c.recognition * A.movement.momentumPerRecognition))
  if (f.boosts) for (const key of Object.keys(f.boosts) as BillTopic[]) if ((f.boosts[key]?.until ?? 0) < k.month) delete f.boosts[key]
  return lines
}
/** the extra lean a player's bill gets on its topic (from a successful petition) */
export const billBoost = (s: GameState, topic: BillTopic): number => { const b = s.career61?.field?.boosts?.[topic]; return b && b.until >= s.career61!.month ? b.value : 0 }
/** joining a party after building a movement: a bonus to influence and the list position */
export function movementJoinBonus(s: GameState): string {
  const k = s.career61; const c = s.career; const m = k?.field?.movement; if (!k || !c || !m) return ''
  const inf = round1(m.momentum * FLD.acts.movement.joinInfluence); applyFx(s, { influence: inf })
  k.camp ??= { power: 0, rallies: 0, ultimatums: 0 }; k.camp.listProgress = round1((k.camp.listProgress ?? 0) + m.momentum * FLD.acts.movement.joinList)
  delete k.field!.movement
  return `התנועה האזרחית הביאה איתה בונוס: השפעה +${inf}, שיבוץ ברשימה`
}
/** conference panels build a statesman image: extra reputation counted only for the ministerial-appointment gate */
export const statesmanBonus = (s: GameState): number => round1((s.career61?.field?.statesman ?? 0) * FLD.acts.conference.statesmanRep)
