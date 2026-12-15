import type { GameState, GovProfile, IntlActor, Positions, Stance } from '../types'
import { CONTEXT_GROUPS, INTL_ACTORS } from '../data/context'
import { alignment } from './politics'
import { coalitionParties, majorityInfo } from './coalition'
import { clamp, sum } from '../utils/misc'

const AXES = ['security', 'economy', 'religion', 'judiciary'] as const
export const HAREDI = ['utj', 'shas']
export const ARAB = ['jointlist', 'raam']

/** Seat-weighted ideological profile of the coalition (external supporters count at half weight). */
function traits(s: GameState): Positions {
  const co = coalitionParties(s)
  const ext = s.parties.filter(p => s.government.externalSupportPartyIds.includes(p.id) && !s.government.coalitionPartyIds.includes(p.id) && p.seats > 0)
  const items = [...co.map(p => ({ p, w: p.seats })), ...ext.map(p => ({ p, w: p.seats * 0.5 }))]
  const tot = sum(items.map(i => i.w)) || 1
  const out = { security: 0, economy: 0, religion: 0, judiciary: 0 }
  for (const a of AXES) out[a] = Math.round(sum(items.map(i => i.p.positions[a] * i.w)) / tot)
  return out
}

/** Political context analysis. Reactions are derived from the ACTUAL coalition: who sits in it, who supports it
 *  from outside, what it agreed on – never from a left/right label alone. */
export function analyzeGovernment(s: GameState): GovProfile {
  const co = coalitionParties(s); const m = majorityInfo(s)
  const t = traits(s)
  const has = (ids: string[]) => co.some(p => ids.includes(p.id))
  const includesHaredi = has(HAREDI)
  const arabIn = has(ARAB)
  const arabExt = s.parties.some(p => ARAB.includes(p.id) && s.government.externalSupportPartyIds.includes(p.id) && !s.government.coalitionPartyIds.includes(p.id) && p.seats > 0)
  const hasArabSupport: GovProfile['hasArabSupport'] = arabIn ? 'coalition' : arabExt ? 'external' : 'none'
  const spec = co.map(p => p.spectrum)
  const left = co.some(p => p.spectrum < 35 && !ARAB.includes(p.id)); const right = co.some(p => p.spectrum > 68); const center = co.some(p => p.spectrum >= 35 && p.spectrum <= 68)
  const spread = spec.length ? Math.max(...spec) - Math.min(...spec) : 0
  const labels: string[] = []
  if (!co.length) labels.push('אין קואליציה')
  else {
    if (left && right) labels.push('ממשלת אחדות לאומית')
    else if (spread > 45) labels.push('ממשלה חוצת-אידיאולוגיות')
    if (!left && right && (includesHaredi || has(['rzp', 'otzma']))) labels.push('ממשלה ימנית-דתית')
    else if (!right && (left || center) && !includesHaredi) labels.push(left ? 'ממשלת מרכז-שמאל' : 'ממשלת מרכז')
    if ((left || center) && includesHaredi && !right) labels.push('ממשלת מרכז-שמאל עם שותפות חרדית')
    if (m.minority) labels.push('ממשלת מיעוט')
    if (hasArabSupport === 'external') labels.push('נשענת על תמיכה חיצונית ערבית')
    if (hasArabSupport === 'coalition') labels.push('כוללת מפלגה ערבית בקואליציה')
    if (!labels.length) labels.push('קואליציה מעורבת')
  }
  const notes: string[] = []
  if (m.minority) notes.push(`תלות בתמיכה חיצונית (${m.externalSeats} מנדטים): משא ומתן לפני כל הצבעה, סיכון בהצבעות אמון, הימנעויות ותמיכה מותנית.`)
  if (left && right) notes.push('שילוב ימין ושמאל: פשרות מייצרות ביקורת משני הצדדים; פעילים אידיאולוגיים צפויים להתנגד, מצביעי מרכז עשויים לברך על יציבות.')
  if (includesHaredi && (left || center)) notes.push('שותפות חרדית עם מפלגות מרכז/שמאל: מתח סביב גיוס, דת ומדינה ותקציבי מוסדות.')
  if (hasArabSupport === 'external') notes.push('תמיכה חיצונית של מפלגות ערביות: חלק מהימין יתנגד לתלות; בציבור הערבי התגובה תלויה בהתחייבויות לשוויון, ביטחון אישי ותקציבים.')
  if (hasArabSupport === 'coalition') notes.push('מפלגה ערבית בתוך הקואליציה: מהלך חריג שיקבל תגובות חריפות ומגוונות בכל הציבורים.')
  if (!left && right && includesHaredi) notes.push('ממשלה ימנית-דתית: תתקבל בברכה בציבור שמרני-דתי; ציבור חילוני וליברלי יתנגד ליוזמות דת ומדינה.')
  const agr = s.government.agreements
  if (agr.some(a => a.tag === 'conscription')) notes.push('הסכם בנושא גיוס נחתם: אי-יישום יוביל למשבר קואליציוני.')
  const groupReactions = CONTEXT_GROUPS.map(gr => {
    let a = 50 + alignment(t, gr.positions) * 38
    const concerns: string[] = []
    if (gr.id === 'haredi') { a += includesHaredi ? 14 : -16; concerns.push(includesHaredi ? 'ציפייה לתקציבי מוסדות ופטור מגיוס' : 'אין ייצוג בממשלה – חשש מפגיעה במוסדות') }
    if (gr.id === 'secularG' || gr.id === 'young') { if (includesHaredi) { a -= 7; concerns.push('שותפות חרדית – חשש מחקיקה דתית ומנטל גיוס') } if (hasArabSupport !== 'none' && gr.id === 'young') a += 0 }
    if (gr.id === 'arabG') { a += hasArabSupport === 'coalition' ? 14 : hasArabSupport === 'external' ? 8 : -10; concerns.push(hasArabSupport === 'none' ? 'אין ייצוג או הסכמים – חשש מהזנחה' : 'ציפייה להתחייבויות על שוויון, ביטחון אישי ותקציבים') }
    if (gr.id === 'right' || gr.id === 'natReligious') { if (hasArabSupport !== 'none') { a -= hasArabSupport === 'coalition' ? 22 : 12; concerns.push('התנגדות לתלות בתמיכה ערבית') } if (left) { a -= 8; concerns.push('התנגדות לשותפות עם השמאל') } }
    if (gr.id === 'left' || gr.id === 'modLeft') { if (right) { a -= 9; concerns.push('כעס על פשרות עם שותפי ימין') } if (includesHaredi) a -= 3 }
    if (gr.id === 'center' || gr.id === 'businessG') { if (left && right) { a += 10; concerns.push('מברכים על שיתוף פעולה ויציבות') } if (m.minority) { a -= 8; concerns.push('חשש מחוסר יציבות') } }
    if (gr.id === 'labor' || gr.id === 'localG' || gr.id === 'civilG') a += 0
    if (m.minority) a -= 2
    a = Math.round(clamp(a, 5, 95))
    if (!concerns.length) concerns.push(gr.priorities.join(', '))
    return { groupId: gr.id, name: gr.name, approval: a, concern: concerns.join(' · '), protest: Math.round(clamp((60 - a) * gr.protest * 1.4 + 8, 0, 90)) }
  })
  return { date: s.currentDate, labels, traits: t, hasArabSupport, includesHaredi, minority: m.minority, groupReactions, notes }
}
export const refreshProfile = (s: GameState) => { s.govProfile = analyzeGovernment(s) }

