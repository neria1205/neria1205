import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/activists61.json'
import { clamp, round1 } from '../utils/misc'
import { Rng } from './rng'
import { logEvent } from './log'
import { markTask } from './tasks61'

export interface Activist { id: string; name: string; role: string; city: string; want: string; rel: number }
const A = cfgRaw as unknown as { perParty: number; relStart: number; meetGain: number; maxRel: number; stats: Record<string, [number, number]>; camp: [number, number]; first: string[]; last: string[]; roles: string[]; cities: string[]; wants: string[] }
const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }

/** The player's own party activists: fictional, derived only from the party id, so they are identical in every run. */
export function activistsOf(s: GameState): Activist[] {
  const pid = s.career?.partyId; const k = s.career61; if (!pid || !k) return []
  const r = new Rng({ rngState: hash(`act:${pid}`) || 1 } as GameState); const used = new Set<string>(); const out: Activist[] = []
  for (let i = 0; i < A.perParty; i++) {
    let name = ''; do { name = `${r.pick(A.first)} ${r.pick(A.last)}` } while (used.has(name)); used.add(name)
    const id = `act-${pid}-${i}`
    out.push({ id, name, role: r.pick(A.roles), city: r.pick(A.cities), want: r.pick(A.wants), rel: k.activists?.[id] ?? A.relStart })
  }
  return out
}
export function meetActivist(s: GameState, id: string) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות החודש.', 'NO_ACTIONS')
  const a = activistsOf(s).find(x => x.id === id); if (!a) throw new GameError('בחרו פעיל/ת מהרשימה.', 'NO_TARGET')
  const rng = new Rng({ rngState: ((s.rngState ^ Math.imul(k.month + 31, 2654435761) ^ hash(id)) >>> 0) || 1 } as GameState)
  const rel = clamp(a.rel + A.meetGain, 0, A.maxRel); (k.activists ??= {})[id] = rel
  for (const [key, [lo, hi]] of Object.entries(A.stats)) { const kk = key as 'network' | 'closeness'; c[kk] = round1(clamp(c[kk] + rng.range(lo, hi))) }
  if (k.camp) k.camp.power = round1(clamp(k.camp.power + rng.range(A.camp[0], A.camp[1])))
  k.actionsLeft -= 1; markTask(s, 'meet')
  logEvent(s, 'player', 'career', `פגישה עם ${a.name} (${a.role}, ${a.city}): קשר ${a.rel}→${rel}`)
}
