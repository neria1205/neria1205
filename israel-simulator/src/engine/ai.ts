import { municipalMonth } from './municipal61'
import { antiMonopolyMonth } from './antimonopoly'
import type { GameState, KnessetMember, Party, PartyAIState } from '../types'
import { Rng } from './rng'
import { logEvent } from './log'
import { activeMembers, partyMembers, moveMember, splitParty, mergeParties } from './members'
import { traitsOf, grievance, remember } from './memory'
import { clamp, round1 } from '../utils/misc'
import cfg from '../../config/ai.json'
import e5 from '../../config/emergency5.json'
const hardCfg = e5.hard

/** Deterministic utility AI for parties and MKs. Everything is scored as Σ weight × factor; every choice stores a short `reason`. */
export const aiConfig = cfg
export const AI_STATE_LABEL: Record<PartyAIState, string> = { GROW: 'צמיחה', SURVIVE: 'הישרדות', GOVERN: 'שלטון', OPPOSE: 'אופוזיציה', MERGE: 'איחוד' }

const THRESHOLD_SEATS = 3.25 / 100 * 120

/** Pick the party strategy state with the highest utility, and say why. */
export function scorePartyState(s: GameState, p: Party): { state: PartyAIState; score: number; reason: string; scores: Record<PartyAIState, number> } {
  const w = cfg.strategy.weights
  const inCoal = s.government.coalitionPartyIds.includes(p.id)
  const isPmParty = s.politicians.find(x => x.id === s.government.primeMinisterId)?.partyId === p.id
  const below = p.seats <= cfg.strategy.survivalSeats
  const polling = p.popularity / 100 * 120
  const lowPolls = polling < THRESHOLD_SEATS + 1
  const partner = findMergePartner(s, p)
  const scores: Record<PartyAIState, number> = {
    SURVIVE: (below ? w.SURVIVE.belowThreshold : 0) + (lowPolls ? w.SURVIVE.lowPolls : 0) + (p.unity < 45 ? w.SURVIVE.lowUnity : 0),
    MERGE: (below ? w.MERGE.belowThreshold : 0) + (lowPolls ? w.MERGE.lowPolls : 0) + (partner ? w.MERGE.closePartner : 0),
    GOVERN: (inCoal ? w.GOVERN.inCoalition : 0) + (isPmParty ? w.GOVERN.pm : 0),
    OPPOSE: (!inCoal && !s.government.externalSupportPartyIds.includes(p.id) ? w.OPPOSE.inOpposition : 0) + (s.indicators.governmentPerformance < 45 && !inCoal ? w.OPPOSE.hostileToGov : 0),
    GROW: (p.popularity / 100 * 120 > p.seats + 1 ? w.GROW.risingPolls : 0) + p.ambition / 100 * w.GROW.ambition + (p.unity > 60 && !below ? w.GROW.healthy : 0),
  }
  const best = (Object.keys(scores) as PartyAIState[]).sort((a, b) => scores[b] - scores[a] || a.localeCompare(b))[0]
  const why: Record<PartyAIState, string> = {
    SURVIVE: `${p.seats} מנדטים בלבד${lowPolls ? ' וסקרים סביב אחוז החסימה' : ''}`,
    MERGE: `${p.seats} מנדטים${partner ? `; שותף קרוב אידאולוגית: ${partner.shortName}` : ''}`,
    GOVERN: isPmParty ? 'מובילה את הממשלה' : 'חברה בקואליציה',
    OPPOSE: 'באופוזיציה לממשלה',
    GROW: `סקרים ${round1(p.popularity)}% מול ${p.seats} מנדטים, שאפתנות ${Math.round(p.ambition)}`,
  }
  return { state: best, score: scores[best], reason: why[best], scores }
}

function findMergePartner(s: GameState, p: Party): Party | undefined {
  return s.parties.filter(x => x.id !== p.id && x.seats > 0 && x.seats <= cfg.merge.maxSeatsEach + p.seats && Math.abs(x.spectrum - p.spectrum) <= cfg.strategy.mergeSpectrumDistance)
    .sort((a, b) => Math.abs(a.spectrum - p.spectrum) - Math.abs(b.spectrum - p.spectrum))[0]
}

