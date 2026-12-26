import type { ActorMove, Agenda, GameState, Goal, Party, Politician } from '../types'
import cfgRaw from '../../config/director.json'
import { coalitionParties } from './coalition'
import { grievance, remember, traitsOf, type Traits } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase D-B: independent political actors. Party leaders hold an agenda derived from live state (and their memory of the government), and act on it every month. Numbers: config/director.json → actors. */
type Eff = { w: 'own' | 'coal' | 'coalAll' | 'ind'; k: string; d: number }
interface MoveDef { ok: Eff[]; fail: Eff[]; okText: string[]; failText: string[] }
export const AC = (cfgRaw as unknown as { actors: {
  maxActors: number; maxMoves: number; recentFactor: number; hostileGrievance: number; friendlyGrievance: number
  thresholds: { lowSatisfaction: number; lowUnity: number; smallSeats: number; weakGov: number; strongSatisfaction: number; risingGap: number }
  moveChance: { base: number; riskDiv: number; ambitionDiv: number }; success: { base: number; traitWeight: number; min: number; max: number }; relationStep: number
  labels: Record<Goal, string>; trait: Record<Goal, keyof Traits>; moves: Record<Goal, MoveDef>
} }).actors
export const GOAL_LABEL = AC.labels
const pname = (p: Party) => p.shortName || p.hebrewName || p.name

export function actorsOf(s: GameState): { party: Party; leader: Politician }[] {
  const out: { party: Party; leader: Politician }[] = []
  for (const party of s.parties) {
    if (party.seats <= 0 || party.kind === 'faction' || !party.leaderId) continue
    const leader = s.politicians.find(x => x.id === party.leaderId)
    if (!leader || leader.autonomy === 'player' || leader.autonomy === 'off') continue
    out.push({ party, leader })
  }
  return out.sort((a, b) => b.leader.influence - a.leader.influence || a.party.id.localeCompare(b.party.id)).slice(0, AC.maxActors)
}

/** What the actor most wants this month and why. Pure and deterministic. */
export function deriveAgenda(s: GameState, party: Party, leader: Politician): Pick<Agenda, 'goal' | 'reason'> {
  const th = AC.thresholds; const tr = traitsOf(leader); const g = grievance(leader)
  const inCoal = s.government.coalitionPartyIds.includes(party.id)
  const backs = inCoal || s.government.externalSupportPartyIds.includes(party.id)
  const polling = party.popularity / 100 * 120
  const worst = [...(leader.memory ?? [])].filter(m => m.kind === 'denied' || m.kind === 'dismissed' || m.kind === 'criticized' || m.kind === 'betrayed' || m.kind === 'excluded' || m.kind === 'broken_promise').sort((a, b) => b.weight - a.weight)[0]
  const sc: Record<Goal, number> = {
    retaliate: g >= AC.hostileGrievance ? 3 + g * 0.2 + tr.ambition / 100 : 0,
    bargain: backs && party.satisfaction < th.lowSatisfaction ? 2.2 + (th.lowSatisfaction - party.satisfaction) / 20 : 0,
    topple: !backs && s.indicators.coalitionStability < th.weakGov + 10 && tr.ambition > 50 ? 1.8 + tr.ambition / 100 + (th.weakGov - s.indicators.coalitionStability) / 40 : 0,
    consolidate: party.unity < th.lowUnity ? 2 + (th.lowUnity - party.unity) / 20 : 0,
    survive: party.seats <= th.smallSeats ? 1.6 + (polling < party.seats ? 0.6 : 0) : 0,
    expand: polling > party.seats + th.risingGap ? 1.4 + party.ambition / 200 : 0.3,
    support: inCoal && party.satisfaction >= th.strongSatisfaction && g <= AC.friendlyGrievance ? 2.4 : inCoal && party.satisfaction >= th.strongSatisfaction ? 0.8 : 0,
  }
  const goal = (Object.keys(sc) as Goal[]).sort((a, b) => sc[b] - sc[a] || a.localeCompare(b))[0]
  const why: Record<Goal, string> = {
    retaliate: `זוכר/ת פגיעה: ${worst?.text ?? 'אירועים קודמים'}`,
    bargain: `שביעות הרצון של ${pname(party)} נמוכה (${Math.round(party.satisfaction)})`,
    topple: `הממשלה חלשה (יציבות ${Math.round(s.indicators.coalitionStability)}) והשאפתנות גבוהה`,
    consolidate: `אחדות פנימית נמוכה (${Math.round(party.unity)})`,
    survive: `${party.seats} מנדטים בלבד`,
    expand: `סקרים ${round1(party.popularity)}% מול ${party.seats} מנדטים`,
    support: g <= AC.friendlyGrievance ? 'זוכר/ת יחס טוב מצד הממשלה' : 'מרוצה מההסכם הקואליציוני',
  }
  return { goal, reason: why[goal] }
}

