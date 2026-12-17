import type { Background61, Difficulty61, GameState, MonthlyReport, Opening61, ReportCard } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/career61.json'
import { advanceTurn } from './turn'
import { careerAct, careerTick, refresh, startCareer, availableActions, type CareerActionId } from './career'
import { baseMember, createParty, partyMembers, syncSeats } from './members'
import { createPolitician } from './government'
import { expirePledges } from './pledges'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 61-A (docs/spec/16-61-style-career.md): the monthly career loop. All numbers live in config/career61.json. */
export const C61 = cfgRaw as unknown as {
  ticksPerMonth: number; reportsKept: number; withYouThreshold: number; ownPartyBaseTrust: number; otherBaseTrust: number; trustDecayPerMonth: number
  talk: { trust: number; network: number; ownPartyBonus: number }
  meeting: { weights: Record<string, number>; intents: Record<'support' | 'alliance' | 'commitment' | 'pressure', { threshold: number; minTrust?: number; trustYes: number; trustMaybe: number; trustNo: number; leverage?: number }>; diminish: number; pledgeMonths: number; reliableBase: number; reliablePerTrust: number; reliablePressurePenalty: number }
  difficulty: Record<Difficulty61, { actionsPerMonth: number; startFunds: number; monthlyIncome: number; harshness: number; forgiveness: number; aiAggression: number }>
  backgrounds: Record<Background61, { label: string; blurb: string; start: Record<string, number>; funds: number; action: { id: string; label: string; stats: Record<string, number>; funds: number } }>
}
export const BACKGROUNDS = Object.keys(C61.backgrounds) as Background61[]
export const OPENINGS: { id: Opening61; label: string; blurb: string }[] = [
  { id: 'backbench', label: 'ח"כ בתחתית הרשימה', blurb: 'מתחילים כחבר/ת כנסת חדש/ה בסוף הרשימה של מפלגה קיימת. ברירת מחדל.' },
  { id: 'founder', label: 'מקימים מפלגה חדשה', blurb: 'מתחילים כיו"ר מפלגה צעירה מחוץ לכנסת, עם הכרות נמוכה.' },
  { id: 'activist', label: 'קריירה ארוכה מפעיל/ה', blurb: 'מתחילים כפעיל/ה אנונימי/ת ומטפסים בכל שלבי הדרך.' },
]
const STAT_HE: Record<string, string> = { recognition: 'הכרות', network: 'קשרים', influence: 'השפעה', localStanding: 'מעמד מקומי', closeness: 'קרבה ליו"ר', activity: 'פעילות', reputation: 'מוניטין', integrity: 'יושרה' }
const STATS = ['recognition', 'network', 'influence', 'localStanding', 'closeness', 'activity', 'reputation', 'integrity'] as const

export interface Start61 { name: string; opening: Opening61; background: Background61; difficulty: Difficulty61; partyId?: string }

