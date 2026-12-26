import type { GameState, NewsItem } from '../types'
import cfgRaw from '../../config/media.json'
import { REAL_OUTLETS, type RealOutlet } from '../data/realMedia'
import { clamp } from '../utils/misc'

/** Real Israeli outlets inside the simulation (config/media.json). The outlets are real; every headline and number in the game is fictional simulation. */
export const MED = cfgRaw as unknown as {
  pos: Record<'right' | 'center' | 'left', number>; govBias: { range: number; scale: number }; attitude: { friendlyWithin: number; hostileBeyond: number }
  interview: Record<'right' | 'center' | 'left' | 'none', { groups?: Record<string, number>; recognitionMult?: number; reputation?: number }>
  newsPools: Record<string, string[]>; legacyMap: Record<string, string>; legacyNames: Record<string, string>
}
export type Attitude = 'friendly' | 'balanced' | 'hostile'
export const ATTITUDE_LABEL: Record<Attitude, string> = { friendly: 'אוהד', balanced: 'מאוזן', hostile: 'ביקורתי' }
const pos = (o: RealOutlet): number | null => (o.orientation === 'none' ? null : MED.pos[o.orientation])
export const outletById = (id: string | undefined): RealOutlet | undefined => REAL_OUTLETS.find(o => o.id === id)

/** weighted spectrum (0 left .. 100 right) of the governing coalition */
export function govSpectrum(s: GameState): number {
  const ps = s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id) && p.seats > 0); const seats = ps.reduce((t, p) => t + p.seats, 0)
  return seats ? ps.reduce((t, p) => t + p.spectrum * p.seats, 0) / seats : 50
}
/** how warmly the outlet treats the government right now (-1..1): matches its orientation against the coalition. Unaffiliated outlets are neutral. */
export function govBiasFor(s: GameState, o: RealOutlet): number { const p = pos(o); if (p === null) return 0; return clamp((MED.govBias.range - Math.abs(p - govSpectrum(s))) / MED.govBias.scale, -1, 1) }
/** attitude of the outlet toward the player: the player's party spectrum against the outlet's orientation */
export function attitudeTo(s: GameState, o: RealOutlet): Attitude {
  const party = s.parties.find(p => p.id === s.career?.partyId); const p = pos(o)
  if (!party || p === null) return 'balanced'
  const d = Math.abs(p - party.spectrum)
  return d <= MED.attitude.friendlyWithin ? 'friendly' : d > MED.attitude.hostileBeyond ? 'hostile' : 'balanced'
}
const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
/** the real outlet shown on a news item: the stored one when it is a real outlet, otherwise a deterministic pick by category (so old and system items still carry a real name) */
export function outletNameFor(n: Pick<NewsItem, 'id' | 'outlet' | 'category'>): string {
  const real = REAL_OUTLETS.find(o => o.name === n.outlet); if (real) return real.name
  const mapped = MED.legacyNames[n.outlet]; if (mapped && !(mapped === 'חדשות 12' && n.category === 'economy')) return mapped
  const pool = MED.newsPools[n.category] ?? MED.newsPools.default; const id = pool[hash(n.id) % pool.length]
  return outletById(id)?.name ?? REAL_OUTLETS[0].name
}
/** v18 → v19: replace fictional outlet ids/names anywhere in an old save with the real equivalents */
export function remapLegacyOutlets(root: unknown) {
  const idToName = (id: string) => outletById(MED.legacyMap[id])?.name
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { for (const x of v) walk(x); return }
    if (!v || typeof v !== 'object') return
    const o = v as Record<string, unknown>
    if (typeof o.outlet === 'string' && MED.legacyNames[o.outlet]) o.outlet = MED.legacyNames[o.outlet]
    if (typeof o.summary === 'string') { for (const [k, v] of Object.entries(MED.legacyNames)) if (k.includes('בדיוני') && (o.summary as string).startsWith(k)) o.summary = (o.summary as string).replace(k, `פורסם ב${v}`).replace(/ \(בדיוני\)$/, ''); o.summary = (o.summary as string).replace(/^(פורסם ב[^()]*) \(בדיוני\)$/, '$1') }
    if (o.credibility && typeof o.credibility === 'object') { const c = o.credibility as Record<string, number>; for (const k of Object.keys(c)) if (MED.legacyMap[k]) { c[MED.legacyMap[k]] = c[k]; delete c[k] } }
    for (const k of Object.keys(o)) walk(o[k])
  }
  walk(root); void idToName
}
