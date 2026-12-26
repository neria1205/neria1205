import pledgesRaw from '../../config/partyPledges.json'
import type { DirDone, DirElection, ElMonthReport, ElPoll, GameState, Party, Politician } from '../types'
import { reservedSlot } from './movement'
import c61Raw from '../../config/career61.json'
import { passCareerMonth, careerBeforeElection, careerAfterElection, careerAfterGovernment } from './career61'
import { GameError } from '../types'
import cfgRaw from '../../config/election.json'
import { FOCUS_LABEL, confirmElection, holdElection, normalizePopularity, runCampaign } from './campaign'
import { confirmGovernment } from './formation'
import { addAgreement, appointMinister, createPolitician, holdsAnyPost, setPrimeMinister } from './government'
import { coalitionParties, majorityInfo } from './coalition'
import { distance } from './analysis'
import { bumpStat } from './dirstats'
import { refreshAgendas } from './actors'
import { refreshObjectives } from './objectives'
import { snapshotDirector } from './director'
import { ensureNation, ncfg } from './nation'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { pmBarredReason } from './law61'
import { noteAiMandate } from './negotiation'
import { addBloc, addSurplus, blocLabel, canBloc, canSurplus, slotGovernanceBonus, governanceOf, R2 } from './realism2'
import { addDays, clamp, round1, uid } from '../utils/misc'

/** Phase D-E: the election cycle as a milestone of the director loop. The stage is derived from the game phase; numbers: config/election.json. */
interface ActionCfg { id: string; label: string; hint: string; stages: string[]; target: 'none' | 'focus' | 'rival' | 'partner'; capital: number; base?: number; distance?: boolean; ok?: Eff; fail?: Eff; okText?: string; failText?: string }
type Eff = { pop?: number; rivalPop?: number; partnerPop?: number; unity?: number; spend?: number; focus?: boolean; debate?: number; courted?: boolean; veto?: boolean }
export const EC = cfgRaw as unknown as {
  actionsPerMonth: number; weeksPerMonth: number; stageLabels: Record<string, string>; spendStep: number; debateCap: number
  chance: { min: number; max: number; supportWeight: number; repeatPenalty: number; distanceWeight: number; courtedBonus: number; vetoPenalty: number; refusedBonus: number }
  debate: { base: number; perPrep: number; noise: number; swing: number }
  rivalMoves: { perMonth: number; surge: [number, number]; scandal: [number, number]; attackOnPlayer: [number, number]; weights: { surge: number; scandal: number; attack: number } }
  actions: ActionCfg[]
  formation: { rounds: number; actionsPerRound: number; daysPerRound: number; monthEveryRounds: number; chance: { base: number }; offer: FormationOfferCfg; joinRatio: number; externalBonus: number; concedeCapital: number; demandText: string; agreementText: string; fallbackNote: string }
  goals: Record<'largest' | 'beatPoll' | 'majority', { title: string; capital: number }>
}
export const EL_ACTIONS = EC.actions
interface LAct { id: string; label: string; hint: string; stages: string[]; funds: number; base: number; ok: Record<string, number>; fail: Record<string, number>; okText: string; failText: string }
export const CE = (c61Raw as unknown as { election: { fundsPerCapital: number; mandateRatio: number; slotSpread: number; qualityDivisor: number; listActions: LAct[]; texts: Record<string, string> } }).election
/** The election holder: the director loop or a career-61 game (both keep one optional `election`). */
export const getEl = (s: GameState): DirElection | undefined => (s.director ?? s.career61)?.election
export const isCareer = (s: GameState) => !s.director && !!s.career61
/** political capital (director) or campaign funds (career) behind one interface */
export const capOf = (s: GameState) => (isCareer(s) ? s.career61!.funds / CE.fundsPerCapital : ensureNation(s).capital)
export const spendCap = (s: GameState, x: number) => { if (isCareer(s)) s.career61!.funds = Math.max(0, round1(s.career61!.funds - x * CE.fundsPerCapital)); else { const n = ensureNation(s); n.capital = round1(n.capital - x) } }
const gainCap = (s: GameState, x: number) => { if (isCareer(s)) s.career61!.funds = round1(s.career61!.funds + x * CE.fundsPerCapital); else { const n = ensureNation(s); n.capital = Math.min(ncfg.organization.capitalMax, round1(n.capital + x)) } }
export const playerRole = (s: GameState): 'leader' | 'member' | 'candidate' | null => {
  const c = s.career; if (!c || !c.partyId) return null
  const party = s.parties.find(p => p.id === c.partyId); if (!party) return null
  if (party.leaderId === c.personId) return 'leader'
  return s.members.some(m => m.id === c.personId && m.status === 'active') ? 'member' : c.subStage === '1.5' ? 'candidate' : null
}
export const isLeaderRole = (s: GameState) => !isCareer(s) || playerRole(s) === 'leader'
export type ElStageNow = 'campaign' | 'night' | 'formation' | null
export type SubStage = 'prep' | 'campaign' | 'final'

export const electionStage = (s: GameState): ElStageNow => (s.phase === 'campaign' && s.campaign ? (s.campaign.proposal ? 'night' : 'campaign') : s.phase === 'formation' ? 'formation' : null)
export const subStage = (e: DirElection): SubStage => (e.month >= e.months ? 'final' : e.month === 1 ? 'prep' : 'campaign')
const playerParty = (s: GameState, e: DirElection) => s.parties.find(p => p.id === e.partyId)
export const short = (p?: Party) => p?.shortName || p?.hebrewName || '-'

