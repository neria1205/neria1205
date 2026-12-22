import type { DirDone, GameState, Party } from '../types'
import { GameError } from '../types'
import { EC, capOf, formTargets, getEl, inviteChance, leadParty, leaderOf, short, spendCap, electionStage, isCareer } from './dirElection'
import { addAgreement, appointMinister, holdsAnyPost } from './government'
import { autoAllocate } from './dirElection'
import { checkFormation } from './formation'
import { coalitionParties, majorityInfo } from './coalition'
import { bumpStat } from './dirstats'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { NG, ST, applyDealExtras, checkDealNames, type StrengthenOffer } from './strengthen'
import { clamp } from '../utils/misc'

/** Phase C6: the formation mini-game. An offer = join or external support + portfolios + rotation + up to 4 commitments + a speech. Its chance is shown live in 4 levels. */
export interface FormationOffer { mode: 'join' | 'external'; portfolios: string[]; rotation: boolean; commitments: string[]; speech: boolean; /** Phase 99: new ministry / deputies / committee / flagship bill / sectoral budget */ extra?: StrengthenOffer }
export const OFFER = EC.formation.offer
export const emptyOffer = (): FormationOffer => ({ mode: 'join', portfolios: [], rotation: false, commitments: [], speech: false })

export function levelOf(p: number): { index: number; label: string } {
  let idx = 0; OFFER.levels.forEach((l, i) => { if (p >= l.min) idx = i }); return { index: idx, label: OFFER.levels[idx].label }
}
/** sanitised offer (external support takes no portfolios/rotation; caps from config) */
const cleanExtra = (x?: StrengthenOffer): StrengthenOffer | undefined => { if (!x) return undefined; const y: StrengthenOffer = { ministryIds: [], newMinistry: x.newMinistry?.trim() || undefined, committee: x.committee?.trim() || undefined, sectoral: x.sectoral || undefined, flagship: x.flagship, deputies: (x.deputies ?? []).filter((d, i, a) => a.findIndex(z => z.ministryId === d.ministryId) === i).slice(0, ST.deputy.max) }; return y.newMinistry || y.committee || y.sectoral || y.flagship || y.deputies?.length ? y : undefined }
export function normalizeOffer(o: FormationOffer): FormationOffer {
  const ext = o.mode === 'external'
  return { mode: o.mode, portfolios: ext ? [] : [...new Set(o.portfolios)].slice(0, OFFER.maxPortfolios), rotation: ext ? false : !!o.rotation, commitments: [...new Set(o.commitments)].filter(id => OFFER.commitments.some(c => c.id === id)).slice(0, OFFER.maxCommitments), speech: !!o.speech, extra: ext ? undefined : cleanExtra(o.extra) }
}
export function offerChance(s: GameState, partyId: string, offer: FormationOffer, leadOverride?: Party): { p: number; factors: { label: string; d: number }[]; level: { index: number; label: string } } {
  const o = normalizeOffer(offer); const base = inviteChance(s, partyId, o.mode === 'external', leadOverride); const f = [...base.factors]; const tgP = s.parties.find(x => x.id === partyId); const leadP = leadOverride ?? leadParty(s)
  if (o.portfolios.length) f.push({ label: `תיקים שהוצעו (${o.portfolios.length})`, d: o.portfolios.length * OFFER.portfolioBonus })
  const sen = o.portfolios.filter(id => { const d = s.government.ministries.find(m => m.id === id)?.domainId; return !!d && NG.senior.domains.includes(d) }).length
  if (sen) f.push({ label: `תיקים בכירים (${sen})`, d: sen * NG.senior.extraBonus })
  const x = o.extra; if (x) {
    if (x.newMinistry) f.push({ label: 'תיק חדש בממשלה', d: ST.newMinistry.bonus })
    for (const d of x.deputies ?? []) f.push({ label: d.ministerial ? 'סגן שר במעמד שר' : 'סגן שר', d: d.ministerial ? ST.ministerialDeputy.bonus : ST.deputy.bonus })
    if (x.committee) f.push({ label: 'ועדה חדשה בכנסת', d: ST.committee.bonus })
    if (x.flagship) f.push({ label: 'חוק דגל', d: ST.flagship.bonus })
    if (x.sectoral) f.push({ label: 'תקציב מגזרי', d: NG.sectoral.bonus })
  }
  if (o.rotation) { const mine = Math.max(1, leadP?.seats ?? 1); const ratio = clamp(((tgP?.seats ?? 0) - mine) / mine, 0, NG.recs.rotationMaxScale); f.push({ label: ratio > 0 ? 'רוטציה בראשות הממשלה (מפלגה גדולה ממכם)' : 'רוטציה בראשות הממשלה', d: OFFER.rotationBonus * (1 + ratio) }) }
  if (o.commitments.length) f.push({ label: `התחייבויות (${o.commitments.length})`, d: o.commitments.length * OFFER.commitmentBonus })
  if (o.speech) f.push({ label: 'נאום פומבי לטובת השותפות', d: OFFER.speechBonus })
  const p = clamp(f.reduce((a, x) => a + x.d, 0), EC.chance.min, EC.chance.max); return { p, factors: f, level: levelOf(p) }
}

