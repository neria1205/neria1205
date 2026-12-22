import type { AgOpinion, Bill, GameState, Leak } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/realism4.json'
import { inCoalition } from './coalition'
import { freezeLaw } from './law61'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1, uid } from '../utils/misc'

/** REALISM PHASE 4 – attorney general opinion, High Court interim orders, 20:00 news leaks, reserve fatigue and the rally effect. */
type AgMult = { petitionMult: number; strikeMult: number }
export const R4 = cfgRaw as unknown as {
  ag: { reservationsMin: number; opposedMin: number; support: AgMult; reservations: AgMult; opposed: AgMult; interimBase: number; interimOpposedBonus: number; interimMinConflict: number }
  leak: { chancePerWeek: number; max: number; playerPartyBias: number; denyChance: number; denyRefund: number; failReputation: number; confirmReputation: number; counterPopularity: number; counterReputation: number
    kinds: { id: string; headline: string; popularity: number; tension: number; satisfaction: number }[] }
  fatigue: { growthPerMonth: number; recoverPerMonth: number; warn: number; confidencePerMonth: number; supportPerMonth: number; tensionPerMonth: number; rallyDecayExtra: number; newsHeadline: string; rallyTension: number; rallyBlameDamp: number }
}
export const AG_LABEL = { support: 'תומכת', reservations: 'הסתייגויות', opposed: 'מתנגדת' } as const

/* ───────── attorney general ───────── */
export function agOpinion(conflict: number): AgOpinion {
  const A = R4.ag; const opinion = conflict >= A.opposedMin ? 'opposed' : conflict >= A.reservationsMin ? 'reservations' : 'support'
  const text = opinion === 'opposed' ? 'היועמ"שית: החוק פוגע בעקרונות חוקתיים ואי אפשר להגן עליו בבית המשפט' : opinion === 'reservations' ? 'היועמ"שית: החוק מעורר קשיים משפטיים ודורש תיקונים' : 'היועמ"שית: אין מניעה משפטית לחוק'
  return { opinion, text, conflict }
}
export const agMult = (o: AgOpinion): AgMult => R4.ag[o.opinion]
/** an interim order may freeze the law (rule laws are actually suspended) until the ruling */
export function maybeInterim(s: GameState, b: Bill, rng: Rng, conflict: number): boolean {
  const A = R4.ag; if (conflict < A.interimMinConflict || !b.review) return false
  const p = A.interimBase * (conflict / 100) + (b.x?.ag?.opinion === 'opposed' ? A.interimOpposedBonus : 0)
  if (!rng.chance(clamp(p, 0, 0.9))) return false
  b.review.interim = true; freezeLaw(s, b)
  b.history.push({ date: s.currentDate, text: 'בג"ץ הוציא צו ביניים: החוק מוקפא עד להכרעה' })
  logEvent(s, 'system', 'judicial', `צו ביניים של בג"ץ מקפיא את "${b.title}"`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `בג"ץ הקפיא את ${b.title.replace('הצעת חוק', 'חוק')} בצו ביניים`, summary: `ההכרעה בעתירה צפויה ב-${b.review.rulingOn}.`, category: 'politics', severity: 'high', partyIds: [], outlet: 'הערכת מצב (בדיוני)' })
  return true
}

