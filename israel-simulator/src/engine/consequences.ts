import rulesCfg from '../../config/rules.json'
import type { ConsequenceReport, Decision, DecisionOption, Effect, EffectKey, GameEvent, GameState, Headline, IndicatorChange } from '../types'
import { GameError } from '../types'
import { OUTLETS } from '../data/world'
import { govBiasFor } from './media'
import { CUSTOM_OPTION_SUFFIX, SEVERITY_ORDER } from './eventgen'
import { applyEffect, ECON_KEYS, INDICATOR_KEYS, INDICATOR_LABEL, DERIVED } from './economy'
import { interpretText, scaleEffects } from './interpret'
import { addReason, checkDepartures, reactGroups, reactParties, recomputeDerived, weightedApproval, type ReasonBag } from './politics'
import { majorityInfo } from './coalition'
import { Rng } from './rng'
import { clamp, clone, round1, uid } from '../utils/misc'
import { startCollapseCampaign } from './campaign'
import { scheduleChain } from './chains'
import { bumpStat } from './dirstats'
import { intlReact, refreshProfile } from './context'

export interface DecisionInput { optionId: string; customText?: string; extraInstructions?: string }

export function snapshot(s: GameState) { return { ...s.indicators, ...s.economy } as unknown as Record<EffectKey, number> }

export function diffChanges(before: Record<EffectKey, number>, after: Record<EffectKey, number>, bag: ReasonBag): IndicatorChange[] {
  const out: IndicatorChange[] = []
  for (const k of [...INDICATOR_KEYS, ...ECON_KEYS] as EffectKey[]) {
    if (Math.abs(after[k] - before[k]) < 0.05) continue
    out.push({ key: k, label: INDICATOR_LABEL[k], before: round1(before[k]), after: round1(after[k]), reasons: bag.get(k) ?? ['שינוי עקיף מהשפעות משולבות'] })
  }
  return out
}

/** Apply authored effects (with controlled noise) while recording reasons. */
export function applyEffects(s: GameState, effects: Effect[], vol: number, rng: Rng, bag: ReasonBag): Effect[] {
  const applied: Effect[] = []
  const hard = s.settings.difficulty === 'hard' ? 1.15 : s.settings.difficulty === 'easy' ? 0.9 : 1
  for (const e of effects) {
    if ((DERIVED as EffectKey[]).includes(e.key)) continue
    const noise = 1 + rng.range(-1, 1) * vol * 0.35
    const bad = (e.key === 'inflation' || e.key === 'unemployment' || e.key === 'deficit' || e.key === 'debt' || e.key === 'costOfLiving' || e.key === 'housingIndex') ? e.delta > 0 : e.delta < 0
    const delta = Math.round(e.delta * noise * (bad ? hard : 1) * 100) / 100
    if (delta === 0) continue
    const ae = { ...e, delta }
    applyEffect(s, ae); applied.push(ae)
    addReason(bag, e.key, e.reason)
  }
  return applied
}

const POS = ['הממשלה הציגה נחישות', 'מהלך מדיני שזכה לתשואות חלקיות', 'התגובה מחזקת את אחיזת הממשלה']
const NEG = ['מהלך שנוי במחלוקת מעורר ביקורת', 'הממשלה תחת אש בעקבות ההחלטה', 'ההחלטה מעמיקה את הקרעים']
const NEU = ['הממשלה הכריעה, התגובות מעורבות', 'ההחלטה התקבלה בשקט יחסי']

export function makeHeadlines(s: GameState, title: string, optTitle: string, score: number, rng: Rng): Headline[] {
  const big = OUTLETS.filter(o => o.reach >= 60 && o.orientation !== 'none'); const bias = (o: typeof OUTLETS[number]) => govBiasFor(s, o)
  const warm = [...big].sort((a, b) => bias(b) - bias(a) || a.id.localeCompare(b.id))[0]; const cold = [...big].sort((a, b) => bias(a) - bias(b) || a.id.localeCompare(b.id))[0]
  const picks = [OUTLETS[0], warm, cold].filter((o, i, arr) => arr.findIndex(x => x.id === o.id) === i)
  return picks.map(o => {
    const sc = score + bias(o) * 3
    const tone = sc > 1 ? 'positive' : sc < -1 ? 'negative' : 'neutral'
    const pool = tone === 'positive' ? POS : tone === 'negative' ? NEG : NEU
    return { id: uid('hl'), outlet: o.name, tone, headline: `${title}: ${optTitle} – ${rng.pick(pool)}` } as Headline
  })
}

