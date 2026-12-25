import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/extras61.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'
import { publicTrust } from './progress61'
import { getPlayerCabinetRole } from './cabinet24'
import { inCoalition } from './coalition'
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
export const monthOfDate = (s: GameState) => new Date(s.currentDate).getUTCMonth() + 1
export type Session = 'winter' | 'summer' | 'recess'
export const sessionOf = (s: GameState): Session => { const m = monthOfDate(s); return X.recess.months.includes(m) ? 'recess' : m >= 5 && m <= 7 ? 'summer' : 'winter' }
export const SESSION_LABEL: Record<Session, string> = { winter: 'מושב חורף', summer: 'מושב קיץ', recess: 'פגרה' }
export const specialSessionOpen = (s: GameState) => s.career61?.x?.specialMonth === s.career61?.month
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
  xs(s).debateDone = s.currentKnesset ?? 0; logEvent(s, 'player', 'debate', `עימות טלוויזיוני לפני הבחירות: ${picks.filter(x => x === 'honest').length} תשובות כנות מתוך 3`); void k
  return { pop: round1(pop), rep: round1(rep) }
}

/* ── monthly: attendance penalties, aspiration check, nemesis counter-play ── */
export function extrasMonth(s: GameState) {
  arcsMonth(s); challengeMonth(s); followUpMonth(s)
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
  if (a && !a.done && aspirationMet(s, a.id)) { a.done = true; c.influence = round1(clamp(c.influence + X.aspire.bonusInfluence)); c.reputation = round1(clamp(c.reputation + X.aspire.bonusReputation)); logEvent(s, 'player', 'goal', `יעד שנתי הושג: ${X.aspire.list.find(l => l.id === a.id)?.label}`) }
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
