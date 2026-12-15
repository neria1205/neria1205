import type { GameState, Party, PartyStatus } from '../types'
import { MAJORITY } from './seats'
import { sum, clamp } from '../utils/misc'

export const STATUS_LABEL: Record<PartyStatus, string> = {
  loyal: 'נאמנה', supportive: 'תומכת', dissatisfied: 'לא מרוצה', demanding: 'דורשת ויתורים',
  threatening: 'מאיימת לעזוב', rebellion: 'מרד', left: 'עזבה את הממשלה',
}

export const inCoalition = (s: Pick<GameState, 'government'>, id: string) => s.government.coalitionPartyIds.includes(id)
export const isExternal = (s: Pick<GameState, 'government'>, id: string) => s.government.externalSupportPartyIds.includes(id)

export function coalitionParties(s: Pick<GameState, 'government' | 'parties'>): Party[] {
  return s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id) && p.seats > 0)
}
export function oppositionParties(s: Pick<GameState, 'government' | 'parties'>): Party[] {
  return s.parties.filter(p => !s.government.coalitionPartyIds.includes(p.id) && p.seats > 0)
}
export const coalitionSeats = (s: Pick<GameState, 'government' | 'parties'>) => sum(coalitionParties(s).map(p => p.seats))
export const oppositionSeats = (s: Pick<GameState, 'government' | 'parties'>) => sum(oppositionParties(s).map(p => p.seats))

export interface MajorityInfo {
  paper: number
  opposition: number
  majority: number
  hasMajority: boolean
  /** paper seats minus likely rebels */
  reliable: number
  rebels: number
  /** of which: members explicitly marked as rebels */
  rebelMembers: number
  externalConditional: number
  externalSeats: number
  total: number
  margin: number
  minority: boolean
}

/** Rebel estimate: seats × (1 − unity) weighted by disloyalty; parties in 'rebellion' contribute heavily. */
export function majorityInfo(s: Pick<GameState, 'government' | 'parties'> & Partial<Pick<GameState, 'members'>>): MajorityInfo {
  const co = coalitionParties(s)
  const paper = sum(co.map(p => p.seats))
  let rebels = 0; let rebelMembers = 0
  for (const p of co) {
    const explicit = (s.members ?? []).filter(m => m.rebel && m.status === 'active' && m.currentPartyId === p.id).length
    rebelMembers += explicit; rebels += explicit
    const rest = Math.max(0, p.seats - explicit) / Math.max(1, p.seats)
    const disloyal = clamp((60 - p.loyalty) / 60, 0, 1)
    const base = p.status === 'rebellion' ? 0.8 : p.status === 'threatening' ? 0.35 : 0
    rebels += p.seats * rest * Math.max(base, (1 - p.unity / 100) * (0.25 + disloyal * 0.75))
  }
  rebels = Math.round(rebels)
  const ext = s.parties.filter(p => s.government.externalSupportPartyIds.includes(p.id) && !s.government.coalitionPartyIds.includes(p.id))
  const externalSeats = sum(ext.map(p => p.seats))
  const externalConditional = Math.round(sum(ext.map(p => p.seats * clamp(p.loyalty / 100, 0, 1) * 0.8)))
  const opposition = 120 - paper
  const reliable = paper - rebels
  return {
    paper, opposition, majority: MAJORITY, hasMajority: paper >= MAJORITY, reliable, rebels, rebelMembers,
    externalConditional, externalSeats, total: 120, margin: paper - MAJORITY,
    minority: paper < MAJORITY,
  }
}

export function derivedStatus(p: Pick<Party, 'loyalty' | 'satisfaction'>): PartyStatus {
  const score = (p.loyalty + p.satisfaction) / 2
  return score >= 75 ? 'loyal' : score >= 58 ? 'supportive' : score >= 43 ? 'dissatisfied'
    : score >= 32 ? 'demanding' : score >= 20 ? 'threatening' : 'rebellion'
}

/** Consistency invariants. Returns list of violations (empty = consistent). */
export function checkConsistency(s: GameState): string[] {
  const out: string[] = []
  const ids = new Set(s.parties.map(p => p.id))
  const seatsTotal = sum(s.parties.map(p => p.seats))
  if (seatsTotal !== 120) out.push(`סך המנדטים ${seatsTotal} ≠ 120`)
  if (new Set(s.government.coalitionPartyIds).size !== s.government.coalitionPartyIds.length) out.push('מפלגה מופיעה פעמיים בקואליציה')
  for (const id of s.government.coalitionPartyIds) if (!ids.has(id)) out.push(`מפלגה לא קיימת בקואליציה: ${id}`)
  for (const id of s.government.externalSupportPartyIds) if (s.government.coalitionPartyIds.includes(id)) out.push(`מפלגה גם בקואליציה וגם תמיכה חיצונית: ${id}`)
  for (const m of s.government.ministries) {
    if (m.ministerId && !s.politicians.some(x => x.id === m.ministerId)) out.push(`שר לא קיים במשרד ${m.name}`)
  }
  return out
}
