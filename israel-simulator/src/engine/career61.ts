import { resetBudget } from './pools61'
import { BASE_CONTACTS, isSittingMk, type Contact } from './contactsRoster'
import { axesFit, axesFromLean, validAxes, AXIS_FIT } from './playerAxes'
import { getMkAxes } from './mkProfiles'
import pfsRaw from '../../config/publicFigureStart.json'
import { maybeTriggerEmergencyCrisis } from './emergencyCabinet'
import { updateAspirationProgress } from './aspirations'
import { rivalPushbackMonth } from './ai'
import { legacyReport, legacyTimeline } from './arcs61'
import { extrasMonth } from './extras61'
import { scarsMonth } from './scars61'
import { streakMonth } from './momentum61'
import { promisesTick } from './phase2'
import { pendingTick } from './phase1'
import { recordNewsSnap } from './newsHist'
import { fieldMonth, movementJoinBonus, statesmanBonus } from './field61'
import { committeeMonth } from './committee61'
import { releaseStalled } from './bills61'
import { progressMonth, legacyOf, publicTrust } from './progress61'
export { publicTrust }
import { agreementsMonth } from './commitments'
import { cabinetMonth } from './cabinet24'
import { mdeskMonth } from './ministryDesk'
import { brewMonth, P67, phase67Month } from './phase67'
import { nemesisMonth } from './nemesis'
import { clocksMonth } from './clocks'
import { delegationMonth } from './delegation'
import { allySummaryLines } from './allies'
import { movementSummaryLines, MV } from './movement'
const MVP = { get funds() { return MV.party.funds } }
import { outsideMonth } from './outside'
import { decisionMonth } from './decision'
import { socialMonth } from './social'
import { bonusMonth } from './feed'
import { lobbyMonth } from './lobby'
import { grantDemand } from './special61'
import { OUTLETS } from '../data/world'
import { seedWorld1219Career } from './world1219'
import { realMkStart, realMkHistory } from './realmk'
import { parseBiographyTraits, applyBioStart, bioSummary, BIO, hasTrait } from './biographyTraits'
import { getPlayerCabinetRole } from './cabinet24'
import { monthlyReset } from './knesset61'
import { TEMPLATES, proposeBill } from './parliament'
import type { Background61, Difficulty61, Ending61, BillTopic, GameState, MonthlyReport, Opening61, ReportCard } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/career61.json'
import { advanceTurn } from './turn'
import { careerAct, careerTick, refresh, startCareer, availableActions, type CareerActionId } from './career'
import { baseMember, createParty, listSlot, partyMembers, syncSeats } from './members'
import { appointMinister, createPolitician, dismissMinister } from './government'
import prog from '../../config/progression.json'
import { STAGE_LABEL, STAGE_ORDER } from './career'
import { expirePledges } from './pledges'
import { logEvent } from './log'
import { Rng } from './rng'
import { gnd } from '../utils/gender'
import { clamp, round1 } from '../utils/misc'
import { DLY, applyFx, delayedMonth, fxText, monthsWord, pendingDelayed, queueDelayed, splitFx, whenLine } from './delayed'
import { CAREER_ACTIONS } from './career'

/** Phase 61-A (docs/spec/16-61-style-career.md): the monthly career loop. All numbers live in config/career61.json. */
export const C61 = cfgRaw as unknown as {
  ticksPerMonth: number; reportsKept: number; withYouThreshold: number; ownPartyBaseTrust: number; otherBaseTrust: number; trustDecayPerMonth: number
  talk: { trust: number; network: number; ownPartyBonus: number }
  meeting: { weights: Record<string, number>; intents: Record<'support' | 'alliance' | 'commitment' | 'pressure', { threshold: number; minTrust?: number; trustYes: number; trustMaybe: number; trustNo: number; leverage?: number }>; diminish: number; pledgeMonths: number; reliableBase: number; reliablePerTrust: number; reliablePressurePenalty: number }
  difficulty: Record<Difficulty61, { actionsPerMonth: number; startFunds: number; monthlyIncome: number; harshness: number; forgiveness: number; aiAggression: number }>
  election: { fundsPerCapital: number; mandateRatio: number; slotSpread: number; texts: Record<string, string> }
  tracks: { labels: Record<string, string> }
  weekly: { months: number; openingWeights: Record<Opening61, number>; score: { stageWeight: number; withYouWeight: number; trustWeight: number; billWeight: number }; historyKept: number }
  ending: { maxOutElections: number; stagePoints: Record<string, number>; billPoints: number; billCap: number; integrityMin: number; integrityBonus: number; trackPoints: number; grades: { min: number; label: string }[]; highlights: number }
  backgrounds: Record<Background61, { perk?: { followers?: number; groups?: Record<string, number> }; label: string; blurb: string; start: Record<string, number>; funds: number; action: { id: string; label: string; stats: Record<string, number>; funds: number } }>
}
export const BACKGROUNDS = Object.keys(C61.backgrounds) as Background61[]
export const PICKER_BACKGROUNDS = (cfgRaw as unknown as { pickerBackgrounds: Background61[] }).pickerBackgrounds
export const OPENINGS: { id: Opening61; label: string; blurb: string }[] = [
  { id: 'backbench', label: 'ח"כ בתחתית הרשימה', blurb: 'מתחילים כחבר/ת כנסת חדש/ה בסוף הרשימה של מפלגה קיימת. ברירת מחדל.' },
  { id: 'founder', label: 'מקימים מפלגה חדשה', blurb: 'מתחילים כיו"ר מפלגה צעירה מחוץ לכנסת, עם הכרות נמוכה.' },
  { id: 'realMk', label: 'לשחק ח"כ אמיתי', blurb: 'נכנסים לנעליים של חבר/ת כנסת, שר/ה או ראש הממשלה מהכנסת ה-26, עם המפלגה, התפקיד והמעמד האמיתיים.' },
  { id: 'activist', label: 'קריירה ארוכה מפעיל/ה', blurb: 'מתחילים כפעיל/ה אנונימי/ת ומטפסים בכל שלבי הדרך.' },
  { id: 'publicFigure', label: 'איש ציבור מוכר', blurb: 'נכנסים לנעליים של דמות ציבורית אמיתית מחוץ לכנסת (עסקים, ביטחון, אקדמיה, ארגונים או רשת), עם יתרון התחלתי לפי התחום.' },
]
export const STAT_HE: Record<string, string> = { recognition: 'הכרות', network: 'קשרים', influence: 'השפעה', localStanding: 'מעמד מקומי', closeness: 'קרבה ליו"ר', activity: 'פעילות', reputation: 'מוניטין', integrity: 'יושרה' }
const STATS = ['recognition', 'network', 'influence', 'localStanding', 'closeness', 'activity', 'reputation', 'integrity'] as const

