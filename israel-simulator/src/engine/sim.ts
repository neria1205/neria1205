import { majorityInfo } from './coalition'
import { CE, EL_ACTIONS, elTargets, electionStage, formTargets, getEl, subStage } from './dirElection'
import { applyRosterMode, type RosterMode } from './roster'
import { economicShock, securityShock } from './nation'
import { approveBudget } from './policy'
import { openBills } from './meetings'
import { buildBriefing, DIR_ACTIONS } from './director'
import { projectVote } from './parliament'
import { availableActions61, trustOf, withYou } from './career61'
import { applyAction } from './actions'
import { botTurn, newBot } from './bot'
/**
 * Headless simulation runner (no UI). Plays a world forward with a simple auto-pilot and checks invariants every tick.
 * Deterministic: the same seed and options always give the same summary. Used by `npm run sim` and by tests.
 */
import type { GameState } from '../types'
import { newDefaultGame } from './scenario38'
import { advanceTurn } from './turn'
import { confirmElection, holdElection } from './campaign'
import { confirmGovernment } from './formation'
import { setPrimeMinister } from './government'
import { processDecision } from './consequences'
import { checkConsistency } from './coalition'
import { startCampaign } from './campaign'
import { Rng } from './rng'
import { logEvent } from './log'
import { CUSTOM_OPTION_SUFFIX } from './eventgen'

export interface SimOptions { years: number; seed: number; /** run the test bot player (career) */ bot?: boolean; roster?: RosterMode }
export interface SimSummary {
  seed: number; years: number; weeks: number
  governments: { from: string; pm: string; coalitionSeats: number; parties: string[] }[]
  elections: { date: string; knesset: number; seats: Record<string, number> }[]
  majorEvents: { date: string; text: string }[]
  /** every AI decision (strategy change, defection, split, merger) with its stored reason */
  /** career bot result (when SimOptions.bot) */
  career?: { style: string; peak: string; final: string; becamePM: boolean; firstPm?: string; stages: { date: string; stage: string }[]; weeks: number }
  aiDecisions: { date: string; kind: string; text: string }[]
  earlyElections: number
  violations: string[]
  final: GameState
}

/** Automatic coalition formation: the largest party's leader, then the ideologically nearest parties until 61. */
function autoForm(s: GameState): boolean {
  const ranked = [...s.parties].filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))
  // the president gives the mandate first to a career player who leads a party with a realistic chance
  const mine = s.career?.personId ? ranked.find(p => p.leaderId === s.career!.personId) : undefined
  if (mine && mine.seats >= ranked[0].seats * 0.6 && ranked[0].id !== mine.id) ranked.splice(ranked.indexOf(mine), 1), ranked.unshift(mine)
  for (const lead of ranked.slice(0, 4)) {
    if (!lead.leaderId) continue
    try {
      s.government.primeMinisterId = null
      setPrimeMinister(s, lead.leaderId)
      const near = ranked.filter(p => p.id !== lead.id).sort((a, b) => Math.abs(a.spectrum - lead.spectrum) - Math.abs(b.spectrum - lead.spectrum) || a.id.localeCompare(b.id))
      const co = [lead]; let seats = lead.seats
      for (const p of near) { if (seats >= 61) break; co.push(p); seats += p.seats }
      s.government.coalitionPartyIds = co.map(p => p.id); s.government.externalSupportPartyIds = []
      s.government.minorityAccepted = seats < 61
      confirmGovernment(s)
      return true
    } catch { /* try the next candidate */ }
  }
  return false
}

