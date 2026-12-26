import { recordPublicMoment } from './publicRecord'
import { pairingPartner, R1 } from './realism1'
import type { Bill, BillTopic, Committee, EnactedLaw, GameState, KnessetMember } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/law61.json'
import { alignment } from './politics'
import { partyMembers } from './members'
import { conflictOf } from './judicial'
import { nationOf } from './nation'
import { logEvent } from './log'
import { markTask } from './tasks61'
import { clamp, round1, uid } from '../utils/misc'
import { addRipe } from './committee61'

/** Phase 75: authentic 3-stage pipeline extras: committee routing by subject, the law book with real rule effects, aide briefings,
 *  co-sponsorship, pairing, roll-call, committee tools, High Court petitions. All numbers in config/law61.json (game assumptions). */
export const L = cfgRaw as unknown as {
  committeeRules: { name: string; topic: BillTopic; words: string[] }[]
  rules: { thresholdMin: number; thresholdMax: number; thresholdDown: number; thresholdUp: number; termLimitDefault: number; patterns: Record<'threshold' | 'blockIndicted' | 'termLimit' | 'override' | 'reviewUp' | 'reviewDown', string[]>; overrideBasicLaw: string; reviewStrikeUp: number; reviewStrikeDown: number; lawEffects: Record<string, { key: string; delta: number }[]> }
  committeeAct: { support: { ripe: number; chance: number; aideBonus: number }; delay: { chance: number; delayTurns: number }; reserve: { effectFactor: number; costFactor: number; stanceFactor: number; aideEffectFactor: number; aideCostFactor: number }; flood: { delayTurns: number; chance: number; repHit: number }; persuadeAideBonus: number }
  aide: { roles: string[]; hiddenCostMin: number; hiddenCostMax: number; riskLow: number; riskHigh: number; reserveRisk: number; alignSupport: number; loopholes: string[]; ripeBonus: number }
  cosponsor: { minTrust: number; leanBonus: number; ripeBonus: number; cost: number }
  pairing: { minTrust: number }
  rollcall: { pressure: number; recognition: number; cost: number }
  petition: { minConflict: number; probBoost: number; joinCost: number }
}
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0 }
const textOf = (b: Pick<Bill, 'title' | 'content'>) => `${b.title} ${b.content ?? ''}`
const has = (t: string, ws: string[]) => ws.some(w => t.includes(w))

/* ───────── committee routing ───────── */
/** The committee a bill goes to: keyword rules first (subject), then the topic's standing committee. Missing committees are created lazily (older saves). */
export function committeeForBill(s: GameState, b: Pick<Bill, 'title' | 'content' | 'topic'>): Committee | undefined {
  const t = textOf(b)
  const rule = L.committeeRules.find(r => r.topic === b.topic && has(t, r.words)) ?? L.committeeRules.find(r => has(t, r.words))
  if (rule) {
    let c = s.committees.find(x => x.name === rule.name)
    if (!c) { c = { id: uid('cm'), name: rule.name, topic: rule.topic, chairId: null, memberIds: [] }; fillCommittee(s, c); s.committees.push(c) }
    return c
  }
  return s.committees.find(c => c.topic === b.topic && c.special) ?? s.committees.find(c => c.topic === b.topic) ?? s.committees.find(c => c.topic === null)
}
function fillCommittee(s: GameState, c: Committee) {
  const total = s.parties.reduce((t, p) => t + p.seats, 0) || 1; const co = s.government.coalitionPartyIds
  for (const p of s.parties.filter(x => x.seats > 0)) c.memberIds.push(...partyMembers(s, p.id).slice(0, Math.max(0, Math.round((p.seats / total) * 11))).map(m => m.id))
  const chairParty = s.parties.filter(p => co.includes(p.id) && p.seats > 0).sort((a, b) => b.seats - a.seats)[0]
  const posts = new Set([s.government.primeMinisterId, ...s.government.ministries.map(m => m.ministerId)])
  const chair = chairParty ? partyMembers(s, chairParty.id).filter(m => !posts.has(m.id)).sort((a, b) => b.politicalInfluence - a.politicalInfluence)[0] : undefined
  if (chair) { c.chairId = chair.id; if (!c.memberIds.includes(chair.id)) c.memberIds.push(chair.id) }
}
/** Committee a bill goes to / sits in, WITHOUT creating anything (for badges). */
export function committeeInfo(s: GameState, b: Pick<Bill, 'title' | 'content' | 'topic' | 'committeeId'>): { name: string; member: boolean } | null {
  const me = s.career?.personId
  let c = b.committeeId ? s.committees.find(x => x.id === b.committeeId) : undefined
  if (!c) { const t = textOf(b); const rule = L.committeeRules.find(r => r.topic === b.topic && has(t, r.words)) ?? L.committeeRules.find(r => has(t, r.words)); c = rule ? s.committees.find(x => x.name === rule.name) : (s.committees.find(x => x.topic === b.topic) ?? undefined)
    if (!c && rule) return { name: rule.name, member: false } }
  return c ? { name: c.name, member: !!(me && c.memberIds.includes(me)) } : null
}
export const playerOnCommittee = (s: GameState, b: Bill) => { const me = s.career?.personId; const c = s.committees.find(x => x.id === b.committeeId); return !!(me && c?.memberIds.includes(me)) }

