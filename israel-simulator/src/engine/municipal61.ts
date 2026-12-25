import type { GameState } from '../types'
import cfgRaw from '../../config/extras61.json'
import { logEvent } from './log'
import type { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'

const MU = (cfgRaw as unknown as { municipal: { firstYear: number; everyYears: number; month: number; popSwing: number; localBonus: number; localMalus: number } }).municipal
/** every 5 years (first in 2028) local elections reshuffle parties' standing; a party's local machine (seats) is rewarded, a lucky/unlucky draw adds the rest */
export function municipalMonth(s: GameState, rng: Rng): string[] {
  const d = new Date(s.currentDate); const y = d.getUTCFullYear(); const m = d.getUTCMonth() + 1
  if (m !== MU.month || y < MU.firstYear || (y - MU.firstYear) % MU.everyYears !== 0 || s.municipalYear === y) return []
  s.municipalYear = y
  const live = s.parties.filter(p => p.seats > 0 && p.kind !== 'faction'); if (!live.length) return []
  const scored = live.map(p => ({ p, v: p.seats + rng.range(-6, 6) })).sort((a, b) => b.v - a.v)
  scored.forEach((x, i) => { const sw = MU.popSwing * (i < 3 ? 1 : i >= live.length - 2 ? -1 : 0); x.p.popularity = round1(Math.max(0.2, x.p.popularity + sw)) })
  const top = scored[0].p; const c = s.career; const k = s.career61
  if (c && k) { const rank = scored.findIndex(x => x.p.id === c.partyId); if (rank >= 0 && rank < 3) c.localStanding = round1(clamp(c.localStanding + MU.localBonus)); else if (rank >= 0 && rank >= live.length - 2) c.localStanding = round1(clamp(c.localStanding + MU.localMalus)) }
  const text = `בחירות מקומיות ${y}: ${top.hebrewName} מובילה במספר הראשויות, ${scored[scored.length - 1].p.hebrewName} נחלשת`
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: text, summary: 'בחירות מקומיות בדיוניות כל חמש שנים', category: 'politics', severity: 'low', partyIds: [top.id], outlet: 'הדיווח היומי' } as never)
  logEvent(s, 'system', 'municipal', text)
  return [text]
}
