import type { GameState } from '../types'
import cfgRaw from '../../config/antimonopoly.json'
import { partyMembers, splitParty } from './members'
import { logEvent } from './log'
import type { Rng } from './rng'

export const AM = cfgRaw as unknown as { fatigue: { perYear: number; max: number }; softShare: number; softFactor: number; megaSplit: { seats: number; perMonth: number; share: number }; found: { minParties: number; perMonth: number; minDonorMembers: number; size: [number, number] }; names: string[] }
/** incumbency fatigue (עייפות שלטון): the PM's party loses up to 20% of its raw support the longer the government has served */
export function fatigueFactor(s: GameState, partyId: string): number {
  if (s.architect?.active || s.government.primeMinisterId === null) return 1
  const lead = s.parties.find(p => p.leaderId === s.government.primeMinisterId); if (!lead || lead.id !== partyId) return 1
  const since = s.government.formationDate ? Date.parse(s.government.formationDate) : Date.parse(s.currentDate)
  const years = Math.max(0, (Date.parse(s.currentDate) - since) / (365 * 864e5))
  return 1 - Math.min(AM.fatigue.max, AM.fatigue.perYear * years)
}
/** softly compress any share above `softShare` so no party can run away with the vote */
export function compressShare(v: number): number { return v > AM.softShare ? AM.softShare + (v - AM.softShare) * AM.softFactor : v }

const uniq = (s: GameState, base: string) => { let n = base, i = 2; while (s.parties.some(p => p.hebrewName === n || p.shortName === n)) n = `${base} ${i++}`; return n }
const lowLoyalty = (s: GameState, pid: string, n: number) => partyMembers(s, pid).filter(m => m.id !== s.parties.find(p => p.id === pid)?.leaderId).sort((a, b) => a.loyaltyToLeader - b.loyaltyToLeader || a.id.localeCompare(b.id)).slice(0, n).map(m => m.id)
/** monthly: mega-parties split naturally; when the Knesset gets too narrow an AI-founded list appears from a large party's dissidents */
export function antiMonopolyMonth(s: GameState, rng: Rng): string[] {
  const out: string[] = []; if (s.architect?.active || s.phase !== 'simulation') return out
  const live = s.parties.filter(p => p.kind !== 'faction' && p.seats > 0)
  const mega = live.filter(p => p.seats >= AM.megaSplit.seats).sort((a, b) => b.seats - a.seats)[0]
  if (mega && rng.chance(AM.megaSplit.perMonth)) {
    const ids = lowLoyalty(s, mega.id, Math.max(3, Math.round(partyMembers(s, mega.id).length * AM.megaSplit.share)))
    if (ids.length && ids.length < partyMembers(s, mega.id).length) { const np = splitParty(s, { partyId: mega.id, memberIds: ids, name: uniq(s, `פורשי ${mega.shortName}`), color: mega.color, type: 'list', coalition: 'opposition' }); logEvent(s, 'ai', 'split', `פיצול במפלגת ענק: ${ids.length} ח"כים פרשו מ${mega.hebrewName} והקימו את ${np.hebrewName}`); out.push(`פיצול במפלגת ענק: ${np.hebrewName}`); return out }
  }
  if (live.length < AM.found.minParties && rng.chance(AM.found.perMonth)) {
    const donor = [...live].sort((a, b) => b.seats - a.seats).find(p => partyMembers(s, p.id).length >= AM.found.minDonorMembers)
    if (donor) {
      const n = rng.int(AM.found.size[0], AM.found.size[1]); const ids = lowLoyalty(s, donor.id, n)
      if (ids.length >= 2) { const name = uniq(s, AM.names[rng.int(0, AM.names.length - 1)]); const np = splitParty(s, { partyId: donor.id, memberIds: ids, name, color: donor.color, type: 'list', coalition: 'opposition' }); logEvent(s, 'ai', 'found', `מפלגה חדשה: ${np.hebrewName} הוקמה בידי ח"כים שפרשו מ${donor.hebrewName}`); out.push(`מפלגה חדשה: ${np.hebrewName}`) }
    }
  }
  return out
}
