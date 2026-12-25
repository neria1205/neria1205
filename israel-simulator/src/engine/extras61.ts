import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/extras61.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid, addMonths } from '../utils/misc'
import { publicTrust } from './progress61'
import { getPlayerCabinetRole } from './cabinet24'
import { inCoalition } from './coalition'
import { addScar } from './scars61'
import { sessionOf, specialSessionOpen, type Session } from './calendar61'
export { sessionOf, specialSessionOpen, type Session }
import { nemesisView } from './nemesis'
import { addPledge } from './pledges'
import { arcsMonth, challengeMonth } from './arcs61'

export const X = cfgRaw as unknown as {
  fpost: Record<'unify' | 'firm' | 'state', { unity: number; influence: number; leak: number; leakRep: number }>
  aspire: { bonusInfluence: number; bonusReputation: number; list: { id: string; label: string; hint: string }[] }
  attendance: { noPlenumUnity: number; noFieldLocal: number; noCommitteeInfluence: number }
  debate: { weeksLeft: number; honestRep: number; honestPop: number; deflectPop: number; deflectPenaltyPerScar: number }
  recess: { months: number[]; specialInfluence: number }
  redLine: { satisfactionHit: number }
  nemesis: { counterBillChance: number; repHit: number }
}
const xs = (s: GameState) => { const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); return (k.x ??= {}) }
const need = (s: GameState) => { const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED'); return { k, c } }

/* ── #25 faction WhatsApp post ── */
export type Tone = 'unify' | 'firm' | 'state'
export const TONE_LABEL: Record<Tone, string> = { unify: 'מאחד', firm: 'תקיף', state: 'ממלכתי' }
export function factionPost(s: GameState, tone: Tone) {
  const { k, c } = need(s); const x = xs(s); const F = X.fpost[tone]; if (!F) throw new GameError('טון לא מוכר.', 'BAD_TONE')
  const p = s.parties.find(y => y.id === c.partyId); if (!p) throw new GameError('אינכם חברים בסיעה.', 'NO_PARTY')
  if (x.fpostMonth === k.month) throw new GameError('כבר פרסמתם בקבוצת הסיעה החודש.', 'ALREADY')
  x.fpostMonth = k.month; p.unity = clamp(p.unity + F.unity); c.influence = round1(clamp(c.influence + F.influence))
  const leaked = new Rng(s).chance(F.leak)
  logEvent(s, 'player', 'faction', `הודעה בקבוצת הסיעה בטון ${TONE_LABEL[tone]}`)
  if (leaked) { c.reputation = round1(clamp(c.reputation + F.leakRep)); s.news.unshift({ id: uid('news'), date: s.currentDate, headline: 'צילום מסך מקבוצת הסיעה הודלף לעיתונות', summary: `ההודעה בטון ${TONE_LABEL[tone]} הגיעה לכתבים`, category: 'politics', severity: 'low', partyIds: [p.id], outlet: 'הדיווח היומי' } as never); logEvent(s, 'system', 'leak', 'צילום מסך מקבוצת הסיעה הודלף') }
  return leaked
}

/* ── #10 annual aspiration ── */
export const yearOf = (s: GameState) => Math.floor((s.career61?.month ?? 0) / 12)
export function aspirationOf(s: GameState) { const a = s.career61?.x?.aspire; return a ? { ...a, def: X.aspire.list.find(l => l.id === a.id) } : undefined }
export function chooseAspiration(s: GameState, id: string) {
  const { k } = need(s); const x = xs(s); const def = X.aspire.list.find(l => l.id === id); if (!def) throw new GameError('יעד לא מוכר.', 'BAD_GOAL')
  if (x.aspire && x.aspire.year === yearOf(s) && x.aspire.id !== id && !x.aspire.done) throw new GameError('כבר בחרתם יעד לשנה זו.', 'ALREADY')
  x.aspire = { id, year: yearOf(s) }; logEvent(s, 'player', 'goal', `יעד שנתי: ${def.label}`); void k
}
const passedByMe = (s: GameState) => s.bills.filter(b => b.stage === 'passed' && b.sponsorId === s.career?.personId).length
export function aspirationMet(s: GameState, id: string): boolean {
  const c = s.career; if (!c) return false
  switch (id) {
    case 'minister': return getPlayerCabinetRole(s).ministries.length > 0 || getPlayerCabinetRole(s).isPM
    case 'laws3': return passedByMe(s) >= 3
    case 'trust65': return publicTrust(s) >= 65
    case 'influence60': return c.influence >= 60
    case 'topple': return s.government.coalitionPartyIds.length < 2 || s.phase !== 'simulation'
    default: return false
  }
}
/** hint used by "מה עכשיו?" */
export const aspirationHint = (s: GameState): string | null => { const a = aspirationOf(s); return a && !a.done && a.def ? `יעד שנתי: ${a.def.label}. ${a.def.hint}` : null }

/* ── #6 attendance counters ── */
const CAT: Record<string, string> = { CAREER61_VOTE: 'plenum', CAREER61_SPEECH: 'plenum', CAREER61_FILIBUSTER: 'plenum', CAREER61_CMT: 'committee', CAREER61_COMMITTEE: 'committee', CAREER61_FIELD: 'field', CAREER61_VISIT: 'field', CAREER61_PUBLIC: 'media', CAREER61_SOCIAL: 'media', CAREER61_BRIEF: 'media', CAREER61_FEED_REPLY: 'media' }
export function recordAlloc(s: GameState, type: string) { const cat = CAT[type]; if (!cat || !s.career61) return; const x = xs(s); const a = (x.alloc ??= {}); a[cat] = (a[cat] ?? 0) + 1 }

/* ── #31 Knesset calendar ── */
export const SESSION_LABEL: Record<Session, string> = { winter: 'מושב חורף', summer: 'מושב קיץ', recess: 'פגרה' }
export function conveneSpecialSession(s: GameState) {
  const { k, c } = need(s); const x = xs(s)
  if (sessionOf(s) !== 'recess') throw new GameError('הכנסת אינה בפגרה.', 'NOT_RECESS')
  if (c.influence < X.recess.specialInfluence) throw new GameError(`כינוס מושב מיוחד דורש 25 חתימות ח"כים והשפעה ${X.recess.specialInfluence}.`, 'LOW_INFLUENCE')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  k.actionsLeft -= 1; x.specialMonth = k.month; logEvent(s, 'player', 'recess', 'מושב מיוחד בפגרה כונס בחתימת 25 ח"כים')
}
/** plenum actions pause during recess unless a special session was convened this month */
export function assertPlenumOpen(s: GameState, type: string, kind?: string) {
  if (!s.career61 || s.architect?.active) return
  if (((type === 'CAREER61_SPEECH' && kind === 'plenum') || type === 'CAREER61_FILIBUSTER') && sessionOf(s) === 'recess' && !specialSessionOpen(s)) throw new GameError('הכנסת בפגרה: אין דיוני מליאה. אפשר לכנס מושב מיוחד (25 חתימות) או לעבוד בוועדות ובשטח.', 'RECESS')
}

/* ── #32 coalition red lines ── */
export const RED_LINES = ['גיוס', 'דת ומדינה', 'תקציב', 'מערכת המשפט'] as const
export type RedLine = typeof RED_LINES[number]
const TOPIC_LINE: Record<string, RedLine> = { religion: 'דת ומדינה', judiciary: 'מערכת המשפט', economy: 'תקציב', security: 'גיוס' }
/** deterministic 2-3 red lines per party from its place on the spectrum and its id */
export function redLinesOf(partyId: string, spectrum: number): { line: RedLine; dir: 'for' | 'against' }[] {
  const h = [...partyId].reduce((a, ch) => a + ch.charCodeAt(0), 0); const n = 2 + (h % 2)
  return Array.from({ length: n }, (_, i) => RED_LINES[(h + i * 3) % 4]).filter((v, i, a) => a.indexOf(v) === i).map(line => ({ line, dir: (spectrum >= 50) === (line === 'גיוס' || line === 'תקציב') ? 'for' as const : 'against' as const }))
}
/** after the player submits a bill: a coalition partner whose red line it crosses issues an ultimatum */
export function redLineCheck(s: GameState, topic: string, position: number) {
  const line = TOPIC_LINE[topic]; if (!line || !s.career61) return
  const own = s.parties.find(y => y.id === s.career?.partyId)
  if (own) { const rl = redLinesOf(own.id, own.spectrum).find(r => r.line === line); if (rl && (rl.dir === 'for' ? position < -20 : position > 20)) { own.unity = clamp(own.unity - X.redLine.satisfactionHit / 2); addScar(s, 'crossed_base_red_line', `הצעת חוק בנושא ${line} שחצתה קו אדום של הסיעה`); logEvent(s, 'player', 'redline', `הצעתכם חצתה קו אדום של סיעתכם בנושא ${line}`) } }
  for (const p of s.parties.filter(y => y.seats > 0 && inCoalition(s, y.id) && y.id !== s.career?.partyId)) {
    const rl = redLinesOf(p.id, p.spectrum).find(r => r.line === line); if (!rl) continue
    const crosses = rl.dir === 'for' ? position < -20 : position > 20
    if (crosses) { p.satisfaction = clamp(p.satisfaction - X.redLine.satisfactionHit); logEvent(s, 'ai', 'ultimatum', `${p.hebrewName} מציבה אולטימטום: הצעת החוק חוצה את הקו האדום שלה בנושא ${line}`) }
  }
}

/* ── #9 pre-election TV debate ── */
export interface DebateQ { id: string; text: string; honest: string; deflect: string; real: boolean }
export const debateOpen = (s: GameState) => !!s.career61 && s.phase === 'campaign' && (s.campaign?.weeksLeft ?? 99) <= X.debate.weeksLeft && s.career61.x?.debateDone !== (s.currentKnesset ?? 0)
export function debateQuestions(s: GameState): DebateQ[] {
  const k = s.career61!; const out: DebateQ[] = []
  const broken = k.pledges.filter(p => p.status === 'broken'); const mine = s.bills.filter(b => b.sponsorId === s.career?.personId)
  const passed = mine.filter(b => b.stage === 'passed'); const failed = mine.filter(b => b.stage === 'failed')
  out.push(broken.length ? { id: 'q1', text: `הבטחתם "${broken[0].text}" ולא קיימתם. איך תסבירו לבוחרים?`, honest: 'אני לוקח אחריות, ואסביר מה השתבש', deflect: 'זה לא נכון, הקואליציה הכשילה אותי', real: true } : { id: 'q1', text: 'מה ההבטחה החשובה ביותר שלכם לבוחרים, ואיך נמדוד אתכם?', honest: 'אציג יעד מדיד אחד, בלי הבטחות רחבות', deflect: 'נשיג הכול, סמכו עלינו', real: false })
  out.push(passed.length ? { id: 'q2', text: `העברתם את "${passed[0].title}". מה השתנה בפועל?`, honest: 'אציג את התוצאות וגם את מה שעוד חסר', deflect: 'שינינו את המדינה, זה ברור לכולם', real: true } : failed.length ? { id: 'q2', text: `הצעת החוק "${failed[0].title}" נפלה. למה לא הצלחתם?`, honest: 'לא גייסתי מספיק רוב, ולמדתי מזה', deflect: 'האופוזיציה חסמה, לא אנחנו', real: true } : { id: 'q2', text: 'מה החוק החשוב ביותר שניסיתם להעביר בכנסת?', honest: 'אסביר מה ניסיתי ולמה לא הושלם', deflect: 'עבדנו הרבה מאחורי הקלעים', real: false })
  const sc = k.scars?.[0]
  out.push(sc ? { id: 'q3', text: `לפני זמן קצר: ${sc.text}. למה שנאמין לכם?`, honest: 'טעיתי, ואני מבקש הזדמנות לתקן', deflect: 'זה סיפור ישן שהיריבים מנפחים', real: true } : { id: 'q3', text: 'מה היריב שלכם צודק בו?', honest: 'אודה בנקודה אחת ואסביר איך אפעל אחרת', deflect: 'הוא לא צודק בשום דבר', real: false })
  return out
}
export function answerDebate(s: GameState, picks: ('honest' | 'deflect')[]) {
  const { k, c } = need(s); if (!debateOpen(s)) throw new GameError('אין עימות טלוויזיוני פתוח.', 'NO_DEBATE')
  const qs = debateQuestions(s); if (picks.length !== qs.length) throw new GameError('יש לענות על שלוש השאלות.', 'BAD_ANSWER')
  const p = s.parties.find(y => y.id === c.partyId); const D = X.debate; let pop = 0; let rep = 0
  picks.forEach((pk, i) => { if (pk === 'honest') { rep += D.honestRep; pop += D.honestPop } else { pop += D.deflectPop - (qs[i].real ? D.deflectPenaltyPerScar * 2 : 0) } })
  c.reputation = round1(clamp(c.reputation + rep)); if (p) p.popularity = round1(Math.max(0.2, p.popularity + pop))
  xs(s).debateDone = s.currentKnesset ?? 0; pushMark(s, 'עימות'); logEvent(s, 'player', 'debate', `עימות טלוויזיוני לפני הבחירות: ${picks.filter(x => x === 'honest').length} תשובות כנות מתוך 3`); void k
  return { pop: round1(pop), rep: round1(rep) }
}

/* ── monthly: attendance penalties, aspiration check, nemesis counter-play ── */
export function extrasMonth(s: GameState) {
  arcsMonth(s); challengeMonth(s); followUpMonth(s); milestonesMonth(s); committeePowersMonth(s); nemesisChallengeMonth(s)
  const k = s.career61; const c = s.career; if (!k || !c) return
  const x = (k.x ??= {}); const A = X.attendance; const al = x.alloc ?? {}; const mk = s.members.some(m => m.id === c.personId && m.status === 'active')
  if (mk && k.month > 1) {
    const p = s.parties.find(y => y.id === c.partyId)
    if (!(al.plenum > 0) && sessionOf(s) !== 'recess' && p) { p.unity = clamp(p.unity + A.noPlenumUnity); logEvent(s, 'system', 'attendance', 'חודש בלי נוכחות פעילה במליאה: אחדות הסיעה נפגעת') }
    if (!(al.field > 0)) { c.localStanding = round1(clamp(c.localStanding + A.noFieldLocal)) }
    if (!(al.committee > 0)) c.influence = round1(clamp(c.influence + A.noCommitteeInfluence))
  }
  x.alloc = {}
  const a = x.aspire
  if (a && !a.done && aspirationMet(s, a.id)) { a.done = true; pushMark(s, 'יעד שנתי'); c.influence = round1(clamp(c.influence + X.aspire.bonusInfluence)); c.reputation = round1(clamp(c.reputation + X.aspire.bonusReputation)); logEvent(s, 'player', 'goal', `יעד שנתי הושג: ${X.aspire.list.find(l => l.id === a.id)?.label}`) }
}
/** the player's active nemesis counter-legislates and blocks (hooked to nemesis actions through nemesisMonth) */
export function nemesisCounterPlay(s: GameState, nemesisName: string, rng: Rng) {
  const k = s.career61; const c = s.career; if (!k || !c) return
  if (!rng.chance(X.nemesis.counterBillChance)) return
  const x = (k.x ??= {}); x.nemesisBills = (x.nemesisBills ?? 0) + 1
  c.reputation = round1(clamp(c.reputation + X.nemesis.repHit))
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${nemesisName} מקדם/ת הצעת חוק שמכוונת נגדכם ופועל/ת נגדכם בוועדה`, summary: 'יריבות פוליטית בדיונית שמגיעה לחקיקה', category: 'politics', severity: 'low', partyIds: [], outlet: 'הדיווח היומי' } as never)
  logEvent(s, 'ai', 'nemesis', `${nemesisName} חוסם/ת ומקדם/ת חקיקה נגדכם`)
}

/* ── #26 MK voting record (from the game's own roll calls) ── */
export function votingRecord(s: GameState, memberId: string): { votes: number; rebelled: number; lines: { bill: string; date: string; rebel: boolean }[] } {
  const lines: { bill: string; date: string; rebel: boolean }[] = []
  for (const b of s.bills) for (const v of b.votes) { if (!v.parties && !v.rebels) continue; const rebel = !!v.rebels?.includes(memberId); lines.push({ bill: b.title, date: v.date, rebel }) }
  const rebelled = lines.filter(l => l.rebel).length
  return { votes: lines.length, rebelled, lines: lines.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5) }
}

/* ── #30 three-month follow-up reports on the player's passed laws ── */
export function followUpMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c) return
  const x = (k.x ??= {}); const fu = (x.fu ??= {})
  for (const b of s.bills.filter(y => y.stage === 'passed' && y.sponsorId === c.personId)) {
    if (fu[b.id] === undefined) { fu[b.id] = k.month; continue }
    if (fu[b.id] >= 0 && k.month - fu[b.id] >= 3) {
      fu[b.id] = -1; const good = b.cost <= 0.3
      c.reputation = round1(clamp(c.reputation + (good ? 1 : -0.5)))
      const headline = good ? `דוח מעקב: חוק "${b.title}" פועל כמתוכנן אחרי שלושה חודשים` : `דוח מעקב: חוק "${b.title}" עלה יותר מהצפוי ונתקל בביקורת`
      s.news.unshift({ id: uid('news'), date: s.currentDate, headline, summary: 'מעקב אחרי חקיקה שהעברתם', category: 'politics', severity: 'low', partyIds: [], outlet: 'הדיווח היומי' } as never); logEvent(s, 'system', 'followup', headline)
    }
  }
}

/* ── #4-5 first-year milestones ── */
const M = X as unknown as { milestones: { months: number; reward: { funds: number; influence: number }; list: { id: string; label: string }[] }; counter: { acceptTrust: number; declineTrust: number; minTrustToAsk: number }; press: { journalists: { id: string; name: string; outlet: string }[]; leakRep: number; leakTrust: number; coldRep: number; coldTrust: number; minTrustGood: number; start: number }; advice: { media: { rep: number; integrity: number }; legal: { rep: number; integrity: number } } }
const milestoneMet = (s: GameState, id: string): boolean => {
  const k = s.career61!; const c = s.career!
  switch (id) {
    case 'bill': return s.bills.some(b => b.sponsorId === c.personId)
    case 'pledge': return k.pledges.length > 0
    case 'committee': return s.committees.some(cm => cm.memberIds.includes(c.personId ?? '') || cm.chairId === c.personId)
    case 'contacts': return Object.keys(k.crm?.met ?? {}).length >= 3
    case 'influence': return c.influence >= 25
    case 'trust': return publicTrust(s) >= 45
    default: return false
  }
}
export const milestonesView = (s: GameState) => { const k = s.career61; if (!k || !s.career || k.month > M.milestones.months + 1) return null; const done = k.x?.ms ?? []; return M.milestones.list.map(m => ({ ...m, done: done.includes(m.id) })) }
export function milestonesMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c || k.month > M.milestones.months + 1) return
  const x = (k.x ??= {}); const done = (x.ms ??= [])
  for (const m of M.milestones.list) if (!done.includes(m.id) && milestoneMet(s, m.id)) { done.push(m.id); k.funds += M.milestones.reward.funds; c.influence = round1(clamp(c.influence + M.milestones.reward.influence)); logEvent(s, 'player', 'milestone', `אבן דרך בשנה הראשונה: ${m.label}`) }
}

/* ── #3 counter-offer in a meeting ── */
const hash = (t: string) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
export function counterOffer(s: GameState, targetId: string): { text: string; ask: string } | null {
  const k = s.career61; if (!k || k.x?.counter?.[targetId] === k.month) return null
  const m = s.members.find(y => y.id === targetId && y.status === 'active'); if (!m) return null
  const trust = k.crm?.rel[targetId] ?? 40; if (trust < M.counter.minTrustToAsk && hash(targetId + k.month) % 2) return null
  const asks = ['לתמוך בהצעה שלי בוועדה בחודש הקרוב', 'לגייס שני ח"כים נוספים להצעה שלי', 'להצטרף לפעילות שלי באזור'] as string[]
  const ask = asks[hash(targetId + String(k.month)) % asks.length]
  return { text: `הצעה נגדית מ${m.fullName}: תמיכה בכם בתנאי שתתחייבו ${ask}.`, ask }
}
export function counterRespond(s: GameState, targetId: string, accept: boolean) {
  const { k } = need(s); const o = counterOffer(s, targetId); if (!o) throw new GameError('אין הצעה נגדית פתוחה.', 'NO_COUNTER')
  const x = xs(s); (x.counter ??= {})[targetId] = k.month; const crm = (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} })
  if (accept) { addPledge(s, { memberId: targetId, dir: 'mine', kind: 'favor', text: o.ask, dueDate: addMonths(s.currentDate, 2), reliable: true }); crm.rel[targetId] = clamp((crm.rel[targetId] ?? 40) + M.counter.acceptTrust); logEvent(s, 'player', 'counter', `קיבלתם הצעה נגדית: ${o.ask}`) }
  else { crm.rel[targetId] = clamp((crm.rel[targetId] ?? 40) + M.counter.declineTrust); logEvent(s, 'player', 'counter', 'דחיתם הצעה נגדית') }
}

/* ── #22 journalist contacts and the 20:00 leak ── */
export const journalists = (s: GameState) => M.press.journalists.map(j => ({ ...j, trust: s.career61?.x?.press?.[j.id] ?? M.press.start }))
export function leakToJournalist(s: GameState, id: string) {
  const { k, c } = need(s); const j = M.press.journalists.find(y => y.id === id); if (!j) throw new GameError('כתב לא מוכר.', 'BAD_JOURNALIST')
  const x = xs(s); if (x.leakMonth === k.month) throw new GameError('כבר הדלפתם החודש.', 'ALREADY'); if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  k.actionsLeft -= 1; x.leakMonth = k.month; const p = (x.press ??= {}); const t = p[id] ?? M.press.start
  if (t >= M.press.minTrustGood) { p[id] = clamp(t + M.press.leakTrust); c.reputation = round1(clamp(c.reputation + M.press.leakRep)); s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${j.outlet}: בכיר בסיעה מוסר סיפור חיובי על פעילותכם`, summary: 'פרסום ב-20:00 בעקבות שיחה עם כתב', category: 'politics', severity: 'low', partyIds: [], outlet: j.outlet } as never); logEvent(s, 'player', 'leak', `הדלפה ל${j.name} פורסמה בחדשות 20:00`) }
  else { p[id] = clamp(t + M.press.coldTrust); c.reputation = round1(clamp(c.reputation + M.press.coldRep)); logEvent(s, 'player', 'leak', `${j.name} לא סומך/ת עליכם מספיק והסיפור פורסם בעיוות`) }
}

