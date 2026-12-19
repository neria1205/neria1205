import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/outside.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 63-A "בחוץ": fictional bodies outside politics (business, media, labour, community, NGOs…). Meeting builds a relationship; a relationship can be cashed in once in a while. */
export const OUT = cfgRaw as unknown as {
  startRel: number; meetGain: number; meetNetwork: number; askNeed: number; askCooldownMonths: number; askRelCost: number; decayPerMonth: number; decayFloor: number
  backfireChance: number; backfireIntegrity: number; backfireReputation: number
  gain: Record<string, Record<string, number>>; kindLabel: Record<string, string>; gainLabel: Record<string, string>
  entities: { id: string; name: string; kind: string; lean: number; blurb: string }[]
}
export type OutsideAct = 'meet' | 'ask'
export interface OutsideState { rel: Record<string, number>; lastMeet: Record<string, number>; lastAsk: Record<string, number> }

export const entityOf = (id: string) => OUT.entities.find(e => e.id === id)
export function outsideState(s: GameState): OutsideState {
  const k = s.career61; if (!k) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  return k.outside ?? (k.outside = { rel: {}, lastMeet: {}, lastAsk: {} })
}
export const relOf = (s: GameState, id: string) => s.career61?.outside?.rel[id] ?? OUT.startRel
/** how well the entity's lean fits the player's party (0-100 spectrum): 1 = same place, 0 = opposite end */
export function fit(s: GameState, id: string): number {
  const e = entityOf(id); const p = s.parties.find(x => x.id === s.career?.partyId); if (!e || !p) return 0.5
  return clamp(1 - Math.abs(p.spectrum - e.lean) / 100, 0, 1)
}
export function canAsk(s: GameState, id: string): { ok: boolean; why: string } {
  const k = s.career61; if (!k) return { ok: false, why: '' }
  if (relOf(s, id) < OUT.askNeed) return { ok: false, why: `צריך יחסים של ${OUT.askNeed}+` }
  const last = k.outside?.lastAsk[id]
  if (last !== undefined && k.month - last < OUT.askCooldownMonths) return { ok: false, why: `אפשר שוב בעוד ${OUT.askCooldownMonths - (k.month - last)} חודשים` }
  return { ok: true, why: '' }
}

export function outsideAction(s: GameState, a: { entityId: string; act: OutsideAct }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const e = entityOf(a.entityId); if (!e) throw new GameError('גורם לא מוכר.', 'NO_TARGET')
  const st = outsideState(s); const rng = new Rng(s); const before = relOf(s, e.id)
  if (a.act === 'meet') {
    if (st.lastMeet[e.id] === k.month) throw new GameError('כבר נפגשתם החודש.', 'ALREADY')
    const gain = Math.round(OUT.meetGain * (0.6 + 0.8 * fit(s, e.id)) * rng.range(0.85, 1.15))
    st.rel[e.id] = clamp(before + gain); st.lastMeet[e.id] = k.month; c.network = round1(clamp(c.network + OUT.meetNetwork))
    logEvent(s, 'player', 'outside', `פגישה עם ${e.name}: יחסים ${before}→${st.rel[e.id]}`)
  } else {
    const chk = canAsk(s, e.id); if (!chk.ok) throw new GameError(`${e.name}: ${chk.why}.`, 'LOCKED')
    const parts: string[] = []
    for (const [key, v] of Object.entries(OUT.gain[e.kind] ?? {})) {
      const d = round1(v * (0.7 + 0.6 * fit(s, e.id)) * rng.range(0.85, 1.15))
      if (key === 'funds') k.funds = Math.max(0, k.funds + Math.round(d)); else { const kk = key as 'network' | 'recognition' | 'reputation' | 'localStanding' | 'integrity'; c[kk] = round1(clamp(c[kk] + d)) }
      parts.push(`${OUT.gainLabel[key]} +${key === 'funds' ? Math.round(d) : d}`)
    }
    st.rel[e.id] = clamp(before - OUT.askRelCost); st.lastAsk[e.id] = k.month
    let extra = ''
    if (rng.chance(OUT.backfireChance * (1.4 - fit(s, e.id)))) { c.integrity = round1(clamp(c.integrity + OUT.backfireIntegrity)); c.reputation = round1(clamp(c.reputation + OUT.backfireReputation)); extra = ' · התגלתה שיחה לא נעימה: פגיעה במוניטין וביושרה' }
    logEvent(s, 'player', 'outside', `בקשת תמיכה מ${e.name}: ${parts.join(', ')}${extra}`)
  }
  k.actionsLeft -= 1
}

/** monthly: relationships drift down slowly toward the floor */
export function outsideMonth(s: GameState) {
  const st = s.career61?.outside; if (!st) return
  for (const id of Object.keys(st.rel)) st.rel[id] = clamp(Math.max(OUT.decayFloor, st.rel[id] - OUT.decayPerMonth))
}
