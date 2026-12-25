import { worldRules } from './rules'
import { recordPublicMoment } from './publicRecord'
import { capShares, collapsePenalty } from './pollguard'
import { careerOnElection } from './career'
import { logEvent } from './log'
import type { CampaignFocus, ElectionRecord, GameState, PollPoint } from '../types'
import { GameError } from '../types'
import { allocateSeats, validateElection, thresholdSeats } from './seats'
import { Rng } from './rng'
import { addDays, clamp, round1, uid, sum } from '../utils/misc'
import { colorMap } from '../utils/partyColors'
import { aiDeals, allocateWithDeals, announceDeals, dealsOf } from './realism2'
import { reconcileMembersToSeats } from './members'
import { ensureNation } from './nation'
import { ecfg, makeNight, pollSupport, voteModel } from './electorate'
import { LOCALITIES } from './nation'

export const FOCUS_LABEL: Record<CampaignFocus, string> = { security: 'ביטחון', economy: 'כלכלה', religion: 'דת ומדינה', judiciary: 'משפט ושלטון', personal: 'אישיות המנהיג' }

export function normalizePopularity(s: GameState) {
  const active = s.parties.filter(p => p.seats > 0 || p.popularity > 0)
  const tot = sum(active.map(p => p.popularity)) || 1
  for (const p of active) p.popularity = round1(Math.max(0.1, (p.popularity / tot) * 100))
  capShares(s, active) // Phase 98: no party above ~35 seats (45 only with high trust and stability)
}
/** Phase 98: an EARLY collapse (failed budget, no-confidence) – the PM's party and its partners are punished in the polls before the campaign opens */
export function startCollapseCampaign(s: GameState, reason: string) {
  const me = s.career; const pm = s.government.primeMinisterId ? s.politicians.find(p => p.id === s.government.primeMinisterId) : undefined
  if (me && s.career61 && pm && (pm.id === me.personId || (pm.partyId === me.partyId && s.parties.find(x => x.id === me.partyId)?.leaderId === me.personId))) recordPublicMoment(s, { kind: 'scar', category: 'coalition_collapse', title: `קריסת הממשלה: ${reason}`, quote: `${me.name} עמד/ה בראש הקואליציה כשהממשלה נפלה (${reason})`, weight: 3 })
  if (!s.architect?.active) { normalizePopularity(s); const note = collapsePenalty(s); if (note) logEvent(s, 'system', 'campaign', note) }
  startCampaign(s, reason)
}

export function pollPoint(s: GameState, rng?: Rng): PollPoint {
  const { support } = pollSupport(s, rng, s.currentTurn + s.polls.length)
  return { date: s.currentDate, support, seats: allocateSeats(support, s.settings.threshold) }
}

export function startCampaign(s: GameState, reason: string) {
  logEvent(s, 'system', 'campaign', `נפתח קמפיין בחירות: ${reason}`)
  s.phase = 'campaign'; s.currentEventId = null; s.activeDebate = null
  // parliamentary factions do not run separately: their support folds back into the list they came from
  for (const f of s.parties.filter(x => x.kind === 'faction' && x.originId)) {
    const o = s.parties.find(x => x.id === f.originId); if (o && o.id !== f.id) { o.popularity = round1(o.popularity + f.popularity); f.popularity = 0 }
  }
  s.campaign = {
    weeksLeft: worldRules(s).campaignWeeks, reason, proposal: null, log: [`נפתח קמפיין בחירות: ${reason}.`],
    strategy: Object.fromEntries(s.parties.filter(p => p.seats > 0).map(p => [p.id, { focus: 'personal' as CampaignFocus, spend: 3 }])),
  }
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'election', text: `פתיחת קמפיין בחירות – ${reason}` })
  normalizePopularity(s)
}

/** Advance the campaign by `weeks` (default 4). */
export function runCampaign(s: GameState, weeks = 4) {
  const c = s.campaign; if (!c) throw new GameError('אין קמפיין פעיל.', 'NO_CAMPAIGN')
  if (c.weeksLeft <= 0) throw new GameError('הקמפיין הסתיים. ניתן לקיים בחירות.', 'CAMPAIGN_DONE')
  const rng = new Rng(s)
  const w = Math.min(weeks, c.weeksLeft)
  const i = s.indicators
  const mood: Record<CampaignFocus, number> = {
    security: (60 - i.securityCondition) / 60, economy: (60 - i.economyCondition) / 60,
    religion: (50 - i.socialCohesion) / 50, judiciary: (50 - i.publicTrust) / 50, personal: 0.15,
  }
  for (const p of s.parties.filter(x => x.seats > 0 || x.popularity > 0)) {
    const st = c.strategy[p.id] ?? { focus: 'personal' as CampaignFocus, spend: 3 }
    const fit = st.focus === 'personal' ? 0.15 : mood[st.focus] * (Math.abs(p.positions[st.focus]) / 100 + 0.2)
    const incumbent = s.government.coalitionPartyIds.includes(p.id) ? ((i.publicSupport - 50) / 50) * 0.8 : -((i.publicSupport - 50) / 50) * 0.3
    const gain = (st.spend * 0.05 + fit * 0.8 + incumbent + rng.range(-0.35, 0.35)) * (w / 4)
    p.popularity = Math.max(0.2, round1(p.popularity + gain))
    const nb = ensureNation(s).campaignBoost; nb[p.id] = round1((nb[p.id] ?? 0) + gain * 0.5)
  }
  if (rng.chance(0.3)) {
    const cand = s.parties.filter(p => p.seats > 0); const p = rng.pick(cand); const d = rng.range(-1.2, 1.2)
    p.popularity = Math.max(0.2, round1(p.popularity + d))
    c.log.unshift(`${s.currentDate}: ${d > 0 ? 'עימות טלוויזיוני מוצלח' : 'שערורייה תקשורתית'} משפיעים על ${p.shortName} (${d > 0 ? '+' : ''}${round1(d)} נק')`)
  }
  normalizePopularity(s)
  c.weeksLeft -= w
  s.currentDate = addDays(s.currentDate, w * 7)
  c.log.unshift(`עברו ${w} שבועות של קמפיין. נותרו ${c.weeksLeft}.`)
  s.polls.push(pollPoint(s, rng)); s.polls = s.polls.slice(-40)
}