/** Create/clear the milestone state to follow the game phase (safe to call after any action). */
export function syncElection(s: GameState) {
  const d = s.director ?? s.career61; if (!d) return
  if (s.phase === 'simulation') { if (d.election) delete d.election; return }
  if (d.election) return
  if (s.phase !== 'campaign' && s.phase !== 'formation') return
  const live = s.parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))
  const role = isCareer(s) ? playerRole(s) : null
  const pmParty = s.politicians.find(p => p.id === s.government.primeMinisterId)?.partyId
  const pid = isCareer(s) ? (role ? s.career!.partyId! : live[0]?.id) : ((pmParty && s.parties.some(p => p.id === pmParty) ? pmParty : coalitionParties(s)[0]?.id) ?? live[0]?.id)
  if (!pid) return
  const me = s.parties.find(p => p.id === pid)!
  const weeks = s.phase === 'campaign' ? (s.campaign?.weeksLeft ?? 0) : 0
  const months = Math.max(1, Math.ceil(weeks / EC.weeksPerMonth))
  const amax = isCareer(s) ? s.career61!.actionsMax : EC.actionsPerMonth
  const e: DirElection = {
    partyId: pid, month: 1, months, actionsLeft: amax, actionsMax: amax, done: [], pollStart: round1(me.popularity), seatsStart: s.polls.at(-1)?.seats[pid] ?? me.seats,
    debate: 0, vetoes: [], courted: [], refused: [], demands: [], reports: [], round: 1, roundsMax: EC.formation.rounds,
    goals: (['largest', 'beatPoll', 'majority'] as const).map(id => ({ id, title: EC.goals[id].title, capital: EC.goals[id].capital, state: 'open' as const })),
  }
  if (role) { e.role = role; if (role !== 'leader') e.slot = { bonus: 0, est: 0 } }
  d.election = e
  if (s.phase === 'formation') {
    e.actionsLeft = e.actionsMax = EC.formation.actionsPerRound
    e.result = { seats: Object.fromEntries(live.map(p => [p.id, p.seats])), partySeats: me.seats, largestId: live[0]?.id ?? pid, knesset: s.currentKnesset }
    if (isCareer(s)) {
      e.mandate = role === 'leader' && me.seats > 0 && me.seats >= live[0].seats * CE.mandateRatio
      if (!e.mandate) { setLead(s, e, live[0].id); noteAiMandate(s, live[0].id, 'לפי המלצות המפלגות בכנסת'); finalize(s, autoComplete(s, e), role === 'leader' ? CE.texts.mandateNo : undefined); return }
    }
    if (!s.government.primeMinisterId) setLead(s, e, me.seats > 0 ? pid : live[0].id)
  }
  if (e.slot) e.slot.est = estSlot(s, e)
}

/** Run a whole election without the player (no party, or "skip"): the rest of the campaign, election night and an automatic government. */
export function autoElection(s: GameState) {
  syncElection(s)
  for (let g = 0; g < 12 && getEl(s); g++) {
    const st = electionStage(s)
    if (st === 'campaign') endElectionMonth(s)
    else if (st === 'night') confirmNight(s, false)
    else if (st === 'formation') { const e = getEl(s)!; const live = s.parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id)); setLead(s, e, live[0].id); finalize(s, autoComplete(s, e)) }
    else break
  }
}

/* ───────── campaign ───────── */
export function elTargets(s: GameState, def: ActionCfg): { id: string; label: string }[] {
  const e = getEl(s)
  if (def.target === 'focus') return (Object.keys(FOCUS_LABEL) as (keyof typeof FOCUS_LABEL)[]).map(k => ({ id: k, label: FOCUS_LABEL[k] }))
  if (def.target === 'none' || !e) return []
  return s.parties.filter(p => p.seats > 0 && p.id !== e.partyId).sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id)).map(p => ({ id: p.id, label: `${p.shortName} (${p.popularity}%)` }))
}
export const alignTerm = (a: Party, b: Party) => (0.5 - distance(a, b) / 400) * EC.chance.distanceWeight * 2
export function elChance(s: GameState, def: ActionCfg, target?: string): { p: number | null; factors: { label: string; d: number }[] } {
  const e = getEl(s)!; if (def.base === undefined) return { p: null, factors: [] }
  const me = playerParty(s, e)!; const tg = s.parties.find(p => p.id === target)
  const f: { label: string; d: number }[] = [{ label: 'סיכוי בסיס', d: def.base }]
  const mom = (me.popularity - e.pollStart) * 0.02; if (Math.abs(mom) >= 0.005) f.push({ label: mom > 0 ? 'מומנטום בסקרים' : 'ירידה בסקרים', d: mom })
  const sup = (s.indicators.publicSupport - 50) * EC.chance.supportWeight; if (Math.abs(sup) >= 0.005) f.push({ label: 'תמיכה ציבורית בממשלה', d: sup })
  if (def.distance && tg) f.push({ label: 'קרבה אידיאולוגית', d: alignTerm(me, tg) })
  const rep = e.done.filter(x => x.act === def.id).length; if (rep) f.push({ label: 'חזרה על אותה פעולה', d: -EC.chance.repeatPenalty * rep })
  return { p: clamp(f.reduce((a, x) => a + x.d, 0), EC.chance.min, EC.chance.max), factors: f }
}
const sgn = (n: number) => `${n > 0 ? '+' : ''}${round1(n)}`

