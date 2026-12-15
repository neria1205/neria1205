import type { GameState, Politician } from '../types'
import { clamp } from '../utils/misc'

export function ministerPerformance(g: GameState, p: Politician): number {
  return Math.round(clamp(p.leadership * 0.6 + (50 + (g.indicators.governmentPerformance - 50) * 0.5) * 0.4))
}
export function ministerSatisfaction(g: GameState, p: Politician): number {
  const party = g.parties.find(x => x.id === p.partyId)
  return Math.round(party ? party.satisfaction : p.loyalty)
}
export function eligibleForPost(g: GameState, p: Politician, omni = g.settings.omnipotent): boolean {
  return omni || !p.partyId || g.government.coalitionPartyIds.includes(p.partyId)
}