/** Produce an election-result proposal from current support (player may edit before confirming). */
export function holdElection(s: GameState) {
  const c = s.campaign; if (!c) throw new GameError('אין קמפיין פעיל.', 'NO_CAMPAIGN')
  const rng = new Rng(s)
  const model = voteModel(s)
  const shares: Record<string, number> = {}
  for (const p of s.parties) if (p.popularity > 0) shares[p.id] = (model.shares[p.id] ?? p.popularity) * 0.5 * (1 + rng.range(-ecfg.electionNoise, ecfg.electionNoise)) + p.popularity * 0.5 * (1 + rng.range(-ecfg.electionNoise, ecfg.electionNoise))
  aiDeals(s, s.settings.threshold)
  let dl = allocateWithDeals(s, shares, s.settings.threshold); let alloc = dl.alloc
  // a list that passes the vote threshold but is allotted fewer seats than the threshold implies is treated as eliminated
  for (let k = 0; k < 5; k++) {
    const tiny = Object.entries(alloc).filter(([, n]) => n > 0 && n < thresholdSeats(s.settings.threshold)).map(([id]) => id)
    if (!tiny.length) break
    for (const id of tiny) delete shares[id]
    dl = allocateWithDeals(s, shares, s.settings.threshold); alloc = dl.alloc
  }
  const deals = dealsOf(s)!; deals.gains = dl.gains; deals.split = dl.split
  c.proposal = alloc
  const n = ensureNation(s)
  const total = Object.values(shares).reduce((a, b) => a + b, 0) || 1
  const norm = Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, (v / total) * 100]))
  const locals = makeNight(s, LOCALITIES.map(l => ({ id: l.id, name: l.name, pop: l.pop, leaning: l.leaning })), norm, rng)
  const order = [...locals].sort((a, b) => a.pop - b.pop || (a.id < b.id ? -1 : 1)).map(l => l.id)
  n.night = { date: s.currentDate, knesset: s.currentKnesset + 1, turnout: model.turnout, locals, order }
}

/** Commit election results: validates, archives, resets government. */
export function confirmElection(s: GameState, results: Record<string, number>) {
  announceDeals(s)
  const check = validateElection(s.parties.map(p => ({ id: p.id, name: p.hebrewName, seats: results[p.id] ?? 0 })), s.settings)
  if (!check.valid) throw new GameError(check.errors[0], 'INVALID_ELECTION')
  const subsequent = s.campaign !== null
  if (subsequent) s.currentKnesset += 1
  for (const p of s.parties) {
    p.seats = results[p.id] ?? 0
    p.history = p.history.filter(h => h.knesset !== s.currentKnesset)
    p.history.push({ knesset: s.currentKnesset, seats: p.seats, source: subsequent ? 'player' : 'assumption' })
    p.status = 'supportive'; p.loyalty = 60; p.satisfaction = 60
    if (!subsequent) p.popularity = round1((p.seats / 120) * 100)
  }
  if (subsequent) for (const p of s.parties) p.popularity = round1((p.seats / 120) * 100)
  const rec: ElectionRecord = {
    id: uid('elec'), knesset: s.currentKnesset, date: s.currentDate, results: { ...Object.fromEntries(s.parties.filter(p => p.seats > 0).map(p => [p.id, p.seats])) },
    names: Object.fromEntries(s.parties.map(p => [p.id, p.hebrewName])), colors: colorMap(s.parties), source: subsequent ? 'player' : 'assumption',
  }
  s.electionHistory.push(rec)
  const g = s.government
  g.primeMinisterId = null; g.coalitionPartyIds = []; g.externalSupportPartyIds = []; g.agreements = []; g.formationDate = null; g.minorityAccepted = false
  for (const m of g.ministries) { m.ministerId = null; m.deputyIds = [] }
  for (const e of g.extraPositions) e.holderId = null
  reconcileMembersToSeats(s); careerOnElection(s)
  s.campaign = null; s.phase = 'formation'; s.currentEventId = null; s.formationReport = null
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'election', text: `תוצאות הבחירות לכנסת ה-${s.currentKnesset} אושרו` })
  logEvent(s, 'system', 'election', `בחירות לכנסת ה-${s.currentKnesset}: ` + s.parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats).map(p => `${p.shortName} ${p.seats}`).join(', '))
  s.polls.push(pollPoint(s))
}

export { clamp }