export function invariantViolations(s: GameState, prev?: { date: string; seq: number }): string[] {
  const v: string[] = []
  for (const e of checkConsistency(s)) v.push(`עקביות: ${e}`)
  const seats = s.parties.reduce((t, p) => t + p.seats, 0); if (seats !== 120) v.push(`סך המנדטים ${seats}`)
  if (s.phase === 'simulation' && !s.government.primeMinisterId) v.push('אין ראש ממשלה בשלב הסימולציה')
  const seen = new Set<string>()
  for (const m of s.members.filter(x => x.status === 'active')) { if (seen.has(m.id)) v.push(`ח"כ כפול: ${m.id}`); seen.add(m.id); if (!s.parties.some(p => p.id === m.currentPartyId)) v.push(`ח"כ ללא מפלגה: ${m.id}`) }
  for (const p of s.politicians) if (p.partyId && !s.parties.some(x => x.id === p.partyId)) v.push(`פוליטיקאי במפלגה לא קיימת: ${p.id}`)
  for (const [k, x] of Object.entries(s.economy)) if (typeof x === 'number' && !Number.isFinite(x)) v.push(`תקציב/כלכלה לא סופיים: ${k}`)
  for (const [k, x] of Object.entries(s.indicators)) if (!Number.isFinite(x)) v.push(`אינדיקטור לא סופי: ${k}`)
  const nt = s.nation
  if (nt) { for (const [k, x] of Object.entries(nt.security)) if (typeof x === 'number' && (!Number.isFinite(x) || x < -0.001 || x > 100.001)) v.push(`ביטחון לא תקין: ${k}=${x}`); if (nt.capital < -0.001) v.push('הון פוליטי שלילי') }
  if (prev && Date.parse(s.currentDate) < Date.parse(prev.date)) v.push('הזמן חזר אחורה')
  let last = 0; let lastDate = ''
  for (const e of s.log) { if (e.seq <= last) v.push('לוג לא ניתן לשחזור (seq)'); last = e.seq; if (lastDate && Date.parse(e.date) < Date.parse(lastDate)) v.push('לוג לא ניתן לשחזור (תאריך)'); lastDate = e.date }
  return v
}

export function runSim(o: SimOptions): SimSummary {
  let s = newDefaultGame(`sim-${o.seed}`, o.seed)
  if (o.roster) applyRosterMode(s, o.roster)
  s.settings.turnLength = 'week'
  const bot = o.bot ? newBot(o.seed) : null
  const stages: { date: string; stage: string }[] = []; let firstPm: string | undefined
  if (bot) { s = applyAction(s, { type: 'CAREER_START', name: 'שחקן הבוט' }).world; stages.push({ date: s.currentDate, stage: '1.1' }) }
  const pilot = new Rng({ rngState: (o.seed ^ 0x5bd1e995) >>> 0 })
  const governments: SimSummary['governments'] = []; const elections: SimSummary['elections'] = []; const majorEvents: SimSummary['majorEvents'] = []
  const violations: string[] = []
  const aiDecisions: SimSummary['aiDecisions'] = []; let seenSeq = 0; let earlyElections = 0
  const end = Date.parse(s.currentDate) + o.years * 365.25 * 864e5
  let weeks = 0, guard = 0
  const noteGov = () => { const pm = s.politicians.find(p => p.id === s.government.primeMinisterId)?.name ?? '—'; governments.push({ from: s.currentDate, pm, coalitionSeats: s.government.coalitionPartyIds.reduce((t, id) => t + (s.parties.find(p => p.id === id)?.seats ?? 0), 0), parties: s.government.coalitionPartyIds.map(id => s.parties.find(p => p.id === id)?.shortName ?? id) }) }
  if (s.phase === 'simulation') noteGov()
  let prev = { date: s.currentDate, seq: 0 }
  while (Date.parse(s.currentDate) < end && guard++ < o.years * 80) {
    const before = s.phase
    if (s.phase === 'campaign') {
      holdElection(s); confirmElection(s, s.campaign!.proposal!)
      elections.push({ date: s.currentDate, knesset: s.currentKnesset, seats: Object.fromEntries(s.parties.filter(p => p.seats > 0).map(p => [p.shortName, p.seats])) })
    } else if (s.phase === 'formation') {
      if (autoForm(s)) { noteGov() } else { startCampaign(s, 'כשל בהרכבת ממשלה'); logEvent(s, 'system', 'formation', 'הרכבת הממשלה נכשלה – בחירות חוזרות') }
    } else if (s.phase === 'simulation') {
      const e = s.events.find(x => x.id === s.currentEventId)
      if (e && e.status === 'pending') {
        const opts = e.availableDecisions.filter(d => !d.id.endsWith(CUSTOM_OPTION_SUFFIX))
        s = processDecision(s, { optionId: pilot.pick(opts).id }).state
        if (e.severity === 'critical' || e.severity === 'high') majorEvents.push({ date: s.currentDate, text: `${e.title} (${e.severity})` })
      }
      // the bot player passes the budget most of the time; failing it is a legitimate cause of early elections
      if (s.phase === 'simulation' && !s.economy.budgetApproved && pilot.chance(0.12)) s = approveBudget(s).state
      if (bot && s.phase === 'simulation') s = botTurn(s, bot)
      if (s.phase === 'simulation') { s = advanceTurn(s, { force: true }).state; weeks++ }
    }
    if (s.career && s.career.subStage !== (stages[stages.length - 1]?.stage ?? '')) { stages.push({ date: s.currentDate, stage: s.career.subStage }); if (s.career.subStage === '3.4' && !firstPm) firstPm = s.currentDate }
    for (const l of s.log) if (l.seq > seenSeq) { seenSeq = l.seq; if (l.source === 'ai') aiDecisions.push({ date: l.date, kind: l.kind, text: l.text }) }
    for (const x of invariantViolations(s, prev)) if (violations.length < 50) violations.push(`${s.currentDate}: ${x}`)
    prev = { date: s.currentDate, seq: s.log.length ? s.log[s.log.length - 1].seq : 0 }
    if (before === 'simulation' && s.phase === 'campaign') earlyElections += s.campaign && !/סיום כהונת/.test(s.campaign.reason) ? 1 : 0
    if (before === 'simulation' && s.phase === 'campaign') majorEvents.push({ date: s.currentDate, text: 'נפתח קמפיין בחירות' })
  }
  return { seed: o.seed, years: o.years, weeks, governments, elections, majorEvents, aiDecisions, earlyElections, violations, final: s, career: s.career ? { style: bot!.style, peak: s.career.peak, final: s.career.subStage, becamePM: s.career.peak === '3.4', firstPm, stages, weeks: s.career.weeks } : undefined }
}

