import type { DealSnap, DirElection, GameState, Party } from '../types'
import { GameError } from '../types'
import { EC, autoComplete, electionStage, finalize, getEl, inviteChance, isCareer, leaderOf, recsHooks, setLead, short } from './dirElection'
import { OFFER, normalizeOffer, offerChance, sign, type FormationOffer } from './formation61'
import { NG, checkDealNames } from './strengthen'
import { noteAiMandate } from './negotiation'
import { coalitionParties, majorityInfo } from './coalition'
import { distance } from './analysis'
import { logEvent } from './log'
import { Rng } from './rng'
import { addDays, clamp } from '../utils/misc'

/** PHASE 100 – the recommendations round and the parallel talks. A leader whose party is NOT the largest first lobbies the other parties for recommendations to the President;
 *  whoever collects more recommendations (or 61) gets the mandate. If an AI leader gets it, the player keeps two tracks open for 28 days: entry terms with the holder,
 *  and an alternative bloc that can win the second mandate. */
const RC = NG.recs
const live = (s: GameState) => s.parties.filter(p => p.seats > 0 && p.kind !== 'faction')
const party = (s: GameState, id: string) => s.parties.find(p => p.id === id)
const recsOf = (s: GameState) => { const e = getEl(s); if (!e?.recs || electionStage(s) !== 'formation') throw new GameError('אין סבב המלצות או מנדט פעיל.', 'NO_RECS'); return { e, r: e.recs } }
export const daysLeft = (e: DirElection): number => Math.max(0, (e.roundsMax - e.round + 1) * EC.formation.daysPerRound)

