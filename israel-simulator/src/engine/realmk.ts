import { gnd, type Gender } from '../utils/gender'
import type { GameState, KnessetMember } from '../types'
import cfgRaw from '../../config/realmk.json'
import { W1219 } from '../data/world1219'
import { clamp, round1 } from '../utils/misc'
import { getPlayerCabinetRole } from './cabinet24'

export type RealRole = 'pm' | 'minister' | 'oppLeader' | 'speaker' | 'leader' | 'chair' | 'mk'
export interface RealMkRow { id: string; name: string; partyId: string; partyName: string; color: string; role: RealRole; badge: string; pos: number; female: boolean }
interface Range { [k: string]: [number, number] }
const CFG = cfgRaw as unknown as { listScale: number; expBonus: Record<string, number>; female: string[]; profiles: Record<string, Range> }

const short = (n: string) => n.replace(/^המשרד |^משרד /, '')
export const defaultFemale = (fullName: string) => CFG.female.includes(fullName.trim().split(/\s+/)[0])

/** Opposition leader = head of the largest opposition party (same rule as career.refresh). */
function oppLeaderId(s: GameState): string | null {
  const gov = s.government; const p = s.parties.filter(x => x.seats > 0 && x.kind !== 'faction' && !gov.coalitionPartyIds.includes(x.id)).sort((a, b) => b.seats - a.seats)[0]
  return p?.leaderId ?? null
}
const norm = (n: string) => n.replace(/[-־]/g, ' ').replace(/\s+/g, ' ').trim()
const nameIs = (a: string, b: string) => norm(a) === norm(b)

function roleOf(s: GameState, id: string, name: string, partyId: string): { role: RealRole; badge: string } {
  const gov = s.government; const party = s.parties.find(p => p.id === partyId)
  const mins = gov.ministries.filter(m => m.active && m.ministerId === id)
  if (gov.primeMinisterId === id) return { role: 'pm', badge: 'ראש הממשלה' }
  if (mins.length) return { role: 'minister', badge: `שר/ת ${short(mins[0].name)}${mins.length > 1 ? ` ועוד ${mins.length - 1}` : ''}` }
  if (oppLeaderId(s) === id) return { role: 'oppLeader', badge: 'ראש האופוזיציה' }
  if (nameIs(name, W1219.institutions.speaker.name)) return { role: 'speaker', badge: 'יו"ר הכנסת' }
  if (party?.leaderId === id) return { role: 'leader', badge: 'יו"ר מפלגה' }
  const ch = W1219.institutions.committees.find(c => nameIs(c.chair, name))
  if (ch) return { role: 'chair', badge: `יו"ר ${ch.name.replace(/^ועדת |^ועדות /, 'ועדת ')}` }
  return { role: 'mk', badge: '' }
}

export function realMkRoster(s: GameState): RealMkRow[] {
  const rows: RealMkRow[] = []; const seen = new Set<string>()
  const add = (id: string, name: string, partyId: string, pos: number) => {
    if (seen.has(id)) return; seen.add(id)
    const party = s.parties.find(p => p.id === partyId); const r = roleOf(s, id, name, partyId)
    rows.push({ id, name, partyId, partyName: party?.hebrewName ?? '', color: party?.color ?? '#64748b', role: r.role, badge: r.badge || `ח"כ · מקום ${pos}`, pos, female: defaultFemale(name) })
  }
  for (const m of s.members) if (m.status === 'active') add(m.id, m.fullName, m.currentPartyId, m.originalListPosition)
  // cabinet ministers without a seat (Norwegian law) are playable too
  for (const mi of s.government.ministries) if (mi.active && mi.ministerId && !seen.has(mi.ministerId)) { const p = s.politicians.find(x => x.id === mi.ministerId); if (p?.partyId && p.source !== 'player') add(p.id, p.name, p.partyId, 99) }
  const order: Record<RealRole, number> = { pm: 0, minister: 1, oppLeader: 2, speaker: 3, leader: 4, chair: 5, mk: 6 }
  return rows.sort((a, b) => order[a.role] - order[b.role] || a.pos - b.pos)
}

const at = (r: [number, number], t: number) => round1(r[0] + (r[1] - r[0]) * clamp(t, 0, 1))

/** Starting standing from the real role, scaled by list position and experience. Deterministic. */
export function realMkStart(s: GameState, id: string, m?: KnessetMember) {
  const name = m?.fullName ?? s.politicians.find(p => p.id === id)?.name ?? ''
  const partyId = m?.currentPartyId ?? s.politicians.find(p => p.id === id)?.partyId ?? ''
  const { role, badge } = roleOf(s, id, name, partyId)
  const pos = m?.originalListPosition ?? 99; const party = s.parties.find(p => p.id === partyId)
  const roster = pos > 90 ? 0.5 : clamp(1 - (pos - 1) / CFG.listScale, 0, 1)
  const exp = m?.politicalExperience ? CFG.expBonus.out : CFG.expBonus.unk
  const t = role === 'leader' || role === 'oppLeader' ? clamp(((party?.seats ?? 0) - 4) / 26, 0, 1) : clamp(roster * 0.8 + exp * 0.2, 0, 1)
  const key = role === 'oppLeader' ? 'leader' : role
  const P = CFG.profiles[key]; const out = (k: string) => at(P[k], role === 'oppLeader' ? Math.max(t, 0.7) : t)
  return { role, badge, stats: { recognition: out('recognition'), influence: out('influence'), network: out('network'), closeness: out('closeness'), reputation: out('reputation'), localStanding: out('localStanding'), activity: out('activity') }, camp: out('camp'), funds: Math.round(out('funds')), followers: Math.round(out('followers')) }
}

export function realMkHistory(s: GameState, role: string, name: string, party: string, gender?: Gender): string {
  const t = role === 'pm' ? `${name} נכנס/ת ללשכת ראש הממשלה בראש הממשלה ה-38.`
    : role === 'minister' ? `${name} נכנס/ת לתפקיד ${getPlayerCabinetRole(s).roleTitle} בממשלה ה-38.`
    : role === 'oppLeader' ? `${name} מוביל/ה את האופוזיציה בכנסת ה-26.`
    : `${name} פותח/ת קדנציה בכנסת ה-26 מטעם ${party}.`
  return gender ? gnd(t, gender) : t
}

/** Role of the current player (realMk careers), re-derived live so the ceremony text matches the real standing. */
export function playerRealRole(s: GameState): RealRole {
  const c = s.career; if (!c?.personId) return 'mk'
  return roleOf(s, c.personId, c.name, c.partyId ?? '').role
}
