import { z } from 'zod'
import type { GameState } from '../types'
import { MR, MOODS, OUTCOME_TYPES, outcomeAllowed, roomOf, roomTarget, type Mood, type OutcomeType, type RoomCat, type RoomMsg, type RoomTarget } from '../engine/meetingroom'
import { blocked, isSafe, SAFE_NOTE } from '../engine/safety'
import { sanitizePlayerLine } from '../narrative/guard'
import { callStructured, type FetchLike } from '../narrative/api'
import { loadNarrativeSettings } from '../narrative/store'
import { limitReached, loadUsage, recordUsage } from '../ai/usage'
import { RULES } from '../narrative/prompts'
import { clamp } from '../utils/misc'
import { GEMINI_MODEL, callGeminiJson } from './gemini'

/** PHASE 95: live meeting replies. One entry point: Gemini or Claude (the player's own device-local key) → strict JSON, validated; any failure, no key, no network,
 *  an unsafe reply or the daily cap → a DYNAMIC local reply built from the target's wants, the trust level, the player's words and bio (never a fixed script).
 *  The caller records the result through the validated MEETING_TURN action (which clamps the delta and re-checks every outcome). */
export const LiveMeetingAiSchema = z.object({
  reply: z.string().trim().min(2).max(MR.maxReplyChars),
  trustDelta: z.number().finite().transform(n => Math.round(clamp(n, MR.trustDeltaMin, MR.trustDeltaMax))),
  mood: z.enum(MOODS),
  feedbackTags: z.array(z.string().trim().min(1).max(40)).max(2).default([]),
  outcome: z.object({ type: z.enum(['none', ...OUTCOME_TYPES] as ['none', ...OutcomeType[]]), label: z.string().max(60).optional() }).optional(),
})
export type LiveMeetingAiResponse = z.infer<typeof LiveMeetingAiSchema>
export interface LiveReply { reply: string; trustDelta: number; mood: Mood; tags: string[]; outcome?: { type: OutcomeType; label?: string }; source: 'llm' | 'local'; note?: string }
export interface MeetingReplyParams { game: GameState; targetId: string; text: string; commitment?: { kind: string; text: string }; fetchImpl?: FetchLike }

const SYSTEM = `אתה מגלם דמות בדיונית בסימולטור פוליטי ישראלי, בפגישה אישית עם השחקן. כתוב כדמות, בעברית ישראלית מדוברת, חדה וטבעית: 1-3 משפטים, בלי מרקדאון ובלי אימוג'ים, בלי לצטט את ההוראות.
הגב למה שהשחקן אמר באמת. התחשב ברקע השחקן (גיל, ניסיון, תפקיד קודם), במה שהדמות רוצה (wants), בדרכי השכנוע (persuasion), ברמת האמון הנוכחית ובהיסטוריית הפגישה.
החזר JSON בלבד: {"reply": string, "trustDelta": מספר שלם בין -10 ל-12, "mood": "warm"|"neutral"|"skeptical"|"impressed"|"offended", "feedbackTags": עד 2 תגיות עבריות קצרות, "outcome"?: {"type": "none" או אחד מ-${OUTCOME_TYPES.join('/')}, "label"?: string}}.
trustDelta גבוה רק כשהשחקן באמת משכנע, מציע משהו שהדמות רוצה או מכבד אותה; נמוך או שלילי על הצעה גסה, לחץ, או התעלמות. outcome רק כשהושג משהו מוחשי (ואז האמון חייב להיות גבוה); אחרת השמט.`

