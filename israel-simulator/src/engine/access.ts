import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/access.json'

/** Phase 62-C: what the player's character may do. Outside a career (director/sandbox) and in Architect mode everything is open. */
export const ACC = cfgRaw
export type PartyAbility = 'roles' | 'ideology' | 'structure'
export interface PartyAccess { open: boolean; leader: boolean; free: boolean; power: number; can: Record<PartyAbility, boolean>; need: Record<PartyAbility, number> }
const clamp = (v: number) => Math.max(0, Math.min(100, v))

export function partyAccess(s: GameState, partyId: string): PartyAccess {
  const need = ACC.party.need as Record<PartyAbility, number>
  const all = { roles: true, ideology: true, structure: true }
  if (!s.career61 || !s.career || s.architect?.active) return { open: true, leader: true, free: true, power: 100, can: all, need }
  const p = s.parties.find(x => x.id === partyId); const leader = !!p && p.leaderId === s.career.personId
  const w = ACC.party.power
  const power = Math.round(clamp(s.career.influence * w.influence + (p?.unity ?? 0) * w.unity + s.career.reputation * w.reputation))
  if (!leader) return { open: false, leader: false, free: false, power, can: { roles: false, ideology: false, structure: false }, need }
  return { open: true, leader: true, free: false, power, can: { roles: power >= need.roles, ideology: power >= need.ideology, structure: power >= need.structure }, need }
}

/** Security / economy / foreign levers: the PM or a minister of the player's career, or Architect mode. */
export function governAccess(s: GameState): { ok: boolean; reason: string } {
  if (!s.career61 || !s.career || s.architect?.active) return { ok: true, reason: '' }
  const id = s.career.personId
  const ok = s.government.primeMinisterId === id || s.government.ministries.some(m => m.ministerId === id)
  return { ok, reason: ok ? '' : ACC.texts.governLocked }
}
export const isGovernGroup = (g: string) => (ACC.governGroups as string[]).includes(g)
export function assertGovern(s: GameState, group: string) { if (isGovernGroup(group)) { const a = governAccess(s); if (!a.ok) throw new GameError(a.reason, 'NOT_MINISTER') } }

/** Phase 62-C+: editing the cabinet structure (portfolios, appointments): PM or party leader, or Architect mode. */
export function cabinetAccess(s: GameState): { ok: boolean; reason: string } {
  if (!s.career61 || !s.career || s.architect?.active) return { ok: true, reason: '' }
  const id = s.career.personId
  const ok = s.government.primeMinisterId === id || s.parties.some(p => p.leaderId === id)
  return { ok, reason: ok ? '' : ACC.texts.cabinetLocked }
}