/** preview "if sworn in now": coalition size, who gets which posts after the automatic allocation, and warnings (e.g. your own party left without a portfolio). Never mutates s. */
export function swornInNow(s: GameState): { seats: number; minority: boolean; ministers: Record<string, number>; vacant: number; ownPosts: number; warnings: string[]; ok: boolean } {
  const e = getEl(s); const c = JSON.parse(JSON.stringify(s)) as GameState
  autoAllocate(c); const pmId = c.government.primeMinisterId; const m = majorityInfo(c); const ministers: Record<string, number> = {}
  const bump = (pid?: string | null) => { if (pid) ministers[pid] = (ministers[pid] ?? 0) + 1 }
  for (const mi of c.government.ministries) if (mi.active && mi.ministerId) bump(c.politicians.find(p => p.id === mi.ministerId)?.partyId)
  const pm = c.politicians.find(p => p.id === pmId); bump(pm?.partyId)
  const vacant = c.government.ministries.filter(x => x.active && !x.ministerId).length
  const own = e?.partyId ?? ''; const ownPosts = ministers[own] ?? 0; const warnings: string[] = []
  const chk = checkFormation({ ...c, government: { ...c.government, minorityAccepted: true } } as GameState)
  warnings.push(...chk.errors)
  if (m.minority) warnings.push(`ממשלת מיעוט: ${m.paper} מנדטים, פחות מ-61.`)
  if (c.government.coalitionPartyIds.includes(own) && !ownPosts) warnings.push('המפלגה שלכם לא תקבל אף תיק בממשלה הזו.')
  if (vacant) warnings.push(`${vacant} משרדים יישארו בלי שר/ה.`)
  return { seats: m.paper, minority: m.minority, ministers, vacant, ownPosts, warnings, ok: chk.ok }
}

