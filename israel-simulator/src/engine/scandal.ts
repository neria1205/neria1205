import type { GameState, Politician } from '../types'
import cfgRaw from '../../config/scandal.json'
import { addDays } from '../utils/misc'
import { logEvent } from './log'
import { Rng } from './rng'
import { uid } from '../utils/misc'

/** A3: investigation → recommendation → indictment (→ acquittal) as in-game events. ONLY fictional characters can enter the chain
 *  (real people never get criminal events, CLAUDE.md real-person rules); every headline is labelled as a fictional simulation. */
const C = cfgRaw as unknown as { enabled: boolean; weeklyStartChance: number; investigationWeeks: [number, number]; recommendedWeeks: [number, number]; trialWeeks: [number, number]; chanceRecommend: number; chanceIndict: number; chanceAcquit: number; label: string }
export const LEGAL_LABEL = { investigation: 'בחקירה', recommended: 'המלצה להגשת כתב אישום', indicted: 'כתב אישום הוגש', cleared: 'התיק נסגר' } as const
const wk = (rng: Rng, [a, b]: [number, number]) => rng.int(a, b)
const news = (s: GameState, p: Politician, headline: string, severity: 'moderate' | 'high') => s.news.unshift({ id: uid('news'), date: s.currentDate, headline, summary: `${C.label}: ההליך מתרחש בעולם המשחק בלבד.`, category: 'politics', severity, partyIds: p.partyId ? [p.partyId] : [], outlet: 'חדשות המשפט (בדיוני)' })

const eligible = (s: GameState, p: Politician) => p.source === 'fictional' && !p.legal && p.id !== s.career?.personId &&
  (s.government.primeMinisterId === p.id || s.government.ministries.some(m => m.ministerId === p.id) || s.parties.some(x => x.leaderId === p.id))

export function scandalTick(s: GameState, rng: Rng) {
  if (!C.enabled) return
  const sorted = [...s.politicians].sort((a, b) => a.id.localeCompare(b.id))
  for (const p of sorted) {
    const l = p.legal
    if (!l) { if (eligible(s, p) && rng.chance(C.weeklyStartChance)) { p.legal = { stage: 'investigation', until: addDays(s.currentDate, 7 * wk(rng, C.investigationWeeks)) }; logEvent(s, 'system', 'legal', `נפתחה חקירה נגד ${p.name} (${C.label})`); news(s, p, `חקירה נגד ${p.name} (${C.label})`, 'moderate') } continue }
    if (l.until > s.currentDate) continue
    if (l.stage === 'investigation') {
      if (rng.chance(C.chanceRecommend)) { p.legal = { stage: 'recommended', until: addDays(s.currentDate, 7 * wk(rng, C.recommendedWeeks)) }; logEvent(s, 'system', 'legal', `המלצה להגיש כתב אישום נגד ${p.name} (${C.label})`); news(s, p, `המלצה להגשת כתב אישום נגד ${p.name} (${C.label})`, 'moderate') }
      else { p.legal = { stage: 'cleared', until: '9999-12-31' }; logEvent(s, 'system', 'legal', `התיק נגד ${p.name} נסגר (${C.label})`) }
    } else if (l.stage === 'recommended') {
      if (rng.chance(C.chanceIndict)) { p.legal = { stage: 'indicted', until: addDays(s.currentDate, 7 * wk(rng, C.trialWeeks)) }; p.indicted = true; logEvent(s, 'system', 'legal', `הוגש כתב אישום נגד ${p.name} (${C.label})`); news(s, p, `כתב אישום הוגש נגד ${p.name} (${C.label})`, 'high') }
      else { p.legal = { stage: 'cleared', until: '9999-12-31' }; logEvent(s, 'system', 'legal', `התיק נגד ${p.name} נסגר (${C.label})`) }
    } else if (l.stage === 'indicted') {
      if (rng.chance(C.chanceAcquit)) { p.indicted = false; p.legal = { stage: 'cleared', until: '9999-12-31' }; logEvent(s, 'system', 'legal', `${p.name} זוכה (${C.label})`); news(s, p, `${p.name} זוכה (${C.label})`, 'moderate') }
      else p.legal = { stage: 'indicted', until: '9999-12-31' } // convicted/ongoing: stays indicted (no further events in this release)
    }
  }
}