/** Controlled experiment (docs: Phase 5 done-when): identical worlds, one gets an economic or security shock. */
export interface ShockResult { label: string; avgPoll: number; coalitionPoll: number; coalitionSeats: number; stability: number; loyalty: number; publicSupport: number; econ: number; sec: number }
export function shockExperiment(seed: number, months = 12): ShockResult[] {
  const run = (label: string, shock?: (s: GameState) => void): ShockResult => {
    let s = newDefaultGame(`shock-${seed}`, seed); s.settings.turnLength = 'month'
    for (let i = 0; i < 3 && s.phase === 'simulation'; i++) s = advanceTurn(s, { force: true }).state
    if (shock) shock(s)
    let acc = 0, cnt = 0
    for (let i = 0; i < months && s.phase === 'simulation'; i++) { s = advanceTurn(s, { force: true }).state; acc += s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id)).reduce((a, p) => a + p.popularity, 0); cnt++ }
    const co = s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id))
    const poll = s.polls.at(-1)
    const seats = poll ? co.reduce((a, p) => a + (poll.seats[p.id] ?? 0), 0) : 0
    const r1 = (x: number) => Math.round(x * 10) / 10
    return { label, avgPoll: Math.round((acc / Math.max(1, cnt)) * 10) / 10, coalitionPoll: r1(co.reduce((a, p) => a + p.popularity, 0)), coalitionSeats: seats, stability: r1(s.indicators.coalitionStability), loyalty: r1(co.reduce((a, p) => a + p.loyalty, 0) / Math.max(1, co.length)), publicSupport: r1(s.indicators.publicSupport), econ: r1(s.indicators.economyCondition), sec: r1(s.indicators.securityCondition) }
  }
  const fixed = () => new Rng({ rngState: 12345 })
  return [
    run('בסיס (ללא זעזוע)'),
    run('זעזוע כלכלי (מיתון)', s => { economicShock(s, 4, 'מיתון עולמי (ניסוי)'); s.economy.inflation = Math.min(25, s.economy.inflation + 3) }),
    run('זעזוע ביטחוני (הסלמה בצפון)', s => { s.nation!.security.readiness = 35; securityShock(s, fixed(), 'north', 30) }),
  ]
}

