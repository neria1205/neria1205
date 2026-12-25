import { recordPublicMoment } from './publicRecord'
import { addScar } from './scars61'
import type { GameState, Pledge } from '../types'
import { remember } from './memory'
import { logEvent } from './log'
import { uid } from '../utils/misc'
import { P67 } from './phase67'
import { clamp } from '../utils/misc'

/** Promises between the player and other characters (Phase 61-B). No heavy imports: parliament.ts uses this. */
const trustTo = (s: GameState, id: string, d: number) => {
  const k = s.career61; if (!k) return
  const cur = k.trust[id] ?? (s.career && s.members.find(m => m.id === id)?.currentPartyId === s.career.partyId ? 66 : 25)
  k.trust[id] = clamp(cur + d)
}
export function addPledge(s: GameState, p: Omit<Pledge, 'id' | 'madeOn' | 'status'>): Pledge {
  const k = s.career61!; const pl: Pledge = { ...p, id: uid('pl'), madeOn: s.currentDate, status: 'open' }
  k.pledges.unshift(pl); if (k.pledges.length > 60) k.pledges.length = 60
  return pl
}
const nameOf = (s: GameState, id: string) => s.members.find(m => m.id === id)?.fullName ?? 'ח"כ'

/** The player kept or broke a promise made to a character. */
export function settleMine(s: GameState, pl: Pledge, kept: boolean) {
  const k = s.career61; const c = s.career; if (!k || !c || pl.status !== 'open') return
  pl.status = kept ? 'kept' : 'broken'
  if (kept) { trustTo(s, pl.memberId, 8); remember(s, pl.memberId, { kind: 'supported', otherId: c.personId, text: `${c.name} עמד/ה בהבטחה`, weight: 0.5 }); logEvent(s, 'player', 'promise', `קיימת הבטחה ל${nameOf(s, pl.memberId)}: ${pl.text}`) }
  else {
    trustTo(s, pl.memberId, pl.delegated ? Math.round(-22 * P67.pledge.delegatePenaltyFactor) : -22); c.integrity = Math.max(0, c.integrity - 3); c.reputation = Math.max(0, c.reputation - 2)
    remember(s, pl.memberId, { kind: 'broken_promise', otherId: c.personId, text: `${c.name} הפר/ה הבטחה: ${pl.text}`, weight: 0.9 })
    addScar(s, 'broken_major_pledge', pl.text)
    recordPublicMoment(s, { kind: 'scar', category: 'pledge_broken', title: `הפרת הבטחה: ${pl.text}`, quote: `${c.name} הבטיח/ה: "${pl.text}" ולא עמד/ה בכך`, weight: 2 })
    logEvent(s, 'player', 'promise', `הפרת הבטחה ל${nameOf(s, pl.memberId)}: ${pl.text}`)
    if (s.news.length < 1000 && (pl.memberId.length + s.currentTurn) % 3 === 0) s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${c.name} הפר/ה הבטחה ל${nameOf(s, pl.memberId)}`, summary: 'פרשנות פוליטית (בדיונית).', category: 'politics', severity: 'low', partyIds: [], outlet: 'חדשות הכנסת' })
  }
}

/** Before a vote: members who promised the player vote FOR (a forecast without rng assumes every promise is kept). */
export function applyPledgesToTally(s: GameState, billId: string, members: { memberId: string; vote: 'for' | 'against' | 'abstain'; breaksLine: boolean; reason: string }[], byParty: { partyId: string; for: number; against: number; abstain: number }[], seeded: boolean) {
  const k = s.career61; if (!k) return
  for (const pl of k.pledges) {
    if (pl.status !== 'open' || pl.dir !== 'theirs' || pl.billId !== billId) continue
    if (seeded && !pl.reliable) continue
    const mv = members.find(x => x.memberId === pl.memberId); if (!mv || mv.vote === 'for') continue
    const party = s.members.find(m => m.id === pl.memberId)?.currentPartyId; const bp = byParty.find(b => b.partyId === party); if (!bp) continue
    bp[mv.vote] -= 1; bp.for += 1; mv.vote = 'for'; mv.breaksLine = true; mv.reason = 'הבטחה אישית לשחקן'
  }
}
/** After a real vote on a bill: promises made to the player are kept or broken by how the member actually voted. */
export function resolveBillPledges(s: GameState, billId: string, votes: { memberId: string; vote: string }[]) {
  const k = s.career61; const c = s.career; if (!k || !c) return
  for (const pl of k.pledges) {
    if (pl.status !== 'open' || pl.billId !== billId) continue
    if (pl.dir === 'theirs') {
      const v = votes.find(x => x.memberId === pl.memberId)?.vote
      if (v === 'for') { pl.status = 'kept'; trustTo(s, pl.memberId, 6); logEvent(s, 'ai', 'promise', `${nameOf(s, pl.memberId)} עמד/ה בהבטחה והצביע/ה בעד`) }
      else { pl.status = 'broken'; trustTo(s, pl.memberId, -10); remember(s, c.personId, { kind: 'broken_promise', otherId: pl.memberId, text: `${nameOf(s, pl.memberId)} הפר/ה הבטחת תמיכה`, weight: 0.5 }); logEvent(s, 'ai', 'promise', `${nameOf(s, pl.memberId)} הפר/ה את ההבטחה ולא הצביע/ה בעד`) }
    } else settleMine(s, pl, votes.find(x => x.memberId === c.personId)?.vote === 'for') // the player promised to back the bill: kept only if he/she voted for it
  }
}
/** End of month: overdue promises. */
export function expirePledges(s: GameState) {
  const k = s.career61; if (!k) return
  for (const pl of k.pledges) {
    if (pl.status !== 'open' || pl.dueDate > s.currentDate) continue
    if (pl.dir === 'mine') settleMine(s, pl, false); else pl.status = 'void'
  }
}

/** The player's own plenum vote (free, declared in the UI): overrides the party line for the player's seat. */
export function applyPlayerVote(s: GameState, billId: string, members: { memberId: string; vote: 'for' | 'against' | 'abstain'; breaksLine: boolean; reason: string }[], byParty: { partyId: string; for: number; against: number; abstain: number }[]) {
  const k = s.career61; const c = s.career; if (!k || !c?.personId) return
  const declared = k.votes[billId]; const mv = members.find(x => x.memberId === c.personId); if (!declared || !mv) return
  const party = s.members.find(m => m.id === c.personId)?.currentPartyId; const bp = byParty.find(b => b.partyId === party); if (!bp) return
  if (s.parties.find(p => p.id === party)?.leaderId === c.personId) { // party leader: the faction follows the declared line (rebels and the disloyal still break it)
    for (const x of members) {
      const m = s.members.find(y => y.id === x.memberId); if (!m || m.currentPartyId !== party || x.vote === declared) continue
      if (x.memberId !== c.personId && (m.rebel || m.loyaltyToLeader < 40)) continue
      bp[x.vote] -= 1; bp[declared] += 1; x.vote = declared; x.breaksLine = false; x.reason = x.memberId === c.personId ? 'הצבעת יו"ר הסיעה' : 'קו הסיעה לפי היו"ר'
    }
    return
  }
  if (mv.vote === declared) return
  bp[mv.vote] -= 1; bp[declared] += 1; mv.vote = declared; mv.breaksLine = true; mv.reason = 'הצבעה עצמאית של השחקן'
}
/** After a real vote: log how the player voted (declared or by the party line); breaking the line costs closeness to the leader. */
export function recordPlayerVote(s: GameState, bill: { id: string; title: string }, members: { memberId: string; vote: 'for' | 'against' | 'abstain'; breaksLine: boolean }[]) {
  const k = s.career61; const c = s.career; if (!k || !c?.personId) return
  const mv = members.find(x => x.memberId === c.personId); if (!mv) return
  const declared = k.votes[bill.id] !== undefined
  k.voteLog.unshift({ date: s.currentDate, billId: bill.id, title: bill.title, vote: mv.vote, declared }); if (k.voteLog.length > 30) k.voteLog.length = 30
  if (declared && mv.breaksLine && s.parties.find(p => p.id === s.members.find(m => m.id === c.personId)?.currentPartyId)?.leaderId !== c.personId) { c.closeness = Math.max(0, c.closeness - 2); logEvent(s, 'player', 'vote', `הצבעת בניגוד לקו הסיעה על "${bill.title}"`) }
  delete k.votes[bill.id]
}
