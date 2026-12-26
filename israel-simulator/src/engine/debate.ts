import type { ActiveDebate, DebateRound, DebateTactic, GameState, Party } from '../types'
import { GameError } from '../types'
import cfg from '../../config/publicrecord3.json'
import { Rng } from './rng'
import { traitsOf } from './memory'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { clamp, round1, uid } from '../utils/misc'
import { getPublicRecord, getTopAchievements, getTopScars } from './publicRecord'

export const DB = cfg.debate
const TACTICS: DebateTactic[] = ['own_it', 'counter_attack', 'pivot_achievement']
const meOf = (s: GameState) => s.politicians.find(p => p.id === s.career?.personId)
const myParty = (s: GameState): Party | undefined => s.parties.find(p => p.id === s.career?.partyId)

/** true during a running election campaign, for a player in a running party who has not yet completed this campaign's debate */
export function canStartDebate(s: GameState): boolean {
  if (s.phase !== 'campaign' || !s.career || !s.career61 || s.career.legacy) return false
  const p = myParty(s); if (!p || p.kind === 'faction') return false
  return !s.activeDebate?.completed && !s.activeDebate
}
const tacticOptions = () => TACTICS.map(t => ({ tactic: t, label: (DB.labels as Record<string, { label: string; hint: string }>)[t].label, hint: (DB.labels as Record<string, { label: string; hint: string }>)[t].hint }))
const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')

/** 3 deterministic rounds: up to 2 unused scars, then one achievement or a live macro/security question; rivals are the real leaders of the biggest other parties */
export function startElectionDebate(s: GameState): ActiveDebate {
  if (!canStartDebate(s)) throw new GameError('אין עכשיו עימות בחירות זמין.', 'NO_DEBATE')
  const rng = new Rng(s); const me = myParty(s)!
  const rivals = s.parties.filter(p => p.id !== me.id && p.kind !== 'faction' && p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id)).slice(0, 3)
  const attacker = (i: number) => { const p = rivals[(i + Math.floor(rng.next() * 3)) % Math.max(1, rivals.length)]; const leader = p && s.politicians.find(x => x.id === p.leaderId); return { name: leader?.name ?? p?.hebrewName ?? 'יריב/ה פוליטי/ת', party: p?.shortName || p?.hebrewName } }
  const scars = getTopScars(s, 12).filter(e => !e.usedInDebate).slice(0, DB.maxScars)
  const ach = getTopAchievements(s, 12).find(e => !e.usedInDebate)
  const rounds: DebateRound[] = []
  for (const sc of scars) { const a = attacker(rounds.length); rounds.push({ index: rounds.length as 0 | 1 | 2, recordId: sc.id, attackerName: a.name, attackerParty: a.party, question: fill(DB.scarQuestion, { name: a.name, title: sc.title, quote: sc.quote }), quoteRef: sc.quote, options: tacticOptions() }) }
  const macro = () => { const a = attacker(rounds.length); const ind = s.indicators as unknown as Record<string, number>; const kind = (ind.securityCondition ?? 50) <= (ind.economyCondition ?? 50) ? 'security' : 'economy'
    rounds.push({ index: rounds.length as 0 | 1 | 2, attackerName: a.name, attackerParty: a.party, question: fill((DB.macroQuestions as Record<string, string>)[ind.securityCondition === undefined ? 'general' : kind], { name: a.name }), options: tacticOptions() }) }
  if (ach && rounds.length < 3) { const a = attacker(rounds.length); rounds.push({ index: rounds.length as 0 | 1 | 2, recordId: ach.id, attackerName: a.name, attackerParty: a.party, question: fill(DB.achievementQuestion, { name: a.name, title: ach.title }), quoteRef: ach.quote, options: tacticOptions() }) }
  while (rounds.length < 3) macro()
  const d: ActiveDebate = { id: uid('deb'), electionDate: s.settings.electionDate ?? s.currentDate, rounds, currentRound: 0, completed: false, totalTrustDelta: 0, totalPopDelta: 0 }
  s.activeDebate = d; logEvent(s, 'player', 'debate', `עימות הבחירות נפתח: ${rounds.map(r => r.attackerName).join(', ')}`)
  return d
}