/** Phase 61-D: the list-slot fight of a non-leader (member/candidate). Score = (influence+recognition+closeness)/3 + accumulated bonus. */
export const slotScore = (s: GameState, e: DirElection) => { const c = s.career!; const me = s.parties.find(p => p.id === e.partyId); const cw = me && governanceOf(me) === 'leader_party' ? R2.governance.leader_party.closenessWeight : 1 // a leader's party promotes by closeness to the leader
  return clamp((c.influence + c.recognition + c.closeness * cw) / (2 + cw) + (e.slot?.bonus ?? 0) + slotGovernanceBonus(s, e.partyId)) }
export function estSlot(s: GameState, e: DirElection): number {
  const seats = Math.max(1, s.polls.at(-1)?.seats[e.partyId] ?? s.parties.find(p => p.id === e.partyId)?.seats ?? 1)
  return reservedSlot(s, e.partyId, Math.max(1, Math.round((1 - slotScore(s, e) / 100) * seats * CE.slotSpread)))
}
export function listChance(s: GameState, def: LAct): { p: number; factors: { label: string; d: number }[] } {
  const e = getEl(s)!; const c = s.career!; const q = (c.influence + c.recognition + c.closeness) / 3
  const f = [{ label: 'סיכוי בסיס', d: def.base }, { label: 'איכות הפרופיל שלכם', d: (q - 50) / CE.qualityDivisor }]
  const rep = e.done.filter(x => x.act === def.id).length; if (rep) f.push({ label: 'חזרה על אותה פעולה', d: -EC.chance.repeatPenalty * rep })
  return { p: clamp(f.reduce((a, x) => a + x.d, 0), EC.chance.min, EC.chance.max), factors: f }
}
function listAct(s: GameState, e: DirElection, act: string) {
  const def = CE.listActions.find(a => a.id === act); if (!def) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (!def.stages.includes(subStage(e))) throw new GameError('הפעולה אינה זמינה בשלב הנוכחי של הקמפיין.', 'BAD_STAGE')
  if (e.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש. סיימו את החודש כדי להמשיך.', 'NO_ACTIONS')
  if (capOf(s) < def.funds) throw new GameError(`אין מספיק כסף (נדרש ${def.funds}).`, 'NO_CAPITAL')
  const c = s.career!; const ch = listChance(s, def); const ok = new Rng(s).chance(ch.p); const eff = ok ? def.ok : def.fail; const changes: string[] = []
  const slot0 = e.slot!.est
  if (eff.slot) e.slot!.bonus = clamp(e.slot!.bonus + eff.slot, -30, 60)
  for (const k of ['influence', 'recognition', 'closeness'] as const) if (eff[k]) { c[k] = round1(clamp(c[k] + eff[k])); changes.push(`${{ influence: 'השפעה', recognition: 'הכרות', closeness: 'קרבה' }[k]} ${sgn(eff[k])}`) }
  const me = playerParty(s, e); if (eff.partyPop && me) { me.popularity = Math.max(0.2, round1(me.popularity + eff.partyPop)); normalizePopularity(s); changes.push(`${short(me)} ${sgn(eff.partyPop)} נק' בסקר`) }
  e.slot!.est = estSlot(s, e); if (e.slot!.est !== slot0) changes.unshift(`מקום צפוי ברשימה ${slot0} ← ${e.slot!.est}`)
  if (def.funds) { spendCap(s, def.funds); changes.push(`כסף −${def.funds}`) }
  e.actionsLeft -= 1; e.done.push({ act, label: def.label, cat: 'media', ok, chance: ch.p, text: ok ? def.okText : def.failText, month: e.month, changes })
  logEvent(s, 'player', 'election', `מאבק על הרשימה: ${def.label}${ok ? ' (הצליח)' : ' (נכשל)'}`)
}

export function electionAct(s: GameState, act: string, target?: string) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'campaign') throw new GameError('אפשר לפעול בקמפיין רק לפני יום הבחירות.', 'WRONG_PHASE')
  if (e.slot) { listAct(s, e, act); return }
  const def = EL_ACTIONS.find(a => a.id === act); if (!def) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (!def.stages.includes(subStage(e))) throw new GameError('הפעולה אינה זמינה בשלב הנוכחי של הקמפיין.', 'BAD_STAGE')
  if (e.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש. סיימו את החודש כדי להמשיך.', 'NO_ACTIONS')
  if (def.target !== 'none' && !elTargets(s, def).some(t => t.id === target)) throw new GameError('בחרו יעד תקף לפעולה.', 'BAD_TARGET')
  if (capOf(s) < def.capital) throw new GameError(`אין מספיק ${isCareer(s) ? 'כסף' : 'הון פוליטי'} (נדרש ${def.capital}, יש ${round1(capOf(s))}).`, 'NO_CAPITAL')
  const me = playerParty(s, e)!; const tg = s.parties.find(p => p.id === target)
  if (isCareer(s) && e.role !== 'leader' && (def.id === 'surplus' || def.id === 'bloc')) throw new GameError('רק יו"ר מפלגה חותם על הסכמי בחירות.', 'NOT_LEADER')
  if (def.id === 'surplus' && tg) { const why = canSurplus(s, me.id, tg.id, true); if (why) throw new GameError(why, 'BAD_DEAL') }
  if (def.id === 'bloc' && tg) { const why = canBloc(s, me.id, tg.id); if (why) throw new GameError(why, 'BAD_DEAL') }
  const ch = elChance(s, def, target); const ok = ch.p === null ? true : new Rng(s).chance(ch.p)
  const eff = (ok ? def.ok : def.fail) ?? {}; const changes: string[] = []
  const b0 = { me: me.popularity, tg: tg?.popularity ?? 0 }
  if (eff.pop) me.popularity = Math.max(0.2, round1(me.popularity + eff.pop))
  if (eff.rivalPop && tg) tg.popularity = Math.max(0.2, round1(tg.popularity + eff.rivalPop))
  if (eff.partnerPop && tg) tg.popularity = Math.max(0.2, round1(tg.popularity + eff.partnerPop))
  if (eff.unity) { me.unity = clamp(me.unity + eff.unity); changes.push(`אחדות ${short(me)} ${sgn(eff.unity)}`) }
  const st = s.campaign!.strategy[me.id] ?? { focus: 'personal' as const, spend: 3 }
  if (eff.spend) { st.spend = Math.min(10, st.spend + eff.spend); changes.push(`השקעה בקמפיין ${st.spend}/10`) }
  if (eff.focus && target) { st.focus = target as typeof st.focus; changes.push(`מסר מרכזי: ${FOCUS_LABEL[st.focus]}`) }
  s.campaign!.strategy[me.id] = st
  if (eff.debate) { e.debate = Math.min(EC.debateCap, e.debate + eff.debate); changes.push(`מוכנות לעימות ${e.debate}/${EC.debateCap}`) }
  if (eff.courted && tg && !e.courted.includes(tg.id)) { e.courted.push(tg.id); changes.push(`יחס חם יותר מ${short(tg)} לקראת הרכבת הממשלה`) }
  if (eff.veto && tg) { if (!e.courted.includes(tg.id)) { /* nothing */ } e.courted = e.courted.filter(x => x !== tg.id); if (!e.vetoes.includes(tg.id)) e.vetoes.push(tg.id); changes.push(`${short(tg)} נפסלה כשותפה`) }
  normalizePopularity(s)
  const dm = round1(me.popularity - b0.me); if (dm) changes.unshift(`${short(me)} ${sgn(dm)} נק' בסקר`)
  if (tg && b0.tg && eff.rivalPop) { const dt = round1(tg.popularity - b0.tg); changes.push(`${short(tg)} ${sgn(dt)}`) }
  const lead = s.politicians.find(p => p.id === me.leaderId)
  if (tg?.leaderId && def.id === 'attack') remember(s, tg.leaderId, { kind: 'criticized', otherId: lead?.id, text: `הותקפה בקמפיין על ידי ${short(me)}`, weight: ok ? 0.8 : 0.4 })
  if (tg?.leaderId && def.id === 'veto') remember(s, tg.leaderId, { kind: 'excluded', otherId: lead?.id, text: `נפסלה כשותפה על ידי ${short(me)}`, weight: 0.8 })
  if (tg?.leaderId && ok && (def.id === 'court' || def.id === 'surplus')) remember(s, tg.leaderId, { kind: 'supported', otherId: lead?.id, text: `${short(me)} שלחה אות שותפות`, weight: 0.6 })
  if (ok && tg && def.id === 'surplus') { addSurplus(s, me.id, tg.id); changes.push('נחתם הסכם עודפים') }
  if (ok && tg && def.id === 'bloc') { addBloc(s, me.id, tg.id); changes.push(blocLabel(s, me.id, tg.id)) }
  if (def.capital) { spendCap(s, def.capital); changes.push(`${isCareer(s) ? 'כסף' : 'הון פוליטי'} −${def.capital}`) }
  const rec: DirDone = { act, label: def.label, cat: 'media', target, targetLabel: tg ? short(tg) : target && def.target === 'focus' ? FOCUS_LABEL[target as keyof typeof FOCUS_LABEL] : undefined, ok: ch.p === null ? null : ok, chance: ch.p, text: (ok ? def.okText : def.failText) ?? '', month: e.month, changes }
  e.actionsLeft -= 1; e.done.push(rec)
  logEvent(s, 'player', 'election', `קמפיין: ${def.label}${rec.targetLabel ? ` – ${rec.targetLabel}` : ''}${rec.ok === null ? '' : rec.ok ? ' (הצליח)' : ' (נכשל)'}`)
}