/* ───────── rule laws ───────── */
export type RuleKey = 'threshold' | 'blockIndicted' | 'termLimit' | 'override' | 'reviewUp' | 'reviewDown'
export function ruleOf(b: Pick<Bill, 'title' | 'content'>): RuleKey | null {
  const t = textOf(b)
  for (const k of ['reviewDown', 'reviewUp', 'override', 'termLimit', 'blockIndicted', 'threshold'] as RuleKey[]) if (has(t, L.rules.patterns[k])) return k
  return null
}
export const RULE_LABEL: Record<RuleKey, string> = { threshold: 'אחוז החסימה', blockIndicted: 'מניעת כהונת נאשם כרה"מ', termLimit: 'הגבלת כהונת רה"מ', override: 'פסקת התגברות', reviewUp: 'ביקורת שיפוטית מורחבת', reviewDown: 'ביקורת שיפוטית מצומצמת' }
function numIn(t: string, re: RegExp): number | null { const m = t.match(re); return m ? parseFloat(m[1]) : null }

/** Called when a bill passes its 2nd & 3rd reading: records it in the law book and genuinely changes world rules. */
export function enactLaw(s: GameState, b: Bill) {
  const book = (s.enactedLaws ??= []); if (book.some(x => x.billId === b.id)) return
  if (s.career && b.sponsorId === s.career.personId) recordPublicMoment(s, { kind: 'achievement', category: 'flagship_bill', title: `חוקק: ${b.title}`, quote: `הצעת החוק של ${s.career.name} עברה בקריאה שלישית`, weight: 2 })
  const key = ruleOf(b); const t = textOf(b); const r = (s.settings.rules ??= {})
  const law: EnactedLaw = { billId: b.id, title: b.title.replace('הצעת חוק', 'חוק'), date: s.currentDate, topic: b.topic, effects: b.effects.map(e => ({ label: e.reason, delta: e.delta })) }
  if (b.cost > 0) law.effects.push({ label: 'עלות תקציבית (% תוצר)', delta: b.cost })
  if (key) {
    law.ruleKey = key
    if (key === 'threshold') {
      const explicit = numIn(t, /(\d+(?:\.\d+)?)\s*%/); const down = has(t, ['הורדת', 'הפחתת', 'להוריד'])
      const next = clamp(round1(explicit ?? (s.settings.threshold + (down ? -L.rules.thresholdDown : L.rules.thresholdUp))), L.rules.thresholdMin, L.rules.thresholdMax)
      law.prev = s.settings.threshold; s.settings.threshold = next; law.ruleText = `אחוז החסימה ${law.prev}% → ${next}%`
    } else if (key === 'blockIndicted') { law.prev = !!r.blockIndictedPM; r.blockIndictedPM = true; law.ruleText = 'נאשם לא יכול להרכיב ממשלה או לכהן כראש ממשלה' }
    else if (key === 'termLimit') { law.prev = r.pmTermLimitYears ?? 0; const y = numIn(t, /(\d+)\s*שנ/) ?? L.rules.termLimitDefault; r.pmTermLimitYears = y; law.ruleText = `כהונת ראש הממשלה מוגבלת ל-${y} שנים` }
    else if (key === 'override') { law.prev = r.basicLaws ? [...r.basicLaws] : []; r.overrideClause = true; r.basicLaws = [...(r.basicLaws ?? []), L.rules.overrideBasicLaw]; law.ruleText = 'הכנסת יכולה להתגבר על פסילת בג"ץ (מקטין את סיכוי הביטול)' }
    else if (key === 'reviewUp') { law.prev = r.judicialReview ?? true; r.judicialReview = true; law.ruleText = 'ביקורת שיפוטית מורחבת (מגדילה את סיכוי הביטול)' }
    else { law.prev = r.judicialReview ?? true; r.judicialReview = false; law.ruleText = 'ביקורת שיפוטית מצומצמת (מקטינה את סיכוי הביטול)' }
    for (const e of L.rules.lawEffects[key] ?? []) { law.effects.push({ label: RULE_LABEL[key], delta: e.delta }); applyIndicator(s, e.key, e.delta) }
    logEvent(s, 'system', 'bill', `שינוי כללים בעולם: ${law.ruleText}`)
  }
  book.push(law)
}
function applyIndicator(s: GameState, key: string, delta: number) {
  const ind = s.indicators as unknown as Record<string, number>
  if (key in ind) ind[key] = clamp(ind[key] + delta)
}
/** The High Court struck the law down: undo its rule change. */
export function unenactLaw(s: GameState, b: Bill) {
  const law = s.enactedLaws?.find(x => x.billId === b.id); if (!law || law.struck) return
  if (law.frozen) { law.frozen = undefined; law.struck = true; return } // already reverted by the interim order
  law.struck = true; revertRule(s, law)
}
function revertRule(s: GameState, law: EnactedLaw) {
  const r = (s.settings.rules ??= {})
  switch (law.ruleKey) {
    case 'threshold': if (typeof law.prev === 'number') s.settings.threshold = law.prev; break
    case 'blockIndicted': r.blockIndictedPM = !!law.prev; break
    case 'termLimit': r.pmTermLimitYears = (law.prev as number) || undefined; break
    case 'override': r.overrideClause = false; r.basicLaws = Array.isArray(law.prev) ? law.prev : (r.basicLaws ?? []).filter(x => x !== L.rules.overrideBasicLaw); break
    case 'reviewUp': case 'reviewDown': r.judicialReview = law.prev as boolean; break
  }
}
/** Realism phase 4: an interim order suspends a rule law until the ruling; returns false when the law changes no rule */
export function freezeLaw(s: GameState, b: Bill): boolean {
  const law = s.enactedLaws?.find(x => x.billId === b.id); if (!law || !law.ruleKey || law.struck || law.frozen) return false
  law.frozen = { threshold: s.settings.threshold, rules: structuredClone(s.settings.rules ?? {}) }; revertRule(s, law); return true
}
export function thawLaw(s: GameState, b: Bill) {
  const law = s.enactedLaws?.find(x => x.billId === b.id); if (!law?.frozen) return
  s.settings.threshold = law.frozen.threshold; s.settings.rules = law.frozen.rules as typeof s.settings.rules; law.frozen = undefined
}
export const strikeFactor = (s: GameState) => (s.settings.rules?.judicialReview === true ? L.rules.reviewStrikeUp : s.settings.rules?.judicialReview === false ? L.rules.reviewStrikeDown : 1)

