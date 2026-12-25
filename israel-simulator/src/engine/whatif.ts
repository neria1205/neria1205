import type { GameState } from '../types'
export interface TimelineDiff { from: string; to: string; seats: { party: string; a: number; b: number }[]; metrics: { label: string; a: number; b: number }[]; pm: { a: string; b: string } }
const pmName = (g: GameState) => g.politicians.find(p => p.id === g.government.primeMinisterId)?.name ?? '-'
/** compares an earlier snapshot ("what if") with the current state: seats, polling, key national metrics */
export function diffTimelines(a: GameState, b: GameState): TimelineDiff {
  const ids = [...new Set([...a.parties, ...b.parties].map(p => p.id))]
  const seats = ids.map(id => ({ party: (b.parties.find(p => p.id === id) ?? a.parties.find(p => p.id === id))!.hebrewName, a: a.parties.find(p => p.id === id)?.seats ?? 0, b: b.parties.find(p => p.id === id)?.seats ?? 0 })).filter(r => r.a !== r.b).sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a)).slice(0, 8)
  const m = (g: GameState) => [['אמון הציבור', g.indicators?.publicTrust ?? 0], ['מרכיבי קואליציה', g.government.coalitionPartyIds.length], ['חוקים שעברו', g.bills.filter(x => x.stage === 'passed').length], ['פרשות/אירועים ביומן', g.log?.length ?? 0]] as [string, number][]
  const ma = m(a); const mb = m(b)
  return { from: a.currentDate, to: b.currentDate, seats, metrics: mb.map(([label, v], i) => ({ label, a: Math.round(ma[i][1] * 10) / 10, b: Math.round(v * 10) / 10 })), pm: { a: pmName(a), b: pmName(b) } }
}
