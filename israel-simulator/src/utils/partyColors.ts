import type { GameState, Party } from '../types'

/**
 * CENTRAL PARTY-COLOUR REGISTRY. Every visual element must obtain a party's identity colour here.
 * Colours are stored once, on Party.color (seeded from data/parties.ts). Coalition status is shown
 * via labels/borders – never via recolouring.
 */
export const NEUTRAL_COLOR = '#64748B'
export function partyColor(parties: Party[], id: string | null | undefined): string {
  return parties.find(p => p.id === id)?.color ?? NEUTRAL_COLOR
}
export function colorMap(parties: Party[]): Record<string, string> {
  return Object.fromEntries(parties.map(p => [p.id, p.color]))
}
export function partyById(s: Pick<GameState, 'parties'>, id: string | null | undefined): Party | undefined {
  return s.parties.find(p => p.id === id)
}
/** readable text colour on top of a party colour */
export function onColor(hex: string): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#0B1220' : '#FFFFFF'
}
export const isHexColor = (v: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)

/** Hebrew colour name (for accessible legends: colour is never the only identifier) */
export function colorNameHe(hex: string): string {
  const h = hex.replace('#', ''); if (h.length !== 6) return ''
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2
  if (d < 0.08) return l > 0.75 ? 'לבן' : l < 0.25 ? 'שחור' : 'אפור'
  let hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  hue = (hue * 60 + 360) % 360
  const dark = l < 0.38
  if (hue < 15 || hue >= 345) return 'אדום'
  if (hue < 40) return 'כתום'
  if (hue < 65) return 'צהוב'
  if (hue < 165) return 'ירוק'
  if (hue < 195) return 'תכלת'
  if (hue < 250) return dark ? 'כחול עמוק' : 'כחול'
  if (hue < 290) return 'סגול'
  return 'ורוד'
}