/* ───────── 20:00 leaks ───────── */
const par = (s: GameState, id: string | null) => s.parties.find(p => p.id === id)
export const leaksOf = (s: GameState): Leak[] => (s.leaks ??= [])
function applyFx(s: GameState, l: Leak, sign: 1 | -1) {
  const p = par(s, l.partyId); if (p) { p.popularity = clamp(round1(p.popularity + sign * l.fx.popularity), 0, 100); p.satisfaction = clamp(p.satisfaction + sign * l.fx.satisfaction) }
  s.indicators.coalitionTension = clamp(s.indicators.coalitionTension + sign * l.fx.tension)
}
const playerParty = (s: GameState) => s.career?.partyId ?? null
export function leakTick(s: GameState, rng: Rng) {
  if (s.phase !== 'simulation') return; const L = R4.leak; const bias = playerParty(s) && s.career61 ? L.playerPartyBias : 0
  if (!rng.chance(L.chancePerWeek)) return
  const live = s.parties.filter(p => p.seats > 0); if (!live.length) return
  const mine = bias > 0 && rng.chance(bias) ? par(s, playerParty(s)) : null
  const target = mine && mine.seats > 0 ? mine : rng.pick(live)
  const k = rng.pick(L.kinds); const needsCo = k.id === 'coalition' || k.id === 'budget'
  const tp = needsCo && !inCoalition(s, target.id) ? rng.pick(live.filter(p => inCoalition(s, p.id)).concat(live)) : target
  const leak: Leak = { id: uid('leak'), date: s.currentDate, kind: k.id, headline: k.headline.replace('{party}', tp.shortName), partyId: k.id === 'security' ? null : tp.id, fx: { popularity: k.popularity, tension: k.tension, satisfaction: k.satisfaction }, status: 'new', mine: tp.id === playerParty(s) && !!s.career61 }
  applyFx(s, leak, 1); const arr = leaksOf(s); arr.unshift(leak); arr.splice(L.max)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: leak.headline, summary: 'פורסם בכתבה בחדשות הערב.', category: 'politics', severity: 'moderate', partyIds: leak.partyId ? [leak.partyId] : [], outlet: 'חדשות 20:00 (בדיוני)' })
  logEvent(s, 'system', 'leak', leak.headline)
}
export function respondLeak(s: GameState, id: string, choice: 'deny' | 'confirm' | 'counter') {
  const l = leaksOf(s).find(x => x.id === id); if (!l) throw new GameError('הדליפה לא נמצאה.', 'NO_LEAK'); if (!l.mine || l.status !== 'new') throw new GameError('אי אפשר להגיב לדליפה הזו.', 'NO_RESPONSE')
  const L = R4.leak; const c = s.career!; const rng = new Rng(s)
  if (choice === 'deny') {
    if (rng.chance(L.denyChance)) { l.status = 'denied';
      const half: Leak = { ...l, fx: { popularity: l.fx.popularity * L.denyRefund, tension: l.fx.tension * L.denyRefund, satisfaction: l.fx.satisfaction * L.denyRefund } }; applyFx(s, half, -1) }
    else { l.status = 'failed'; c.reputation = Math.max(0, round1(c.reputation - L.failReputation)); logEvent(s, 'player', 'leak', 'ההכחשה נשברה: הדליפה אומתה') }
  } else if (choice === 'confirm') { l.status = 'confirmed'; c.reputation = round1(c.reputation + L.confirmReputation) }
  else { l.status = 'countered'; const rival = s.parties.filter(p => p.seats > 0 && p.id !== playerParty(s) && !inCoalition(s, p.id) === !inCoalition(s, playerParty(s) ?? '')).sort((a, b) => b.seats - a.seats)[0] ?? s.parties.filter(p => p.seats > 0 && p.id !== playerParty(s))[0]
    if (rival) { rival.popularity = clamp(round1(rival.popularity - L.counterPopularity), 0, 100); logEvent(s, 'player', 'leak', `דליפת נגד פוגעת ב${rival.shortName}`) }
    c.reputation = Math.max(0, round1(c.reputation - L.counterReputation)) }
  logEvent(s, 'player', 'leak', `תגובה לדליפה: ${choice}`)
}

/* ───────── reserve fatigue and rally ───────── */
/** monthly: fatigue builds while reserves are mobilized; the rally effect calms the coalition and blame and fades faster when the reserves are worn out */
export function fatigueTick(s: GameState, months: number) {
  const sec = s.nation?.security; if (!sec) return; const F = R4.fatigue
  const f0 = sec.fatigue ?? 0
  sec.fatigue = clamp(round1(f0 + (sec.reserves > 0 ? F.growthPerMonth * (sec.reserves / 100) * months : -F.recoverPerMonth * months)))
  if (sec.rally > 0) { s.indicators.coalitionTension = clamp(round1(s.indicators.coalitionTension - F.rallyTension * sec.rally * Math.min(1, months))); sec.blame = round1(sec.blame * (1 - F.rallyBlameDamp * sec.rally * Math.min(1, months))); sec.rally = round1(sec.rally * (1 - F.rallyDecayExtra * (sec.fatigue / 100) * Math.min(1, months)) * 100) / 100 }
  if (sec.fatigue >= F.warn) { const over = (sec.fatigue - F.warn) / (100 - F.warn)
    sec.confidence = clamp(round1(sec.confidence - F.confidencePerMonth * over * months)); s.indicators.publicSupport = clamp(round1(s.indicators.publicSupport - F.supportPerMonth * over * months)); s.indicators.coalitionTension = clamp(round1(s.indicators.coalitionTension + F.tensionPerMonth * over * months))
    if (!sec.fatigueWarned) { sec.fatigueWarned = true; s.news.unshift({ id: uid('news'), date: s.currentDate, headline: F.newsHeadline, summary: 'משרתי המילואים עייפים מהמחזורים הממושכים, והציבור מתחיל להרגיש.', category: 'security', severity: 'high', partyIds: [], outlet: 'הערכת מצב (בדיוני)' }); logEvent(s, 'system', 'security', F.newsHeadline) } }
  else if (sec.fatigueWarned && sec.fatigue < F.warn * 0.6) sec.fatigueWarned = false
}
