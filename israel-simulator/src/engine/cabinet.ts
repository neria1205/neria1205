import type { GameState } from '../types'
import { GameError } from '../types'
import { clone } from '../utils/misc'
import { majorityInfo } from './coalition'
import { stripPartyPosts } from './government'

/** Cabinet-builder helpers: drafts, presets, distribution and review. Pure functions over GameState. */

export function saveDraft(s: GameState) {
  const g = s.government
  s.govDraft = clone({ savedAt: s.currentDate, primeMinisterId: g.primeMinisterId, coalitionPartyIds: g.coalitionPartyIds, externalSupportPartyIds: g.externalSupportPartyIds, ministries: g.ministries, extraPositions: g.extraPositions })
}
export function loadDraft(s: GameState) {
  const d = s.govDraft; if (!d) throw new GameError('אין טיוטה שמורה.', 'NO_DRAFT')
  const live = new Set(s.parties.filter(p => p.seats > 0).map(p => p.id)); const known = new Set(s.politicians.map(p => p.id))
  const g = s.government; const c = clone(d)
  g.primeMinisterId = c.primeMinisterId && known.has(c.primeMinisterId) ? c.primeMinisterId : null
  g.coalitionPartyIds = c.coalitionPartyIds.filter(x => live.has(x)); g.externalSupportPartyIds = c.externalSupportPartyIds.filter(x => live.has(x))
  g.ministries = c.ministries.map(m => ({ ...m, ministerId: m.ministerId && known.has(m.ministerId) ? m.ministerId : null, deputyIds: m.deputyIds.filter(x => known.has(x)) }))
  g.extraPositions = c.extraPositions.map(e => ({ ...e, holderId: e.holderId && known.has(e.holderId) ? e.holderId : null }))
}

export interface Preset { id: string; name: string; desc: string; coalition: string[]; external?: string[] }
export const PRESETS: Preset[] = [
  { id: 'right-religious', name: 'ימין-דתי', desc: 'הליכוד, הציונות הדתית, עוצמה, ש"ס ויהדות התורה', coalition: ['likud', 'rzp', 'otzma', 'shas', 'utj'] },
  { id: 'right-wide', name: 'ימין רחב', desc: 'ימין-דתי + ישראל ביתנו', coalition: ['likud', 'rzp', 'otzma', 'shas', 'utj', 'beiteinu'] },
  { id: 'unity', name: 'אחדות לאומית', desc: 'הליכוד, ישר!, ביחד וישראל ביתנו', coalition: ['likud', 'yashar', 'beyachad', 'beiteinu'] },
  { id: 'centre-left-haredi', name: 'מרכז-שמאל עם חרדים', desc: 'ישר!, ביחד, הדמוקרטים, ישראל ביתנו, ש"ס ויהדות התורה', coalition: ['yashar', 'beyachad', 'democrats', 'beiteinu', 'shas', 'utj'] },
  { id: 'centre-left', name: 'מרכז-שמאל', desc: 'ישר!, ביחד, הדמוקרטים, ישראל ביתנו', coalition: ['yashar', 'beyachad', 'democrats', 'beiteinu'] },
  { id: 'centre-left-external', name: 'מרכז-שמאל + תמיכה חיצונית ערבית', desc: 'מרכז-שמאל עם רע"ם והרשימה המשותפת מחוץ לקואליציה', coalition: ['yashar', 'beyachad', 'democrats', 'beiteinu'], external: ['raam', 'jointlist'] },
  { id: 'minority', name: 'ממשלת מיעוט ימין', desc: 'הליכוד, עוצמה והציונות הדתית בלבד', coalition: ['likud', 'rzp', 'otzma'] },
]
/** Replaces the coalition composition (ministers of parties that leave are stripped). Does not touch ministries otherwise. */
export function applyPreset(s: GameState, id: string) {
  const pr = PRESETS.find(p => p.id === id); if (!pr) throw new GameError('תבנית לא ידועה.')
  const live = new Set(s.parties.filter(p => p.seats > 0).map(p => p.id))
  const co = pr.coalition.filter(x => live.has(x)); const ext = (pr.external ?? []).filter(x => live.has(x))
  if (!co.length) throw new GameError('אף מפלגה מהתבנית אינה קיימת בכנסת הנוכחית.')
  const g = s.government
  for (const old of g.coalitionPartyIds) if (!co.includes(old)) stripPartyPosts(s, old)
  g.coalitionPartyIds = co; g.externalSupportPartyIds = ext
  for (const p of s.parties) p.status = co.includes(p.id) || ext.includes(p.id) ? 'supportive' : p.status
  const pm = s.politicians.find(x => x.id === g.primeMinisterId)
  if (!pm || !pm.partyId || !co.includes(pm.partyId)) {
    const lead = s.parties.filter(p => co.includes(p.id)).sort((a, b) => b.seats - a.seats)[0]
    g.primeMinisterId = lead?.leaderId ?? null
  }
}