const PFS = pfsRaw
/** MKs whose own profile axes sit close to the player's warm up at the start (up to +maxShift trust); distant ones cool down */
function seedAxisTrust(s: GameState) {
  const k = s.career61; const a = k?.playerAxes; if (!k || !a) return
  for (const m of s.members) { if (m.status !== 'active' || m.id === s.career?.personId) continue; const ax = getMkAxes(m.fullName); if (!ax) continue
    const d = Math.round((axesFit(a, ax) - AXIS_FIT.neutral) * 2 * AXIS_FIT.maxShift); if (d) k.trust[m.id] = clamp(trustOf(s, m.id) + d) }
}
export interface Start61 { newParty?: { name?: string; orientation?: string }; name: string; opening: Opening61; background: Background61; difficulty: Difficulty61; partyId?: string; weekly?: string; gender?: 'm' | 'f'; personId?: string; bio?: { age?: string; city?: string; why?: string }; publicFigureId?: string; playerAxes?: { security: number; religion: number; economy: number; judiciary: number }; scenario?: 'gov38' | 'blank' | 'unity' }

/** Month-1 poll starts at the seats actually won: support = seats/120 with a small deterministic jitter (±~1.5 seats), side rng only. */
function anchorOpeningPoll(s: GameState) {
  const rng = new Rng({ rngState: ((s.rngState ^ Math.imul(9173, 2654435761)) >>> 0) || 1 } as GameState)
  const ps = s.parties.filter(p => p.kind !== 'faction')
  for (const p of ps) {
    if (p.seats > 0) p.popularity = round1(Math.max(0.5, (p.seats + rng.range(-1.2, 1.2)) / 1.2))
    else if (p.popularity > 2) p.popularity = 1.5
  }
  const tot = ps.reduce((a, p) => a + p.popularity, 0) || 1
  for (const p of ps) if (p.popularity > 0) p.popularity = round1(Math.max(0.1, (p.popularity / tot) * 100))
}