function rivalMoves(s: GameState, e: DirElection, rng: Rng): string[] {
  const out: string[] = []; const M = EC.rivalMoves
  const pool = s.parties.filter(p => p.seats > 0 && p.id !== e.partyId).map(p => ({ item: p, weight: p.popularity }))
  const used = new Set<string>()
  for (let i = 0; i < M.perMonth; i++) {
    const p = rng.weighted(pool.filter(x => !used.has(x.item.id))); if (!p) break; used.add(p.id)
    const kind = rng.weighted([{ item: 'surge', weight: M.weights.surge }, { item: 'scandal', weight: M.weights.scandal }, { item: 'attack', weight: M.weights.attack }])
    const me = playerParty(s, e)!
    if (kind === 'surge') { const v = round1(rng.range(...M.surge)); p.popularity = round1(p.popularity + v); out.push(`${short(p)} מחזקת את הקמפיין ועולה (${sgn(v)} נק')`) }
    else if (kind === 'scandal') { const v = round1(rng.range(...M.scandal)); p.popularity = Math.max(0.2, round1(p.popularity - v)); out.push(`התנהלות כושלת בקמפיין של ${short(p)} פוגעת בה (−${v} נק')`) }
    else { const v = round1(rng.range(...M.attackOnPlayer)); me.popularity = Math.max(0.2, round1(me.popularity - v)); out.push(`${short(p)} פותחת במתקפה על ${short(me)} (−${v} נק' אצלכם)`) }
  }
  return out
}
const pollRows = (s: GameState, e: DirElection): { id: string; name: string; v: number }[] => {
  const top = s.parties.filter(p => p.seats > 0 || p.id === e.partyId).sort((a, b) => b.popularity - a.popularity).slice(0, 4)
  if (!top.some(p => p.id === e.partyId)) top.push(playerParty(s, e)!)
  return top.map(p => ({ id: p.id, name: short(p), v: p.popularity }))
}

