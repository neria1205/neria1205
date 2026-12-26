import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/legalsplit.json'
import { partyMembers, splitParty } from './members'
import { alignedMks } from './phase67'
import { logEvent } from './log'

/** Knesset Law section 59(1): a split needs at least `minMks` MKs AND at least a third of the faction. Pure, deterministic. */
export const LS = cfgRaw as unknown as { fractionDen: number; minMks: number; newColor: string; nameMin: number; nameMax: number }

export interface SplitState { partyId: string | null; seats: number; required: number; aligned: number; ids: string[]; met: boolean; missing: number; newSeats: number; motherSeats: number; inCoalition: boolean }
export function splitState(s: GameState): SplitState {
  const c = s.career; const pid = c?.partyId ?? null
  if (!pid) return { partyId: null, seats: 0, required: LS.minMks, aligned: 0, ids: [], met: false, missing: LS.minMks, newSeats: 0, motherSeats: 0, inCoalition: false }
  const seats = partyMembers(s, pid).length; const required = Math.max(LS.minMks, Math.ceil(seats / LS.fractionDen))
  const self = c!.personId && partyMembers(s, pid).some(m => m.id === c!.personId) ? [c!.personId] : []
  const ids = [...new Set([...self, ...alignedMks(s)])]
  const met = ids.length >= required && ids.length < seats
  return { partyId: pid, seats, required, aligned: ids.length, ids, met, missing: Math.max(0, required - ids.length), newSeats: ids.length, motherSeats: seats - ids.length, inCoalition: s.government.coalitionPartyIds.includes(pid) }
}

/** The player leads the aligned MKs out of the faction (a real world change, but a bounded, legal player move that costs one action). */
export function legalSplitAction(s: GameState, a: { name: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const name = a.name.trim(); if (name.length < LS.nameMin || name.length > LS.nameMax) throw new GameError('נסחו שם לסיעה החדשה.', 'BAD_NAME')
  const st = splitState(s)
  if (!st.partyId) throw new GameError('אינכם חברים בסיעה.', 'NO_PARTY')
  if (!st.met) throw new GameError(`הפרישה מותנית בשליש הסיעה (לפחות ${st.required} ח"כים). חסרים ${st.missing}.`, 'BELOW_THIRD')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  k.actionsLeft -= 1
  const np = splitParty(s, { partyId: st.partyId, memberIds: st.ids, name, color: LS.newColor, type: 'faction', coalition: 'same', leaderId: c.personId ?? null, platform: '' })
  if (st.ids.includes(c.personId ?? '')) c.partyId = np.id
  logEvent(s, 'player', 'party', `התפלגות לפי סעיף 59 לחוק הכנסת: ${np.hebrewName} (${np.seats} ח"כים)`)
}