/** Month 1 is never empty: two bills on the table and opening headlines (deterministic, no world rng). */
function seedOpening(s: GameState) {
  anchorOpeningPoll(s)
  const me = s.career?.personId; const gov = s.government
  const h = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
  const who = (excl: string[]) => s.members.filter(m => m.status === 'active' && m.id !== me && !excl.includes(m.id)).sort((a, b) => h(a.fullName) - h(b.fullName))[0]
  const used: string[] = []; const topics: BillTopic[] = []
  for (let i = 0; i < 2; i++) {
    const m = who(used); if (!m) break; used.push(m.id)
    const pool = TEMPLATES.filter(t => !topics.includes(t.topic)); const tpl = pool[h((s.career?.name ?? '') + 'tpl' + i) % pool.length]; topics.push(tpl.topic)
    const sponsor = s.politicians.find(p => p.id === m.id); if (!sponsor) continue
    const nb = proposeBill(s, { topic: tpl.topic, sponsorId: sponsor.id, kind: 'private', template: TEMPLATES.filter(x => x.topic === tpl.topic).indexOf(tpl) }); nb.id = `bill-open-${i}`
  }
  const outlet = OUTLETS[0].name; const party = s.parties.find(p => p.id === s.career?.partyId); const coSeats = gov.coalitionPartyIds.reduce((t, id) => t + (s.parties.find(p => p.id === id)?.seats ?? 0), 0)
  const items: [string, string][] = [
    ['הכנסת החדשה הושבעה: 120 חברי כנסת נכנסו לתפקיד', 'מסתיימת תקופת המעבר, ועבודת הכנסת מתחילה.'],
    [coSeats >= 61 ? `הקואליציה מחזיקה ב־${coSeats} מנדטים: מבחן ראשון ליציבות` : `ממשלת מיעוט בכנסת: ${coSeats} מנדטים בלבד לקואליציה`, 'הצבעות הפתיחה יראו אם הרוב יחזיק.'],
    [`${s.career?.name ?? 'חבר/ת כנסת חדש/ה'} נכנס/ת לכנסת מתחתית רשימת ${party?.hebrewName ?? 'המפלגה'}`, 'ח"כ חדש/ה, פעולות ראשונות ועוד הרבה להוכיח.'],
  ]
  let ni = items.length; for (const [headline, summary] of items.reverse()) s.news.unshift({ id: `news-open-${ni--}`, date: s.currentDate, headline, summary, category: 'politics', severity: 'low', partyIds: [], outlet })
  seedWorld1219Career(s, outlet) // real-world opening headlines + live storylines (only when the 19.12.2026 scenario is loaded)
}
export function startCareer61(s: GameState, o: Start61) {
  const bg = C61.backgrounds[o.background]; const df = C61.difficulty[o.difficulty]
  if (!bg) throw new GameError('רקע לא מוכר.', 'BAD_BACKGROUND'); if (!df) throw new GameError('רמת קושי לא מוכרת.', 'BAD_DIFFICULTY')
  let real: ReturnType<typeof realMkStart> | null = null
  if (o.opening === 'realMk') {
    const mem = s.members.find(m => m.id === o.personId && m.status === 'active'); const pol0 = s.politicians.find(p => p.id === o.personId)
    if (!pol0 || !pol0.partyId) throw new GameError('בחרו חבר/ת כנסת מהרשימה.', 'NO_REAL_MK')
    if (!mem && !s.government.ministries.some(m => m.active && m.ministerId === pol0.id)) throw new GameError('הדמות שנבחרה אינה חברת כנסת מכהנת או שרה.', 'NO_REAL_MK')
    real = realMkStart(s, pol0.id, mem); o = { ...o, name: mem?.fullName ?? pol0.name }
  }
  let fig: Contact | undefined
  if (o.opening === 'publicFigure') {
    fig = BASE_CONTACTS.find(x => x.id === o.publicFigureId && x.isRealPerson && !['mayor', 'journalist'].includes(x.cat)) ?? BASE_CONTACTS.find(x => x.id === o.publicFigureId && x.isRealPerson)
    if (!fig) throw new GameError('בחרו איש ציבור מהרשימה.', 'NO_FIGURE')
    if (isSittingMk(s, fig.name)) throw new GameError('איש הציבור שנבחר כבר חבר כנסת מכהן. בחרו "לשחק ח"כ אמיתי".', 'FIGURE_IS_MK')
    o = { ...o, name: fig.name }
  }
  startCareer(s, o.name); const c = s.career!
  const funds = df.startFunds + (real ? real.funds : bg.funds) + (fig ? ((PFS.fundsPerCat as Record<string, number>)[fig.cat] ?? 0) : 0)
  if (o.opening === 'backbench') {
    const party = s.parties.find(p => p.id === o.partyId && p.seats > 0 && p.kind !== 'faction')
    if (!party) throw new GameError('בחרו מפלגה פעילה שבה תיכנסו לכנסת.', 'NO_PARTY')
    const pol = createPolitician(s, { name: c.name, partyId: party.id, position: 'חבר/ת כנסת' })
    pol.autonomy = 'player'; pol.loyalty = 70; c.personId = pol.id; c.partyId = party.id
    const mine = partyMembers(s, party.id).sort((a, b) => b.originalListPosition - a.originalListPosition)
    const pos = (mine[0]?.originalListPosition ?? party.seats) + 0
    if (mine[0]) mine[0].status = 'replaced'
    const m = baseMember(c.personId, c.name, party.id, Math.max(1, pos), 'replacement', false); m.fullName = c.name; s.members.push(m)
    syncSeats(s)
    c.subStage = '2.1'; c.tier = 2; c.peak = '2.1'; c.committeeMember = false; c.integrity = 80
    c.history.unshift({ date: s.currentDate, text: `${c.name} נכנס/ת לכנסת בתחתית רשימת ${party.hebrewName}.` })
  } else if (o.opening === 'realMk' && real) {
    // bind the existing politician/member: no duplicate person, the 120 seats are untouched
    const pol = s.politicians.find(p => p.id === o.personId)!
    pol.autonomy = 'player'; c.personId = pol.id; c.partyId = pol.partyId
    c.subStage = '2.1'; c.tier = 2; c.peak = '2.1'; c.committeeMember = real.role === 'chair'; c.integrity = 80
    Object.assign(c, real.stats)
  } else if (o.opening === 'founder') {
    const pol = createPolitician(s, { name: c.name, partyId: null, position: 'יו"ר מפלגה חדשה' })
    pol.autonomy = 'player'
    const np = createParty(s, { name: o.newParty?.name?.trim() || `מפלגת ${c.name}`, color: '#a855f7', kind: 'list', coalition: 'opposition' })
    const ori = BIO.orientations.find(x => x.id === o.newParty?.orientation); if (ori) np.spectrum = ori.spectrum
    np.leaderId = pol.id; pol.partyId = np.id
    np.popularity = 0.8; np.ambition = 80
    c.personId = pol.id; c.partyId = np.id; c.subStage = '1.4'; c.tier = 1; c.peak = '1.4'
    c.history.unshift({ date: s.currentDate, text: `${c.name} הקים/ה את ${np.hebrewName}.` })
  }
  if (fig) { const b = (PFS.perCat as Record<string, Record<string, number>>)[fig.cat] ?? PFS.default; for (const key of ['recognition', 'network', 'influence', 'reputation'] as const) c[key] = round1(clamp(c[key] + (b[key] ?? 0))); c.history.unshift({ date: s.currentDate, text: `${c.name} (${fig.role}) נכנס/ת לזירה הפוליטית כאיש ציבור מוכר.` }) }
  if (!real) for (const [k, v] of Object.entries(bg.start)) { const key = k as typeof STATS[number]; c[key] = round1(clamp(c[key] + (key === 'integrity' ? v - c.integrity : v))) }
  if (!real) refresh(s)
  s.career61 = {
    opening: o.opening, background: o.background, difficulty: o.difficulty, month: 0,
    ...(fig ? { publicFigureId: fig.id, isRealPerson: true } : {}),
    ...(validAxes(o.playerAxes) ? { playerAxes: { ...o.playerAxes } } : fig ? { playerAxes: axesFromLean(s, fig.lean) } : {}), actionsLeft: df.actionsPerMonth, actionsMax: df.actionsPerMonth,
    funds: Math.max(0, funds), trust: {}, pledges: [], meets: {}, allies: [], votes: {}, voteLog: [], startDate: s.currentDate, report: null, reports: [], founded: o.opening === 'founder',
    ...(o.gender ? { gender: o.gender } : {}),
    ...(o.bio && o.opening !== 'realMk' && Object.values(o.bio).some(Boolean) ? { bio: { ...o.bio } } : {}),
    camp: { power: real ? real.camp : 20, rallies: 0, ultimatums: 0, listProgress: 0 }, crm: { rel: {}, callsMonth: 0, callsUsed: 0, lastMeet: {} }, brewing: [],
    ...(o.weekly ? { weekly: { week: o.weekly, months: C61.weekly.months } } : {}),
  }
  if (bg.perk?.groups) s.career61.groupBonus = { ...bg.perk.groups }
  if (bg.perk?.followers) s.career61.social = { gained: { x: Math.round(bg.perk.followers * 0.4), instagram: Math.round(bg.perk.followers * 0.3), tiktok: Math.round(bg.perk.followers * 0.2), youtube: Math.round(bg.perk.followers * 0.1) }, last: {}, visits: {} }
  if (real) refresh(s) // after career61 exists: derives the stage (PM / minister / leader…) from the real offices
  if (real) { // followers scale with the real standing; the cabinet key is recorded so a role you START with raises no "appointed!" popup
    const f = real.followers; s.career61.social = { gained: { x: Math.round(f * 0.4), instagram: Math.round(f * 0.3), tiktok: Math.round(f * 0.2), youtube: Math.round(f * 0.1) }, last: {}, visits: {} }
    s.career61.lastCabinetKey = getPlayerCabinetRole(s).key
    c.history.unshift({ date: s.currentDate, text: realMkHistory(s, real.role, c.name, s.parties.find(p => p.id === c.partyId)?.hebrewName ?? '', s.career61.gender) })
  }
  brewMonth(s); seedOpening(s); seedAxisTrust(s)
  if (!real) { // Phase 87: biography traits shape the opening (stats, funds, a personalised headline)
    const k = s.career61; const age = Number(o.bio?.age) || undefined
    const traits = parseBiographyTraits({ bioText: o.bio?.why ?? '', age, city: o.bio?.city })
    if (traits.length) {
      k.bioTraits = traits; applyBioStart(s)
      const outlet = OUTLETS[0].name; const sum = bioSummary(o.bio?.why ?? '')
      if (sum) s.news.unshift({ id: 'news-open-bio', date: s.currentDate, headline: BIO.news.intro.replace('{name}', c.name).replace('{bio}', sum), summary: BIO.news.introSummary, category: 'politics', severity: 'low', partyIds: [], outlet })
      if (hasTrait(s, 'young_outsider')) s.news.unshift({ id: 'news-open-young', date: s.currentDate, headline: gnd(BIO.news.young, k.gender).replace('{name}', c.name), summary: BIO.news.youngSummary, category: 'politics', severity: 'low', partyIds: [], outlet })
      c.history.unshift({ date: s.currentDate, text: `רקע אישי: ${traits.map(t => t.label).join(', ')}.` })
    }
    if ((o.opening === 'activist' || o.opening === 'publicFigure') && o.partyId && s.parties.some(p => p.id === o.partyId && p.seats > 0 && p.kind !== 'faction')) k.prefPartyId = o.partyId
  }
  logEvent(s, 'player', 'career', `${c.name} מתחיל/ה קריירה (${C61.backgrounds[o.background].label}, ${OPENINGS.find(x => x.id === o.opening)!.label})`)
}

