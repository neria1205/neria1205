import type { Bill, BillReview, GameState } from '../types'
import cfgRaw from '../../config/career61.json'
import { worldRules } from './rules'
import { runAction } from './action'
import { remember } from './memory'
import { logEvent } from './log'
import { Rng } from './rng'
import { strikeFactor, thawLaw, unenactLaw } from './law61'
import { agMult, agOpinion, maybeInterim } from './realism4'
import { clamp, round1, uid } from '../utils/misc'

/** Judicial review (בג"ץ) of passed bills – Phase 61-C. A WORLD event, never controlled by the player. Only runs in a monthly career (career61).
 *  All weights are in config/career61.json → judicial and are game assumptions (verified: false), not statements about real law. */
const J = (cfgRaw as unknown as { judicial: { topicWeight: Record<string, number>; positionBase: number; basicLawBonus: number; basicLawBonusMax: number; petitionPerConflict: number; petitionMin: number; petitionMax: number; strikeFloor: number; strikeSpan: number; strikeMin: number; strikeMax: number; overrideKeyword: string; overrideDamp: number; rulingWeeks: number; strikeTrustHit: number; petitioners: string[] } }).judicial

/** 0-100 constitutional-conflict score of a bill: topic sensitivity × how extreme its position is, + restrictions from the world's Basic Laws. */
export function conflictOf(s: GameState, b: Pick<Bill, 'topic' | 'stance'>): { score: number; factors: { label: string; value: number }[] } {
  const vals = Object.values(b.stance).filter((v): v is number => typeof v === 'number')
  const pos = vals.length ? vals.reduce((t, v) => t + Math.abs(v), 0) / vals.length : 0
  const topic = (J.topicWeight[b.topic] ?? 0.1) * 100 * (J.positionBase + (1 - J.positionBase) * pos / 100)
  const laws = worldRules(s).basicLaws.length
  const bonus = ['judiciary', 'religion', 'society'].includes(b.topic) ? Math.min(J.basicLawBonusMax, laws * J.basicLawBonus) : 0
  const factors = [{ label: `רגישות הנושא × קיצוניות העמדה (${Math.round(pos)})`, value: round1(topic) }, { label: `חוקי יסוד בעולם (${laws})`, value: bonus }]
  return { score: round1(clamp(topic + bonus)), factors }
}
const hasOverride = (s: GameState) => !!s.settings.rules?.overrideClause || worldRules(s).basicLaws.some(t => t.includes(J.overrideKeyword))

/** Called when a bill has just passed. May file a petition; the ruling comes `rulingWeeks` later. */
export function reviewOnPass(s: GameState, b: Bill, rng: Rng) {
  if (!s.career61 || b.review) return
  const c = conflictOf(s, b); b.conflict = c.score
  const ag = agOpinion(c.score); b.x = { ...(b.x ?? {}), ag }; const am = agMult(ag)
  if (ag.opinion !== 'support') s.news.unshift({ id: uid('news'), date: s.currentDate, headline: ag.text, summary: `החוק: ${b.title.replace('הצעת חוק', 'חוק')}`, category: 'politics', severity: ag.opinion === 'opposed' ? 'high' : 'moderate', partyIds: [], outlet: 'הערכת מצב (בדיוני)' })
  const petition = clamp(c.score / 100 * J.petitionPerConflict * am.petitionMult, J.petitionMin, J.petitionMax)
  if (!rng.chance(petition)) return
  const override = hasOverride(s)
  const strike = clamp((c.score - J.strikeFloor) / J.strikeSpan, J.strikeMin, J.strikeMax) * (override ? J.overrideDamp : 1) * strikeFactor(s) * am.strikeMult
  const ruling = new Date(s.currentDate + 'T00:00:00Z'); ruling.setUTCDate(ruling.getUTCDate() + J.rulingWeeks * 7)
  const petitioner = rng.pick(J.petitioners)
  const review: BillReview = {
    status: 'pending', filedOn: s.currentDate, rulingOn: ruling.toISOString().slice(0, 10), probability: round1(strike * 100), petitioner,
    factors: [...c.factors, { label: `סיכוי להגשת עתירה (%)`, value: round1(petition * 100) }, { label: override ? 'פסקת התגברות קיימת בעולם (מקטינה את הסיכוי)' : 'אין פסקת התגברות בעולם', value: override ? -round1((1 - J.overrideDamp) * 100) : 0 }],
  }
  b.review = review; maybeInterim(s, b, rng, c.score)
  b.history.push({ date: s.currentDate, text: `הוגשה עתירה לבג"ץ (${petitioner})` })
  logEvent(s, 'system', 'judicial', `עתירה לבג"ץ נגד "${b.title}" (${petitioner}). הכרעה צפויה ב-${review.rulingOn}`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `עתירה לבג"ץ נגד ${b.title.replace('הצעת חוק', 'חוק')}`, summary: `${petitioner} עתר/ה. הסיכוי להפלה: ${review.probability}% (הערכת המשחק).`, category: 'politics', severity: 'moderate', partyIds: b.sponsorPartyId ? [b.sponsorPartyId] : [], outlet: 'חדשות המשפט (בדיוני)' })
}

/** Weekly: decide petitions whose hearing date has arrived. */
export function judicialTick(s: GameState, rng: Rng) {
  if (!s.career61) return
  for (const b of s.bills) {
    const r = b.review; if (!r || r.status !== 'pending' || r.rulingOn > s.currentDate) continue
    if (rng.chance(r.probability / 100)) {
      r.status = 'struck'; b.stage = 'failed'; unenactLaw(s, b)
      b.history.push({ date: s.currentDate, text: 'בג"ץ ביטל את החוק' })
      const inverse = b.effects.map(e => ({ ...e, delta: -e.delta, reason: `ביטול בג"ץ: ${e.reason}` }))
      if (s.settings.simulateOverrides) runAction(s, { label: `בג"ץ ביטל: ${b.title}`, kind: 'event', stance: {}, effects: inverse, strength: 0.4, overridden: false, actors: [] })
      else for (const e of inverse) if (e.key === 'deficit') s.economy.deficit = round1(s.economy.deficit + e.delta)
      remember(s, b.sponsorId, { kind: 'denied', text: `"${b.title}" בוטל בבג"ץ`, weight: 0.6 })
      if (b.author === 'player' && s.career) { s.career.reputation = Math.max(0, round1(s.career.reputation - J.strikeTrustHit)) }
      logEvent(s, 'system', 'judicial', `בג"ץ ביטל את "${b.title}"`)
      s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `בג"ץ ביטל את ${b.title.replace('הצעת חוק', 'חוק')}`, summary: `${r.petitioner}: העתירה התקבלה.`, category: 'politics', severity: 'high', partyIds: b.sponsorPartyId ? [b.sponsorPartyId] : [], outlet: 'חדשות המשפט (בדיוני)' })
      s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'decision', text: `בג"ץ ביטל: ${b.title}` })
    } else {
      r.status = 'dismissed'; if (r.interim) { thawLaw(s, b); b.history.push({ date: s.currentDate, text: 'צו הביניים הוסר והחוק חזר לתוקף' }) } b.history.push({ date: s.currentDate, text: 'בג"ץ דחה את העתירה' })
      logEvent(s, 'system', 'judicial', `בג"ץ דחה את העתירה נגד "${b.title}"`)
      s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `בג"ץ דחה עתירה נגד ${b.title.replace('הצעת חוק', 'חוק')}`, summary: 'החוק נשאר בתוקף.', category: 'politics', severity: 'moderate', partyIds: [], outlet: 'חדשות המשפט (בדיוני)' })
    }
  }
}