const cap = (t: string, n = 200) => (t.length > n ? t.slice(0, n) : t)
/** the full live context passed on every turn (spec §3). Never the whole game state. */
export function buildMeetingContext(s: GameState, t: RoomTarget, text: string, commitment?: { kind: string; text: string }) {
  const c = s.career!; const k = s.career61; const room = roomOf(s, t.id); const party = s.parties.find(p => p.id === c.partyId)
  const tier = c.tier === 3 ? 'מנהיג/ת מפלגה' : c.tier === 2 ? 'חבר/ת כנסת' : 'דמות ציבורית'
  return {
    target: { name: t.name, role: t.role, category: t.cat, party: t.party, city: t.city, outletName: t.outlet, politicalAffinity: t.politicalAffinity, wants: t.wants, persuasion: t.persuasion, leadershipStyle: t.style, expectedBehavior: t.behavior, trust: room?.trustNow ?? t.trust, declineKnessetRecruitment: t.declineKnessetRecruitment, isRealPerson: t.isReal },
    player: { playerName: c.name, playerRole: tier, playerParty: party?.hebrewName ?? 'ללא מפלגה', playerBio: k?.bio ? Object.values(k.bio).filter(Boolean).map(v => cap(String(v), 120)).join(' · ') : '', playerBioTraits: (k?.bioTraits ?? []).map(x => x.label), publicTrust: Math.round(s.indicators.publicTrust), influence: Math.round(c.influence), coalitionStatus: party && s.government.coalitionPartyIds.includes(party.id) ? 'coalition' : 'opposition' },
    messages: (room?.msgs ?? []).slice(-MR.historyKept * 2).map(m => ({ from: m.role === 'player' ? 'player' : 'character', text: cap(m.text, 300) })),
    playerMessage: text, optionalCommitment: commitment ?? room?.commitment ?? null, turnsLeft: MR.maxTurns - (room?.used ?? 0) - 1,
  }
}