export function startCareer61(s: GameState, o: Start61) {
  const bg = C61.backgrounds[o.background]; const df = C61.difficulty[o.difficulty]
  if (!bg) throw new GameError('רקע לא מוכר.', 'BAD_BACKGROUND'); if (!df) throw new GameError('רמת קושי לא מוכרת.', 'BAD_DIFFICULTY')
  startCareer(s, o.name); const c = s.career!
  const funds = df.startFunds + bg.funds
  if (o.opening === 'backbench') {
    const party = s.parties.find(p => p.id === o.partyId && p.seats > 0 && p.kind !== 'faction')
    if (!party) throw new GameError('בחרו מפלגה פעילה שבה תיכנסו לכנסת.', 'NO_PARTY')
    const pol = createPolitician(s, { name: c.name, partyId: party.id, position: 'חבר/ת כנסת' })
    pol.autonomy = 'player'; pol.loyalty = 70; c.personId = pol.id; c.partyId = party.id
    const mine = partyMembers(s, party.id).sort((a, b) => b.originalListPosition - a.originalListPosition)
    const pos = (mine[0]?.originalListPosition ?? party.seats) + 0
    if (mine[0]) mine[0].status = 'replaced'
    const m = baseMember(c.personId, c.name, party.id, Math.max(1, pos), 'replacement', false); m.fullName = c.name; s.members.push(m)
    syncSeats(s)
    c.subStage = '2.1'; c.tier = 2; c.peak = '2.1'; c.committeeMember = false; c.integrity = 80
    c.history.unshift({ date: s.currentDate, text: `${c.name} נכנס/ת לכנסת בתחתית רשימת ${party.hebrewName}.` })
  } else if (o.opening === 'founder') {
    const pol = createPolitician(s, { name: c.name, partyId: null, position: 'יו"ר מפלגה חדשה' })
    pol.autonomy = 'player'
    const np = createParty(s, { name: `מפלגת ${c.name}`, color: '#a855f7', kind: 'list', coalition: 'opposition' })
    np.leaderId = pol.id; pol.partyId = np.id
    np.popularity = 0.8; np.ambition = 80
    c.personId = pol.id; c.partyId = np.id; c.subStage = '1.4'; c.tier = 1; c.peak = '1.4'
    c.history.unshift({ date: s.currentDate, text: `${c.name} הקים/ה את ${np.hebrewName}.` })
  }
  for (const [k, v] of Object.entries(bg.start)) { const key = k as typeof STATS[number]; c[key] = round1(clamp(c[key] + (key === 'integrity' ? v - c.integrity : v))) }
  refresh(s)
  s.career61 = {
    opening: o.opening, background: o.background, difficulty: o.difficulty, month: 0, actionsLeft: df.actionsPerMonth, actionsMax: df.actionsPerMonth,
    funds: Math.max(0, funds), trust: {}, pledges: [], meets: {}, allies: [], votes: {}, voteLog: [], startDate: s.currentDate, report: null, reports: [],
  }
  logEvent(s, 'player', 'career', `${c.name} מתחיל/ה קריירה (${C61.backgrounds[o.background].label}, ${OPENINGS.find(x => x.id === o.opening)!.label})`)
}

/* ───────── the 61 counter ───────── */
export function trustOf(s: GameState, memberId: string): number {
  const k = s.career61; const c = s.career; if (!k || !c) return 0
  if (memberId === c.personId) return 100
  if (k.trust[memberId] !== undefined) return k.trust[memberId]
  const m = s.members.find(x => x.id === memberId)
  return m && c.partyId && m.currentPartyId === c.partyId ? C61.ownPartyBaseTrust : C61.otherBaseTrust
}
export function withYou(s: GameState): { count: number; missing: number; own: number; allies: number } {
  const c = s.career; if (!s.career61 || !c) return { count: 0, missing: 61, own: 0, allies: 0 }
  let own = 0, allies = 0
  for (const m of s.members) {
    if (m.status !== 'active') continue
    const pledged = s.career61.pledges.some(p => p.memberId === m.id && p.dir === 'theirs' && p.status === 'open')
    if (trustOf(s, m.id) < C61.withYouThreshold && !pledged) continue
    if (c.partyId && m.currentPartyId === c.partyId) own++; else allies++
  }
  const count = own + allies
  return { count, missing: Math.max(0, 61 - count), own, allies }
}
/** Public trust shown in the HUD: reputation + integrity + recognition blended, 0-100. */
export const publicTrust = (s: GameState) => { const c = s.career; return c ? Math.round(clamp(c.reputation * 0.35 + c.integrity * 0.4 + c.recognition * 0.25)) : 0 }