export function endElectionMonth(s: GameState) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'campaign') throw new GameError('הקמפיין הסתיים.', 'WRONG_PHASE')
  const rng = new Rng(s); const sub = subStage(e); const me = playerParty(s, e)!
  const before = pollRows(s, e); const lines: string[] = []
  const rivals = rivalMoves(s, e, rng); normalizePopularity(s)
  if (sub === 'final') {
    const rival = s.parties.filter(p => p.seats > 0 && p.id !== e.partyId).sort((a, b) => b.popularity - a.popularity)[0]
    const D = EC.debate; const score = D.base + e.debate * D.perPrep + rng.range(-D.noise, D.noise)
    const swing = round1((score - D.base - D.perPrep) * D.swing * 2)
    me.popularity = Math.max(0.2, round1(me.popularity + swing))
    lines.push(swing >= 0.3 ? `העימות הטלוויזיוני עבר בהצלחה: ${short(me)} ${sgn(swing)} נק'${rival ? ` מול ${short(rival)}` : ''}.` : swing <= -0.3 ? `העימות הטלוויזיוני היה כישלון: ${short(me)} ${sgn(swing)} נק'.` : 'העימות הטלוויזיוני הסתיים בתיקו ובלי השפעה ברורה.')
    normalizePopularity(s)
  }
  const st = s.campaign!.strategy[me.id]; if (st) lines.push(`מסר הקמפיין: ${FOCUS_LABEL[st.focus]} · השקעה ${st.spend}/10`)
  runCampaign(s, EC.weeksPerMonth)
  const after = pollRows(s, e); const polls: ElPoll[] = after.map(a => ({ id: a.id, name: a.name, before: before.find(b => b.id === a.id)?.v ?? a.v, after: a.v }))
  const last = s.campaign!.log[0]; if (last && /עימות|שערורייה/.test(last)) lines.push(last.replace(/^\d{4}-\d{2}-\d{2}: /, ''))
  const rep: ElMonthReport = { month: e.month, stage: EC.stageLabels[sub], lines, polls, actions: [...e.done], rivals }
  if (s.campaign!.weeksLeft <= 0) { holdElection(s); rep.lines.push('יום הבחירות הגיע. הקלפיות נסגרו והספירה מתחילה.') }
  e.reports.unshift(rep); e.month += 1; e.actionsLeft = e.actionsMax; e.done = []
  if (isCareer(s)) { if (e.slot) { e.slot.est = estSlot(s, e); rep.lines.push(CE.texts.slotLine.replace('{slot}', String(e.slot.est)).replace('{seats}', String(s.polls.at(-1)?.seats[e.partyId] ?? me.seats))) } passCareerMonth(s, EC.weeksPerMonth); e.actionsLeft = e.actionsMax = s.career61!.actionsMax }
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `קמפיין הבחירות: ${rep.stage}`, summary: [...rivals, ...lines].slice(0, 2).join(' · ').slice(0, 140), category: 'politics', severity: 'low', partyIds: [], outlet: 'הערכת מצב (בדיוני)' })
  s.news.length = Math.min(s.news.length, 150)
  logEvent(s, 'system', 'election', `חודש קמפיין ${rep.month} הסתיים`)
}

