export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v))
export const round1 = (v: number) => Math.round(v * 10) / 10
let counter = 0
export function uid(prefix: string): string {
  counter = (counter + 1) % 1e6
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}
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