/* ── #29 two advisors with conflicting advice ── */
export function adviceView(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c || k.x?.adviceMonth === k.month) return null
  const lowTrust = publicTrust(s) < 50
  return { media: { who: 'יועצת התקשורת', text: lowTrust ? 'אמון הציבור נמוך. פרסמו הודעה אישית ואל תשאירו שיח לאחרים.' : 'יש גל חיובי. נצלו אותו להופעה במדיה וציטוט חד.' },
    legal: { who: 'היועץ המשפטי', text: c.integrity < 60 ? 'היושרה נפגעת. הימנעו מהודעות מסתוריות ושמרו על נהלים.' : 'אל תמהרו להודעה. כל משפט ייבדק בידי יריבים ובתי משפט.' } }
}
export function takeAdvice(s: GameState, side: 'media' | 'legal') {
  const { k, c } = need(s); const x = xs(s); if (x.adviceMonth === k.month) throw new GameError('כבר הקשבתם ליועץ החודש.', 'ALREADY')
  x.adviceMonth = k.month; const F = M.advice[side]; c.reputation = round1(clamp(c.reputation + F.rep)); c.integrity = round1(clamp(c.integrity + F.integrity)); logEvent(s, 'player', 'advice', `הקשבתם ל${side === 'media' ? 'יועצת התקשורת' : 'יועץ המשפטי'}`)
}