/** Election night is over: commit the results (the proposal from the voter model) and open the formation stage. */
/** Phase 100: hooks set by `recs.ts` (kept as hooks so dirElection does not import the formation modules at load time) */
export const recsHooks: { start?: (s: GameState, e: DirElection) => void; auto?: (s: GameState) => void } = {}
export function confirmNight(s: GameState, interactive = true) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'night') throw new GameError('אפשר לאשר תוצאות רק אחרי קיום הבחירות.', 'WRONG_PHASE')
  const proposal = { ...s.campaign!.proposal! }
  if (isCareer(s)) {
    const seats = proposal[e.partyId] ?? 0
    if (e.slot) e.slot.est = reservedSlot(s, e.partyId, Math.max(1, Math.round((1 - slotScore(s, e) / 100) * Math.max(1, seats) * CE.slotSpread)))
    careerBeforeElection(s, e.role ? e.partyId : undefined, e.slot?.est)
  }
  confirmElection(s, proposal)
  if (isCareer(s)) careerAfterElection(s)
  const ranked = s.parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))
  const mine = proposal[e.partyId] ?? 0; const largest = ranked[0]
  e.result = { seats: proposal, partySeats: mine, largestId: largest.id, knesset: s.currentKnesset }
  const gl = (id: string) => e.goals.find(g => g.id === id)!
  gl('largest').state = largest.id === e.partyId ? 'done' : 'failed'
  gl('beatPoll').state = mine >= e.seatsStart ? 'done' : 'failed'
  if (largest.id === e.partyId) bumpStat(s, 'electionsWon')
  e.round = 1; e.actionsMax = e.actionsLeft = EC.formation.actionsPerRound; e.done = []; e.refused = []; e.demands = []
  const mandate = !isCareer(s) || (e.role === 'leader' && mine > 0 && mine >= largest.seats * CE.mandateRatio)
  setLead(s, e, mandate && mine > 0 ? e.partyId : largest.id); e.mandate = mandate
  if (!mandate && interactive && isCareer(s) && e.role === 'leader' && mine > 0 && recsHooks.start) { recsHooks.start(s, e); logEvent(s, 'system', 'election', `תוצאות הבחירות אושרו: ${short(playerParty(s, e))} ${mine} מנדטים. נפתח סבב המלצות לנשיא`); return }
  if (!mandate) { if (isCareer(s)) noteAiMandate(s, largest.id, 'לפי המלצות המפלגות בכנסת'); const minority = autoComplete(s, e); finalize(s, minority, e.role === 'leader' ? CE.texts.mandateNo : undefined); return }
  logEvent(s, 'system', 'election', `תוצאות הבחירות אושרו: ${short(playerParty(s, e))} ${mine} מנדטים`)
}

/* ───────── formation ───────── */
export function leaderOf(s: GameState, p: Party): Politician {
  return s.politicians.find(x => x.id === p.leaderId) ?? s.politicians.find(x => x.partyId === p.id) ?? createPolitician(s, { name: `יו"ר ${short(p)}`, partyId: p.id, position: 'יושב ראש המפלגה' })
}
export function setLead(s: GameState, e: DirElection, partyId: string) {
  const found = s.parties.find(x => x.id === partyId); if (!found || found.seats <= 0) throw new GameError('למפלגה אין מנדטים להקמת ממשלה.', 'BAD_TARGET')
  let p: Party = found
  s.government.primeMinisterId = null
  let lead = leaderOf(s, p); const why = pmBarredReason(s, lead.id)
  if (why) { // the President skips a barred candidate: first another figure of the same party, then the next-largest party
    const alt = s.politicians.filter(x => x.partyId === p.id && x.id !== lead.id && !pmBarredReason(s, x.id)).sort((a, b) => b.influence - a.influence)[0]
    if (alt) { lead = alt; logEvent(s, 'system', 'government', `${why}. הנשיא מטיל את המנדט על ${alt.name} מאותה מפלגה`) }
    else { const next = s.parties.filter(x => x.seats > 0 && x.id !== p.id).sort((a, b) => b.seats - a.seats).find(x => !pmBarredReason(s, leaderOf(s, x).id)); if (next) { p = next; lead = leaderOf(s, next); logEvent(s, 'system', 'government', `${why}. הנשיא מטיל את המנדט על ${short(next)}`) } }
  }
  setPrimeMinister(s, lead.id)
  s.government.coalitionPartyIds = [p.id]; s.government.externalSupportPartyIds = []; s.government.minorityAccepted = false; s.government.agreements = []
  for (const m of s.government.ministries) { m.ministerId = null; m.deputyIds = [] }
  e.refused = []; e.demands = []
}
export interface FormationOfferCfg { portfolioBonus: number; maxPortfolios: number; rotationBonus: number; commitmentBonus: number; maxCommitments: number; speechBonus: number; speechCapital: number; broadTargets: number; broadPortfolios: number; levels: { min: number; label: string }[]; commitments: { id: string; label: string; text: string }[] }
export const leadParty = (s: GameState) => s.parties.find(p => p.id === s.politicians.find(x => x.id === s.government.primeMinisterId)?.partyId)
export function inviteChance(s: GameState, partyId: string, external: boolean, leadOverride?: Party): { p: number; factors: { label: string; d: number }[] } {
  const e = getEl(s)!; const lead = leadOverride ?? leadParty(s)!; const tg = s.parties.find(p => p.id === partyId)!
  const f: { label: string; d: number }[] = [{ label: 'סיכוי בסיס', d: EC.formation.chance.base }, { label: 'קרבה אידיאולוגית', d: alignTerm(lead, tg) }]
  if (e.courted.includes(partyId)) f.push({ label: 'שלחתם אות שותפות בקמפיין', d: EC.chance.courtedBonus })
  if (e.vetoes.includes(partyId)) f.push({ label: 'פסלתם אותה בקמפיין', d: -EC.chance.vetoPenalty })
  const rf = e.refused.filter(x => x === partyId).length; if (rf) f.push({ label: 'התמדה אחרי סירוב', d: rf * EC.chance.refusedBonus })
  if (external) f.push({ label: 'תמיכה מבחוץ קלה יותר', d: EC.formation.externalBonus })
  const pl = pledgeConflict(s, lead, tg, external); if (pl) f.push({ label: pl, d: -PLEDGES.penalty })
  return { p: clamp(f.reduce((a, x) => a + x.d, 0), EC.chance.min, EC.chance.max), factors: f }
}
export const formTargets = (s: GameState, act: string) => {
  const e = getEl(s)!; const g = s.government
  return s.parties.filter(p => p.seats > 0 && !g.coalitionPartyIds.includes(p.id) && !g.externalSupportPartyIds.includes(p.id) && (act === 'concede' ? e.demands.includes(p.id) : !e.demands.includes(p.id))).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))
}