/** Score for one MK defecting from their faction. Returns the factor breakdown as a Hebrew reason. */
export function defectionScore(s: GameState, m: KnessetMember): { score: number; reason: string } {
  const pol = s.politicians.find(x => x.id === m.id); const party = s.parties.find(x => x.id === m.currentPartyId)
  if (!pol || !party || party.leaderId === m.id) return { score: 0, reason: '' }
  if (pol.autonomy === 'player' || pol.autonomy === 'off') return { score: 0, reason: '' }
  if (pol.aiMovedAt && Date.parse(s.currentDate) - Date.parse(pol.aiMovedAt) < cfg.defection.cooldownYears * 365.25 * 864e5) return { score: 0, reason: '' }
  const w = cfg.defection.weights; const t = traitsOf(pol)
  const g = Math.max(0, grievance(pol, party.leaderId ?? undefined) + grievance(pol))
  const hostility = Math.max(0, -(pol.relationships[party.leaderId ?? ''] ?? 0))
  const parts: [string, number][] = [
    ['שאפתנות', t.ambition * w.ambition],
    ['תחושת קיפוח', g * w.grievance],
    ['נאמנות נמוכה', (100 - pol.loyalty) * w.lowLoyalty],
    ['יריבות עם היו"ר', hostility * w.leaderHostility],
    ['המפלגה בסכנת חסימה', party.seats <= cfg.strategy.survivalSeats ? w.partyBelowThreshold : 0],
    ['אחדות נמוכה במפלגה', (100 - party.unity) * w.partyUnityLow],
    ['נאמנות ליו"ר', m.loyaltyToLeader * w.loyaltyToLeader],
  ]
  const score = parts.reduce((a, [, v]) => a + v, 0)
  const top = parts.filter(([, v]) => v > 4).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k)
  return { score: round1(score), reason: top.join(' + ') }
}

/** after moving, the character starts fresh: grievances forgotten, loyalty restored, cooldown begins */
function settle(s: GameState, id: string) { const p = s.politicians.find(x => x.id === id); if (!p) return; p.memory = []; p.loyalty = Math.max(p.loyalty, cfg.defection.loyaltyAfterMove); p.aiMovedAt = s.currentDate }
function uniqueName(s: GameState, base: string) { let n = base, i = 2; while (s.parties.some(p => p.hebrewName === n || p.shortName === n)) n = `${base} ${i++}`; return n }

function shift(s: GameState, a: string, b: string, d: number) {
  const pa = s.politicians.find(x => x.id === a); if (!pa) return
  pa.relationships[b] = clamp(Math.round((pa.relationships[b] ?? 0) + d), -100, 100)
}