/** Phase 61-A: a test bot plays the monthly career loop (backbench MK) and the world must stay consistent. */
export function runCareer61Sim(seed: number, months: number, difficulty: 'easy' | 'normal' | 'hard' = 'normal', opening: 'backbench' | 'founder' | 'activist' = 'backbench', weekly?: string) {
  const plan = (['climb', 'challenge', 'found'] as const)[Math.abs(seed) % 3]
  let s = newDefaultGame(`c61-${seed}`, seed)
  const party = [...s.parties].filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => a.seats - b.seats)[Math.abs(seed) % 3] ?? s.parties[0]
  s = applyAction(s, { type: 'CAREER61_START', name: 'שחקן הבוט', opening, background: (['military', 'local', 'media', 'academia', 'business', 'activism', 'law'] as const)[Math.abs(seed) % 7], difficulty, partyId: opening === 'backbench' ? party.id : undefined, weekly }).world
  const violations: string[] = []; const pilot = new Rng({ rngState: (seed ^ 0x9e3779b1) >>> 0 }); const series: number[] = []; const estats = { elections: 0, listActs: 0, formActs: 0, mandate: 0 }
  for (let m = 0; m < months; m++) {
    if (s.phase !== 'simulation') { s = playCareerElection(s, pilot, estats); if ((s.phase as string) !== 'simulation') { for (let g = 0; g < 6 && s.phase !== 'simulation'; g++) { if (s.phase === 'campaign') { holdElection(s); confirmElection(s, s.campaign!.proposal!) } else if (s.phase === 'formation') { if (!autoForm(s)) startCampaign(s, 'כשל בהרכבת ממשלה') } } } }
    const e = s.events.find(x => x.id === s.currentEventId)
    if (s.phase === 'simulation' && e && e.status === 'pending') s = processDecision(s, { optionId: pilot.pick(e.availableDecisions.filter(d => !d.id.endsWith(CUSTOM_OPTION_SUFFIX))).id }).state
    if (s.career61 && !s.career?.legacy) {
      const max = s.career61.actionsMax; const c = s.career!
      const PRIO: Record<string, string[]> = {
        t1: ['joinParty', 'joinMovement', 'media', 'recruit', 'meetLeader', 'runCouncil', 'primaries', 'localAlliance', 'listCampaign', 'branch', 'committee', 'book'],
        t2: [...(plan === 'challenge' ? ['challengeLeader', 'recruit', 'struggle'] : []), ...(plan === 'found' ? ['foundParty', 'media', 'book'] : []), 'ministryWork', 'meetLeader', 'speech', 'ally', 'hearing', 'media', 'question', 'book'],
        t3: ['rally', 'partyMedia', 'pressure', 'media'],
      }
      for (let i = 0; i < max; i++) {
        const open = availableActions61(s).filter(a => !a.blocked)
        const target = s.members.filter(x => x.status === 'active' && x.id !== c.personId && trustOf(s, x.id) < 60).sort((a, b) => trustOf(s, b.id) - trustOf(s, a.id))[0]
        const isMk = s.members.some(x => x.id === c.personId && x.status === 'active')
        try {
          if (i === 0 && m % 3 === 0 && open.some(a => a.kind === 'background')) s = applyAction(s, { type: 'CAREER61_ACT', act: open.find(a => a.kind === 'background')!.id }).world
          else if (i === max - 1 && isMk && m % 2 === 0) {
            const own = s.bills.find(b => b.author === 'player' && !['passed', 'failed', 'withdrawn'].includes(b.stage))
            if (!own) s = applyAction(s, { type: 'CAREER61_BILL', topic: pilot.pick(['economy', 'security', 'religion', 'judiciary', 'society'] as const), title: `הצעת חוק לבדיקה מספר ${m + 1}`, position: pilot.int(-60, 60), cost: 0.2 }).world
            else if (projectVote(s, own).for > projectVote(s, own).against || m % 4 === 2) s = applyAction(s, { type: 'CAREER61_BILL_STEP', billId: own.id }).world
            else s = applyAction(s, { type: 'CAREER61_PUBLIC', kind: pilot.pick(['post', 'tour'] as const) }).world
          }
          else if (i === max - 1 && target) {
            const bill = openBills(s)[0]
            s = bill ? applyAction(s, { type: 'CAREER61_MEET', targetId: target.id, intent: pilot.pick(['support', 'commitment', 'pressure'] as const), billId: bill.id }).world : applyAction(s, { type: 'CAREER61_ACT', act: 'talk', targetId: target.id }).world
          }
          else {
            const order = PRIO[c.tier === 1 ? 't1' : c.tier === 2 ? 't2' : 't3']; const careerOpen = open.filter(a => a.kind === 'career' && a.id !== 'retire' && a.id !== 'challengeLeader' && a.id !== 'foundParty' || (a.id === 'challengeLeader' && plan === 'challenge') || (a.id === 'foundParty' && plan === 'found'))
            const pickA = order.map(id => careerOpen.find(a => a.id === id)).find(Boolean) ?? (careerOpen.length ? pilot.pick(careerOpen) : undefined)
            if (pickA) s = applyAction(s, { type: 'CAREER61_ACT', act: pickA.id, partyId: pickA.id === 'joinParty' ? s.parties.filter(p => p.seats > 4 && p.kind !== 'faction')[Math.abs(seed) % 3]?.id : undefined }).world
          }
        } catch { /* a blocked action simply costs nothing */ }
      }
    }
    s = applyAction(s, { type: 'CAREER61_END_MONTH' }).world
    series.push(withYou(s).count)
    for (const x of invariantViolations(s, { date: '', seq: 0 })) if (violations.length < 20) violations.push(`${s.currentDate}: ${x}`)
  }
  return { final: s, violations, series, stage: s.career?.subStage, elections: estats, tracks: s.career61?.tracks ?? {}, ending: s.career61?.ending }
}