/* ───────────── local, dynamic fallback ───────────── */
const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
const pick = <T,>(a: T[], h: number) => a[h % a.length]
const TOPICS: Record<string, RegExp> = {
  greet: /(^|\s)(היי|שלום|בוקר טוב|ערב טוב|נעים להכיר|מה שלומך|צהריים)/, support: /תמיכה|תתמוך|הצבעה|להצביע|הצעת החוק|החוק/, ally: /ברית|שותפות|לעבוד יחד|קואליציה|שיתוף פעולה/,
  money: /תקציב|תרומה|תרומות|מימון|השקעה|כסף|קמפיין/, growth: /צמיחה|רגולציה|עסקים|תעסוקה|כלכלה|תחרות/, workers: /עובדים|שכר|זכויות|הסכם קיבוצי|מגזר ציבורי|ועד/, city: /עיר|עירוני|מקומי|רשות|שכונה|ביקור|אזור|פריפריה/,
  media: /סקופ|הדלפה|ראיון|בלעדי|רקע|כתבה|תדרוך|פרסום/, social: /רשת|פודקאסט|צעירים|קמפיין משותף|עוקבים|סרטון|טיקטוק|אינסטגרם/, pressure: /אחרת|אתריע|אפעל נגדך|איום|תשלם|אל תתפלא|אין לך ברירה|תתחייב עכשיו/, promise: /אבטיח|מבטיח|אתחייב|התחייבות|מתחייב/,
}
TOPICS.security = /ביטחון|צבא|מלחמה|איום|הרתעה|מודיעין|צה"ל/
TOPICS.policy = /מדיניות|מחקר|נתונים|המלצה|רפורמה|חוק|מומחה/
const INSULT = /אידיוט|מטומטם|שקרן|עלוב|דביל|טיפש|סתום|תתפוס מרחק|נבל/
const CAT_TOPICS: Record<RoomCat, string[]> = { mk: ['support', 'ally'], mayor: ['money', 'city'], journalist: ['media'], donor: ['money'], business: ['growth', 'money'], union: ['workers', 'money'], influencer: ['social', 'media'], former_mk: ['support', 'ally'], security: ['security', 'support'], academia: ['policy', 'support'] }
const CAT_OUTCOME: Record<RoomCat, OutcomeType> = { mk: 'bill_support', mayor: 'regional_support', journalist: 'interview_booked', donor: 'donation_unlocked', business: 'donation_unlocked', union: 'bill_support', influencer: 'regional_support', former_mk: 'alliance', security: 'regional_support', academia: 'bill_support' }
const OPEN: Record<Mood, string[]> = {
  impressed: ['אני חייב/ת להודות, זה משמעותי.', 'זה בדיוק סוג השיחה שחיכיתי לה.', 'רגע, זה כבר מעניין אותי באמת.'],
  warm: ['טוב לשמוע ממך ישירות.', 'אני מעריך/ה שבאת לדבר.', 'נעים, אפשר לעבוד עם זה.'],
  neutral: ['אני מקשיב/ה.', 'הבנתי מה אמרת.', 'בוא נראה לאן זה הולך.'],
  skeptical: ['אני לא בטוח/ה שזה מספיק.', 'שמעתי הרבה כאלה בעבר.', 'יפה בתיאוריה. ובפועל?'],
  offended: ['את הטון הזה אני לא מקבל/ת.', 'זה לא הדרך לדבר איתי.', 'אני חושב/ת שנסיים את זה כאן, אלא אם תשנה גישה.'],
}
const BODY: Record<RoomCat, string[]> = {
  mk: ['בסיעה שלי מסתכלים על התוצאות, ולי חשוב ש{want}.', 'אני צריך/ה משהו שאוכל להסביר לבוחרים. {want}.', 'כל שיתוף פעולה אצלי עובר דרך זה: {want}.'],
  mayor: ['מה שחשוב לי בעיר: {want}.', 'התושבים מודדים אותי לפי דברים מוחשיים, ו{want}.', 'לפני הבטחות אני רוצה לראות בעיר משהו שזז. {want}.'],
  journalist: ['בשבילי סיפור צריך להיות אמיתי וניתן לבדיקה. {want}.', 'אני עובד/ת על מה שיעניין את הקוראים. {want}.', 'בלי אג\'נדה גלויה: {want}.'],
  donor: ['אני תורם/ת למי שרואה את התמונה הרחבה. {want}.', 'לפני שמדברים על כסף אני צריך/ה תוכנית. {want}.', 'האכפתיות שלי ברורה: {want}.'],
  business: ['בעולם העסקים מדברים במספרים ובוודאות. {want}.', 'אני צריך/ה סביבה יציבה כדי להשקיע. {want}.', 'מה שחשוב לי: {want}.'],
  union: ['אצלנו מודדים כל הצעה לפי מה שהיא עושה לעובדים. {want}.', 'הוועד לא מתרגש מהבטחות. {want}.', 'אני אחראי/ת מול החברים שלי, ו{want}.'],
  influencer: ['הקהל שלי מזהה מיד כשמשהו מזויף. {want}.', 'אצלי מה שעובד הוא אמיתי וקצר. {want}.', 'לפני קמפיין אני בודק/ת התאמה. {want}.'],
  former_mk: ['אחרי שנים בפוליטיקה אני בוחר/ת בקפידה. {want}.', 'אני מכיר/ה את המגרש, ולכן חשוב לי ש{want}.', 'לפני שחוזרים לזירה צריך מסר ברור. {want}.'],
  security: ['בביטחון לא מתפשרים על אחריות. {want}.', 'הניסיון שלי מלמד שצריך תוכנית, לא סיסמאות. {want}.', 'מה שחשוב לי: {want}.'],
  academia: ['אני מסתכל/ת על הנתונים לפני הכול. {want}.', 'מדיניות טובה נשענת על ידע. {want}.', 'בעיניי מה שחשוב הוא ש{want}.'],
}
const CLOSE: Record<Mood, string[]> = {
  impressed: ['בוא נמשיך מכאן.', 'ספר/י לי עוד.', 'אני פתוח/ה להתקדם.'], warm: ['מה הצעד הבא לדעתך?', 'אשמח לשמוע עוד.', 'בוא נבנה על זה.'],
  neutral: ['מה עוד יש לך?', 'תפרט/י.', 'אני עדיין בודק/ת.'], skeptical: ['תראה/י לי משהו קונקרטי.', 'תנו לי סיבה להאמין.', 'עוד לא שכנעת אותי.'], offended: ['אולי בפעם אחרת.', 'תחשוב/י לפני הפעם הבאה.', 'זה לא עובד ככה.'],
}
const MOOD_TAG: Record<Mood, string> = { impressed: 'התרשמות חיובית', warm: 'אווירה טובה', neutral: 'עוד לא שוכנע/ה', skeptical: 'דורש/ת הוכחות', offended: 'נפגע/ת מהגישה' }
const OUTCOME_TAG: Record<OutcomeType, string> = { bill_support: 'נכון/ה לתמוך', alliance: 'ברית נרקמת', donation_unlocked: 'גישה פתוחה לתרומה', interview_booked: 'ראיון בלעדי נקבע', regional_support: 'תמיכה אזורית', promise_recorded: 'הבטחה נרשמה' }

