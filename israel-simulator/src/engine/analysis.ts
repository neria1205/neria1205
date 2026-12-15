import type { Party, Politician } from '../types'
import { MAJORITY } from './seats'
import { sum } from '../utils/misc'

export const distance = (a: Party, b: Party) => Math.sqrt((['security', 'economy', 'religion', 'judiciary'] as const).reduce((t, k) => t + (a.positions[k] - b.positions[k]) ** 2, 0))

export interface CoalitionOption { leader: Party; parties: Party[]; seats: number; pivotal: Party[]; outside: Party[]; feasible: boolean }
export interface ElectionAnalysis {
  largest: Party | null
  blocs: { id: string; label: string; seats: number; parties: Party[] }[]
  options: CoalitionOption[]
  bargaining: { party: Party; inOptions: number }[]
  pmCandidates: { leader: Party; politicianId: string | null }[]
}

const bloc = (p: Party) => (p.spectrum >= 66 ? 'right' : p.spectrum >= 36 ? 'center' : 'left')
export function analyzeElection(parties: Party[], politicians: Politician[]): ElectionAnalysis {
  const live = parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats)
  const blocs = [
    { id: 'right', label: 'גוש הימין והדתיים' }, { id: 'center', label: 'מרכז' }, { id: 'left', label: 'שמאל וערבים' },
  ].map(b => { const ps = live.filter(p => bloc(p) === b.id); return { ...b, parties: ps, seats: sum(ps.map(p => p.seats)) } })
  const options: CoalitionOption[] = live.slice(0, 3).map(leader => {
    const chosen = [leader]; let seats = leader.seats
    for (const p of live.filter(x => x.id !== leader.id).sort((a, b) => distance(leader, a) - distance(leader, b))) { if (seats >= MAJORITY) break; chosen.push(p); seats += p.seats }
    const pivotal = chosen.filter(p => p.id !== leader.id && seats - p.seats < MAJORITY)
    const outside = live.filter(p => !chosen.includes(p)).sort((a, b) => distance(leader, a) - distance(leader, b)).slice(0, 2)
    return { leader, parties: chosen, seats, pivotal, outside, feasible: seats >= MAJORITY }
  })
  const count = new Map<string, number>()
  for (const o of options) for (const p of o.pivotal) count.set(p.id, (count.get(p.id) ?? 0) + 1)
  const bargaining = [...count.entries()].map(([id, n]) => ({ party: live.find(p => p.id === id)!, inOptions: n })).sort((a, b) => b.inOptions - a.inOptions || b.party.seats - a.party.seats)
  return { largest: live[0] ?? null, blocs, options, bargaining, pmCandidates: live.slice(0, 3).map(l => ({ leader: l, politicianId: l.leaderId && politicians.some(p => p.id === l.leaderId) ? l.leaderId : null })) }
}