/* ───────── the 61 counter ───────── */
export function trustOf(s: GameState, memberId: string): number {
  const k = s.career61; const c = s.career; if (!k || !c) return 0
  if (memberId === c.personId) return 100
  if (k.trust[memberId] !== undefined) return k.trust[memberId]
  const m = s.members.find(x => x.id === memberId)
  return m && c.partyId && m.currentPartyId === c.partyId ? C61.ownPartyBaseTrust : C61.otherBaseTrust
}
export function withYou(s: GameState): { count: number; missing: number; own: number; allies: number } {
  const c = s.career; if (!s.career61 || !c) return { count: 0, missing: 61, own: 0, allies: 0 }
  let own = 0, allies = 0
  for (const m of s.members) {
    if (m.status !== 'active') continue
    const pledged = s.career61.pledges.some(p => p.memberId === m.id && p.dir === 'theirs' && p.status === 'open')
    if (trustOf(s, m.id) < C61.withYouThreshold && !pledged) continue
    if (c.partyId && m.currentPartyId === c.partyId) own++; else allies++
  }
  const count = own + allies
  return { count, missing: Math.max(0, 61 - count), own, allies }
}

/* ───────── actions (budget: actions per month, not AP per week) ───────── */
export interface Act61 { id: string; label: string; blocked: string; kind: 'career' | 'background' | 'talk'; /** C2: what it does and when (printed on the card) */ when: string }
/** C2: the background action's printed line: what it does and when */
export function bgWhen(bgId: Background61): string {
  const bg = C61.backgrounds[bgId]; const { now, later } = splitFx(bg.action.stats as Record<string, number>, DLY.background.share)
  return whenLine({ ...now, ...(bg.action.funds ? { funds: bg.action.funds } : {}) }, later, DLY.background.months)
}
export function availableActions61(s: GameState): Act61[] {
  const k = s.career61; if (!k || !s.career) return []
  const out: Act61[] = []
  const bg = C61.backgrounds[k.background]
  out.push({ id: bg.action.id, label: bg.action.label + ' (ייחודי לרקע)', blocked: '', kind: 'background', when: bgWhen(k.background) })
  out.push({ id: 'talk', label: 'פגישה עם חבר/ת כנסת', blocked: s.members.some(m => m.status === 'active' && m.id !== s.career!.personId) ? '' : 'אין ח"כים', kind: 'talk', when: `אמון +${C61.talk.trust}, קשרים +${C61.talk.network}. ${DLY.actionTiming.talk}` })
  const saved = s.career.apLeft; s.career.apLeft = 99
  try { for (const a of availableActions(s).filter(x => x.id !== 'privateBill')) out.push({ id: a.id, label: a.label, blocked: a.blocked, kind: 'career', when: `${CAREER_ACTIONS.find(x => x.id === a.id)?.hint ?? ''}. ${DLY.actionTiming[a.id] ?? DLY.actionTiming.default}`.replace(/^\. /, '') }) } finally { s.career.apLeft = saved }
  return out
}
export function career61Act(s: GameState, act: string, params: { partyId?: string; targetId?: string } = {}) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS')
  const bg = C61.backgrounds[k.background]; const rng = new Rng(s)
  if (act === bg.action.id) {
    const parts: string[] = []
    const total: Record<string, number> = {}
    for (const [key, v] of Object.entries(bg.action.stats)) total[key] = round1(v * rng.range(0.85, 1.15))
    const { now, later } = splitFx(total, DLY.background.share); applyFx(s, now)
    for (const [key, d] of Object.entries(now)) parts.push(`${STAT_HE[key]} +${d}`)
    if (bg.action.funds) k.funds = Math.max(0, k.funds + bg.action.funds)
    if (Object.keys(later).length) { queueDelayed(s, bg.action.label, DLY.background.months, later); parts.push(`${monthsWord(DLY.background.months)}: ${fxText(later)}`) }
    logEvent(s, 'player', 'career', `${bg.action.label}: ${parts.join(', ')}`)
  } else if (act === 'talk') {
    const m = s.members.find(x => x.id === params.targetId && x.status === 'active' && x.id !== c.personId)
    if (!m) throw new GameError('בחרו חבר/ת כנסת לשיחה.', 'NO_TARGET')
    const own = !!c.partyId && m.currentPartyId === c.partyId
    const gain = Math.round((C61.talk.trust + (own ? C61.talk.ownPartyBonus : 0)) * rng.range(0.8, 1.2))
    const before = trustOf(s, m.id); k.trust[m.id] = clamp(before + gain)
    c.network = round1(c.network + C61.talk.network)
    logEvent(s, 'player', 'career', `שיחה עם ${m.fullName}: אמון ${before}→${k.trust[m.id]}`)
  } else {
    c.apLeft = 99
    try { careerAct(s, act as CareerActionId, { partyId: params.partyId }) } finally { c.apLeft = 0 }
    if (act === 'foundParty') { k.founded = true; k.funds = Math.max(0, k.funds - MVP.funds) }
    if (act === 'joinParty') { const note = movementJoinBonus(s); if (note) logEvent(s, 'player', 'career', note); delete k.mov }
    if (act === 'retire') makeEnding(s, 'retire')
  }
  k.actionsLeft -= 1
}

