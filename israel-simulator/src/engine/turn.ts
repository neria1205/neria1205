import { coversNextCycle } from './realism3'
import { aiTick } from './ai'
import type { Effect, EventCategory, GameState } from '../types'
import { GameError } from '../types'
import { advanceDate, clamp, clone, monthsOf, round1, uid } from '../utils/misc'
import { Rng } from './rng'
import { applyEffect, applyScheduled, tickEconomy } from './economy'
import { generateEvent, bumpSeverity, SEVERITY_ORDER } from './eventgen'
import { catOf, capOngoing, snapshot, diffChanges, trimHistory } from './consequences'
import { checkDepartures, recomputeDerived, weightedApproval, type ReasonBag, addReason } from './politics'
import { coalitionParties, derivedStatus, STATUS_LABEL } from './coalition'
import { worldTick } from './world'
import { blackSwanTick } from './blackswan'
import { nationTick } from './nation'
import { rosterTick } from './roster'
import { worldRules } from './rules'
import { careerTick } from './career'
import { normalizePopularity, pollPoint, startCampaign, startCollapseCampaign } from './campaign'
import { budgetTick } from './budget'
import { guardPollDrift, snapshotPop } from './pollguard'

const DRAG: Partial<Record<EventCategory, { key: Effect['key']; base: number; why: string }>> = {
  security: { key: 'securityCondition', base: -0.7, why: 'משבר ביטחוני מתמשך' },
  foreign: { key: 'intlRelations', base: -0.6, why: 'משבר דיפלומטי מתמשך' },
  society: { key: 'socialCohesion', base: -0.6, why: 'מחאה/משבר חברתי מתמשך' },
  religion: { key: 'socialCohesion', base: -0.5, why: 'מתח דת ומדינה מתמשך' },
  law: { key: 'publicTrust', base: -0.6, why: 'מחלוקת משפטית מתמשכת' },
  economy: { key: 'investment', base: -1.2, why: 'חוסר ודאות כלכלי מתמשך' },
}
const DEV_TEXT: Record<string, string[]> = {
  escalate: ['המצב מחריף והלחצים גוברים.', 'התפתחות חדשה מעמיקה את המשבר.'],
  calm: ['הצדדים מצליחים להרגיע במעט את המצב.', 'הלחצים פוחתים ויש התקדמות.'],
  steady: ['המשבר נמשך ללא שינוי מהותי.', 'המגעים נמשכים ללא פריצת דרך.'],
}

/** The Knesset term ends `termYears` after the last election (config/rules.json). */
function termEnded(s: GameState): boolean {
  const last = s.electionHistory.length ? s.electionHistory[s.electionHistory.length - 1].date : s.createdAt.slice(0, 10)
  return Date.parse(s.currentDate) >= Date.parse(last) + worldRules(s).termYears * 365.25 * 864e5
}

export interface TurnSummary { lines: string[] }