/** Deterministic quality 0..1 of one answer */
export function debateScore(s: GameState, tactic: DebateTactic, recordId?: string): number {
  const p = meOf(s); const c = s.career; if (!p || !c) return 0.4
  const t = traitsOf(p); const n = (v: number) => clamp(v, 0, 100) / 100; const W = DB.weights
  const rec = recordId ? getPublicRecord(s).find(e => e.id === recordId) : undefined
  if (tactic === 'own_it') return n(c.integrity) * W.own_it.integrity + n(t.charisma) * W.own_it.charisma + n(t.experience) * W.own_it.experience
  if (tactic === 'counter_attack') return n(t.media) * W.counter_attack.media + n(t.charisma) * W.counter_attack.charisma + (1 - n(c.integrity)) * W.counter_attack.slip - (rec?.kind === 'scar' ? (rec.weight - 1) * DB.weightPenalty : 0)
  if (!getTopAchievements(s, 1).length) return DB.noAchievementScore
  return W.pivot_achievement.base + n(t.media) * W.pivot_achievement.media + n(t.charisma) * W.pivot_achievement.charisma + n(t.experience) * W.pivot_achievement.experience
}

/** Answer the current round. Deltas are bounded per round; popularity goes through normalizePopularity (pollguard caps apply). Completes after the third round (index 2). */
export function answerDebateRound(s: GameState, tactic: DebateTactic): DebateRound {
  const d = s.activeDebate; if (!d || d.completed) throw new GameError('אין עימות פעיל.', 'NO_DEBATE')
  if (!TACTICS.includes(tactic)) throw new GameError('טקטיקה לא מוכרת.', 'BAD_TACTIC')
  const r = d.rounds[d.currentRound]; if (!r) throw new GameError('אין סיבוב פעיל.', 'NO_DEBATE')
  const rng = new Rng(s); const score = clamp(debateScore(s, tactic, r.recordId) + rng.range(-DB.noise, DB.noise), 0, 1)
  const trust = round1(clamp(DB.trustMin + (DB.trustMax - DB.trustMin) * score, DB.trustMin, DB.trustMax)); const pop = round1(clamp(DB.popMin + (DB.popMax - DB.popMin) * score, DB.popMin, DB.popMax))
  s.indicators.publicTrust = round1(clamp(s.indicators.publicTrust + trust, 0, 100))
  const me = myParty(s); if (me) { me.popularity = round1(Math.max(0.1, me.popularity + pop)); normalizePopularity(s) }
  const tier = score >= DB.tiers.great ? 'great' : score >= DB.tiers.good ? 'good' : 'bad'
  r.chosen = tactic; r.trustDelta = trust; r.popDelta = pop; r.outcomeText = `${(DB.outcomes as Record<string, string>)[tier]} (${(DB.labels as Record<string, { label: string }>)[tactic].label})`
  const rec = r.recordId ? getPublicRecord(s).find(e => e.id === r.recordId) : undefined; if (rec) rec.usedInDebate = true
  d.totalTrustDelta = round1(d.totalTrustDelta + trust); d.totalPopDelta = round1(d.totalPopDelta + pop)
  logEvent(s, 'player', 'debate', `עימות, סיבוב ${r.index + 1} מול ${r.attackerName}: ${r.outcomeText}. אמון ${trust >= 0 ? '+' : ''}${trust}, סקרים ${pop >= 0 ? '+' : ''}${pop}`)
  if (d.currentRound >= 2) { d.completed = true; logEvent(s, 'player', 'debate', `העימות הסתיים: אמון ${d.totalTrustDelta >= 0 ? '+' : ''}${d.totalTrustDelta}, סקרים ${d.totalPopDelta >= 0 ? '+' : ''}${d.totalPopDelta}`) } else d.currentRound += 1
  return r
}
