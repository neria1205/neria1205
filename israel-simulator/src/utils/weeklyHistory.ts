/** Phase 61-E: the personal history of weekly challenges (device-local, no server). */
export interface WeeklyRun { week: string; score: number; grade: string; peak: string; date: string }
const KEY = 'israel-sim-weekly-history'
export const loadWeekly = (): WeeklyRun[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
export function recordWeekly(r: WeeklyRun, keep = 20): WeeklyRun[] {
  const all = loadWeekly(); if (!all.some(x => x.week === r.week && x.date === r.date && x.score === r.score)) all.unshift(r)
  all.length = Math.min(all.length, keep); try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* private mode */ }
  return all
}
export const bestOf = (all: WeeklyRun[], week: string) => all.filter(x => x.week === week).reduce((m, x) => Math.max(m, x.score), 0)