/** Monthly pass: strategy states, defections / splits, mergers, early elections. Returns news lines. */
export function aiTick(s: GameState, rng: Rng, prevDate: string): string[] {
  const out: string[] = []
  if (s.phase !== 'simulation') return out
  if (!s.aiLastRun) s.aiLastRun = prevDate
  const last = s.aiLastRun
  if (Date.parse(s.currentDate) - Date.parse(last) < cfg.intervalDays * 864e5) return out
  s.aiLastRun = s.currentDate

  // relationships decay slowly toward 0
  for (const p of s.politicians) for (const k of Object.keys(p.relationships)) { const v = p.relationships[k] * (1 - cfg.relationships.decayPerMonth); if (Math.abs(v) < 1) delete p.relationships[k]; else p.relationships[k] = Math.round(v) }

  // 1) strategy state
  for (const p of s.parties.filter(x => x.seats > 0)) {
    const r = scorePartyState(s, p)
    if (p.aiState?.state !== r.state) { p.aiState = { state: r.state, reason: r.reason, since: s.currentDate }; logEvent(s, 'ai', 'strategy', `${p.hebrewName}: מצב אסטרטגי ${AI_STATE_LABEL[r.state]} – ${r.reason}`) }
    else p.aiState.reason = r.reason
  }

  // 2) defections and splits (utility scoring, seeded tie-breaks)
  let done = 0
  const cand = activeMembers(s).map(m => ({ m, ...defectionScore(s, m) })).filter(x => x.score >= cfg.defection.threshold).sort((a, b) => b.score - a.score || a.m.id.localeCompare(b.m.id))
  const byParty = new Map<string, typeof cand>()
  for (const c of cand) byParty.set(c.m.currentPartyId, [...(byParty.get(c.m.currentPartyId) ?? []), c])
  for (const [pid, list] of [...byParty.entries()].sort((a, b) => b[1][0].score - a[1][0].score)) {
    if (done >= cfg.defection.maxPerMonth) break
    if (!rng.chance(cfg.defection.perMonthChance)) continue
    const party = s.parties.find(x => x.id === pid)!; const all = partyMembers(s, pid)
    if (all.length < 2) continue
    const leader = party.leaderId
    if (all.length >= cfg.defection.minPartySeatsToSplit && list.length / all.length >= cfg.defection.factionSplitMinShare && list.length < all.length) {
      const reason = list[0].reason
      const np = splitParty(s, { partyId: pid, memberIds: list.map(x => x.m.id), name: uniqueName(s, `פורשי ${party.shortName}`), color: party.color, type: 'faction', coalition: 'opposition' })
      for (const x of list) settle(s, x.m.id)
      for (const x of list) { if (leader) { shift(s, x.m.id, leader, cfg.relationships.betrayalGroup); shift(s, leader, x.m.id, cfg.relationships.betrayalGroup); remember(s, leader, { kind: 'betrayed', otherId: x.m.id, text: `${x.m.fullName} פרש/ה מהסיעה`, weight: 1 }) } }
      logEvent(s, 'ai', 'split', `${list.length} חברי כנסת פרשו מ${party.hebrewName} והקימו את ${np.hebrewName}. סיבה: ${reason}`); out.push(`פיצול סיעה: ${np.hebrewName} נפרדה מ${party.hebrewName}`); done++
    } else {
      const top = list[0]
      const dist = (x: Party) => Math.abs(x.spectrum - party.spectrum) + x.seats * cfg.defection.targetSeatsPenalty
      const target = s.parties.filter(x => x.id !== pid && x.seats > 0).sort((a, b) => dist(a) - dist(b) || a.id.localeCompare(b.id))[0]
      if (!target) continue
      moveMember(s, top.m.id, target.id, true); settle(s, top.m.id)
      if (leader) { shift(s, top.m.id, leader, cfg.relationships.betrayalToLeader); shift(s, leader, top.m.id, cfg.relationships.betrayalToLeader); remember(s, leader, { kind: 'betrayed', otherId: top.m.id, text: `${top.m.fullName} עזב/ה את הסיעה`, weight: 1 }) }
      party.unity = clamp(party.unity - 4)
      const text = `${top.m.fullName} עזב/ה את ${party.hebrewName} והצטרף/ה ל${target.hebrewName}. סיבה: ${top.reason}`
      logEvent(s, 'ai', 'defection', text); (s.politicians.find(x => x.id === top.m.id)?.history ?? []).unshift({ date: s.currentDate, text }); out.push(`עריקה: ${text}`); done++
    }
  }

  // 3) mergers of parties whose strategy is MERGE
  if (rng.chance(cfg.merge.perMonthChance)) {
    const seekers = s.parties.filter(p => p.seats > 0 && p.aiState?.state === 'MERGE' && p.kind !== 'faction' && p.leaderId !== s.career?.personId).sort((a, b) => a.seats - b.seats || a.id.localeCompare(b.id))
    for (const p of seekers) {
      const partner = findMergePartner(s, p); if (!partner || partner.seats < p.seats || partner.leaderId === s.career?.personId) continue
      const reason = `${p.aiState?.reason}; מרחק אידאולוגי ${Math.round(Math.abs(partner.spectrum - p.spectrum))}`
      const name = p.hebrewName
      mergeParties(s, partner.id, p.id)
      logEvent(s, 'ai', 'merger', `${name} התאחדה עם ${partner.hebrewName}. סיבה: ${reason}`); out.push(`איחוד: ${name} אוחדה עם ${partner.hebrewName}`); break
    }
  }
  out.push(...antiMonopolyMonth(s, rng)); out.push(...municipalMonth(s, rng))
  return out
}