/* ───────── actions (budget: actions per month, not AP per week) ───────── */
export interface Act61 { id: string; label: string; blocked: string; kind: 'career' | 'background' | 'talk' }
export function availableActions61(s: GameState): Act61[] {
  const k = s.career61; if (!k || !s.career) return []
  const out: Act61[] = []
  const bg = C61.backgrounds[k.background]
  out.push({ id: bg.action.id, label: bg.action.label + ' (ייחודי לרקע)', blocked: '', kind: 'background' })
  out.push({ id: 'talk', label: 'פגישה עם חבר/ת כנסת', blocked: s.members.some(m => m.status === 'active' && m.id !== s.career!.personId) ? '' : 'אין ח"כים', kind: 'talk' })
  const saved = s.career.apLeft; s.career.apLeft = 99
  try { for (const a of availableActions(s).filter(x => x.id !== 'privateBill')) out.push({ id: a.id, label: a.label, blocked: a.blocked, kind: 'career' }) } finally { s.career.apLeft = saved }
  return out
}
export function career61Act(s: GameState, act: string, params: { partyId?: string; targetId?: string } = {}) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS')
  const bg = C61.backgrounds[k.background]; const rng = new Rng(s)
  if (act === bg.action.id) {
    const parts: string[] = []
    for (const [key, v] of Object.entries(bg.action.stats)) { const kk = key as typeof STATS[number]; const d = round1(v * rng.range(0.85, 1.15)); c[kk] = round1(clamp(c[kk] + d)); parts.push(`${STAT_HE[key]} +${d}`) }
    if (bg.action.funds) k.funds = Math.max(0, k.funds + bg.action.funds)
    logEvent(s, 'player', 'career', `${bg.action.label}: ${parts.join(', ')}`)
  } else if (act === 'talk') {
    const m = s.members.find(x => x.id === params.targetId && x.status === 'active' && x.id !== c.personId)
    if (!m) throw new GameError('בחרו חבר/ת כנסת לשיחה.', 'NO_TARGET')
    const own = !!c.partyId && m.currentPartyId === c.partyId
    const gain = Math.round((C61.talk.trust + (own ? C61.talk.ownPartyBonus : 0)) * rng.range(0.8, 1.2))
    const before = trustOf(s, m.id); k.trust[m.id] = clamp(before + gain)
    c.network = round1(c.network + C61.talk.network)
    logEvent(s, 'player', 'career', `שיחה עם ${m.fullName}: אמון ${before}→${k.trust[m.id]}`)
  } else {
    c.apLeft = 99
    try { careerAct(s, act as CareerActionId, { partyId: params.partyId }) } finally { c.apLeft = 0 }
  }
  k.actionsLeft -= 1
}

/* ───────── monthly turn ───────── */
const snapshot = (s: GameState) => {
  const c = s.career!
  return { date: s.currentDate, stats: Object.fromEntries(STATS.map(x => [x, c[x]])) as Record<string, number>, trust: publicTrust(s), withYou: withYou(s).count, funds: s.career61!.funds, pop: Object.fromEntries(s.parties.map(p => [p.id, p.popularity])) as Record<string, number>, logSeq: s.log.length ? s.log[s.log.length - 1].seq : 0, news: s.news.length }
}
const sgn = (n: number) => (n > 0 ? '+' : '') + n