export function buildOption(event: GameEvent, input: DecisionInput): { option: DecisionOption; interpretation: string; customText?: string } {
  const base = event.availableDecisions.find(d => d.id === input.optionId)
  if (!base) throw new GameError('אפשרות ההחלטה לא נמצאה באירוע הנוכחי.', 'MISSING_OPTION')
  let option: DecisionOption = { ...base, stance: { ...base.stance }, effects: base.effects.map(e => ({ ...e })) }
  let interpretation = ''
  let customText: string | undefined
  if (input.optionId.endsWith(CUSTOM_OPTION_SUFFIX)) {
    customText = (input.customText ?? '').trim()
    if (customText.length < 3) throw new GameError('יש לנסח את ההחלטה המותאמת אישית (לפחות כמה מילים).', 'EMPTY_CUSTOM')
    const it = interpretText(customText)
    option = { ...option, title: customText.length > 60 ? customText.slice(0, 57) + '…' : customText, description: customText, stance: it.stance, effects: it.effects, volatility: it.volatility, resolveChance: it.resolveChance }
    interpretation = `פירוש ההחלטה: ${it.notes.join(' · ')}`
    if (!it.recognised) option.effects = [{ key: 'publicTrust', delta: -0.5, reason: 'החלטה לא ממוקדת נתפסת כהססנות' }]
  } else interpretation = `נבחרה: ${option.title}`
  const extra = (input.extraInstructions ?? '').trim()
  if (extra) {
    const it = interpretText(extra)
    for (const [k, v] of Object.entries(it.stance) as [keyof typeof option.stance, number][]) option.stance[k] = Math.round(((option.stance[k] ?? 0) + v * 0.6) / (option.stance[k] === undefined ? 1 : 1.3))
    option.effects.push(...scaleEffects(it.effects, 0.5, 'הנחיה נוספת: '))
    interpretation += ` · הנחיות נוספות: ${it.notes.join(', ')}`
  }
  return { option, interpretation, customText }
}

/** Stage B: pure processing. Returns new state – callers commit only after success. */
/** Phase D-C: explicit party consequences of an option (visible in the report as reasons). */
function applyPartyFx(s: GameState, event: GameEvent, option: DecisionOption, bag: ReasonBag) {
  for (const f of option.partyFx ?? []) {
    const targets = f.who === 'actors' ? s.parties.filter(p => event.actors.includes(p.id)) : s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id))
    for (const p of targets) { p[f.k] = clamp(round1(p[f.k] + f.d)); addReason(bag, 'coalitionStability', `${p.shortName}: ${f.k === 'satisfaction' ? 'שביעות רצון' : f.k === 'loyalty' ? 'נאמנות' : 'אחדות'} ${f.d > 0 ? '+' : ''}${f.d} (${option.title.slice(0, 30)})`) }
  }
}

