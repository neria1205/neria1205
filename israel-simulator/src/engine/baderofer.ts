/**
 * Bader-Ofer seat allocation with surplus-vote agreements (Israeli Knesset Elections Law).
 * Pure and deterministic. Rules (threshold, seats) come from config/rules.json via the caller.
 *  1. Lists below the threshold are dropped.
 *  2. Electoral quotient = passing votes / seats; each list gets floor(votes / quotient).
 *  3. Remaining seats go one by one to the unit with the highest votes / (seats + 1), where a unit is a
 *     single list or two lists with a (valid) surplus agreement counted together.
 *  4. A seat won by an agreement pair goes to the list of the two with the higher votes / (its seats + 1).
 */
export interface VoteList { id: string; votes: number }
export interface BaderOferOptions { seats?: number; thresholdPct: number; validVotes?: number; agreements?: [string, string][] }

export function baderOfer(lists: VoteList[], o: BaderOferOptions): Record<string, number> {
  const seats = o.seats ?? 120
  const total = o.validVotes ?? lists.reduce((t, l) => t + l.votes, 0)
  const min = (o.thresholdPct / 100) * total
  const pass = lists.filter(l => l.votes > 0 && l.votes >= min).sort((a, b) => a.id.localeCompare(b.id))
  const out: Record<string, number> = Object.fromEntries(lists.map(l => [l.id, 0]))
  if (!pass.length) return out
  const quotient = pass.reduce((t, l) => t + l.votes, 0) / seats
  for (const l of pass) out[l.id] = Math.floor(l.votes / quotient)
  let left = seats - pass.reduce((t, l) => t + out[l.id], 0)
  // units: valid agreements only (both lists passed the threshold, each list in at most one agreement)
  const ids = new Set(pass.map(l => l.id)); const used = new Set<string>()
  const units: string[][] = []
  for (const [a, b] of o.agreements ?? []) if (ids.has(a) && ids.has(b) && !used.has(a) && !used.has(b)) { units.push([a, b]); used.add(a); used.add(b) }
  for (const l of pass) if (!used.has(l.id)) units.push([l.id])
  const votesOf = (id: string) => pass.find(l => l.id === id)!.votes
  while (left > 0) {
    let best = -1, bestV = -1
    units.forEach((u, i) => {
      const v = u.reduce((t, id) => t + votesOf(id), 0) / (u.reduce((t, id) => t + out[id], 0) + 1)
      if (v > bestV + 1e-9) { bestV = v; best = i }
    })
    const u = units[best]
    const winner = u.length === 1 ? u[0] : u.reduce((a, b) => (votesOf(b) / (out[b] + 1) > votesOf(a) / (out[a] + 1) ? b : a))
    out[winner]++; left--
  }
  return out
}