export interface Distribution { partyId: string; seats: number; ministries: number; extra: number; share: number; fair: number; warn: boolean }
export function distribution(s: GameState): Distribution[] {
  const g = s.government; const polParty = (id: string | null) => s.politicians.find(p => p.id === id)?.partyId
  const filled = g.ministries.filter(m => m.active && m.ministerId)
  const total = g.coalitionPartyIds.reduce((t, id) => t + (s.parties.find(p => p.id === id)?.seats ?? 0), 0) || 1
  return g.coalitionPartyIds.map(id => {
    const seats = s.parties.find(p => p.id === id)?.seats ?? 0
    const ministries = filled.filter(m => polParty(m.ministerId) === id).length
    const extra = g.extraPositions.filter(e => polParty(e.holderId) === id).length
    const fair = Math.round((seats / total) * filled.length * 10) / 10
    return { partyId: id, seats, ministries, extra, share: seats / total, fair, warn: ministries < Math.floor(fair) - 1 || (seats >= 4 && ministries === 0) }
  })
}

export interface Review { errors: string[]; warnings: string[]; notes: string[] }
export function reviewCabinet(s: GameState): Review {
  const errors: string[] = []; const warnings: string[] = []; const notes: string[] = []
  const g = s.government; const m = majorityInfo(s)
  if (!g.primeMinisterId) errors.push('לא נבחר ראש ממשלה.')
  if (!g.coalitionPartyIds.length) errors.push('הקואליציה ריקה.')
  if (m.minority) (g.minorityAccepted ? warnings : errors).push(`${m.paper} מנדטים בקואליציה – ממשלת מיעוט${g.minorityAccepted ? '' : ' (נדרש אישור מפורש)'}.`)
  const vacant = g.ministries.filter(x => x.active && !x.ministerId)
  if (vacant.length) warnings.push(`${vacant.length} משרדים ללא שר (${vacant.slice(0, 3).map(v => v.name).join(', ')}${vacant.length > 3 ? '…' : ''}).`)
  for (const d of distribution(s)) if (d.warn) { const p = s.parties.find(x => x.id === d.partyId); warnings.push(`${p?.shortName} (${d.seats} מנדטים) מקבלת ${d.ministries} משרדים לעומת ~${d.fair} לפי יחס – צפוי מתח.`) }
  const seen = new Map<string, string[]>()
  for (const x of g.ministries.filter(y => y.active && y.ministerId)) seen.set(x.ministerId!, [...(seen.get(x.ministerId!) ?? []), x.name])
  for (const [id, names] of seen) if (names.length > 1) warnings.push(`${s.politicians.find(p => p.id === id)?.name} מכהן/ת ביותר ממשרד אחד (${names.join(', ')}).`)
  if (s.govProfile) notes.push(...s.govProfile.labels.map(l => `סיווג: ${l}`))
  return { errors, warnings, notes }
}