/* ───────── monthly turn ───────── */
const snapshot = (s: GameState) => {
  const c = s.career!
  return { date: s.currentDate, stats: Object.fromEntries(STATS.map(x => [x, c[x]])) as Record<string, number>, trust: publicTrust(s), withYou: withYou(s).count, funds: s.career61!.funds, pop: Object.fromEntries(s.parties.map(p => [p.id, p.popularity])) as Record<string, number>, logSeq: s.log.length ? s.log[s.log.length - 1].seq : 0, news: s.news.length }
}
const sgn = (n: number) => (n > 0 ? '+' : '') + n

export function endMonth(input: GameState): GameState {
  const k0 = input.career61; if (!input.career || !k0) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  let s = input; const before = snapshot(s)
  if (!k0.newsHist?.length) recordNewsSnap(s)
  const df = C61.difficulty[k0.difficulty]
  const delegated = delegationMonth(s) // Phase 92: the staff acts first, so its effects show up in this month's report
  let ticks = 0
  for (let i = 0; i < C61.ticksPerMonth; i++) {
    if (s.phase !== 'simulation' || s.settings.paused) break
    const prev = s.settings.turnLength; s.settings.turnLength = 'week'
    try { s = advanceTurn(s, { force: true, noEvent: true }).state } finally { s.settings.turnLength = prev }
    ticks++
  }
  if (!ticks) { // outside the government simulation (elections etc.): a month still passes for the career
    s = JSON.parse(JSON.stringify(s)) as GameState
    const d = new Date(s.currentDate + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 28); s.currentDate = d.toISOString().slice(0, 10); careerTick(s, 4)
  }
  const k = s.career61!; const c = s.career!
  releaseStalled(s); committeeMonth(s); phase67Month(s); cabinetMonth(s); mdeskMonth(s); nemesisMonth(s)
  promisesTick(s); expirePledges(s); agreementsMonth(s); k.meets = {}; outsideMonth(s); lobbyMonth(s); bonusMonth(s); socialMonth(s)
  for (const b of s.bills) if (b.author === 'player' && !['passed', 'failed', 'withdrawn'].includes(b.stage) && Date.parse(s.currentDate) - Date.parse(b.createdDate) > 6 * 30.4 * 864e5) { b.stage = 'withdrawn'; b.history.push({ date: s.currentDate, text: 'ההצעה נגנזה אחרי חצי שנה בלי הכרעה' }) }
  monthlyReset(s); k.month += 1; resetBudget(s); streakMonth(s); monthlyLate5(s); scarsMonth(s); extrasMonth(s); k.funds = Math.max(0, k.funds + df.monthlyIncome)
  const landed = [...delayedMonth(s), ...fieldMonth(s), ...clocksMonth(s)]
  ;(k.popHistory ??= []).push({ month: k.month, recognition: Math.round(s.career!.recognition), trust: publicTrust(s) }); if (k.popHistory.length > 24) k.popHistory.shift()
  recordNewsSnap(s)
  decisionMonth(s, new Rng(s)); pendingTick(s)
  for (const id of Object.keys(k.trust)) k.trust[id] = clamp(k.trust[id] - C61.trustDecayPerMonth)
  refresh(s); trackTick(s); const unlocked = progressMonth(s); weeklyCheck(s)
  const after = snapshot(s)
  const cards: ReportCard[] = []
  // headlines about you / big events
  const fresh = s.news.slice(0, Math.max(0, s.news.length - before.news) + 3).slice(0, 3).map(n => n.headline)
  const mine = s.log.filter(e => e.seq > before.logSeq && e.source === 'player').map(e => e.text)
  const hl = [...mine.slice(-2), ...fresh].slice(0, 4)
  if (hl.length) cards.push({ kind: 'headline', title: 'כותרות', lines: hl })
  // polls
  const party = s.parties.find(p => p.id === c.partyId)
  const polls: string[] = []
  if (party) { const d = round1(party.popularity - (before.pop[party.id] ?? party.popularity)); polls.push(`${party.hebrewName}: ${round1(party.popularity)}% (${sgn(d)})`) }
  const top = [...s.parties].sort((a, b) => b.popularity - a.popularity).slice(0, 3).filter(p => p.id !== party?.id)
  for (const p of top.slice(0, party ? 2 : 3)) polls.push(`${p.hebrewName}: ${round1(p.popularity)}%`)
  polls.push(`אמון הציבור בך: ${after.trust} (${sgn(after.trust - before.trust)})`)
  cards.push({ kind: 'poll', title: 'סקרים', lines: polls })
  // votes that happened this month, incl. how you voted if you did not act
  const votes: string[] = []
  const VOTE_HE = { for: 'בעד', against: 'נגד', abstain: 'נמנעת' } as const
  for (const v of k.voteLog.filter(x => x.date > before.date)) votes.push(`${v.title}: ${v.declared ? `הצבעת ${VOTE_HE[v.vote]}` : `לא הצבעת בעצמך – הצבעת לפי קו הסיעה (${VOTE_HE[v.vote]})`}`)
  for (const b of s.bills) for (const v of b.votes) if (v.date > before.date && !k.voteLog.some(x => x.billId === b.id && x.date === v.date)) votes.push(`${b.title} – ${v.stage}: ${v.for} בעד, ${v.against} נגד (${v.passed ? 'אושר' : 'נדחה'})`)
  if (votes.length) cards.push({ kind: 'vote', title: 'הצבעות החודש', lines: votes.slice(-3) })
  // reactions of characters
  const reactions: string[] = []
  const wy = withYou(s)
  if (wy.count !== before.withYou) reactions.push(`ח"כים איתך: ${before.withYou} → ${wy.count}`)
  for (const e of s.log.filter(x => x.seq > before.logSeq && (x.kind === 'vote' || x.kind === 'rebel' || x.kind === 'promise' || x.kind === 'judicial' || x.kind === 'bill'))) reactions.push(e.text)
  if (reactions.length) cards.push({ kind: 'reaction', title: 'תגובות', lines: reactions.slice(-4) })
  // opportunities / threats
  const opp: string[] = []; const thr: string[] = []
  if (wy.missing > 0) opp.push(`חסרים ${wy.missing} ל-61 – שיחות עם ח"כים בונות אמון.`)
  else opp.push('יש לך 61! אפשר לנסות לחוקק או להפיל.')
  const free = availableActions61(s).filter(a => !a.blocked && a.kind === 'career').length
  opp.push(`${free} פעולות קריירה זמינות כרגע.`)
  for (const pl of k.pledges) if (pl.status === 'open' && pl.dir === 'mine' && pl.dueDate <= new Date(Date.parse(s.currentDate) + 31 * 864e5).toISOString().slice(0, 10)) thr.push(`הבטחה שעומדת לפוג: ${pl.text}`)
  if (c.integrity < 50) thr.push('היושרה נמוכה – סכנה לפרשה.')
  if (after.funds < 5) thr.push('הקופה כמעט ריקה.')
  const ev = s.events.find(e => e.status === 'pending'); if (ev) thr.push(`אירוע ממתין: ${ev.title}`)
  if (s.phase !== 'simulation') thr.push('העולם בשלב בחירות/הקמת ממשלה – פתחו "עוד" כדי להתקדם.')
  cards.push({ kind: 'opportunity', title: 'הזדמנויות', lines: opp }); if (thr.length) cards.push({ kind: 'threat', title: 'איומים', lines: thr })
  // stat changes
  const ch: string[] = []
  for (const key of STATS) { const d = round1(c[key] - before.stats[key]); if (Math.abs(d) >= 0.1) ch.push(`${STAT_HE[key]} ${sgn(d)}`) }
  if (after.funds !== before.funds) ch.push(`כסף ${sgn(after.funds - before.funds)}`)
  cards.push({ kind: 'stats', title: 'שינויים בנתונים', lines: ch.length ? ch : ['ללא שינוי משמעותי'] })
  if (unlocked.length) cards.push({ kind: 'headline', title: 'הישג חדש', lines: unlocked.map(x => x) })
  if (delegated.length) cards.push({ kind: 'delegation', title: 'מה עשו העוזרים', lines: delegated })
  { const al = s.career61?.ally?.last; const ln = al && !al.reported ? allySummaryLines(al) : []; if (al) al.reported = true; if (ln.length) cards.push({ kind: 'allies', title: 'תרומת הקשרים החודש', lines: ln }) }
  { const mv = s.career61?.mov?.last; if (mv && !mv.reported) { mv.reported = true; cards.push({ kind: 'movement', title: 'התנועה שלי החודש', lines: movementSummaryLines(mv) }) } }
  if (landed.length) cards.push({ kind: 'delayed', title: 'השפעות שהבשילו החודש', lines: landed })
  // C1: the short summary: 3 headlines, the poll change, what is coming next month
  const next: string[] = []
  if (k.decision) next.push(`ממתינה לך פנייה מ${k.decision.senderName ?? 'דמות'}: ${k.decision.title ?? 'החלטה'}`)
  for (const d of pendingDelayed(s, 1)) next.push(`צפוי החודש: ${d.label} (${fxText(d.fx)})`)
  for (const d of (k.delayed ?? []).filter(x => x.dueMonth > k.month && x.dueMonth <= k.month + 2)) next.push(`${monthsWord(d.dueMonth - k.month)}: ${d.label}`)
  const soon = k.pledges.filter(pl => pl.status === 'open' && pl.dir === 'mine' && pl.dueDate <= new Date(Date.parse(s.currentDate) + 31 * 864e5).toISOString().slice(0, 10)).length
  if (soon) next.push(`${soon} הבטחות שלך עומדות לפוג`)
  const openBills = s.bills.filter(b => !['passed', 'failed', 'withdrawn'].includes(b.stage)).length; if (openBills) next.push(`${openBills} הצעות חוק פתוחות בכנסת`)
  const sumHl = (hl.length ? hl : ['חודש שקט בכנסת']).slice(0, 3)
  const partyPoll = party ? `${party.hebrewName}: ${round1(party.popularity)}% (${sgn(round1(party.popularity - (before.pop[party.id] ?? party.popularity)))})` : polls[0]
  const rep: MonthlyReport = { month: k.month, date: s.currentDate, cards, summary: { headlines: sumHl, poll: `${partyPoll} · אמון הציבור בך ${after.trust} (${sgn(after.trust - before.trust)})`, next: next.slice(0, 4) } }
  k.report = rep; k.reports.unshift(rep); k.reports.length = Math.min(k.reports.length, C61.reportsKept)
  logEvent(s, 'system', 'tick', `סיום חודש ${k.month}`)
  return s
}