/* ───────── PM eligibility (enforced when forming a government) ───────── */
export function pmWeeks(s: GameState, id: string): number {
  const stored = s.pmWeeks?.[id]; if (stored !== undefined) return stored
  const p = s.politicians.find(x => x.id === id); const h = p?.history.filter(x => x.text.includes('מונה לראש ממשלה')).map(x => x.date).sort()[0]
  return h && s.government.primeMinisterId === id ? Math.max(0, Math.round((Date.parse(s.currentDate) - Date.parse(h)) / (7 * 864e5))) : 0
}
export function pmBarredReason(s: GameState, id: string | null): string | null {
  if (!id) return null; const r = s.settings.rules; const p = s.politicians.find(x => x.id === id)
  if (r?.blockIndictedPM && p?.indicted) return `${p.name} הוא נאשם, וחוק הנאשם מונע הרכבת ממשלה על ידו`
  if (r?.pmTermLimitYears && pmWeeks(s, id) / 52 >= r.pmTermLimitYears ) return `${p?.name ?? 'המועמד'} מיצה את מגבלת הכהונה (${r.pmTermLimitYears} שנים)`
  return null
}
/** Weekly: count the sitting PM's tenure (term limit) */
export function lawTick(s: GameState) {
  const pm = s.government.primeMinisterId; if (!pm) return
  const w = (s.pmWeeks ??= {}); w[pm] = (w[pm] ?? pmWeeks(s, pm)) + 1
}