/** Phase D-A..C: a bot plays the monthly director loop (acts on suggestions, decides events, ends months); the world must stay consistent. */
export function runDirectorSim(seed: number, months: number) {
  let s = applyAction(newDefaultGame(`dir-${seed}`, seed), { type: 'DIRECTOR_START' }).world
  const violations: string[] = []; const pilot = new Rng({ rngState: (seed ^ 0x51ed270b) >>> 0 })
  const stats = { elections: 0, elActions: 0, elFormed: 0, kingmaker: 0, months: 0, quiet: 0, chained: 0, moves: 0, actions: 0, failed: 0, objDone: 0, objExpired: 0, achievements: 0, cats: new Set<string>() }
  for (let m = 0; m < months; m++) {
    if (s.phase !== 'simulation') { s = playElectionCycle(s, pilot, stats); for (const x of invariantViolations(s, { date: '', seq: 0 })) if (violations.length < 20) violations.push(`${s.currentDate}: ${x}`) }
    if (s.phase !== 'simulation') break
    if (!s.director) s = applyAction(s, { type: 'DIRECTOR_START' }).world
    const e = s.events.find(x => x.id === s.currentEventId)
    if (e && e.status === 'pending') { stats.cats.add(e.category); s = processDecision(s, { optionId: pilot.pick(e.availableDecisions.filter(d => !d.id.endsWith(CUSTOM_OPTION_SUFFIX))).id }).state }
    if (s.phase !== 'simulation') continue // the decision toppled the government: the next loop iteration runs the election
    const b = buildBriefing(s)
    for (let i = 0; i < s.director!.actionsMax; i++) {
      const o = b.opportunities[i]; const def = o ? DIR_ACTIONS.find(x => x.id === o.act) : pilot.pick(DIR_ACTIONS.filter(x => x.target === 'none'))
      try { s = applyAction(s, { type: 'DIRECTOR_ACT', act: def!.id, target: o?.target }).world; stats.actions++ } catch { stats.failed++ }
    }
    s = applyAction(s, { type: 'DIRECTOR_END_MONTH' }).world; stats.months++
    const r = s.director!.report!; if (r.quiet) stats.quiet++; if (r.event?.chained) stats.chained++; stats.moves += r.moves?.length ?? 0
    for (const x of invariantViolations(s, { date: '', seq: 0 })) if (violations.length < 20) violations.push(`${s.currentDate}: ${x}`)
    if (s.events.filter(x => x.status === 'pending').length > 1) violations.push(`${s.currentDate}: more than one pending decision`)
  }
  stats.objDone = s.director?.objDone?.filter(x => x.status === 'done').length ?? 0; stats.objExpired = s.director?.objDone?.filter(x => x.status === 'expired').length ?? 0; stats.achievements = Object.keys(s.director?.achievements ?? {}).length
  return { final: s, violations, stats }
}