export function endMonth(input: GameState): GameState {
  const k0 = input.career61; if (!input.career || !k0) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  let s = input; const before = snapshot(s)
  const df = C61.difficulty[k0.difficulty]
  let ticks = 0
  for (let i = 0; i < C61.ticksPerMonth; i++) {
    if (s.phase !== 'simulation' || s.settings.paused) break
    const prev = s.settings.turnLength; s.settings.turnLength = 'week'
    try { s = advanceTurn(s, { force: true }).state } finally { s.settings.turnLength = prev }
    ticks++
  }
  if (!ticks) { // outside the government simulation (elections etc.): a month still passes for the career
    s = JSON.parse(JSON.stringify(s)) as GameState
    const d = new Date(s.currentDate + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 28); s.currentDate = d.toISOString().slice(0, 10); careerTick(s, 4)
  }
  const k = s.career61!; const c = s.career!
  expirePledges(s); k.meets = {}
  for (const b of s.bills) if (b.author === 'player' && !['passed', 'failed', 'withdrawn'].includes(b.stage) && Date.parse(s.currentDate) - Date.parse(b.createdDate) > 6 * 30.4 * 864e5) { b.stage = 'withdrawn'; b.history.push({ date: s.currentDate, text: 'ההצעה נגנזה אחרי חצי שנה בלי הכרעה' }) }
  k.month += 1; k.actionsLeft = k.actionsMax; k.funds = Math.max(0, k.funds + df.monthlyIncome)
  for (const id of Object.keys(k.trust)) k.trust[id] = clamp(k.trust[id] - C61.trustDecayPerMonth)
  refresh(s)
  const after = snapshot(s)
  const cards: ReportCard[] = []
  // headlines about you / big events
  const fresh = s.news.slice(0, Math.max(0, s.news.length - before.news) + 3).slice(0, 3).map(n => n.headline)
  const mine = s.log.filter(e => e.seq > before.logSeq && e.source === 'player').map(e => e.text)
  const hl = [...mine.slice(-2), ...fresh].slice(0, 4)
  if (hl.length) cards.push({ kind: 'headline', title: 'כותרות', lines: hl })
  // polls
  const party = s.parties.find(p => p.id === c.partyId)
  const polls: string[] = []
  if (party) { const d = round1(party.popularity - (before.pop[party.id] ?? party.popularity)); polls.push(`${party.hebrewName}: ${round1(party.popularity)}% (${sgn(d)})`) }
  const top = [...s.parties].sort((a, b) => b.popularity - a.popularity).slice(0, 3).filter(p => p.id !== party?.id)
  for (const p of top.slice(0, party ? 2 : 3)) polls.push(`${p.hebrewName}: ${round1(p.popularity)}%`)
  polls.push(`אמון הציבור בך: ${after.trust} (${sgn(after.trust - before.trust)})`)
  cards.push({ kind: 'poll', title: 'סקרים', lines: polls })
  // votes that happened this month, incl. how you voted if you did not act
  const votes: string[] = []
  const VOTE_HE = { for: 'בעד', against: 'נגד', abstain: 'נמנעת' } as const
  for (const v of k.voteLog.filter(x => x.date > before.date)) votes.push(`${v.title}: ${v.declared ? `הצבעת ${VOTE_HE[v.vote]}` : `לא הצבעת בעצמך – הצבעת לפי קו הסיעה (${VOTE_HE[v.vote]})`}`)
  for (const b of s.bills) for (const v of b.votes) if (v.date > before.date && !k.voteLog.some(x => x.billId === b.id && x.date === v.date)) votes.push(`${b.title} – ${v.stage}: ${v.for} בעד, ${v.against} נגד (${v.passed ? 'אושר' : 'נדחה'})`)
  if (votes.length) cards.push({ kind: 'vote', title: 'הצבעות החודש', lines: votes.slice(-3) })
  // reactions of characters
  const reactions: string[] = []
  const wy = withYou(s)
  if (wy.count !== before.withYou) reactions.push(`ח"כים איתך: ${before.withYou} → ${wy.count}`)
  for (const e of s.log.filter(x => x.seq > before.logSeq && (x.kind === 'vote' || x.kind === 'rebel' || x.kind === 'promise' || x.kind === 'judicial' || x.kind === 'bill'))) reactions.push(e.text)
  if (reactions.length) cards.push({ kind: 'reaction', title: 'תגובות', lines: reactions.slice(-4) })
  // opportunities / threats
  const opp: string[] = []; const thr: string[] = []
  if (wy.missing > 0) opp.push(`חסרים ${wy.missing} ל-61 – שיחות עם ח"כים בונות אמון.`)
  else opp.push('יש לך 61! אפשר לנסות לחוקק או להפיל.')
  const free = availableActions61(s).filter(a => !a.blocked && a.kind === 'career').length
  opp.push(`${free} פעולות קריירה זמינות כרגע.`)
  for (const pl of k.pledges) if (pl.status === 'open' && pl.dir === 'mine' && pl.dueDate <= new Date(Date.parse(s.currentDate) + 31 * 864e5).toISOString().slice(0, 10)) thr.push(`הבטחה שעומדת לפוג: ${pl.text}`)
  if (c.integrity < 50) thr.push('היושרה נמוכה – סכנה לפרשה.')
  if (after.funds < 5) thr.push('הקופה כמעט ריקה.')
  const ev = s.events.find(e => e.status === 'pending'); if (ev) thr.push(`אירוע ממתין: ${ev.title}`)
  if (s.phase !== 'simulation') thr.push('העולם בשלב בחירות/הקמת ממשלה – פתחו "עוד" כדי להתקדם.')
  cards.push({ kind: 'opportunity', title: 'הזדמנויות', lines: opp }); if (thr.length) cards.push({ kind: 'threat', title: 'איומים', lines: thr })
  // stat changes
  const ch: string[] = []
  for (const key of STATS) { const d = round1(c[key] - before.stats[key]); if (Math.abs(d) >= 0.1) ch.push(`${STAT_HE[key]} ${sgn(d)}`) }
  if (after.funds !== before.funds) ch.push(`כסף ${sgn(after.funds - before.funds)}`)
  cards.push({ kind: 'stats', title: 'שינויים בנתונים', lines: ch.length ? ch : ['ללא שינוי משמעותי'] })
  const rep: MonthlyReport = { month: k.month, date: s.currentDate, cards }
  k.report = rep; k.reports.unshift(rep); k.reports.length = Math.min(k.reports.length, C61.reportsKept)
  logEvent(s, 'system', 'tick', `סיום חודש ${k.month}`)
  return s
}

