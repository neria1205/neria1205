import type { Bill, BillTopic, GameState } from '../types'
import cfgRaw from '../../config/draftbill.json'
import { BILL, previewBill } from './bills61'
import { projectVote } from './parliament'
import { clamp } from '../utils/misc'

/** Phase 66: deterministic evaluation of a free-text bill (name + description). Same text + same state = same result. */
interface Cat { label: string; topic: BillTopic; sign: number; words: string[] }
interface Cfg { categories: Record<string, Cat>; negators: string[]; ruleChangeWords: string[]; ruleChangeLabels: Record<string, string>; positionPerHit: number; positionMax: number; costPerHit: number; costMax: number; costWords: string[]; filibusterDelayMonths: number; voteOverlay: { dotMs: number; maxMs: number; resultHoldMs: number } }
export const DRAFT = cfgRaw as unknown as Cfg

export interface DraftEval { category: string; categoryLabel: string; topic: BillTopic; position: number; cost: number; ruleChange: string | null; hits: number }

export function evalDraftText(name: string, text: string): DraftEval {
  const t = `${name} ${text}`
  let best = { id: 'economy', hits: 0 }
  for (const [id, c] of Object.entries(DRAFT.categories)) { const h = c.words.filter(w => t.includes(w)).length; if (h > best.hits) best = { id, hits: h } }
  const cat = DRAFT.categories[best.id]; const neg = DRAFT.negators.some(w => t.includes(w))
  const position = best.hits === 0 ? 0 : clamp(Math.round(cat.sign * Math.min(DRAFT.positionMax, best.hits * DRAFT.positionPerHit) * (neg ? -1 : 1) / 5) * 5, -100, 100)
  const costHits = DRAFT.costWords.filter(w => t.includes(w)).length
  const cost = Math.round(clamp(costHits * DRAFT.costPerHit, 0, DRAFT.costMax) * 10) / 10
  const rule = DRAFT.ruleChangeWords.find(w => t.includes(w))
  return { category: best.id, categoryLabel: cat.label, topic: cat.topic, position, cost, ruleChange: rule ? `משנה את הכללים: ${DRAFT.ruleChangeLabels[rule] ?? rule}` : null, hits: best.hits }
}

/** Live projection of a not-yet-submitted draft for the player's party. */
export function projectDraft(s: GameState, ev: DraftEval, title: string) {
  const c = s.career; const me = s.members.find(m => m.id === c?.personId)
  const axis = BILL.topicAxis[ev.topic]
  const b = { id: '__draft__', title, topic: ev.topic, kind: 'private', stage: 'proposed', author: 'player', mode: 'player', sponsorId: me?.id ?? null, sponsorPartyId: me?.currentPartyId ?? null, stance: { [axis]: ev.position }, effects: [], cost: ev.cost, votes: [], history: [], filibuster: false, delayTurns: 0, createdDate: s.currentDate } as unknown as Bill
  const tally = projectVote(s, b)
  const prev = previewBill(s, { topic: ev.topic, title, position: ev.position, cost: ev.cost })
  return { tally, conflict: prev.conflict.score }
}
