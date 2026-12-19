import type { Agreement, GameState, BillTopic } from '../types'
import cfg from '../../config/promises.json'
import { addMonths } from '../utils/misc'
import { logEvent } from './log'
import { remember } from './memory'
import { uid } from '../utils/misc'

/** Phase C7: coalition-deal commitments carry a deadline; breaking one costs the party's satisfaction and trust, and the party leader remembers. */
export const PRM = cfg as { agreementMonths: number; rotationMonths: number; keptSatisfaction: number; brokenSatisfaction: number; brokenLoyalty: number; brokenTrust: number; brokenIntegrity: number; topics: Record<string, string>; avoid: string[]; avoidTopic: string; recallMonths: number }

/** Deadline for a new agreement (promise-type only; portfolio/authority deals are settled on signing). */
export function dueFor(a: { category: string; tag?: string }, from: string): string | undefined {
  if (a.category !== 'promise') return undefined
  return addMonths(from, a.tag === 'rotation' ? PRM.rotationMonths : PRM.agreementMonths)
}
const offerId = (a: Agreement) => (a.tag.startsWith('c-') ? a.tag.slice(2) : '')

function settle(s: GameState, a: Agreement, kept: boolean) {
  a.fulfilled = kept
  const p = s.parties.find(x => x.id === a.partyId); if (!p) return
  const leader = p.leaderId
  if (kept) { p.satisfaction = Math.min(100, p.satisfaction + PRM.keptSatisfaction); logEvent(s, 'system', 'promise', `ההתחייבות לקואליציה קוימה: ${a.text}`); return }
  p.satisfaction = Math.max(0, p.satisfaction + PRM.brokenSatisfaction); p.loyalty = Math.max(0, p.loyalty + PRM.brokenLoyalty)
  const c = s.career; if (c) { c.integrity = Math.max(0, c.integrity + PRM.brokenIntegrity) }
  remember(s, leader, { kind: 'broken_promise', otherId: s.government.primeMinisterId ?? undefined, text: `לא קוימה התחייבות בהסכם הקואליציוני: ${a.text}`, weight: 0.8 } as never)
  logEvent(s, 'system', 'promise', `הופרה התחייבות בהסכם הקואליציוני: ${a.text}`)
  if (s.news.length < 1000) s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${p.hebrewName}: "ההתחייבות בהסכם לא קוימה"`, summary: 'פרשנות פוליטית (בדיונית).', category: 'politics', severity: 'low', partyIds: [p.id], outlet: 'חדשות הכנסת' })
}

const lawsSince = (s: GameState, since: string, topic: string) => (s.enactedLaws ?? []).filter(l => !l.struck && l.date >= since && (l.topic as BillTopic) === topic).length

/** Monthly: settle promise-type agreements by enacted laws, or by their deadline. */
export function agreementsMonth(s: GameState) {
  for (const a of s.government.agreements) {
    if (a.fulfilled !== null || a.category !== 'promise') continue
    const id = offerId(a); const due = a.dueDate
    if (a.tag === 'rotation') { if (due && s.currentDate >= due) settle(s, a, false); continue }
    if (PRM.avoid.includes(id)) { if (lawsSince(s, a.signedDate, PRM.avoidTopic) > 0) settle(s, a, false); else if (due && s.currentDate >= due) settle(s, a, true); continue }
    const topic = PRM.topics[id]
    if (topic && lawsSince(s, a.signedDate, topic) > 0) { settle(s, a, true); continue }
    if (due && s.currentDate >= due) settle(s, a, false)
  }
}

/** Open agreements with their deadlines (for the coalition screen and the chat reminder). */
export function pendingAgreements(s: GameState) { return s.government.agreements.filter(a => a.fulfilled === null && a.dueDate) }
/** A line a party leader brings up in chat: a broken or still-pending deal. */
export function agreementReminder(s: GameState, partyId: string | null | undefined): string {
  if (!partyId) return ''
  const mine = s.government.agreements.filter(a => a.partyId === partyId && a.category === 'promise')
  const bad = mine.find(a => a.fulfilled === false); if (bad) return `זכור לי שההתחייבות בהסכם לא קוימה: ${bad.text.replace(/^[^:]*: /, '')}.`
  const open = mine.find(a => a.fulfilled === null && a.dueDate); if (open) return `אני עוד מחכה ליישום ההסכם: ${open.text.replace(/^[^:]*: /, '')} (עד ${open.dueDate}).`
  return ''
}