/* ── #24 sector tags for the net feed and #18 poll-trend markers ── */
export const SECTORS = ['כלכלה', 'ביטחון', 'חברה', 'דת ומדינה'] as const
export const sectorOf = (text: string, i: number): (typeof SECTORS)[number] => /תקציב|מס|יוקר|כלכל|אינפלציה/.test(text) ? 'כלכלה' : /ביטחון|צבא|גבול|מלחמה/.test(text) ? 'ביטחון' : /דת|שבת|גיוס|הלכה/.test(text) ? 'דת ומדינה' : /חברה|חינוך|בריאות|דיור/.test(text) ? 'חברה' : SECTORS[i % 4]
export function pushMark(s: GameState, label: string) { const k = s.career61; if (!k) return; const x = (k.x ??= {}); (x.marks ??= []).push({ month: k.month, label }); if (x.marks.length > 20) x.marks.shift() }

/* ── #38 distinct specialized committee powers ── */
export const COMMITTEE_POWERS = [
  { re: /כספים/, label: 'סמכות העברות תקציביות', fx: { funds: 2, influence: 0.4, reputation: 0 } },
  { re: /חוץ|ביטחון/, label: 'תדריכים חסויים', fx: { funds: 0, influence: 0.8, reputation: 0 } },
  { re: /חוקה|חוק ומשפט/, label: 'שליטה בניסוח חקיקה', fx: { funds: 0, influence: 0.5, reputation: 0.3 } },
  { re: /ביקורת/, label: 'דוחות מבקר המדינה', fx: { funds: 0, influence: 0.3, reputation: 0.6 } },
  { re: /פנים|סביבה/, label: 'קשר לרשויות מקומיות', fx: { funds: 0, influence: 0.3, reputation: 0.2 } },
] as const
export const powerOf = (name: string) => COMMITTEE_POWERS.find(p => p.re.test(name))
export function committeePowersMonth(s: GameState) {
  const c = s.career; const k = s.career61; if (!c || !k || !c.personId) return
  for (const cm of s.committees) {
    const p = powerOf(cm.name); if (!p) continue; const chair = cm.chairId === c.personId; if (!chair && !cm.memberIds.includes(c.personId)) continue
    const f = chair ? 1 : 0.4; k.funds += Math.round(p.fx.funds * f); c.influence = round1(clamp(c.influence + p.fx.influence * f)); c.reputation = round1(clamp(c.reputation + p.fx.reputation * f))
  }
}

