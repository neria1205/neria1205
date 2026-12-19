import type { Background61, Opening61 } from '../types'
import { BACKGROUNDS, C61 } from './career61'
import { Rng } from './rng'

/** Phase 61-E: the weekly challenge. A fixed seed and opening come from the ISO week, so everyone gets the same start (no clock inside the engine). */
export const isoWeek = (d: Date): string => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear(); const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)
  return `${y}-W${String(w).padStart(2, '0')}`
}
const fnv = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h >>> 0 }
export interface WeeklySetup { week: string; seed: number; opening: Opening61; background: Background61; difficulty: 'normal'; partyPick: number; months: number }
export function weeklySetup(week: string): WeeklySetup {
  const seed = fnv(`israel-weekly-${week}`) % 1_000_000; const rng = new Rng({ rngState: seed })
  const w = C61.weekly.openingWeights
  const opening = rng.weighted((Object.keys(w) as Opening61[]).map(o => ({ item: o, weight: w[o] }))) ?? 'backbench'
  return { week, seed, opening, background: rng.pick(BACKGROUNDS), difficulty: 'normal', partyPick: rng.int(0, 99), months: C61.weekly.months }
}