/* ───────── aide briefing ───────── */
export const aideOf = (s: GameState) => nationOf(s).advisors.find(a => a.status === 'active' && L.aide.roles.includes(a.role))
export function analyzeBill(s: GameState, billId: string) {
  const b = s.bills.find(x => x.id === billId); if (!b) throw new GameError('ההצעה לא נמצאה.', 'NO_BILL')
  const a = aideOf(s); if (!a) throw new GameError('דורש שכירת יועץ פרלמנטרי או משפטי בצוות וסקרים.', 'NO_AIDE')
  const x = (b.x ??= {}); if (x.aide) return
  const h = hash(b.id + b.title); const party = s.parties.find(p => p.id === s.career?.partyId)
  const fiscal = round1(b.cost * (1 + (L.aide.hiddenCostMin + ((h % 100) / 100) * (L.aide.hiddenCostMax - L.aide.hiddenCostMin))) - b.cost + 0.05 * ((h >> 8) % 4))
  const risk = Math.round(conflictOf(s, b).score); const level = risk >= L.aide.riskHigh ? 'high' : risk >= L.aide.riskLow ? 'mid' : 'low'
  const al = party ? alignment(b.stance, party.positions) : 0
  const rec = risk >= L.aide.reserveRisk || (al > -L.aide.alignSupport && al < L.aide.alignSupport) ? 'reserve' : al >= L.aide.alignSupport ? 'for' : 'against'
  const inCo = !!party && s.government.coalitionPartyIds.includes(party.id)
  const recText = rec === 'for' ? `לתמוך: ההצעה קרובה לקו המפלגה${inCo ? ' ולקו הקואליציה' : ''}.` : rec === 'against' ? `להתנגד: ההצעה רחוקה מקו המפלגה ומבסיס הבוחרים${inCo ? ', אך היזהרו מפגיעה במשמעת הקואליציונית' : ' ובמסגרת האופוזיציה ההתנגדות משתלמת'}.` : 'להגיש הסתייגות בוועדה: סיכון משפטי או עמדה מעורבת. תיקון הניסוח ישפר את ההצעה.'
  x.aide = { byRole: a.role, fiscal: Math.max(0, fiscal), loophole: L.aide.loopholes[(h >> 4) % L.aide.loopholes.length], risk, riskLevel: level, rec, recText }
  logEvent(s, 'player', 'bill', `${a.name} בדק/ה את לשון החוק: ${b.title}`)
}