/** Phase D-E: the bot plays one whole election cycle through the director actions (campaign months, election night, negotiation, government). */
/** Phase 61-D: the career bot plays its own election cycle through the same ops as the UI. */
function playCareerElection(input: GameState, pilot: Rng, stats: { elections: number; listActs: number; formActs: number; mandate: number }): GameState {
  let s = applyAction(input, { type: 'DIRECTOR_ELECTION', op: 'sync' }).world
  for (let guard = 0; guard < 40 && s.phase !== 'simulation' && getEl(s); guard++) {
    const st = electionStage(s); const e = getEl(s)!
    if (st === 'campaign') {
      if (!e.role) { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'auto' }).world; continue }
      const sub = subStage(e)
      for (let i = 0; i < e.actionsMax; i++) {
        const open = e.slot ? CE.listActions.filter(a => a.stages.includes(sub)) : EL_ACTIONS.filter(a => a.stages.includes(sub))
        const pref = e.slot ? ['listFight', 'leaderPledge', 'personalCampaign', 'partyRally'] : []; const def = (pref.map(id => open.find(a => a.id === id)).find(Boolean) ?? pilot.pick(open as { id: string; target?: string }[])) as { id: string; target?: string }; const t = e.slot || !(def as { target?: string }).target || (def as { target?: string }).target === 'none' ? undefined : pilot.pick(elTargets(s, def as never))?.id
        try { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'act', act: def.id, target: t }).world; stats.listActs++ } catch { /* funds or target missing */ }
      }
      s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'month' }).world
    } else if (st === 'night') { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'confirm' }).world; stats.elections++ }
    else if (st === 'formation' && e.recs) { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'recsAuto' }).world }
    else if (st === 'formation') {
      stats.mandate++
      for (let i = 0; i < e.actionsMax; i++) {
        const act = pilot.pick(['invite', 'invite', 'external'] as const); const tg = formTargets(s, act)[0]; if (!tg) continue
        try { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'form', act, target: tg.id }).world; stats.formActs++ } catch { /* refused */ }
      }
      const m = majorityInfo(s)
      s = m.paper >= 61 ? applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'finalize' }).world : applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'formEnd' }).world
    } else break
  }
  return s
}

function playElectionCycle(input: GameState, pilot: Rng, stats: { elections: number; elActions: number; elFormed: number; kingmaker: number }): GameState {
  let s = applyAction(input, { type: 'DIRECTOR_ELECTION', op: 'sync' }).world
  for (let guard = 0; guard < 40 && s.phase !== 'simulation'; guard++) {
    const st = electionStage(s); const e = s.director!.election!
    if (st === 'campaign') {
      const sub = subStage(e); const open = EL_ACTIONS.filter(a => a.stages.includes(sub))
      for (let i = 0; i < e.actionsMax; i++) {
        const def = pilot.pick(open); const t = def.target === 'none' ? undefined : pilot.pick(elTargets(s, def))?.id
        try { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'act', act: def.id, target: t }).world; stats.elActions++ } catch { /* capital or target missing */ }
      }
      s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'month' }).world
    } else if (st === 'night') { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'confirm' }).world; stats.elections++ }
    else if (st === 'formation') {
      for (let i = 0; i < e.actionsMax; i++) {
        const act = pilot.pick(['invite', 'invite', 'external', 'concede'] as const); const tg = formTargets(s, act)[0]
        if (!tg) continue
        try { s = applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'form', act, target: tg.id }).world } catch { /* no capital */ }
      }
      const m = majorityInfo(s)
      s = m.paper >= 61 ? applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'finalize' }).world : applyAction(s, { type: 'DIRECTOR_ELECTION', op: 'formEnd' }).world
      if (s.phase === 'simulation') { stats.elFormed++; if (s.director?.lastElection?.lines.some(l => /בלי להיות המפלגה הגדולה/.test(l))) stats.kingmaker++ }
    } else break
  }
  return s
}
