import { logEvent } from './log'
import type { FormationReport, GameState } from '../types'
import { GameError } from '../types'
import { alignment } from './politics'
import { coalitionParties, majorityInfo, oppositionParties } from './coalition'
import { clamp, sum, uid } from '../utils/misc'
import { AXIS_LABEL } from '../data/world'
import { coalitionHealth } from './politics'
import { pollPoint } from './campaign'
import { generateEvent } from './eventgen'
import { Rng } from './rng'
import { pmBarredReason } from './law61'
import { ensureIntl, refreshProfile } from './context'

export interface FormationCheck { ok: boolean; errors: string[]; warnings: string[] }

export function checkFormation(s: GameState): FormationCheck {
  const errors: string[] = []; const warnings: string[] = []
  const g = s.government
  if (!g.primeMinisterId) errors.push('יש לבחור ראש ממשלה.')
  if (!g.coalitionPartyIds.length) errors.push('יש להכניס לפחות מפלגה אחת לקואליציה.')
  const pm = s.politicians.find(p => p.id === g.primeMinisterId)
  const barred = pmBarredReason(s, g.primeMinisterId); if (barred) errors.push(barred)
  if (pm?.partyId && !g.coalitionPartyIds.includes(pm.partyId)) warnings.push('מפלגת ראש הממשלה אינה בקואליציה.')
  const m = majorityInfo(s)
  if (m.minority && !g.minorityAccepted && !s.settings.omnipotent) errors.push(`לקואליציה ${m.paper} מנדטים – פחות מ-61. יש לאשר במפורש ממשלת מיעוט או להרחיב את הקואליציה.`)
  else if (m.minority) warnings.push(`ממשלת מיעוט (${m.paper} מנדטים). תלויה בתמיכה חיצונית.`)
  const vacant = g.ministries.filter(x => x.active && !x.ministerId).length
  if (vacant) warnings.push(`${vacant} משרדים ללא שר.`)
  return { ok: errors.length === 0, errors, warnings }
}

/** Seed party loyalty/satisfaction from ideological distance to the PM and portfolio fairness. */
export function seedPartyMoods(s: GameState) {
  const pm = s.politicians.find(p => p.id === s.government.primeMinisterId)
  const co = coalitionParties(s); const seats = sum(co.map(p => p.seats)) || 1
  const posts = s.government.ministries.filter(m => m.active && m.ministerId)
  for (const p of co) {
    const share = p.seats / seats
    const held = posts.filter(m => s.politicians.find(x => x.id === m.ministerId)?.partyId === p.id).length
    const fair = posts.length ? held / posts.length : share
    const align = pm ? alignment(pm.positions, p.positions) : 0
    p.loyalty = clamp(Math.round(62 + align * 22))
    const pending = s.government.agreements.filter(a => a.partyId === p.id && a.fulfilled === null).length
    p.satisfaction = clamp(Math.round(62 + (fair - share) * 120 + pending * 2))
    p.status = 'supportive'
  }
  for (const p of s.parties) if (!s.government.coalitionPartyIds.includes(p.id)) p.status = 'supportive'
}

export function buildFormationReport(s: GameState): FormationReport {
  const m = majorityInfo(s); const co = coalitionParties(s); const op = oppositionParties(s)
  const h = coalitionHealth(s)
  const ministerial = s.government.ministries.filter(x => x.active).map(x => {
    const pol = s.politicians.find(p => p.id === x.ministerId)
    return { ministry: x.name, holder: pol?.name ?? 'לא מאויש', party: s.parties.find(p => p.id === pol?.partyId)?.shortName ?? '—' }
  })
  const disagreements: string[] = []
  for (const axis of ['security', 'economy', 'religion', 'judiciary'] as const) {
    const vals = co.map(p => p.positions[axis]); if (!vals.length) continue
    const spread = Math.max(...vals) - Math.min(...vals)
    if (spread > 90) {
      const lo = co.find(p => p.positions[axis] === Math.min(...vals))!; const hi = co.find(p => p.positions[axis] === Math.max(...vals))!
      disagreements.push(`${AXIS_LABEL[axis]}: פער חריף בין ${lo.shortName} ל${hi.shortName}`)
    }
  }
  const pending = s.government.agreements.filter(a => a.fulfilled === null)
  const conflicts = pending.slice(0, 4).map(a => `יישום ההסכם: ${a.text.slice(0, 80)}`)
  if (m.margin < 5) conflicts.push(`מרווח רוב צר (${m.paper} מול 61) – כל חבר כנסת הוא גורם מכריע.`)
  const strongest = [...op].sort((a, b) => b.seats - a.seats)[0]
  const avgMood = co.length ? sum(co.map(p => p.loyalty + p.satisfaction)) / (2 * co.length) : 0
  return {
    date: s.currentDate, composition: co.map(p => `${p.hebrewName} (${p.seats})`), coalitionSeats: m.paper, oppositionSeats: m.opposition,
    ministerial, stability: h.stability, disagreements, expectedConflicts: conflicts,
    oppositionStrategy: strongest ? `האופוזיציה מונהגת על ידי ${strongest.hebrewName} (${strongest.seats} מנדטים) ותפעל לבידוד השותפים החלשים.` : 'אין אופוזיציה מאורגנת.',
    publicReaction: avgMood > 65 ? 'הציבור מקבל את הממשלה בהסכמה חלקית.' : 'הציבור חשדן ומצפה לביצועים.',
    assessment: m.minority ? 'ממשלת מיעוט: שליטה נמוכה בכנסת, תלות בתמיכה חיצונית.' : h.stability > 65 ? 'ממשלה יציבה יחסית עם בסיס רחב.' : 'ממשלה שבירה – נדרש ניהול קואליציוני הדוק.',
  }
}

export function confirmGovernment(s: GameState) {
  const c = checkFormation(s)
  if (!c.ok) throw new GameError(c.errors[0], 'FORMATION_INVALID')
  seedPartyMoods(s)
  s.government.formationDate = s.currentDate
  const h = coalitionHealth(s)
  s.indicators.coalitionStability = Math.round(h.stability); s.indicators.coalitionTension = Math.round(h.tension)
  s.formationReport = buildFormationReport(s)
  ensureIntl(s); refreshProfile(s)
  s.phase = 'simulation'; s.currentTurn = 1
  s.polls.push(pollPoint(s))
  const rng = new Rng(s)
  const ev = generateEvent(s, rng)
  s.events.push(ev); s.currentEventId = ev.id
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'coalition', text: `הממשלה הוקמה: ${s.formationReport.coalitionSeats} מנדטים בקואליציה` })
  logEvent(s, 'system', 'government', `הממשלה הוקמה בראשות ${s.politicians.find(p => p.id === s.government.primeMinisterId)?.name ?? '—'}: ${s.formationReport.coalitionSeats} מנדטים`)
}