/* ───────── committee tools (member of the committee, or sponsor of the bill) ───────── */
export type CommitteeActKind = 'support' | 'delay' | 'reserve' | 'flood'
export function committeeAct(s: GameState, billId: string, act: CommitteeActKind) {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const b = s.bills.find(x => x.id === billId); if (!b || b.stage !== 'committee') throw new GameError('ההצעה לא נמצאת בוועדה.', 'NOT_IN_COMMITTEE')
  const own = b.author === 'player'
  if (!own && !playerOnCommittee(s, b)) throw new GameError('רק חברי הוועדה יכולים להתערב בהצעה של אחרים.', 'NOT_MEMBER')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (own && (act === 'delay' || act === 'flood')) throw new GameError('אין טעם לעכב את ההצעה שלכם.', 'OWN_BILL')
  const x = (b.x ??= {}); const A = L.committeeAct; const aide = !!x.aide
  x.acted ??= []; if (x.acted.includes(act) && act !== 'support') throw new GameError('כבר עשיתם זאת בהצעה הזו.', 'DONE')
  k.actionsLeft -= 1; x.acted.push(act); markTask(s, 'law')
  if (act === 'support') { x.bias = (x.bias ?? 0) + A.support.chance; if (own) addRipe(s, b, A.support.ripe + (aide ? A.support.aideBonus : 0)); logEvent(s, 'player', 'bill', `תמיכה וקידום בוועדה: ${b.title}`) }
  else if (act === 'delay') { x.bias = (x.bias ?? 0) + A.delay.chance; b.delayTurns += A.delay.delayTurns; b.history.push({ date: s.currentDate, text: 'עוכבה בוועדה בשאלות ובדיון ארוך' }); logEvent(s, 'player', 'bill', `עיכוב בוועדה: ${b.title}`) }
  else if (act === 'reserve') {
    const ef = aide ? A.reserve.aideEffectFactor : A.reserve.effectFactor; const cf = aide ? A.reserve.aideCostFactor : A.reserve.costFactor
    b.effects = b.effects.map(e => ({ ...e, delta: round1(e.delta * ef) })); b.cost = round1(b.cost * cf)
    for (const kk of Object.keys(b.stance) as (keyof typeof b.stance)[]) { const v = b.stance[kk]; if (typeof v === 'number') b.stance[kk] = Math.round(v * A.reserve.stanceFactor) }
    x.reserved = (x.reserved ?? 0) + 1; b.history.push({ date: s.currentDate, text: `התקבלה הסתייגות ממוקדת${aide ? ' (בסיוע היועץ/ת)' : ''}` }); logEvent(s, 'player', 'bill', `הסתייגות ממוקדת: ${b.title}`)
  } else {
    b.filibuster = true; b.delayTurns += A.flood.delayTurns; x.bias = (x.bias ?? 0) + A.flood.chance; x.flooded = true
    if (s.career) s.career.reputation = Math.max(0, round1(s.career.reputation - A.flood.repHit)); b.history.push({ date: s.currentDate, text: 'הוצפו הסתייגויות והדיון התארך' }); logEvent(s, 'player', 'bill', `הצפת הסתייגויות: ${b.title}`)
  }
}
/** Monthly committee tick uses the player's bias for NPC bills, then resets it. */
export const takeBias = (b: Bill) => { const v = b.x?.bias ?? 0; if (b.x) b.x.bias = 0; return v }
export const aidePersuadeBonus = (b: Bill) => (b.x?.aide ? L.committeeAct.persuadeAideBonus : 0)