/** seats behind each side right now */
export function recsCounts(s: GameState, e: DirElection): { player: number; rival: number; holder: number; bloc: number; rivalParty: Party | undefined } {
  const r = e.recs!; const inCo = new Set(s.government.coalitionPartyIds)
  const sum = (cand: string, skipCoalition: boolean) => live(s).filter(p => r.pledges[p.id] === cand && !(skipCoalition && inCo.has(p.id) && !r.deals[p.id] && p.id !== e.partyId)).reduce((n, p) => n + p.seats, 0)
  const bloc = sum(e.partyId, r.stage === 'holder')
  const rivalSeats = r.stage === 'holder' ? coalitionParties(s).reduce((n, p) => n + p.seats, 0) : sum(r.rival, false)
  return { player: bloc, rival: rivalSeats, holder: rivalSeats, bloc, rivalParty: party(s, r.stage === 'holder' ? r.holder ?? r.rival : r.rival) }
}
/** the AI parties' default recommendation: the closer of the two candidates; nobody backs a candidate they are far from */
export function startRecs(s: GameState, e: DirElection) {
  const ranked = live(s).sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id)); const L = ranked[0]; const P = party(s, e.partyId)!
  const pledges: Record<string, string> = {}
  for (const p of ranked) {
    if (p.id === L.id) { pledges[p.id] = L.id; continue } if (p.id === P.id) { pledges[p.id] = P.id; continue }
    const dL = distance(L, p), dP = distance(P, p); if (Math.min(dL, dP) > RC.abstainDistance) continue
    pledges[p.id] = dP < dL ? P.id : L.id
  }
  e.recs = { stage: 'recommend', holder: null, pledges, deals: {}, noSit: false, second: false, rival: L.id, rounds: 0 }
  e.mandate = false; e.round = 1; e.roundsMax = RC.rounds; e.actionsMax = e.actionsLeft = EC.formation.actionsPerRound; e.done = []; e.refused = []; e.demands = []
  setLead(s, e, P.id) // tentative: the player's list is the working coalition until the President decides
}
function grantMandate(s: GameState, e: DirElection, second: boolean) {
  const r = e.recs!; const deals = { ...r.deals }; const P = party(s, e.partyId)!; delete e.recs
  setLead(s, e, P.id); e.mandate = true; e.round = 1; e.roundsMax = EC.formation.rounds; e.actionsMax = e.actionsLeft = EC.formation.actionsPerRound; e.done = []
  const signed: string[] = []
  for (const [pid, deal] of Object.entries(deals)) { const tg = party(s, pid); if (!tg || tg.seats <= 0 || pid === P.id) continue; try { sign(s, pid, normalizeOffer(deal as FormationOffer)); signed.push(short(tg)) } catch { /* ineligible post: the party still joins */ } }
  const txt = `הנשיא הטיל את המנדט להרכבת הממשלה על ${short(P)}${second ? ' (מנדט שני)' : ''}${signed.length ? `. הסכמים שנחתמו מראש: ${signed.join(', ')}` : ''}`
  s.news.unshift({ id: `news-mandate-${s.currentDate}-${P.id}`, date: s.currentDate, headline: txt, summary: second ? 'המנדט הראשון לא הניב ממשלה והגוש החלופי שלכם הוא החזק ביותר.' : 'קיבלתם יותר המלצות מהמתמודדים האחרים.', category: 'politics', severity: 'moderate', partyIds: [P.id], outlet: 'הכנסת (בדיוני)' } as GameState['news'][number])
  logEvent(s, 'system', 'formation', txt)
}
function startHolder(s: GameState, e: DirElection, holderId: string) {
  const r = e.recs!; const P = party(s, e.partyId)!; r.stage = 'holder'; r.holder = holderId; setLead(s, e, holderId)
  for (const [pid, c] of Object.entries(r.pledges)) if (c === holderId && pid !== holderId && pid !== P.id && !r.deals[pid]) s.government.coalitionPartyIds.push(pid)
  e.round = 1; e.roundsMax = RC.holderRounds; e.actionsMax = e.actionsLeft = EC.formation.actionsPerRound; e.done = []; e.refused = []; e.demands = []
  noteAiMandate(s, holderId, 'לפי המלצות המפלגות בכנסת'); logEvent(s, 'system', 'formation', `הטלת המנדט על ${short(party(s, holderId))}. ${RC.holderRounds * EC.formation.daysPerRound} ימים להרכבת ממשלה`)
}
export interface RecsResult { ok: boolean; text: string }
export function recsOffer(s: GameState, partyId: string, offerIn: DealSnap): RecsResult {
  const { e, r } = recsOf(s); if (!isCareer(s)) throw new GameError('זמין בקריירה בלבד.', 'NO_CAREER')
  if (e.actionsLeft <= 0) throw new GameError('נגמרו הפעולות בסבב. סיימו את הסבב כדי להמשיך.', 'NO_ACTIONS')
  const tg = party(s, partyId); const P = party(s, e.partyId)!
  if (!tg || tg.seats <= 0 || tg.id === P.id || tg.id === r.holder) throw new GameError('בחרו מפלגה אחרת בכנסת.', 'BAD_TARGET')
  if (r.deals[tg.id]) throw new GameError('כבר נחתם הסכם עם המפלגה הזאת.', 'ALREADY')
  if (r.stage === 'holder' && s.government.coalitionPartyIds.includes(tg.id)) throw new GameError('המפלגה כבר בקואליציה של בעל המנדט.', 'BAD_TARGET')
  const o = normalizeOffer({ ...(offerIn as FormationOffer), mode: 'join' }); if (o.extra) checkDealNames(s, o.extra)
  const ch = offerChance(s, tg.id, o, P); const ok = new Rng(s).next() < ch.p; e.actionsLeft -= 1
  const changes: string[] = []
  if (ok) { r.pledges[tg.id] = P.id; r.deals[tg.id] = o as DealSnap; changes.push(`המלצות: ${recsCounts(s, e).player}`); if (o.rotation) changes.push('רוטציה') }
  else e.refused.push(tg.id)
  const text = ok ? `${short(tg)} תמליץ עליכם ונחתם הסכם מראש.` : `${short(tg)} דחתה את ההצעה.`
  e.done.push({ act: 'offer', label: r.stage === 'recommend' ? 'בקשת המלצה' : 'הצעה לקואליציה חלופית', cat: 'coalition', target: tg.id, targetLabel: short(tg), ok, chance: ch.p, text, month: e.round, changes })
  logEvent(s, 'player', 'formation', `${short(tg)}: ${text}`)
  if (ok && r.stage === 'recommend' && recsCounts(s, e).player >= 61) grantMandate(s, e, false)
  return { ok, text }
}
export function recsRefuse(s: GameState) {
  const { e, r } = recsOf(s); if (r.stage !== 'holder') throw new GameError('אפשר להודיע רק כשיש בעל מנדט.', 'WRONG_STAGE'); r.noSit = true
  if (!e.vetoes.includes(e.partyId)) e.vetoes.push(e.partyId); s.government.coalitionPartyIds = s.government.coalitionPartyIds.filter(x => x !== e.partyId)
  logEvent(s, 'player', 'formation', `${short(party(s, e.partyId))} הודיעה שלא תשב בממשלת ${short(party(s, r.holder ?? ''))}`)
}
function expire(s: GameState, e: DirElection) {
  const r = e.recs!; const c = recsCounts(s, e)
  if (s.government.coalitionPartyIds.includes(e.partyId)) { delete e.recs; finalize(s, majorityInfo(s).paper < 61, EC.formation.fallbackNote); return }
  if (c.bloc >= 61 || c.bloc > c.rival) { grantMandate(s, e, true); return }
  delete e.recs; const minority = autoComplete(s, e); finalize(s, minority, EC.formation.fallbackNote)
  void r
}
/** one round (4 days). Recommend stage: the President decides after the last round. Holder stage: the AI holder recruits parties; 61 forms the government, the end of the mandate hands over. */
export function recsEnd(s: GameState) {
  const { e, r } = recsOf(s)
  s.currentDate = addDays(s.currentDate, EC.formation.daysPerRound)
  e.reports.unshift({ month: e.round, stage: r.stage === 'recommend' ? `סבב המלצות ${e.round}` : `סבב ${e.round} של המנדט`, lines: e.done.map(d => `${d.label} – ${d.targetLabel}: ${d.text}`), polls: [], actions: [...e.done], rivals: [] })
  e.round += 1; e.actionsLeft = e.actionsMax; e.done = []
  if (r.stage === 'recommend') {
    r.rounds += 1; if (r.rounds < RC.rounds) return
    const c = recsCounts(s, e); if (c.player > c.rival) grantMandate(s, e, false); else startHolder(s, e, r.rival)
    return
  }
  const holder = party(s, r.holder ?? '')!; const rng = new Rng(s); let joined = 0
  const cands = live(s).filter(p => !s.government.coalitionPartyIds.includes(p.id) && !s.government.externalSupportPartyIds.includes(p.id) && p.id !== e.partyId && !r.deals[p.id]).sort((a, b) => distance(holder, a) - distance(holder, b) || a.id.localeCompare(b.id))
  for (const p of cands) { if (joined >= RC.aiJoinPerRound) break; if (majorityInfo(s).paper >= 61) break; if (rng.next() < inviteChance(s, p.id, false, holder).p) { s.government.coalitionPartyIds.push(p.id); joined++ } }
  if (majorityInfo(s).paper >= 61) { delete e.recs; finalize(s, false); return }
  if (e.round > e.roundsMax) expire(s, e)
}
/** let the AI run the rest (bots, "skip") */
export function recsAuto(s: GameState) { for (let i = 0; i < 20 && getEl(s)?.recs; i++) recsEnd(s) }
void OFFER; void clamp; void leaderOf
recsHooks.start = startRecs; recsHooks.auto = recsAuto