function assertFormation(s: GameState) {
  const e = getEl(s); if (!e) throw new GameError('אין מחזור בחירות פעיל.', 'NO_ELECTION')
  if (electionStage(s) !== 'formation') throw new GameError('אפשר לנהל משא ומתן רק בשלב הרכבת הממשלה.', 'WRONG_PHASE')
  if (isCareer(s) && !e.mandate) throw new GameError('המנדט להרכבת הממשלה אינו אצלכם.', 'NO_MANDATE')
  if (e.actionsLeft <= 0) throw new GameError('נגמרו הפעולות בסבב. סיימו את הסבב כדי להמשיך.', 'NO_ACTIONS')
  return e
}
export function sign(s: GameState, partyId: string, o: FormationOffer): string[] {
  const g = s.government; const party = s.parties.find(p => p.id === partyId)!; const changes: string[] = []
  if (o.mode === 'external') g.externalSupportPartyIds.push(partyId); else g.coalitionPartyIds.push(partyId)
  for (const mid of o.portfolios) {
    const mi = g.ministries.find(x => x.id === mid && x.active); if (!mi) continue
    const cand = s.politicians.filter(x => x.partyId === partyId && !holdsAnyPost(s, x.id)).sort((a, b) => b.influence - a.influence || a.id.localeCompare(b.id))[0]
    if (cand && !mi.ministerId) { try { appointMinister(s, mi.id, cand.id); changes.push(`${mi.name}: ${cand.name}`) } catch { /* ineligible: stays vacant */ } }
    addAgreement(s, { category: 'authority', text: `${short(party)}: ${mi.name}`, partyId }).fulfilled = !!mi.ministerId || null
  }
  if (o.extra) applyDealExtras(s, party, o.extra, changes)
  if (o.rotation) { addAgreement(s, { category: 'promise', text: `${short(party)}: רוטציה בראשות הממשלה`, partyId, tag: 'rotation' }); changes.push('נחתמה רוטציה') }
  for (const id of o.commitments) { const c = OFFER.commitments.find(x => x.id === id)!; addAgreement(s, { category: 'promise', text: `${short(party)}: ${c.text}`, partyId, tag: `c-${id}` }); changes.push(`התחייבות: ${c.label}`) }
  return changes
}
/** One formation offer to one party (costs 1 action; a speech also costs capital). */
export function formationOffer(s: GameState, partyId: string, offer: FormationOffer) {
  const e = assertFormation(s); const o = normalizeOffer(offer); const tg = s.parties.find(p => p.id === partyId)
  if (!tg || tg.seats <= 0) throw new GameError('בחרו מפלגה בכנסת.', 'BAD_TARGET')
  if (!formTargets(s, 'invite').some(p => p.id === tg.id)) throw new GameError('המפלגה אינה זמינה להצעה.', 'BAD_TARGET')
  if (o.extra) checkDealNames(s, o.extra)
  const changes: string[] = []
  if (o.speech) { if (capOf(s) < OFFER.speechCapital) throw new GameError('אין מספיק משאבים לנאום.', 'NO_CAPITAL'); spendCap(s, OFFER.speechCapital); changes.push(`${isCareer(s) ? 'כסף' : 'הון פוליטי'} −${OFFER.speechCapital}`) }
  const ch = offerChance(s, tg.id, o); const ok = new Rng(s).next() < ch.p
  let text: string
  if (ok) { changes.push(...sign(s, tg.id, o)); text = o.mode === 'external' ? `${short(tg)} תתמוך מבחוץ.` : `${short(tg)} הצטרפה לקואליציה.`; remember(s, tg.leaderId, { kind: 'promoted', otherId: leaderOf(s, leadParty(s) ?? tg).id, text: 'הוזמנה לקואליציה', weight: 0.5 }); bumpStat(s, 'dealsMade') }
  else { e.refused.push(tg.id); text = `${short(tg)} דחתה את ההצעה.`; remember(s, tg.leaderId, { kind: 'denied', text: 'הצעה לקואליציה נדחתה', weight: 0.3 }) }
  changes.push(`קואליציה: ${majorityInfo(s).paper} מנדטים`)
  const d: DirDone = { act: 'offer', label: o.mode === 'external' ? 'הצעת תמיכה מבחוץ' : 'הצעת הצטרפות', cat: 'coalition', target: tg.id, targetLabel: short(tg), ok, chance: ch.p, text, month: e.round, changes }
  e.actionsLeft -= 1; e.done.push(d); logEvent(s, 'player', 'formation', `${d.label} – ${short(tg)}: ${text}`)
}
/** "Broad government": one action, the largest remaining parties are invited with a generous default package. */
export function formationBroad(s: GameState) {
  const e = assertFormation(s); const targets = formTargets(s, 'invite').slice(0, OFFER.broadTargets); if (!targets.length) throw new GameError('אין מפלגות נוספות להזמין.', 'NO_TARGETS')
  const rng = new Rng(s); const lines: string[] = []; let joined = 0
  for (const tg of targets) {
    const free = s.government.ministries.filter(m => m.active && !m.ministerId).slice(0, OFFER.broadPortfolios).map(m => m.id)
    const o = normalizeOffer({ mode: 'join', portfolios: free, rotation: false, commitments: [], speech: false }); const ch = offerChance(s, tg.id, o)
    if (rng.next() < ch.p) { sign(s, tg.id, o); joined++; lines.push(`${short(tg)} הצטרפה`) } else { e.refused.push(tg.id); lines.push(`${short(tg)} סירבה`) }
  }
  const m = majorityInfo(s); e.actionsLeft -= 1
  e.done.push({ act: 'broad', label: 'ממשלה רחבה', cat: 'coalition', target: targets[0].id, targetLabel: targets.map(short).join(', '), ok: joined > 0, chance: null, text: lines.join(' · '), month: e.round, changes: [`קואליציה: ${m.paper} מנדטים`] })
  logEvent(s, 'player', 'formation', `ממשלה רחבה: ${lines.join(', ')}`)
}
export const formationSeats = (s: GameState) => coalitionParties(s).reduce((a, p) => a + p.seats, 0)