export function processDecision(input: GameState, d: DecisionInput): { state: GameState; report: ConsequenceReport } {
  if (input.phase !== 'simulation') throw new GameError('אפשר לקבל החלטות רק בשלב סימולציית הממשלה.', 'WRONG_PHASE')
  const s = clone(input)
  const event = s.events.find(e => e.id === s.currentEventId)
  if (!event) throw new GameError('אין אירוע פעיל לקבלת החלטה.', 'NO_EVENT')
  if (event.status !== 'pending') throw new GameError('כבר התקבלה החלטה באירוע זה. יש להתקדם לתור הבא.', 'ALREADY_DECIDED')
  const rng = new Rng(s)
  const { option, interpretation, customText } = buildOption(event, d)
  const bag: ReasonBag = new Map()
  const before = snapshot(s); const prevInd = { ...s.indicators }
  const approvalBefore = weightedApproval(s)
  const prevStatus = Object.fromEntries(s.parties.map(p => [p.id, p.status]))

  const applied = applyEffects(s, option.effects, option.volatility, rng, bag)
  applyPartyFx(s, event, option, bag)
  scheduleChain(s, event, d.optionId)
  const ctx = { actors: event.actors, fulfills: option.fulfills, strength: 1, label: option.title.slice(0, 40) }
  const pr = reactParties(s, option.stance, ctx, bag)
  const groups = reactGroups(s, option.stance, applied, ctx, bag)
  const intl = intlReact(s, option.stance, option.title.slice(0, 40))
  const departures = checkDepartures(s, rng, prevStatus)
  recomputeDerived(s, prevInd, bag, approvalBefore)
  refreshProfile(s)

  // status resolution
  const sev = SEVERITY_ORDER.indexOf(event.severity)
  const resolved = !event.persistent || rng.chance(clamp(option.resolveChance * (1 - sev * 0.07), 0.05, 0.95))
  event.status = resolved ? 'resolved' : 'ongoing'
  if (resolved) bumpStat(s, 'crisesResolved')
  const longTerm: string[] = []
  if (!resolved) longTerm.push(`האירוע "${event.title}" נותר פתוח ויחזור להשפיע על התורות הבאים.`)
  event.history.push({ date: s.currentDate, text: `החלטה: ${option.title}. ${resolved ? 'האירוע נסגר.' : 'האירוע נמשך.'}` })
  if (event.templateId === 'budget-negotiation' && resolved) { s.economy.budgetApproved = true; s.economy.budgetOverdueMonths = 0; longTerm.push('התקציב אושר.') }
  if (event.templateId === 'no-confidence') {
    const m = majorityInfo(s)
    // a newly formed government is rarely toppled at once (config/rules.json: noConfidenceGrace*)
    const age = s.government.formationDate ? (Date.parse(s.currentDate) - Date.parse(s.government.formationDate)) / (30.44 * 864e5) : 99
    const grace = age < rulesCfg.noConfidenceGraceMonths ? rulesCfg.noConfidenceGraceFactor : 1
    const pFail = grace * clamp(0.5 - m.margin * 0.06 - (m.reliable - 61) * 0.03 + (option.kind === 'firm' ? -0.05 : option.kind === 'negotiate' ? -0.1 : 0), 0.03, 0.95)
    if (rng.chance(pFail)) {
      longTerm.push('הצעת האי-אמון עברה – הממשלה נפלה והכנסת פוזרה. נפתח קמפיין בחירות.')
      startCollapseCampaign(s, 'הצעת אי-אמון עברה בכנסת')
    } else { longTerm.push('הצעת האי-אמון נדחתה.'); bumpStat(s, 'noConfSurvived') }
  }
  capOngoing(s)
  for (const dep of departures) longTerm.push(dep)
  const unf = s.government.agreements.filter(a => a.fulfilled === false)
  if (unf.length) longTerm.push(`הסכמים שהופרו: ${unf.length}. השותפים עלולים לדרוש ויתורים.`)

  const coalAlign = pr.coalition.length ? pr.coalition.reduce((a, r) => a + r.alignment, 0) / pr.coalition.length : 0
  const after = snapshot(s)
  const changes = diffChanges(before, after, bag)
  const dSupport = s.indicators.publicSupport - prevInd.publicSupport
  const headlines = makeHeadlines(s, event.title, option.title, dSupport + coalAlign * 2, rng)
  for (const h of headlines) s.news.unshift({ id: uid('news'), date: s.currentDate, headline: h.headline, summary: `פורסם ב${h.outlet}`, category: catOf(event.category), severity: event.severity, partyIds: event.actors, outlet: h.outlet })
  s.news.length = Math.min(s.news.length, 150)

  const hostile = pr.oppositionHostility
  const oppositionSummary = hostile > 0.5 ? 'האופוזיציה מנהלת מתקפה פרלמנטרית ותקשורתית, ומגבשת פעולה משותפת.' : hostile > 0.1 ? 'האופוזיציה מבקרת אך ללא מהלך משותף.' : 'האופוזיציה מגיבה במתינות ומחפשת הזדמנות לשיתוף פעולה נקודתי.'
  const econNote = ECON_KEYS.some(k => Math.abs(after[k] - before[k]) > 0.05) ? 'המהלך משפיע על המשק; השפעות עקיפות נוספות יופיעו בטיקים הקרובים.' : 'אין השפעה כלכלית ישירה מיידית.'

  const decision: Decision = {
    id: uid('dec'), eventId: event.id, turn: s.currentTurn, date: s.currentDate, optionKind: option.kind, title: option.title,
    description: option.description, customText, extraInstructions: d.extraInstructions?.trim() || undefined,
    consequenceSummary: changes.slice(0, 6).map(c => `${c.label}: ${c.before} → ${c.after}`), selectedByPlayer: true,
  }
  s.historicalDecisions.push(decision)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'decision', text: `${event.title}: ${option.title}` })
  const report: ConsequenceReport = {
    decisionId: decision.id, turn: s.currentTurn, date: s.currentDate, eventTitle: event.title, interpretation, changes,
    coalitionReactions: pr.coalition, oppositionReactions: pr.opposition, oppositionSummary, groups, headlines,
    economicNote: econNote, longTerm, departures, overridden: false, intl,
  }
  s.lastReport = report
  return { state: s, report }
}

