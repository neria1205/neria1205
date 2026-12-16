export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v))
export const round1 = (v: number) => Math.round(v * 10) / 10
let counter = 0
let salt = '0'
/** Id salt is set once per browser session from outside the engine (store), so the engine itself stays free of clocks and Math.random. */
export function setIdSalt(s: string) { salt = s; counter = 0 }
export function uid(prefix: string): string {
  counter = (counter + 1) % 1e9
  return `${prefix}-${salt}${counter.toString(36)}`
}
/** Entropy for NEW games; call only from the UI/store, never from the engine. */
export function randomSeed(): number { return Math.floor(Math.random() * 2 ** 31) }
export function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10)
}
export function addMonths(iso: string, months: number): string {
  const d = new Date(iso + 'T00:00:00Z'); const day = d.getUTCDate()
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + months)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last)); return d.toISOString().slice(0, 10)
}
export function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z')
  return d.toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
}
export function monthsOf(len: 'week' | 'month' | 'quarter' | 'halfyear'): number {
  return len === 'week' ? 0.25 : len === 'month' ? 1 : len === 'quarter' ? 3 : 6
}
export function advanceDate(iso: string, len: 'week' | 'month' | 'quarter' | 'halfyear'): string {
  return len === 'week' ? addDays(iso, 7) : addMonths(iso, monthsOf(len))
}
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const avg = (a: number[]) => (a.length ? sum(a) / a.length : 0)
export const clone = <T,>(v: T): T => structuredClone(v)