function pickRelations(s: GameState, party: Party, leader: Politician): { rivalId?: string; allyId?: string } {
  const others = actorsOf(s).filter(x => x.party.id !== party.id)
  const rival = leader.rivalries.map(id => s.politicians.find(p => p.id === id)).find(p => p && others.some(o => o.leader.id === p.id))
    ?? [...others].sort((a, b) => Math.abs(a.party.spectrum - party.spectrum) - Math.abs(b.party.spectrum - party.spectrum) || b.party.popularity - a.party.popularity)[0]?.leader
  const inCoal = s.government.coalitionPartyIds.includes(party.id)
  const ally = [...others].filter(o => o.leader.id !== rival?.id && s.government.coalitionPartyIds.includes(o.party.id) === inCoal)
    .sort((a, b) => (leader.relationships[b.leader.id] ?? 0) - (leader.relationships[a.leader.id] ?? 0) || Math.abs(a.party.spectrum - party.spectrum) - Math.abs(b.party.spectrum - party.spectrum))[0]?.leader
  return { rivalId: rival?.id, allyId: ally?.id }
}

function applyMove(s: GameState, effs: Eff[], own: Party): void {
  const co = coalitionParties(s)
  for (const e of effs) {
    if (e.w === 'ind') { const k = e.k as keyof GameState['indicators']; s.indicators[k] = clamp(round1(s.indicators[k] + e.d)); continue }
    const targets = e.w === 'own' ? [own] : e.w === 'coal' ? co.filter(p => p.id !== own.id) : co
    for (const p of targets) { const f = e.k as 'satisfaction' | 'loyalty' | 'unity' | 'popularity'; p[f] = f === 'popularity' ? Math.max(0, round1(p[f] + e.d)) : clamp(round1(p[f] + e.d)) }
  }
}
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')

/** Re-derive every actor's agenda from the live state (no moves). */
export function refreshAgendas(s: GameState) {
  const d = s.director; if (!d) return
  d.agendas ??= {}
  const acts = actorsOf(s)
  for (const { party, leader } of acts) {
    const a = deriveAgenda(s, party, leader); const rel = pickRelations(s, party, leader); const prev = d.agendas[leader.id]
    d.agendas[leader.id] = { personId: leader.id, partyId: party.id, goal: a.goal, reason: a.reason, since: prev && prev.goal === a.goal ? prev.since : s.currentDate, rivalId: rel.rivalId, allyId: rel.allyId, lastMove: prev?.lastMove, moves: prev?.moves ?? 0 }
  }
  for (const id of Object.keys(d.agendas)) if (!acts.some(x => x.leader.id === id)) delete d.agendas[id]
}

/** Monthly world turn for the actors: refresh each agenda, then the most driven few act. Returns the moves for the report. */
export function actorTick(s: GameState): ActorMove[] {
  const d = s.director; if (!d) return []
  refreshAgendas(s); const d2 = d.agendas!; const rng = new Rng(s); const out: ActorMove[] = []
  const acts = actorsOf(s)
  const pool = acts.map(x => {
    const last = d2[x.leader.id]?.lastMove; const recent = last && Date.parse(s.currentDate) - Date.parse(last.date) < 45 * 864e5
    return { item: x, weight: (traitsOf(x.leader).ambition * 0.6 + x.leader.influence * 0.4) * (recent ? AC.recentFactor : 1) }
  })
  for (let n = 0; n < AC.maxMoves && pool.length; n++) {
    const x = rng.weighted(pool); if (!x) break
    pool.splice(pool.findIndex(z => z.item === x), 1)
    const { party, leader } = x; const ag = d2[leader.id]; const tr = traitsOf(leader)
    if (!rng.chance(AC.moveChance.base + tr.risk / AC.moveChance.riskDiv + tr.ambition / AC.moveChance.ambitionDiv)) continue
    const def = AC.moves[ag.goal]
    const p = clamp(AC.success.base + (tr[AC.trait[ag.goal]] - 50) * AC.success.traitWeight, AC.success.min, AC.success.max)
    const ok = rng.chance(p)
    const worst = [...(leader.memory ?? [])].sort((a, b) => b.weight - a.weight)[0]
    const text = fill(rng.pick(ok ? def.okText : def.failText), { name: leader.name, party: pname(party), memory: worst?.text ?? 'אירועים קודמים' })
    applyMove(s, ok ? def.ok : def.fail, party)
    const rival = ag.rivalId ? s.politicians.find(z => z.id === ag.rivalId) : undefined
    if (rival && (ag.goal === 'consolidate' || ag.goal === 'expand' || ag.goal === 'topple') && ok) {
      leader.relationships[rival.id] = clamp((leader.relationships[rival.id] ?? 0) - AC.relationStep, -100, 100)
      remember(s, rival.id, { kind: 'criticized', otherId: leader.id, text: `${leader.name} התחרה בו/בה ופעל להחלישו/ה`, weight: 2 })
    }
    const ally = ag.allyId ? s.politicians.find(z => z.id === ag.allyId) : undefined
    if (ally && ok && (ag.goal === 'support' || ag.goal === 'bargain')) leader.relationships[ally.id] = clamp((leader.relationships[ally.id] ?? 0) + AC.relationStep, -100, 100)
    ag.lastMove = { date: s.currentDate, text, ok }; ag.moves += 1
    leader.history.unshift({ date: s.currentDate, text: `${GOAL_LABEL[ag.goal]}: ${ok ? 'הצליח/ה' : 'נכשל/ה'} (${ag.reason})` }); if (leader.history.length > 20) leader.history.length = 20
    logEvent(s, 'ai', 'actor', text)
    out.push({ personId: leader.id, partyId: party.id, goal: ag.goal, ok, text })
  }
  return out
}
