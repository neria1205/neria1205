import type { Bill, GameState } from '../types'
import type { Tally } from '../engine/parliament'
import type { VoteBreakdown } from './Hemicycle'

type Entry = Bill['votes'][number]
const dispName = (s: GameState, id: string) => s.parties.find(p => p.id === id)
/** Overlay data for a real recorded vote (Bill.votes entry). */
export function viewOfEntry(g: GameState, b: Bill, v: Entry) {
  const parties = (v.parties ?? []).filter(r => r[1] + r[2] + r[3] > 0).sort((x, y) => y[1] + y[2] + y[3] - (x[1] + x[2] + x[3])).map(([id, f, a, ab]) => ({ name: dispName(g, id)?.hebrewName ?? id, color: dispName(g, id)?.color ?? '#64748b', f, a, ab }))
  const bd: VoteBreakdown | undefined = v.parties ? { parties, rebels: v.rebels ?? [] } : undefined
  return { title: b.title, for: v.for, against: v.against, abstain: v.abstain, passed: v.passed, mine: v.mine, breaks: v.breaks, paired: v.paired, roll: v.roll, breakdown: bd }
}
/** Overlay data for a forecast (projectVote). */
export function viewOfTally(g: GameState, b: Bill, t: Tally) {
  const me = g.career?.personId; const mv = me ? t.members.find(x => x.memberId === me) : undefined
  const parties = t.byParty.filter(r => r.for + r.against + r.abstain > 0).sort((x, y) => y.for + y.against + y.abstain - (x.for + x.against + x.abstain)).map(r => ({ name: dispName(g, r.partyId)?.hebrewName ?? r.partyId, color: dispName(g, r.partyId)?.color ?? '#64748b', f: r.for, a: r.against, ab: r.abstain }))
  const rebels = t.members.filter(x => x.breaksLine && /מורד|קיפוח/.test(x.reason)).slice(0, 6).map(x => g.members.find(y => y.id === x.memberId)?.fullName ?? '').filter(Boolean)
  return { title: b.title, for: t.for, against: t.against, abstain: t.abstain, passed: t.passes, mine: mv?.vote, breaks: mv?.breaksLine, paired: !!g.career61?.pairs?.[b.id], roll: !!g.career61?.roll?.[b.id], breakdown: { parties, rebels } as VoteBreakdown }
}