export function formationAct(s: GameState, act: string, target?: string) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'formation') throw new GameError('אפשר לנהל משא ומתן רק בשלב הרכבת הממשלה.', 'WRONG_PHASE')
  if (isCareer(s) && !e.mandate) throw new GameError('המנדט להרכבת הממשלה אינו אצלכם.', 'NO_MANDATE')
  const tg = s.parties.find(p => p.id === target); if (!tg || tg.seats <= 0) throw new GameError('בחרו מפלגה בכנסת.', 'BAD_TARGET')
  if (act === 'lead') { setLead(s, e, tg.id); logEvent(s, 'player', 'formation', `המנדט ניתן ל${short(tg)}`); return }
  if (!['invite', 'external', 'concede'].includes(act)) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (e.actionsLeft <= 0) throw new GameError('נגמרו הפעולות בסבב. סיימו את הסבב כדי להמשיך.', 'NO_ACTIONS')
  if (!formTargets(s, act).some(p => p.id === tg.id)) throw new GameError('המפלגה אינה זמינה לפעולה הזאת.', 'BAD_TARGET')
  const g = s.government; const changes: string[] = []; let ok: boolean | null; let text: string; let chance: number | null = null
  const label = act === 'invite' ? 'הצעה לקואליציה' : act === 'external' ? 'בקשת תמיכה מבחוץ' : 'היענות לדרישות'
  if (act === 'concede') {
    const cost = EC.formation.concedeCapital; if (capOf(s) < cost) throw new GameError(`אין מספיק ${isCareer(s) ? 'כסף' : 'הון פוליטי'} (נדרש ${cost}).`, 'NO_CAPITAL')
    spendCap(s, cost); changes.push(`${isCareer(s) ? 'כסף' : 'הון פוליטי'} −${cost}`)
    g.coalitionPartyIds.push(tg.id); e.demands = e.demands.filter(x => x !== tg.id)
    addAgreement(s, { category: 'party', text: EC.formation.agreementText.replace('{party}', short(tg)), partyId: tg.id })
    ok = null; text = `${short(tg)} הצטרפה אחרי שהסכמתם לדרישותיה.`; changes.push('נוסף הסכם קואליציוני')
  } else {
    const ext = act === 'external'; const ch = inviteChance(s, tg.id, ext); chance = ch.p; const r = new Rng(s).next()
    if (r < ch.p * (ext ? 1 : EC.formation.joinRatio)) {
      if (ext) g.externalSupportPartyIds.push(tg.id); else g.coalitionPartyIds.push(tg.id)
      ok = true; text = ext ? `${short(tg)} תתמוך מבחוץ.` : `${short(tg)} הצטרפה לקואליציה.`
      remember(s, tg.leaderId, { kind: 'promoted', otherId: leaderOf(s, leadParty(s) ?? tg).id, text: 'הוזמנה לקואליציה', weight: 0.5 })
    } else if (r < ch.p && !ext) { e.demands.push(tg.id); ok = false; text = EC.formation.demandText.replace('{party}', short(tg)) + '. אפשר להיענות (עולה הון פוליטי).' }
    else { e.refused.push(tg.id); ok = false; text = `${short(tg)} סירבה להצעה.`; remember(s, tg.leaderId, { kind: 'denied', text: 'הצעה לקואליציה נדחתה', weight: 0.3 }) }
  }
  const m = majorityInfo(s); changes.push(`קואליציה: ${m.paper} מנדטים`)
  e.actionsLeft -= 1; e.done.push({ act, label, cat: 'coalition', target: tg.id, targetLabel: short(tg), ok, chance, text, month: e.round, changes })
  if (act !== 'concede' && ok) bumpStat(s, 'dealsMade')
  logEvent(s, 'player', 'formation', `${label} – ${short(tg)}: ${text}`)
}