/* ───────── co-sponsor, pairing, roll-call, petition ───────── */
const need = (s: GameState) => { const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS'); return k }
export function coSponsorCandidates(s: GameState): KnessetMember[] {
  const me = s.career?.partyId; const k = s.career61
  return s.members.filter(m => m.status === 'active' && m.currentPartyId !== me && (k?.trust[m.id] ?? 25) >= L.cosponsor.minTrust).sort((a, b) => (k?.trust[b.id] ?? 0) - (k?.trust[a.id] ?? 0)).slice(0, 8)
}
export function coSponsor(s: GameState, billId: string, mkId: string) {
  const k = need(s); const b = s.bills.find(x => x.id === billId && x.author === 'player'); if (!b) throw new GameError('זו לא הצעה שלכם.', 'NOT_YOURS')
  if (b.stage !== 'proposed') throw new GameError('אפשר להזמין יוזם שותף רק לפני הקריאה הראשונה.', 'TOO_LATE')
  if (b.x?.co) throw new GameError('כבר יש יוזם שותף.', 'DONE')
  const m = s.members.find(x => x.id === mkId && x.status === 'active'); if (!m || m.currentPartyId === s.career?.partyId) throw new GameError('צריך ח"כ מסיעה אחרת.', 'BAD_MK')
  if ((k.trust[m.id] ?? 25) < L.cosponsor.minTrust) throw new GameError(`${m.fullName} עוד לא סומך/ת עליכם מספיק (נדרש אמון ${L.cosponsor.minTrust}).`, 'LOW_TRUST')
  k.actionsLeft -= L.cosponsor.cost; (b.x ??= {}).co = { id: m.id, name: m.fullName, partyId: m.currentPartyId ?? '' }; markTask(s, 'law')
  b.history.push({ date: s.currentDate, text: `${m.fullName} הצטרף/ה כיוזם/ת שותף/ה` }); logEvent(s, 'player', 'bill', `חתימה משותפת של ${m.fullName} על ${b.title}`)
}
export function requestPairing(s: GameState, billId: string) {
  const k = need(s); const b = s.bills.find(x => x.id === billId); if (!b || (b.stage !== 'proposed' && b.stage !== 'final')) throw new GameError('אין הצבעה פתוחה על ההצעה.', 'NO_BILL')
  if (b.author === 'player') throw new GameError('לא עושים קיזוז על ההצעה שלכם.', 'OWN_BILL')
  if (k.pairs?.[b.id]) throw new GameError('כבר ביקשתם קיזוז בהצבעה הזו.', 'DONE')
  if (!pairingPartner(s)) throw new GameError(`אין חבר/ת כנסת מהצד השני שסומכ/ת עליכם מספיק לקיזוז (נדרש אמון ${R1.pairing.minTrust}).`, 'NO_PARTNER')
  k.actionsLeft -= 1; k.pairs = { ...(k.pairs ?? {}), [b.id]: true }; delete k.votes[b.id]; if (k.playerVotes?.[b.id]) delete k.playerVotes[b.id][b.stage]; logEvent(s, 'player', 'bill', `הסכם קיזוז בהצבעה על ${b.title}`)
}
export function requestRollCall(s: GameState, billId: string) {
  const k = need(s); const b = s.bills.find(x => x.id === billId); if (!b || (b.stage !== 'proposed' && b.stage !== 'final')) throw new GameError('אין הצבעה פתוחה על ההצעה.', 'NO_BILL')
  if (k.roll?.[b.id]) throw new GameError('כבר דרשתם הצבעה שמית.', 'DONE')
  k.actionsLeft -= L.rollcall.cost; k.roll = { ...(k.roll ?? {}), [b.id]: true }; logEvent(s, 'player', 'bill', `דרישה להצבעה שמית על ${b.title}`)
}
/** Applied inside projectVote: pairing takes the player (and one opposite-bloc MK) out of the count; roll-call pressure turns wavering rebels back to their line. */
export function applyPairAndRoll(s: GameState, billId: string, members: { memberId: string; vote: 'for' | 'against' | 'abstain'; breaksLine: boolean; reason: string }[], byParty: { partyId: string; for: number; against: number; abstain: number }[]) {
  const k = s.career61; const me = s.career?.personId; if (!k || !me) return
  const mv = members.find(x => x.memberId === me)
  const move = (m: { memberId: string; vote: 'for' | 'against' | 'abstain' }, to: 'for' | 'against' | 'abstain') => {
    const pid = s.members.find(y => y.id === m.memberId)?.currentPartyId; const bp = byParty.find(x => x.partyId === pid); if (bp) { bp[m.vote] -= 1; bp[to] += 1 } ; m.vote = to
  }
  if (k.roll?.[billId]) {
    let n = 0
    for (const m of members) { if (n >= L.rollcall.pressure) break; if (m.memberId === me || !m.breaksLine || m.vote === 'abstain' || !/מורד|קיפוח/.test(m.reason)) continue
      const pid = s.members.find(y => y.id === m.memberId)?.currentPartyId; const bp = byParty.find(x => x.partyId === pid); if (!bp) continue
      move(m, m.vote === 'for' ? 'against' : 'for'); m.breaksLine = false; m.reason = 'לחץ ציבורי בהצבעה שמית'; n++ }
  }
  if (mv && k.pairs?.[billId]) {
    const opp = members.find(x => x.memberId !== me && x.vote !== 'abstain' && x.vote !== mv.vote && s.members.find(y => y.id === x.memberId)?.currentPartyId !== s.career?.partyId)
    if (mv.vote !== 'abstain') move(mv, 'abstain'); mv.breaksLine = false; mv.reason = 'קיזוז מוסכם'
    if (opp) { move(opp, 'abstain'); opp.reason = 'קיזוז מוסכם'; opp.breaksLine = false }
  }
}
export function clearBillRequests(s: GameState, billId: string) { const k = s.career61; if (k?.pairs) delete k.pairs[billId]; if (k?.roll) delete k.roll[billId] }

export function petitionable(s: GameState, b: Bill): boolean {
  if (b.stage !== 'passed' || b.x?.petition || !s.career61) return false
  const mine = s.career61.voteLog.find(v => v.billId === b.id)?.vote ?? b.votes[b.votes.length - 1]?.mine
  if (mine !== 'against') return false
  return !!ruleOf(b) || conflictOf(s, b).score >= L.petition.minConflict
}
export function filePetition(s: GameState, billId: string) {
  const k = need(s); const b = s.bills.find(x => x.id === billId); if (!b || !petitionable(s, b)) throw new GameError('אי אפשר לעתור נגד החוק הזה (הצבעתם נגד, והחוק צריך להיות שנוי במחלוקת חוקתית).', 'NOT_PETITIONABLE')
  k.actionsLeft -= L.petition.joinCost; markTask(s, 'law'); const x = (b.x ??= {})
  if (b.review?.status === 'pending') { b.review.probability = Math.min(95, round1(b.review.probability + L.petition.probBoost)); x.petition = 'joined'; logEvent(s, 'player', 'judicial', `הצטרפתם לעתירה נגד ${b.title}`); return }
  if (b.review) throw new GameError('העתירה כבר נדונה.', 'DONE')
  const c = conflictOf(s, b); const J = (cfgJ(s))
  const ruling = new Date(s.currentDate + 'T00:00:00Z'); ruling.setUTCDate(ruling.getUTCDate() + J.rulingWeeks * 7)
  const base = clamp((c.score - J.strikeFloor) / J.strikeSpan, J.strikeMin, J.strikeMax) * (s.settings.rules?.overrideClause ? J.overrideDamp : 1) * strikeFactor(s)
  b.review = { status: 'pending', filedOn: s.currentDate, rulingOn: ruling.toISOString().slice(0, 10), probability: Math.min(95, round1(base * 100 + L.petition.probBoost)), factors: [...c.factors, { label: 'עתירה של חבר/ת כנסת (בונוס)', value: L.petition.probBoost }], petitioner: s.career?.name ?? 'חבר/ת כנסת' }
  x.petition = 'filed'; b.history.push({ date: s.currentDate, text: `${s.career?.name ?? 'ח"כ'} הגיש/ה עתירה לבג"ץ` })
  logEvent(s, 'player', 'judicial', `עתירה לבג"ץ נגד ${b.title}`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${s.career?.name ?? 'ח"כ'} עתר/ה לבג"ץ נגד ${b.title.replace('הצעת חוק', 'חוק')}`, summary: `הסיכוי להפלה לפי הערכת המשחק: ${b.review.probability}%.`, category: 'politics', severity: 'moderate', partyIds: [], outlet: 'חדשות המשפט (בדיוני)' })
}
import cfg61 from '../../config/career61.json'
const cfgJ = (_s: GameState) => (cfg61 as unknown as { judicial: { rulingWeeks: number; strikeFloor: number; strikeSpan: number; strikeMin: number; strikeMax: number; overrideDamp: number } }).judicial

/** Roll-call bookkeeping after a real vote (headline + recognition). */
export function afterRollCall(s: GameState, b: Bill, passed: boolean) {
  const k = s.career61; if (!k?.roll?.[b.id] || !s.career) return
  s.career.recognition = Math.min(100, round1(s.career.recognition + L.rollcall.recognition))
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `הצבעה שמית במליאה: ${b.title.replace('הצעת חוק', 'חוק')} ${passed ? 'אושר' : 'נדחה'}`, summary: `${s.career.name} דרש/ה הצבעה שמית. כל ח"כ הצביע בקול.`, category: 'politics', severity: 'moderate', partyIds: [], outlet: 'הכנסת (בדיוני)' })
}
export const coLean = () => L.cosponsor.leanBonus
export const coRipe = () => L.cosponsor.ripeBonus