/** Phase 5A, HARD only: rivals read the player's rise. When the player's party gains >= 3 seats over its baseline, the biggest rival blocks player bills (delay) and
 *  pressures the coalition partners; when the player's integrity or party unity dips, a rival leader launches a media attack. Every move is logged in Hebrew. easy/normal are untouched. */
export const isHardMode = (s: GameState) => s.settings.difficulty === 'hard' || s.career61?.difficulty === 'hard'
export function rivalPushbackMonth(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c || !isHardMode(s) || s.architect?.active) return
  const H = hardCfg; const me = s.parties.find(p => p.id === c.partyId); if (!me) return
  if (!k.rivalBase || k.month - k.rivalBase.month >= H.baselineMonths) { k.rivalBase = { seats: me.seats, month: k.month }; return }
  const rng = new Rng(s); const rival = s.parties.filter(p => p.id !== me.id && p.kind !== 'faction' && p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))[0]; if (!rival) return
  const leader = s.politicians.find(p => p.id === rival.leaderId)?.name ?? rival.hebrewName; const rname = rival.shortName || rival.hebrewName
  const surge = me.seats - k.rivalBase.seats; const bump = () => { k.rivalMoves = (k.rivalMoves ?? 0) + 1 }
  const news = (headline: string, summary: string) => s.news.unshift({ id: `rv-${s.currentDate}-${k.rivalMoves}`, date: s.currentDate, headline, summary, category: 'politics', severity: 'moderate', partyIds: [rival.id, me.id], outlet: 'הערכת מצב (בדיוני)' })
  if (surge >= H.surgeSeats) {
    const p = Math.min(H.blockMax, H.blockBase + (surge - H.surgeSeats) * H.blockPerSeat)
    const mine = s.bills.filter(b => b.sponsorId === c.personId && b.stage !== 'passed' && b.stage !== 'failed')
    if (mine.length && rng.chance(p)) { const b = mine[0]; b.delayTurns += H.delayTurns; bump(); const t = `${leader} (${rname}) מתאם/ת חסימה מול ${b.title}: האופוזיציה מעכבת את ההצעה`; logEvent(s, 'ai', 'rival', t); news('האופוזיציה מתאמת חסימה נגדכם', t) }
    else if (inCoalitionOf(s, me.id) && rng.chance(p)) { const partner = s.parties.find(x => x.id !== me.id && s.government.coalitionPartyIds.includes(x.id) && x.seats > 0); if (partner) { partner.satisfaction = clamp(partner.satisfaction + H.coalitionSatisfaction); bump(); const t = `${leader} (${rname}) מנסה לפצל את הקואליציה ופונה ל${partner.shortName || partner.hebrewName}`; logEvent(s, 'ai', 'rival', t); news('לחץ של היריבים על שותפי הקואליציה', t) } }
  }
  if ((c.integrity < H.integrityBelow || me.unity < H.unityBelow) && rng.chance(H.attackBase)) {
    c.reputation = round1(clamp(c.reputation + H.attackReputation, 0, 100)); me.unity = clamp(me.unity + H.attackUnity); bump()
    const t = `${leader} (${rname}) פותח/ת במתקפה תקשורתית על ${c.integrity < H.integrityBelow ? 'היושרה שלכם' : 'האחדות במפלגה שלכם'}`; logEvent(s, 'ai', 'rival', t); news('מתקפה תקשורתית של היריבים', t)
  }
}
const inCoalitionOf = (s: GameState, id: string) => s.government.coalitionPartyIds.includes(id)