/* ── #23 proactive nemesis: the rival challenges the player publicly and waits for an answer ── */
export const NEMESIS_ANSWERS = ['להשיב בגלוי בשידור', 'להתעלם', 'לפנות אליו בשיחה פרטית'] as const
export const nemesisChallenge = (s: GameState) => s.career61?.x?.nemChal ?? null
export function nemesisChallengeMonth(s: GameState) {
  const k = s.career61; if (!k || !s.career) return; const x = (k.x ??= {})
  if (x.nemChal) { if (k.month - x.nemChal.month >= 2) { s.career!.reputation = round1(clamp(s.career!.reputation - 1)); logEvent(s, 'ai', 'nemesis', `${x.nemChal.name} נשאר ללא תשובה והאתגר התגלגל בתקשורת`); x.nemChal = undefined; x.nemLast = k.month } return }
  if (k.month - (x.nemLast ?? -99) < 4) return
  const n = nemesisView(s).find(v => v.level >= 2); if (!n) return
  x.nemChal = { id: n.id, name: n.name, month: k.month }
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${n.name} מאתגר/ת אתכם בפומבי ומזמין/ה לעימות`, summary: 'יריבות פוליטית בדיונית', category: 'politics', severity: 'low', partyIds: [], outlet: 'הדיווח היומי' } as never)
}
export function nemesisAnswer(s: GameState, idx: number) {
  const { c } = need(s); const x = xs(s); const ch = x.nemChal; if (!ch) throw new GameError('אין אתגר פתוח.', 'NO_CHALLENGE')
  if (idx === 0) { c.reputation = round1(clamp(c.reputation + 1)); c.influence = round1(clamp(c.influence - 0.5)) }
  else if (idx === 1) c.reputation = round1(clamp(c.reputation - 1))
  else { c.influence = round1(clamp(c.influence + 0.5)) }
  logEvent(s, 'player', 'nemesis', `מענה לאתגר של ${ch.name}: ${NEMESIS_ANSWERS[idx] ?? NEMESIS_ANSWERS[1]}`); x.nemChal = undefined; x.nemLast = s.career61!.month
}
