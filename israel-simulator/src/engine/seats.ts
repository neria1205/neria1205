import type { Party, GameSettings } from '../types'
import { sum } from '../utils/misc'

export const TOTAL_SEATS = 120
export const MAJORITY = 61

export interface ElectionValidation {
  total: number
  remaining: number
  errors: string[]
  warnings: string[]
  valid: boolean
}

/** Minimum seats needed to pass the threshold (threshold is % of the vote ≈ % of 120 seats). */
export function thresholdSeats(thresholdPct: number): number {
  return Math.ceil((thresholdPct / 100) * TOTAL_SEATS - 1e-9)
}

export function validateElection(
  parties: Pick<Party, 'id' | 'name' | 'seats'>[],
  settings: Pick<GameSettings, 'threshold' | 'omnipotent'>,
): ElectionValidation {
  const errors: string[] = []; const warnings: string[] = []
  const total = sum(parties.map(p => p.seats))
  const min = thresholdSeats(settings.threshold)
  if (parties.length === 0) errors.push('חייבת להיות לפחות מפלגה אחת בכנסת.')
  const ids = new Set<string>()
  for (const p of parties) {
    if (ids.has(p.id)) errors.push(`מזהה מפלגה כפול: ${p.id}`)
    ids.add(p.id)
    if (!Number.isInteger(p.seats) || p.seats < 0) errors.push(`מספר מנדטים לא תקין עבור ${p.name}.`)
    else if (p.seats > 0 && p.seats < min) {
      const msg = `${p.name} (${p.seats}) מתחת לאחוז החסימה (${min} מנדטים לפחות).`
      if (settings.omnipotent) warnings.push(msg + ' (מותר במצב כל-יכול)')
      else errors.push(msg)
    }
  }
  if (total > TOTAL_SEATS) errors.push(`סך המנדטים ${total} חורג מ-${TOTAL_SEATS}. יש להסיר ${total - TOTAL_SEATS}.`)
  if (total < TOTAL_SEATS) errors.push(`נותרו ${TOTAL_SEATS - total} מנדטים להקצאה (${total}/${TOTAL_SEATS}).`)
  return { total, remaining: TOTAL_SEATS - total, errors, warnings, valid: errors.length === 0 }
}

/** Largest-remainder allocation of shares to exactly 120 seats, honouring the threshold. */
export function allocateSeats(shares: Record<string, number>, thresholdPct: number): Record<string, number> {
  const entries = Object.entries(shares).filter(([, v]) => v > 0)
  const totalShare = sum(entries.map(([, v]) => v))
  if (totalShare <= 0) return {}
  let eligible = entries.filter(([, v]) => (v / totalShare) * 100 >= thresholdPct)
  if (eligible.length === 0) eligible = entries
  const eligTotal = sum(eligible.map(([, v]) => v))
  const quotas = eligible.map(([id, v]) => ({ id, q: (v / eligTotal) * TOTAL_SEATS }))
  const out: Record<string, number> = {}
  let given = 0
  for (const q of quotas) { out[q.id] = Math.floor(q.q); given += out[q.id] }
  const rem = quotas.map(q => ({ id: q.id, r: q.q - Math.floor(q.q) })).sort((a, b) => b.r - a.r || a.id.localeCompare(b.id))
  for (let i = 0; given < TOTAL_SEATS; i++, given++) out[rem[i % rem.length].id]++
  return out
}

/** Order parties for charts / seat map: left → right by spectrum, ties by id. */
export function bySpectrum<T extends { spectrum: number; id: string }>(parties: T[]): T[] {
  return [...parties].sort((a, b) => a.spectrum - b.spectrum || a.id.localeCompare(b.id))
}

/** Generate hemicycle seat coordinates (SVG) – exactly `n` seats, sorted by angle. */
export function hemicycle(n: number, width = 600, height = 320): { x: number; y: number; angle: number }[] {
  if (n <= 0) return []
  const rows = Math.max(3, Math.round(Math.sqrt(n / 4.5)))
  const rMin = 0.38, rMax = 1
  const radii = Array.from({ length: rows }, (_, i) => rMin + ((rMax - rMin) * i) / (rows - 1))
  const totalR = sum(radii)
  const counts = radii.map(r => Math.round((r / totalR) * n))
  let diff = n - sum(counts)
  for (let i = rows - 1; diff !== 0; i = (i - 1 + rows) % rows) { const d = diff > 0 ? 1 : -1; counts[i] += d; diff -= d }
  const cx = width / 2, cy = height - 20, R = Math.min(width / 2 - 14, height - 34)
  const pts: { x: number; y: number; angle: number }[] = []
  radii.forEach((r, i) => {
    const c = counts[i]
    for (let j = 0; j < c; j++) {
      const a = Math.PI - (Math.PI * (c === 1 ? 0.5 : j / (c - 1)))
      pts.push({ x: cx + R * r * Math.cos(a), y: cy - R * r * Math.sin(a), angle: a })
    }
  })
  return pts.sort((a, b) => b.angle - a.angle)
}