export const catOf = (c: GameEvent['category']): 'politics' | 'security' | 'economy' | 'society' | 'foreign' =>
  c === 'security' ? 'security' : c === 'foreign' ? 'foreign' : c === 'economy' ? 'economy' : c === 'society' || c === 'religion' ? 'society' : 'politics'

/** Maximum five ongoing events besides the current main event; the weakest fades. */
export function capOngoing(s: GameState) {
  const ongoing = s.events.filter(e => e.status === 'ongoing' && e.id !== s.currentEventId)
  const cur = s.events.find(e => e.id === s.currentEventId)
  const list = cur?.status === 'ongoing' ? [...ongoing, cur] : ongoing
  while (list.length > 5) {
    list.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || a.date.localeCompare(b.date))
    const f = list.shift()!
    f.status = 'resolved'; f.history.push({ date: s.currentDate, text: 'האירוע דעך, ירד בחשיבותו ונסגר (מגבלת 5 אירועים מתמשכים).' })
  }
}

/** Keep long games light: old resolved items are dropped (counts live in config-free constants below). */
const KEEP = { resolvedEvents: 80, indicatorHistory: 300, historicalDecisions: 200, timeline: 400, closedBills: 60, closedStorylines: 60 }
export function trimHistory(s: GameState) {
  const resolved = s.events.filter(e => e.status === 'resolved' && e.id !== s.currentEventId)
  if (resolved.length > KEEP.resolvedEvents) { const drop = new Set(resolved.slice(0, resolved.length - KEEP.resolvedEvents).map(e => e.id)); s.events = s.events.filter(e => !drop.has(e.id)) }
  if (s.indicatorHistory.length > KEEP.indicatorHistory) s.indicatorHistory = s.indicatorHistory.slice(-KEEP.indicatorHistory)
  if (s.historicalDecisions.length > KEEP.historicalDecisions) s.historicalDecisions = s.historicalDecisions.slice(-KEEP.historicalDecisions)
  if (s.timeline.length > KEEP.timeline) s.timeline = s.timeline.slice(-KEEP.timeline)
  const closedB = s.bills.filter(b => b.stage === 'passed' || b.stage === 'failed' || b.stage === 'withdrawn')
  if (closedB.length > KEEP.closedBills) { const drop = new Set(closedB.slice(0, closedB.length - KEEP.closedBills).map(b => b.id)); s.bills = s.bills.filter(b => !drop.has(b.id)) }
  const closedS = s.storylines.filter(x => x.status === 'resolved' || x.status === 'cancelled')
  if (closedS.length > KEEP.closedStorylines) { const drop = new Set(closedS.slice(0, closedS.length - KEEP.closedStorylines).map(x => x.id)); s.storylines = s.storylines.filter(x => !drop.has(x.id)) }
}