/** Fair allocation of portfolios by seat share (light: unfilled posts only produce a warning, like the manual flow). */
export function autoAllocate(s: GameState) {
  const g = s.government; const co = coalitionParties(s); const total = co.reduce((a, p) => a + p.seats, 0) || 1
  const free = g.ministries.filter(m => m.active && !m.ministerId); const held: Record<string, number> = {}
  const pm = s.politicians.find(p => p.id === g.primeMinisterId); if (pm?.partyId) held[pm.partyId] = 1
  for (const m of free) {
    const cand = co.map(p => ({ p, need: (p.seats / total) * (free.length + 1) - (held[p.id] ?? 0), pol: s.politicians.filter(x => x.partyId === p.id && !holdsAnyPost(s, x.id)).sort((a, b) => b.influence - a.influence || a.id.localeCompare(b.id))[0] }))
      .filter(c => c.pol).sort((a, b) => b.need - a.need || a.p.id.localeCompare(b.p.id))[0]
    if (!cand) continue
    try { appointMinister(s, m.id, cand.pol.id); held[cand.p.id] = (held[cand.p.id] ?? 0) + 1 } catch { /* an ineligible pick leaves the post vacant */ }
  }
}
/** Complete a coalition for the current lead by ideological proximity (vetoed parties last); minority if 61 is out of reach. */
export function autoComplete(s: GameState, e: DirElection): boolean {
  const g = s.government; const lead = leadParty(s)!
  const near = s.parties.filter(p => p.seats > 0 && !g.coalitionPartyIds.includes(p.id)).sort((a, b) => Number(e.vetoes.includes(a.id)) - Number(e.vetoes.includes(b.id)) || distance(lead, a) - distance(lead, b) || a.id.localeCompare(b.id))
  let seats = coalitionParties(s).reduce((a, p) => a + p.seats, 0)
  for (const p of near) { if (seats >= 61) break; g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== p.id); g.coalitionPartyIds.push(p.id); seats += p.seats }
  return seats < 61
}

export function formationEnd(s: GameState) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'formation') throw new GameError('אין משא ומתן קואליציוני פעיל.', 'WRONG_PHASE')
  s.currentDate = addDays(s.currentDate, EC.formation.daysPerRound)
  if (isCareer(s) && e.round % EC.formation.monthEveryRounds === 0) passCareerMonth(s, 4)
  e.reports.unshift({ month: e.round, stage: `סבב ${e.round} של מו"מ`, lines: e.done.map(d => `${d.label} – ${d.targetLabel}: ${d.text}`), polls: [], actions: [...e.done], rivals: [] })
  e.round += 1; e.actionsLeft = e.actionsMax; e.done = []
  if (e.round > e.roundsMax) { const minority = autoComplete(s, e); finalize(s, minority, EC.formation.fallbackNote) }
}

export function finalize(s: GameState, minority: boolean, note?: string) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'formation') throw new GameError('אי אפשר להקים ממשלה בשלב הזה.', 'WRONG_PHASE')
  autoAllocate(s)
  s.government.minorityAccepted = minority
  confirmGovernment(s)
  const m = majorityInfo(s); const pm = s.politicians.find(p => p.id === s.government.primeMinisterId)
  const largestId = e.result?.largestId; const pmParty = pm?.partyId
  const maj = e.goals.find(g => g.id === 'majority')!; maj.state = m.paper >= 61 && !minority ? 'done' : 'failed'
  const kingmaker = !!pmParty && !!largestId && pmParty !== largestId; if (kingmaker) bumpStat(s, 'kingmaker')
  const reward = e.goals.filter(g => g.state === 'done').reduce((a, g) => a + g.capital, 0)
  gainCap(s, reward)
  const career = isCareer(s) ? careerAfterGovernment(s, e.partyId) : []
  const lines = [`הממשלה הוקמה בראשות ${pm?.name ?? '-'} עם ${m.paper} מנדטים${minority ? ' (ממשלת מיעוט)' : ''}.`, ...(note ? [note] : []), ...career, ...(kingmaker ? ['הרכבתם ממשלה בלי להיות המפלגה הגדולה.'] : []), ...(reward ? [`יעדי הבחירות הניבו ${reward} ${isCareer(s) ? 'כסף' : 'הון פוליטי'}.`] : [])]
  const summary = { knesset: s.currentKnesset, lines, goals: e.goals.map(g => ({ ...g })), reward, pm: pm?.name ?? '-', coalitionSeats: m.paper }
  const h = (s.director ?? s.career61)!
  h.lastElection = summary
  delete h.election
  if (s.director) {
    const d = s.director
    d.chains = []; d.objectives = []; d.actionsLeft = d.actionsMax; d.done = []; d.report = null
    refreshAgendas(s); refreshObjectives(s); d.snap = snapshotDirector(s)
  }
  logEvent(s, 'system', 'formation', lines[0])
}

const PLEDGES = pledgesRaw as unknown as { penalty: number; pledges: Record<string, { noPartners: string[]; noExternal: string[]; label: string }> }
/** a public pledge (config/partyPledges.json) that makes this invitation nearly impossible, in either direction; returns the Hebrew reason or null */
export function pledgeConflict(s: GameState, lead: Party, tg: Party, external: boolean): string | null {
  const g = s.government; const L = PLEDGES.pledges[lead.id]; const T = PLEDGES.pledges[tg.id]
  if (L && (external ? L.noExternal : L.noPartners).includes(tg.id)) return `התחייבות פומבית: ${L.label}`
  if (T) { const inGov = [...g.coalitionPartyIds, lead.id]; if (!external && inGov.some(id => T.noPartners.includes(id))) return `התחייבות פומבית: ${T.label}`; if (g.externalSupportPartyIds.some(id => T.noExternal.includes(id))) return `התחייבות פומבית: ${T.label}` }
  return null
}