/* ---------- international ---------- */
export function ensureIntl(s: GameState) {
  for (const d of INTL_ACTORS) if (!s.intl[d.id]) s.intl[d.id] = { id: d.id, name: d.name, relations: d.start, stance: d.note, agreements: [], disagreements: [] }
}

/** Reaction of each international actor to a policy stance. Support on one axis and criticism on another can coexist. */
export function intlReact(s: GameState, stance: Stance, label: string): { actorId: string; name: string; delta: number; note: string }[] {
  ensureIntl(s)
  const out: { actorId: string; name: string; delta: number; note: string }[] = []
  for (const d of INTL_ACTORS) {
    let best: { axis: string; v: number } | null = null; let worst: { axis: string; v: number } | null = null; let net = 0; let n = 0
    for (const a of AXES) {
      const st = stance[a]; if (st === undefined || Math.abs(st) < 15) continue
      const v = (st * d.lean[a]) / 10000 // -1..1
      net += v; n++
      if (!best || v > best.v) best = { axis: a, v }; if (!worst || v < worst.v) worst = { axis: a, v }
    }
    if (!n) continue
    const delta = Math.round(clamp(net * 3.2 * d.weight, -4, 4) * 10) / 10
    if (Math.abs(delta) < 0.1) continue
    const actor = s.intl[d.id]; actor.relations = Math.round(clamp(actor.relations + delta) * 10) / 10
    const axisName: Record<string, string> = { security: 'מדיניות הביטחון', economy: 'המדיניות הכלכלית', religion: 'מדיניות הדת והמדינה', judiciary: 'המדיניות המשפטית' }
    const note = delta > 0 ? `${d.name} מברכת על ${axisName[best!.axis]} ב"${label}"` : `${d.name} מבקרת את ${axisName[worst!.axis]} ב"${label}"`
    if (best && best.v > 0.15) actor.agreements = [`${axisName[best.axis]}`, ...actor.agreements.filter(x => x !== axisName[best!.axis])].slice(0, 3)
    if (worst && worst.v < -0.15) actor.disagreements = [`${axisName[worst.axis]}`, ...actor.disagreements.filter(x => x !== axisName[worst!.axis])].slice(0, 3)
    actor.stance = note
    out.push({ actorId: d.id, name: d.name, delta, note })
  }
  s.indicators.intlRelations = Math.round(clamp(s.indicators.intlRelations + (out.length ? sum(out.map(o => o.delta)) / out.length * 0.4 : 0)) * 10) / 10
  return out
}
export type { IntlActor }