export function advanceTurn(input: GameState, opts: { force?: boolean; noEvent?: boolean } = {}): { state: GameState; summary: TurnSummary } {
  if (input.phase !== 'simulation') throw new GameError('אפשר להתקדם בזמן רק בשלב סימולציית הממשלה.', 'WRONG_PHASE')
  if (input.settings.paused) throw new GameError('הסימולציה מושהית. בטלו את ההשהיה כדי להתקדם.', 'PAUSED')
  const s = clone(input); const rng = new Rng(s)
  const cur = s.events.find(e => e.id === s.currentEventId)
  const lines: string[] = []
  if (cur && cur.status === 'pending') {
    if (!opts.force) throw new GameError('יש לקבל החלטה באירוע הנוכחי לפני התקדמות לתור הבא.', 'DECISION_REQUIRED')
    cur.status = 'ongoing'; cur.history.push({ date: s.currentDate, text: 'לא התקבלה החלטה – השחקן דילג קדימה בזמן. האירוע נותר פתוח.' })
    lines.push(`האירוע "${cur.title}" נותר ללא החלטה והמשבר נמשך.`)
  }
  const months = monthsOf(s.settings.turnLength)
  const prevInd = { ...s.indicators }; const before = snapshot(s)
  const bag: ReasonBag = new Map(); const approvalBefore = weightedApproval(s)
  const prevStatus = Object.fromEntries(s.parties.map(p => [p.id, p.status]))
  const prevDate = s.currentDate
  s.currentDate = advanceDate(s.currentDate, s.settings.turnLength); s.currentTurn += 1

  for (const d of applyScheduled(s)) { lines.push(`מימוש השפעה נדחית: ${d.label}`); for (const e of d.effects) addReason(bag, e.key, `מדיניות קודמת: ${d.label}`) }
  tickEconomy(s, months, rng); addReason(bag, 'inflation', 'התפתחות כלכלית טבעית'); addReason(bag, 'gdpGrowth', 'התפתחות כלכלית טבעית')

  // ongoing events evolve
  for (const e of s.events.filter(x => x.status === 'ongoing')) {
    const sevI = SEVERITY_ORDER.indexOf(e.severity)
    const drag = DRAG[e.category]
    if (drag) { const d = round1(drag.base * ((sevI + 1) / 2) * Math.min(1.5, Math.sqrt(months))); applyEffect(s, { key: drag.key, delta: d, reason: drag.why }); addReason(bag, drag.key, `${drag.why}: ${e.title}`) }
    if (e.category === 'coalition') for (const p of coalitionParties(s)) p.satisfaction = clamp(p.satisfaction - 1)
    const r = rng.next()
    let kind: 'escalate' | 'calm' | 'steady' = 'steady'
    if (r < 0.18) { kind = 'escalate'; e.severity = bumpSeverity(e.severity, 1) }
    else if (r < 0.5) { kind = 'calm'; e.severity = bumpSeverity(e.severity, -1) }
    const txt = rng.pick(DEV_TEXT[kind])
    e.history.push({ date: s.currentDate, text: txt })
    if (kind === 'calm' && sevI === 0 && rng.chance(0.6)) { e.status = 'resolved'; e.history.push({ date: s.currentDate, text: 'המשבר הוסדר ונסגר.' }); lines.push(`האירוע "${e.title}" נסגר.`) }
    else lines.push(`${e.title}: ${txt}`)
  }

  // budget cycle
  const crossedDec = new Date(prevDate).getUTCMonth() !== 11 && new Date(s.currentDate).getUTCMonth() === 11 && s.currentDate.slice(0, 4) !== '2026'
  if (crossedDec && s.economy.budgetApproved && coversNextCycle(s, Number(s.currentDate.slice(0, 4)) + 1)) lines.push('תקציב דו-שנתי: אין מחזור תקציב השנה.')
  else if (crossedDec && s.economy.budgetApproved) { s.economy.budgetApproved = false; lines.push('נפתח מחזור התקציב השנתי – יש לאשר תקציב.') }
  if (!s.economy.budgetApproved) s.economy.budgetOverdueMonths += months
  budgetTick(s, rng, lines) // Phase 98: the State Budget Law bill; AI governments submit it, a failed vote sets budgetFailed

  // party mood drift
  const perfNudge = (s.indicators.governmentPerformance - 50) * 0.2
  for (const p of coalitionParties(s)) {
    const pending = s.government.agreements.filter(a => a.fulfilled === null && (a.partyId === null || a.partyId === p.id)).length
    const dSat = ((55 + perfNudge - p.satisfaction) * 0.08 - pending * 0.6) * Math.min(2, Math.sqrt(months))
    p.satisfaction = clamp(round1(p.satisfaction + dSat))
    const share = p.seats / 120 * 100
    const poll = p.popularity > share * 1.2 ? -1 : 0
    p.loyalty = clamp(round1(p.loyalty + (58 + (s.indicators.publicSupport - 50) * 0.3 - p.loyalty) * 0.08 + poll))
    if (pending) addReason(bag, 'coalitionStability', `${p.shortName}: ${pending} הסכמים טרם יושמו`)
    p.status = derivedStatus(p)
    if (p.status !== prevStatus[p.id]) { p.reasonLog.unshift({ date: s.currentDate, text: `${STATUS_LABEL[prevStatus[p.id]]} → ${STATUS_LABEL[p.status]}${pending ? ` (הסכמים שלא יושמו: ${pending})` : ''}` }); p.reasonLog.length = Math.min(20, p.reasonLog.length) }
  }
  lines.push(...checkDepartures(s, rng, prevStatus))

  // national systems (Phase 5): security, foreign, media, local, advisors; polls move toward the electorate model
  const popBefore = snapshotPop(s)
  nationTick(s, months, rng)
  rosterTick(s, months, rng)
  normalizePopularity(s); guardPollDrift(s, popBefore, months); normalizePopularity(s) // Phase 98: ±2.5 seats/month, diminishing returns above 32
  lines.push(...worldTick(s, rng))
  lines.push(...blackSwanTick(s))
  lines.push(...aiTick(s, rng, prevDate))
  careerTick(s, Math.round((Date.parse(s.currentDate) - Date.parse(prevDate)) / (7 * 864e5)))
  recomputeDerived(s, prevInd, bag, approvalBefore)
  capOngoing(s)

  // player-scheduled elections
  if (s.settings.electionDate && s.currentDate >= s.settings.electionDate) {
    lines.push('הגיע מועד הבחירות שנקבע – נפתח קמפיין בחירות.')
    startCampaign(s, 'מועד בחירות שנקבע על ידי השחקן'); s.settings.electionDate = undefined; s.currentEventId = null
  } else if (termEnded(s)) {
    lines.push('תמה כהונת הכנסת – נפתח קמפיין בחירות.')
    startCampaign(s, 'סיום כהונת הכנסת'); s.currentEventId = null
  } else if (s.economy.budgetFailed) {
    lines.push('חוק התקציב נפל בהצבעה – הכנסת מתפזרת ונפתח קמפיין בחירות.')
    startCollapseCampaign(s, 'אי-אישור התקציב במועד')
    s.economy.budgetApproved = true; s.economy.budgetOverdueMonths = 0; s.economy.budgetFailed = false; delete s.economy.budgetPlan
    s.currentEventId = null
  } else if (s.indicators.coalitionStability < 8 && s.government.coalitionPartyIds.length === 0) {
    startCollapseCampaign(s, 'התפרקות הקואליציה'); lines.push('הקואליציה התפרקה לחלוטין – בחירות.')
  } else if (!opts.noEvent) {
    const ev = generateEvent(s, rng)
    s.events.push(ev); s.currentEventId = ev.id
    s.news.unshift({ id: uid('news'), date: s.currentDate, headline: ev.title, summary: ev.background.slice(0, 140), category: catOf(ev.category), severity: ev.severity, partyIds: ev.actors, outlet: 'הערכת מצב (בדיוני)' })
    s.news.length = Math.min(s.news.length, 150)
  }
  s.polls.push(pollPoint(s, rng)); s.polls = s.polls.slice(-40)
  s.indicatorHistory.push({ date: s.currentDate, turn: s.currentTurn, values: { ...s.indicators }, econ: { gdpGrowth: s.economy.gdpGrowth, inflation: s.economy.inflation, unemployment: s.economy.unemployment, deficit: s.economy.deficit } })
  const changes = diffChanges(before, snapshot(s), bag)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'system', text: `תור ${s.currentTurn}: ${changes.slice(0, 3).map(c => `${c.label} ${c.after > c.before ? '↑' : '↓'}`).join(', ') || 'ללא שינוי משמעותי'}` })
  s.lastReport = s.lastReport ? s.lastReport : null
  trimHistory(s)
  return { state: s, summary: { lines } }
}