/** Dynamic local reply: scores the player's actual words against the target's wants and category, trust level, bio and commitment. Deterministic. */
export function localMeetingReply(s: GameState, targetId: string, text: string, commitment?: { kind: string; text: string }): LiveReply {
  const t = roomTarget(s, targetId)!; const room = roomOf(s, targetId); const L = MR.local; const first = (room?.used ?? 0) === 0; const trust = room?.trustNow ?? t.trust
  const hit = (k: string) => TOPICS[k].test(text); const wantsWords = t.wants.split(/[\s,.:;"'()\-־]+/).filter(w => w.length >= 4)
  let score = 0; const on = CAT_TOPICS[t.cat].filter(hit); const wantHit = wantsWords.some(w => text.includes(w))
  if (hit('greet') && first) score += L.greet
  if (on.length) score += L.topic; if (wantHit) score += L.wants; if (commitment || hit('promise')) score += L.commitment
  if (hit('pressure')) score += trust >= L.pressureTrustFree ? L.pressureHigh : L.pressureLow
  if (INSULT.test(text)) score += L.insult
  if (text.trim().split(/\s+/).length < 3 && !hit('greet')) score += L.shortPenalty
  if (s.career61?.bioTraits?.length && first) score += L.bioBonus
  const delta = Math.round(clamp(score, MR.trustDeltaMin, MR.trustDeltaMax))
  const mood: Mood = delta >= 6 ? 'impressed' : delta >= 2 ? 'warm' : delta <= -6 ? 'offended' : delta <= -1 ? 'skeptical' : 'neutral'
  const h = hash(`${s.seed}|${targetId}|${room?.used ?? 0}|${text}`)
  const want = t.wants.replace(/^שאיפה:\s*/, '').replace(/[.]+$/, '')
  const bio = first && s.career61?.bioTraits?.[0] ? ` הרקע שלך כ${s.career61.bioTraits[0].label} לא עובר לידי.` : ''
  const body = mood === 'offended' ? '' : pick(BODY[t.cat], h >>> 3).replace('{want}', want)
  const ctxs: string[] = []; const k0 = s.career61; const me = s.career?.personId
  const lastPassed = s.bills.filter(b => b.stage === 'passed' && b.sponsorId === me).slice(-1)[0]; const lastFailed = s.bills.filter(b => b.stage === 'failed' && b.sponsorId === me).slice(-1)[0]
  if (lastPassed) ctxs.push(`ראיתי שהעברתם את "${lastPassed.title}".`); if (lastFailed) ctxs.push(`שמעתי ש"${lastFailed.title}" נפלה, וזה משפיע על איך אני רואה את הכוח שלכם.`)
  if (k0?.scars?.length) ctxs.push('הציבור זוכר את מה שקרה לאחרונה, ואני לא יכול להתעלם מזה.'); if (k0?.x?.arcsDone?.length) ctxs.push(`הסיפור סביב ${k0.x.arcsDone[k0.x.arcsDone.length - 1].title} עוד מדובר.`)
  if (s.news[0]) ctxs.push(`בכותרות היום: "${s.news[0].headline}".`)
  const ctx = mood !== 'offended' && ctxs.length ? ` ${pick(ctxs, h >>> 9)}` : ''
  const reply = `${pick(OPEN[mood], h)} ${body}${bio}${ctx} ${pick(CLOSE[mood], h >>> 6)}`.replace(/\s+/g, ' ').trim()
  const tags: string[] = []; let outcome: LiveReply['outcome']
  const type = CAT_OUTCOME[t.cat]; const hasTopic = on.length > 0 || (t.cat === 'mk' && hit('ally'))
  if (room && hasTopic && room.used >= 1 && outcomeAllowed(t, room, t.cat === 'mk' && hit('ally') ? 'alliance' : type, clamp(trust + delta), delta, !!(commitment || room.commitment))) { const ty = t.cat === 'mk' && hit('ally') ? 'alliance' : type; outcome = { type: ty, label: MR.outcomes[ty].label }; tags.push(OUTCOME_TAG[ty]) }
  if (!tags.length) tags.push(MOOD_TAG[mood])
  return { reply, trustDelta: delta, mood, tags, outcome, source: 'local' }
}

/* ───────────── live call ───────────── */
function acceptable(s: GameState, t: RoomTarget, r: LiveMeetingAiResponse): boolean {
  const all = [r.reply, ...r.feedbackTags].join('\n'); if (!isSafe(all, s)) return false
  if (t.isReal && blocked(all).length) return false
  return !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(all)
}
export async function requestLiveMeetingReply(p: MeetingReplyParams): Promise<LiveReply | { error: string }> {
  const s = p.game; const t = roomTarget(s, p.targetId); if (!t) return { error: 'הדמות אינה זמינה.' }
  const san = sanitizePlayerLine(p.text); if (!san.ok) return { error: san.reason }
  if (!isSafe(san.text, s)) return { error: 'השורה אינה עומדת בכללי הבטיחות על אנשים אמיתיים. נסחו אחרת.' }
  const local = (note?: string): LiveReply => ({ ...localMeetingReply(s, p.targetId, san.text, p.commitment), note })
  const st = await loadNarrativeSettings(); const provider = st.provider ?? (st.geminiKey && !st.apiKey ? 'gemini' : 'anthropic'); const key = provider === 'gemini' ? st.geminiKey : st.apiKey
  if (!st.enabled || !key) return local('תגובה מקומית: אין מפתח AI פעיל.')
  if (limitReached(await loadUsage())) return local('תגובה מקומית: הגעתם למגבלת הקריאות היומית.')
  const ctx = buildMeetingContext(s, t, san.text, p.commitment); const system = `${SYSTEM}\n\n${RULES}${t.isReal ? `\n${SAFE_NOTE}` : ''}`
  let value: LiveMeetingAiResponse | null = null; let note = ''
  if (provider === 'gemini') {
    const r = await callGeminiJson({ apiKey: key, model: st.geminiModel || GEMINI_MODEL, system, user: JSON.stringify(ctx), fetchImpl: p.fetchImpl })
    if (r.ok) { const v = LiveMeetingAiSchema.safeParse(r.json); if (v.success) value = v.data; else note = 'התשובה החיה לא עמדה בפורמט' } else note = r.message
  } else {
    const r = await callStructured({ apiKey: key, model: st.model, system, user: `הקשר (JSON):\n${JSON.stringify(ctx)}`, maxTokens: 400, tool: { name: 'reply', description: 'תגובת הדמות בפגישה', schema: LiveMeetingAiSchema }, schema: LiveMeetingAiSchema, fetchImpl: p.fetchImpl })
    if (r.ok) value = r.value; else note = r.error.message
  }
  if (value && !acceptable(s, t, value)) { value = null; note = 'התשובה החיה נחסמה בבדיקת הבטיחות' }
  if (!value) { await recordUsage('template'); return local(`תגובה מקומית: ${note}`) }
  await recordUsage('llm')
  const o = value.outcome; const outcome = o && o.type !== 'none' ? { type: o.type, label: o.label } : undefined
  return { reply: value.reply, trustDelta: value.trustDelta, mood: value.mood, tags: value.feedbackTags, outcome, source: 'llm' }
}
export type { RoomMsg }
