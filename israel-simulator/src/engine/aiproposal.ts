import type { AiProposal, AiProposalKind, GameState } from '../types'
import { GameError } from '../types'
import { uid } from '../utils/misc'
import { C61 } from './career61'
import { meet, openBills, INTENT_LABEL } from './meetings'
import { logEvent } from './log'
import { AI, ensureAi } from './aichat'

/** AI-C: a character may OFFER a meeting. The offer is built by the engine (rules + preconditions), shown to the player, and only the
 *  player's confirmation runs the existing CAREER61_MEET action. The model can at most hint a kind; it can't write the proposal. */
const P = AI.proposals
const monthOf = (d: string) => d.slice(0, 7)
/** Changes whenever the facts a proposal depends on change (date, actions left, bill stage, trust). */
export function stateVersion(s: GameState, charId: string, billId?: string): string {
  const k = s.career61; const b = billId ? s.bills.find(x => x.id === billId) : undefined
  return [s.currentDate, k?.actionsLeft ?? -1, b?.stage ?? '-', k?.trust[charId] ?? '-', s.career?.legacy ? 'end' : 'on'].join('|')
}
const INTENT: Record<AiProposalKind, 'alliance' | 'support' | 'commitment'> = { alliance: 'alliance', support: 'support', commitment: 'commitment' }

function describe(s: GameState, kind: AiProposalKind, charId: string, billId?: string): string {
  const name = s.members.find(m => m.id === charId)?.fullName ?? 'הדמות'; const bill = s.bills.find(b => b.id === billId)
  return kind === 'alliance' ? `${name} מוכן/ה להיפגש כדי לדון בברית.` : `${name} מוכן/ה להיפגש: ${INTENT_LABEL[INTENT[kind]]}${bill ? ` – "${bill.title}"` : ''}${kind === 'commitment' ? ' (תמורת טובה שתתחייבו להשיב)' : ''}.`
}

export function proposeFromTurn(s: GameState, charId: string, line: string, hint?: 'alliance' | 'support' | 'none'): AiProposal | null {
  const k = s.career61; const c = s.career; if (!k || !c || c.legacy || k.actionsLeft <= 0) return null
  const m = s.members.find(x => x.id === charId && x.status === 'active' && x.id !== c.personId); if (!m) return null
  const ai = ensureAi(s); const list = (ai.proposals ??= [])
  const pend = list.filter(p => p.status === 'pending')
  if (pend.some(p => p.charId === charId) || pend.length >= P.maxPendingTotal) return null
  if (list.filter(p => p.charId === charId && monthOf(p.createdOn) === monthOf(s.currentDate)).length >= P.maxPerMonthPerChar) return null
  let kind: AiProposalKind | null = null
  if ((new RegExp(P.allianceRe).test(line) || hint === 'alliance') && (k.trust[m.id] ?? 0) >= (C61.meeting.intents.alliance.minTrust ?? 0) && !k.allies.includes(m.id)) kind = 'alliance'
  else if ((new RegExp(P.supportRe).test(line) || hint === 'support') && openBills(s).length) kind = 'support'
  if (!kind) return null
  let billId: string | undefined
  if (kind !== 'alliance') {
    const bills = openBills(s); const w = new Set(line.split(/\s+/).filter(x => x.length > 2))
    const best = bills.map(b => ({ b, sc: b.title.split(/\s+/).filter(x => w.has(x)).length })).sort((a, b) => b.sc - a.sc || a.b.id.localeCompare(b.b.id))[0]
    billId = best.b.id
  }
  const p: AiProposal = { id: uid('prop'), charId, kind, billId, text: describe(s, kind, charId, billId), version: stateVersion(s, charId, billId), createdOn: s.currentDate, status: 'pending' }
  list.unshift(p)
  while (list.length > P.keep) { const i = list.map(x => x.status).lastIndexOf('rejected'); const j = i >= 0 ? i : list.length - 1; list.splice(j, 1) }
  return p
}

export function proposalAct(s: GameState, id: string, op: 'accept' | 'reject' | 'negotiate') {
  const p = s.ai?.proposals?.find(x => x.id === id); if (!p) throw new GameError('ההצעה לא נמצאה.', 'NO_PROPOSAL')
  if (p.status !== 'pending') throw new GameError('ההצעה כבר לא פעילה.', 'NOT_PENDING')
  if (op === 'reject') { p.status = 'rejected'; return }
  if (p.version !== stateVersion(s, p.charId, p.billId)) { p.status = 'expired'; logEvent(s, 'player', 'ai', 'הצעה מהשיחה פגה: המצב במשחק השתנה'); return }
  if (op === 'negotiate') {
    if (p.kind !== 'support') throw new GameError('אין מה לשנות בהצעה הזו.', 'NO_NEGOTIATE')
    p.kind = 'commitment'; p.text = describe(s, 'commitment', p.charId, p.billId); return
  }
  meet(s, { targetId: p.charId, intent: INTENT[p.kind], billId: p.billId })
  p.status = 'accepted'
}