/* ───────── Phase 61-D: tracks, election hooks, endings ───────── */
/** The career tracks the world currently puts the player on (derived; nothing is stored but the first month reached). */
export function currentTracks(s: GameState): string[] {
  const c = s.career; const k = s.career61; if (!c || !k) return []
  const out: string[] = []; const st = c.subStage
  if (st === '3.4') out.push('pm'); if (st === '2.4') out.push('minister'); if (st === '3.3') out.push('coalitionLeader'); if (st === '3.2') out.push('oppLeader')
  if (c.tier === 3) { out.push('partyLeader'); if (k.founded) out.push('founder') }
  if (c.tier >= 2) out.push('mk')
  return out
}
export function trackTick(s: GameState) {
  const k = s.career61; if (!k) return
  k.tracks ??= {}
  for (const t of currentTracks(s)) if (k.tracks[t] === undefined) { k.tracks[t] = k.month; if (t !== 'mk' && t !== 'partyLeader') logEvent(s, 'system', 'career', `מסלול חדש: ${C61.tracks.labels[t]}`) }
}

/** One career month passed outside the weekly government simulation (campaign month / negotiation round). Short rounds only tick the career. */
export function passCareerMonth(s: GameState, weeks: number) {
  const k = s.career61; if (!k || !s.career) return
  careerTick(s, weeks)
  if (weeks >= C61.ticksPerMonth) {
    promisesTick(s); expirePledges(s); k.meets = {}; outsideMonth(s); lobbyMonth(s); bonusMonth(s); monthlyReset(s); k.month += 1; delayedMonth(s); resetBudget(s); streakMonth(s); monthlyLate5(s); scarsMonth(s); extrasMonth(s); k.funds = Math.max(0, k.funds + C61.difficulty[k.difficulty].monthlyIncome)
    for (const id of Object.keys(k.trust)) k.trust[id] = clamp(k.trust[id] - C61.trustDecayPerMonth)
  }
  refresh(s); trackTick(s); weeklyCheck(s)
}

