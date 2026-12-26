import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/arcs61.json'
import { logEvent } from './log'
import { clamp, round1, uid } from '../utils/misc'
import { pushMark } from './extras61'

interface Choice { l: string; e: number[]; r: string }
interface Step { t: string; c: Choice[] }
export interface ArcDef { id: string; title: string; startMonth: number; steps: Step[]; /** true: stages run in order, no branching (3-stage crises) */ linear?: boolean }
const stepOf = (def: ArcDef, step: number, branch: number): Step | undefined => (def.linear ? def.steps[step - 1] : step === 1 ? def.steps[0] : def.steps[1 + branch])
const CFG = cfgRaw as unknown as { gapMonths: number; arcs: ArcDef[] }
export const ARCS = CFG.arcs
const xs = (s: GameState) => { const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); return (k.x ??= {}) }

export interface ArcView { def: ArcDef; step: number; of: number; text: string; choices: string[] }
/** current open story step (null when none is due) */
export function arcView(s: GameState): ArcView | null {
  const k = s.career61; const a = k?.x?.arc; if (!k || !a || a.due > k.month) return null
  const def = ARCS.find(x => x.id === a.id); if (!def) return null
  const st = stepOf(def, a.step, a.branch); if (!st) return null
  return { def, step: a.step, of: def.linear ? def.steps.length : 2, text: st.t, choices: st.c.map(c => c.l) }
}
export function arcChoose(s: GameState, idx: number) {
  const v = arcView(s); const k = s.career61; const c = s.career; if (!v || !k || !c) throw new GameError('אין סיפור פתוח.', 'NO_ARC')
  const x = xs(s); const a = x.arc!; const st = stepOf(v.def, a.step, a.branch)!; const ch = st.c[idx]; if (!ch) throw new GameError('בחירה לא תקינה.', 'BAD_CHOICE')
  const p = s.parties.find(y => y.id === c.partyId)
  const [rep, inf, unity, funds, loc] = ch.e
  c.reputation = round1(clamp(c.reputation + rep)); c.influence = round1(clamp(c.influence + inf)); c.localStanding = round1(clamp(c.localStanding + loc)); k.funds = Math.max(0, k.funds + funds); if (p) p.unity = clamp(p.unity + unity)
  a.log.push(`${st.t.slice(0, 40)}... ${ch.l}: ${ch.r}`); logEvent(s, 'player', 'arc', `${v.def.title}: ${ch.l}. ${ch.r}`)
  const last = v.def.linear ? a.step >= v.def.steps.length : a.step >= 2
  if (!last) { if (a.step === 1) a.branch = idx; a.step += 1; a.due = k.month + CFG.gapMonths }
  else { (x.arcsDone ??= []).push({ id: v.def.id, title: v.def.title, outcome: ch.r }); x.arc = undefined; pushMark(s, v.def.title); s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${v.def.title}: ${ch.r}`, summary: 'פרשה בדיונית שהסתיימה', category: 'politics', severity: 'low', partyIds: [], outlet: 'הדיווח היומי' } as never) }
}
/** monthly: start the next arc by calendar when none is running (only for sitting MKs) */
export function arcsMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c || c.legacy) return
  const x = (k.x ??= {}); if (x.arc) return
  const mk = s.members.some(m => m.id === c.personId && m.status === 'active'); if (!mk) return
  const next = ARCS.find(d => !(x.arcsDone ?? []).some(y => y.id === d.id) && k.month >= d.startMonth); if (!next) return
  x.arc = { id: next.id, step: 1, branch: 0, due: k.month, log: [] }; logEvent(s, 'system', 'arc', `נפתחה פרשה חדשה: ${next.title}`)
}

/* ── #48 built-in challenges ── */
export const CHALLENGES = [
  { id: 'brokeparty', label: 'מפלגה בחובות', desc: 'קופה ריקה ואחדות נמוכה. יעד: אחדות 60 תוך 24 חודשים.', goal: 'אחדות הסיעה 60 ומעלה', set: { funds: 5, unity: 35 }, check: (s: GameState) => (s.parties.find(p => p.id === s.career?.partyId)?.unity ?? 0) >= 60, months: 24 },
  { id: 'tarnished', label: 'מוניטין מוכתם', desc: 'פרשה מלווה אתכם מההתחלה. יעד: מוניטין 60 תוך 24 חודשים.', goal: 'מוניטין 60 ומעלה', set: { reputation: 30 }, check: (s: GameState) => (s.career?.reputation ?? 0) >= 60, months: 24 },
  { id: 'lawmaker', label: 'מחוקק מהיר', desc: 'יעד: להעביר 2 חוקים תוך 24 חודשים.', goal: '2 חוקים עברו', set: {}, check: (s: GameState) => s.bills.filter(b => b.stage === 'passed' && b.sponsorId === s.career?.personId).length >= 2, months: 24 },
] as const
export function startChallenge(s: GameState, id: string) {
  const k = s.career61; const c = s.career; const d = CHALLENGES.find(x => x.id === id); if (!k || !c || !d) throw new GameError('אתגר לא נמצא.', 'BAD_CHALLENGE')
  if (k.x?.challenge) throw new GameError('כבר פעיל אתגר.', 'ALREADY'); if (k.month > 3) throw new GameError('אפשר להתחיל אתגר רק בתחילת הקריירה.', 'LATE')
  const p = s.parties.find(y => y.id === c.partyId); const st = d.set as Record<string, number>
  if (st.funds !== undefined) k.funds = st.funds; if (st.unity !== undefined && p) p.unity = st.unity; if (st.reputation !== undefined) c.reputation = st.reputation
  xs(s).challenge = { id, startMonth: k.month, done: false }; logEvent(s, 'player', 'challenge', `אתגר התחיל: ${d.label}`)
}
export function challengeMonth(s: GameState) {
  const k = s.career61; const ch = k?.x?.challenge; if (!k || !ch || ch.done || ch.failed) return
  const d = CHALLENGES.find(x => x.id === ch.id); if (!d) return
  if (d.check(s)) { ch.done = true; ch.endMonth = k.month; logEvent(s, 'player', 'challenge', `האתגר הושלם: ${d.label} (${k.month - ch.startMonth} חודשים)`) }
  else if (k.month - ch.startMonth >= d.months) { ch.failed = true; ch.endMonth = k.month; logEvent(s, 'player', 'challenge', `האתגר לא הושלם בזמן: ${d.label}`) }
}

/* ── #47 rich legacy report ── */
export function legacyReport(s: GameState): { label: string; value: string }[] {
  const k = s.career61; const c = s.career; if (!k || !c) return []
  const mine = s.bills.filter(b => b.sponsorId === c.personId); const x = k.x ?? {}
  const rows = [
    { label: 'הצעות חוק שהגשתם', value: String(mine.length) }, { label: 'חוקים שעברו', value: String(mine.filter(b => b.stage === 'passed').length) }, { label: 'חוקים שנפלו', value: String(mine.filter(b => b.stage === 'failed').length) },
    { label: 'הבטחות: קויימו / הופרו', value: `${k.pledges.filter(p => p.status === 'kept').length} / ${k.pledges.filter(p => p.status === 'broken').length}` },
    { label: 'פרשות סיפוריות שהסתיימו', value: String((x.arcsDone ?? []).length) }, { label: 'צלקות ציבוריות פעילות', value: String(k.scars?.length ?? 0) },
    { label: 'מוניטין / השפעה / יושרה', value: `${Math.round(c.reputation)} / ${Math.round(c.influence)} / ${Math.round(c.integrity)}` },
  ]
  if (x.challenge) rows.push({ label: 'אתגר', value: `${CHALLENGES.find(d => d.id === x.challenge!.id)?.label ?? ''}: ${x.challenge.done ? 'הושלם' : x.challenge.failed ? 'נכשל' : 'פעיל'}` })
  return rows
}
export const legacyTimeline = (s: GameState): string[] => [...(s.career61?.x?.arcsDone ?? []).map(a => `${a.title}: ${a.outcome}`)]