const mkNow = (s: GameState) => s.members.find(m => m.id === s.career?.personId && m.status === 'active')
/** Right before the results are applied: put the player on the list (a sitting MK gets the earned slot), remember whether he/she sat in the Knesset. */
export function careerBeforeElection(s: GameState, partyId: string | undefined, pos?: number) {
  const k = s.career61; const c = s.career; if (!k || !c) return
  k.wasMk = !!mkNow(s)
  const me = mkNow(s)
  if (me && partyId && pos !== undefined && me.currentPartyId === partyId) {
    const others = partyMembers(s, partyId).filter(m => m.id !== me.id).sort((a, b) => listSlot(a) - listSlot(b))
    const lo = others[pos - 2] ? listSlot(others[pos - 2]) : 0; const hi = others[pos - 1] ? listSlot(others[pos - 1]) : undefined
    me.originalListPosition = hi !== undefined ? (lo + hi) / 2 : (others.length ? listSlot(others[others.length - 1]) : 0) + 1
    me.listPosition = me.originalListPosition // the earned slot is the one that counts (listSlot prefers listPosition)
    logEvent(s, 'player', 'career', C61.election.texts.slotLine.replace('{slot}', String(pos)).replace('{seats}', String(s.parties.find(p => p.id === partyId)?.seats ?? '?')))
  }
}
/** After the results: a founder whose party passed the threshold enters as its leader; count seat loss; the career may end. */
export function careerAfterElection(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c || c.legacy) return
  const party = s.parties.find(p => p.id === c.partyId)
  if (party && party.leaderId === c.personId && party.seats > 0 && !mkNow(s)) {
    const mine = partyMembers(s, party.id).sort((a, b) => b.originalListPosition - a.originalListPosition)
    if (mine[0]) mine[0].status = 'replaced'
    const m = baseMember(c.personId!, c.name, party.id, 0, 'elected', false); m.fullName = c.name; s.members.push(m)
    const pol = s.politicians.find(p => p.id === c.personId); if (pol) { pol.partyId = party.id; pol.position = 'חבר/ת כנסת' }
    syncSeats(s); logEvent(s, 'player', 'career', `${party.hebrewName} עברה את אחוז החסימה – נכנסתם לכנסת כיו"ר הסיעה.`)
  }
  refresh(s)
  const now = !!mkNow(s)
  if (now) k.outStreak = 0
  else if (k.wasMk || STAGE_ORDER.indexOf(c.peak) >= STAGE_ORDER.indexOf('2.1')) {
    k.outStreak = (k.outStreak ?? 0) + 1
    logEvent(s, 'player', 'career', C61.election.texts.outLine.replace('{slot}', '-').replace('{seats}', String(party?.seats ?? 0)))
    if (k.outStreak >= C61.ending.maxOutElections) makeEnding(s, 'lostSeat')
  }
  trackTick(s)
}
/** After the government forms: report coalition/opposition and offer a ministry to a qualified MK of a coalition party. */
export function careerAfterGovernment(s: GameState, partyId: string): string[] {
  const c = s.career; if (!c) return []
  const lines: string[] = []; const gov = s.government; const inCo = !!c.partyId && gov.coalitionPartyIds.includes(c.partyId)
  if (c.partyId) lines.push(inCo ? C61.election.texts.coalitionIn : C61.election.texts.coalitionOut)
  const me = mkNow(s); const party = s.parties.find(p => p.id === c.partyId)
  const g = prog.gates.minister
  const camp = (s.career61?.camp?.power ?? 0) >= P67.camp.ministerPower // Phase 67: a strong camp guarantees the demand, regardless of the usual gates
  if (me && inCo && party && party.leaderId !== c.personId && !gov.ministries.some(m => m.ministerId === c.personId) && (camp || (c.reputation + statesmanBonus(s) >= g.reputation && c.closeness >= g.closeness))) {
    let own = gov.ministries.filter(m => m.active && m.ministerId && m.ministerId !== c.personId && s.politicians.find(p => p.id === m.ministerId)?.partyId === party.id && m.ministerId !== party.leaderId)
    if (!own.length && camp) own = gov.ministries.filter(m => m.active && m.ministerId && m.ministerId !== c.personId && m.ministerId !== gov.primeMinisterId)
    if (camp) lines.push('המחנה שלך הציב דרישה לתיק שרים, וההנהגה נענתה.')
    if (own.length) {
      const m = new Rng(s).pick(own)
      try { dismissMinister(s, m.id); m.deputyIds = m.deputyIds.filter(d => d !== c.personId); appointMinister(s, m.id, c.personId!); lines.push(C61.election.texts.ministryOffer.replace('{ministry}', m.name)); logEvent(s, 'player', 'career', lines.at(-1)!) } catch { /* ineligible: stays a plain MK */ }
    }
  }
  const dem = grantDemand(s); if (dem) lines.push(dem)
  void partyId; refresh(s); trackTick(s)
  return lines
}

/** Phase 61-E: score of a weekly challenge – final role, the 61 count, public trust and laws passed (weights: config). */
export function weeklyScore(s: GameState): { score: number; parts: { label: string; value: number }[] } {
  const c = s.career!; const W = C61.weekly.score
  const stage = Math.round((C61.ending.stagePoints[c.peak] ?? 0) * W.stageWeight); const wy = Math.round(withYou(s).count * W.withYouWeight)
  const trust = Math.round(publicTrust(s) * W.trustWeight); const bills = s.bills.filter(b => b.author === 'player' && b.stage === 'passed').length * W.billWeight
  const parts = [{ label: `תפקיד (${STAGE_LABEL[c.peak]})`, value: stage }, { label: 'ח"כים איתך', value: wy }, { label: 'אמון הציבור', value: trust }, { label: 'חוקים שעברו', value: bills }]
  return { score: parts.reduce((a, x) => a + x.value, 0), parts }
}
export function weeklyCheck(s: GameState) {
  const k = s.career61; if (!k?.weekly || k.ending || !s.career || s.career.legacy) return
  if (k.month >= k.weekly.months) makeEnding(s, 'weekly')
}

export function makeEnding(s: GameState, reason: Ending61['reason']) {
  const c = s.career; const k = s.career61; if (!c || !k || k.ending) return
  const E = C61.ending
  const bills = s.bills.filter(b => b.author === 'player' && b.stage === 'passed').length
  const tracks = Object.keys(k.tracks ?? {}).filter(t => t !== 'mk' && t !== 'partyLeader').length
  const points = (E.stagePoints[c.peak] ?? 0) + Math.min(bills, E.billCap) * E.billPoints + (c.integrity >= E.integrityMin ? E.integrityBonus : 0) + tracks * E.trackPoints
  const grade = E.grades.find(g => points >= g.min)!.label
  const years = Math.round(c.weeks / 52 * 10) / 10
  const peakLabel = STAGE_LABEL[c.peak]
  const key = c.history.filter(h => /הגעת|נבחרת|מונית|ניצחת|הוקמ|נכנס|פרשת|שלב/.test(h.text)).slice(0, E.highlights)
  const highlights = (key.length ? key : c.history.slice(0, E.highlights)).map(h => `${h.date}: ${h.text}`)
  const kept = k.pledges.filter(p => p.status === 'kept').length
  const stats = [{ label: 'שיא הקריירה', value: `${peakLabel} (${c.peak})` }, { label: 'שנים בפוליטיקה', value: String(years) }, { label: 'חוקים שעברו', value: String(bills) }, { label: 'הבטחות שקויימו', value: String(kept) }, { label: 'מסלולים שנחצו', value: String(tracks) }, { label: 'יושרה', value: String(Math.round(c.integrity)) }]
  const seed = (s as unknown as { seed?: number }).seed ?? s.rngState
  const wk = reason === 'weekly' && k.weekly ? weeklyScore(s) : undefined
  if (wk) for (const p of wk.parts) stats.push({ label: p.label, value: String(p.value) })
  const share = wk ? `ישראל: הסימולטור הפוליטי · אתגר ${k.weekly!.week} · ${wk.score} נק' · ${grade} · שיא: ${peakLabel} · seed ${seed}` : `ישראל: הסימולטור הפוליטי · ${c.name} · ${grade} · שיא: ${peakLabel} · ${years} שנים · seed ${seed}`
  k.ending = { date: s.currentDate, reason, grade, points, peak: c.peak, peakLabel, months: k.month, years, highlights, stats, seed, share, ...(wk ? { week: k.weekly!.week, score: wk.score } : {}), ...(reason !== 'weekly' ? { legacy: legacyOf(s), report: legacyReport(s), arcLines: legacyTimeline(s) } : {}) }
  if (!c.legacy) { c.legacy = { date: s.currentDate, text: reason === 'weekly' ? `${c.name}: אתגר ${k.weekly!.week} הסתיים. שיא: ${peakLabel}.` : reason === 'lostSeat' ? `${c.name} לא חזר/ה לכנסת אחרי ${E.maxOutElections} מערכות בחירות. שיא: ${peakLabel}.` : `${c.name}: שיא הקריירה – ${peakLabel}.` }; c.apLeft = 0 }
  logEvent(s, 'player', 'career', `סוף הקריירה (${grade}): ${share}`)
}

/** Phase 5A: monthly hooks (crisis roll, annual aspiration progress, hard-mode rival pushback) */
export function monthlyLate5(s: GameState) { maybeTriggerEmergencyCrisis(s); updateAspirationProgress(s); rivalPushbackMonth(s) }
