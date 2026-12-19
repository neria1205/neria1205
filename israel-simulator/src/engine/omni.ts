import { logEvent } from './log'
import type { Effect, GameEvent, GameState, Party, Politician } from '../types'
import { GameError } from '../types'
import { addMonths, clamp, round1, uid } from '../utils/misc'
import { runAction } from './action'
import { TOTAL_SEATS } from './seats'
import { moveMember, partyMembers, syncSeats, activeMembers, createParty as createListParty } from './members'
import { createPolitician, dismissMinister, setPrimeMinister, stripPartyPosts, stripPosts, appointMinister } from './government'
import { startCampaign, normalizePopularity } from './campaign'
import { refreshProfile, ensureIntl } from './context'
import { seedPartyMoods, buildFormationReport } from './formation'
import { coalitionHealth } from './politics'
import { majorityInfo } from './coalition'

/**
 * OMNIPOTENT DIRECT-CONTROL layer. The player is the architect of political reality: these functions execute the
 * requested result and NEVER refuse because it is "politically unlikely". They only throw on malformed input
 * (unknown id, empty name). The world's reaction is simulated afterwards by `react()` – it never reverses the order.
 * All functions mutate an already-cloned draft `s` (callers use `act`/`mutate`).
 */

const sim = (s: GameState) => s.settings.simulateOverrides
const log = (s: GameState, text: string) => s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text })
const party = (s: GameState, id: string): Party => { const p = s.parties.find(x => x.id === id); if (!p) throw new GameError('המפלגה לא קיימת.'); return p }
const pol = (s: GameState, id: string): Politician => { const p = s.politicians.find(x => x.id === id); if (!p) throw new GameError('הפוליטיקאי לא נמצא.'); return p }

/** After a direct change: simulate the world's response (reactions, media, trust). Never undoes the change. */
export function react(s: GameState, label: string, effects: Effect[] = [], opts: { actors?: string[]; strength?: number } = {}) {
  logEvent(s, 'architect', 'command', label)
  if (!sim(s)) return null
  if (s.phase === 'simulation') {
    const traits = s.govProfile?.traits
    const r = runAction(s, { label, kind: 'command', stance: traits ? { ...traits } : {}, effects, strength: opts.strength ?? 0.6, overridden: true, actors: opts.actors ?? [] })
    s.lastReport = r; return r
  }
  return null
}

/* ───────────────────────── Elections / seats ───────────────────────── */

/** Move members so that every party has exactly `targets[id]` MKs. Sum of targets must be 120. */
export function applySeatTargets(s: GameState, targets: Record<string, number>) {
  const total = s.parties.reduce((t, p) => t + (targets[p.id] ?? 0), 0)
  if (total !== TOTAL_SEATS) throw new GameError(`סך המנדטים חייב להיות ${TOTAL_SEATS} (התקבל ${total}).`)
  const pool: string[] = []
  for (const p of s.parties) {
    const t = targets[p.id] ?? 0; const mine = partyMembers(s, p.id)
    if (mine.length > t) {
      const order = [...mine].sort((a, b) => (a.id === p.leaderId ? -1 : 0) - (b.id === p.leaderId ? -1 : 0) || a.originalListPosition - b.originalListPosition)
      for (const m of order.slice(t)) pool.push(m.id)
    }
  }
  for (const p of s.parties) {
    const t = targets[p.id] ?? 0; let have = partyMembers(s, p.id).length
    while (have < t && pool.length) { moveMember(s, pool.shift()!, p.id, false); have++ }
  }
  syncSeats(s)
  for (const p of s.parties) {
    if (p.seats > 0 && (!p.leaderId || !partyMembers(s, p.id).some(m => m.id === p.leaderId))) p.leaderId = [...partyMembers(s, p.id)].sort((a, b) => b.politicalInfluence - a.politicalInfluence)[0]?.id ?? null
    if (p.seats === 0) { stripPartyPosts(s, p.id); s.government.coalitionPartyIds = s.government.coalitionPartyIds.filter(x => x !== p.id); s.government.externalSupportPartyIds = s.government.externalSupportPartyIds.filter(x => x !== p.id) }
  }
  for (const p of s.parties) p.popularity = round1(p.seats / 1.2)
  normalizePopularity(s)
}

/** Give a party exactly n seats; the others keep their proportions (largest remainder). */
export function setPartySeats(s: GameState, partyId: string, n: number) {
  const p = party(s, partyId); n = Math.round(n)
  if (!Number.isFinite(n) || n < 0 || n > TOTAL_SEATS) throw new GameError('מספר המנדטים חייב להיות בין 0 ל-120.')
  const others = s.parties.filter(x => x.id !== partyId && x.seats > 0); const base = others.reduce((t, x) => t + x.seats, 0)
  const targets: Record<string, number> = Object.fromEntries(s.parties.map(x => [x.id, 0])); targets[partyId] = n
  const rest = TOTAL_SEATS - n
  if (rest > 0) {
    if (!base) throw new GameError('אין מפלגות אחרות שיקבלו את שאר המנדטים.')
    const q = others.map(x => ({ id: x.id, v: (x.seats / base) * rest }))
    let given = 0; for (const x of q) { targets[x.id] = Math.floor(x.v); given += targets[x.id] }
    const order = [...q].sort((a, b) => (b.v - Math.floor(b.v)) - (a.v - Math.floor(a.v)))
    for (let i = 0; given < rest; i++, given++) targets[order[i % order.length].id]++
  }
  applySeatTargets(s, targets)
  log(s, `${p.hebrewName} קיבלה ${n} מנדטים בהחלטת השחקן; יתר המנדטים חולקו מחדש`)
  return `${p.hebrewName}: ${n} מנדטים.`
}

/** Set the whole seat distribution at once (must sum to 120). */
export function setSeatDistribution(s: GameState, targets: Record<string, number>) {
  applySeatTargets(s, { ...Object.fromEntries(s.parties.map(p => [p.id, 0])), ...targets })
  log(s, 'חלוקת המנדטים נקבעה ישירות על ידי השחקן')
}

export function setThreshold(s: GameState, pct: number) {
  if (!Number.isFinite(pct) || pct < 0 || pct > 20) throw new GameError('אחוז החסימה חייב להיות בין 0 ל-20.')
  s.settings.threshold = round1(pct); log(s, `אחוז החסימה שונה ל-${round1(pct)}%`)
}

export function setElectionDate(s: GameState, iso: string | null) {
  if (iso !== null && !/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new GameError('תאריך לא תקין.')
  s.settings.electionDate = iso ?? undefined
  log(s, iso ? `נקבע מועד בחירות: ${iso}` : 'מועד הבחירות בוטל')
}
export const setElectionIn = (s: GameState, months: number) => { const iso = addMonths(s.currentDate, Math.round(months)); setElectionDate(s, iso); return iso }

/** Start elections now (opens a campaign). */
export function startElectionsNow(s: GameState, reason = 'בחירות שהכריז השחקן') { startCampaign(s, reason); s.settings.electionDate = undefined }

/** Cancel elections: drop the campaign and the scheduled date; the current Knesset and government continue. */
export function cancelElections(s: GameState) {
  s.settings.electionDate = undefined
  if (s.phase === 'campaign' || s.phase === 'election') {
    s.campaign = null; s.phase = s.government.primeMinisterId && s.government.coalitionPartyIds.length ? 'simulation' : 'formation'
    if (s.phase === 'simulation') { s.government.minorityAccepted = true; if (!s.government.formationDate) s.government.formationDate = s.currentDate }
  }
  log(s, 'הבחירות בוטלו')
}

/** Rewrite the clock. Positive = forward, negative = back. Does not run a simulation turn. */
export function shiftTime(s: GameState, months: number) {
  s.currentDate = addMonths(s.currentDate, Math.round(months)); log(s, `הזמן הוסט ב-${Math.round(months)} חודשים`)
}

/* ───────────────────────── Parties ───────────────────────── */

export function setPartyPopularity(s: GameState, partyId: string, pct: number) {
  const p = party(s, partyId); if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new GameError('התמיכה חייבת להיות בין 0 ל-100.')
  const others = s.parties.filter(x => x.id !== partyId && x.popularity > 0); const base = others.reduce((t, x) => t + x.popularity, 0) || 1
  for (const x of others) x.popularity = round1(x.popularity * (100 - pct) / base)
  p.popularity = round1(pct); normalizePopularity(s); log(s, `התמיכה ב${p.hebrewName} נקבעה ל-${round1(pct)}%`)
}

export function setPartyIdeology(s: GameState, partyId: string, ideology: string, spectrum?: number) {
  const p = party(s, partyId); if (ideology.trim()) p.ideology = ideology.trim()
  if (spectrum !== undefined) p.spectrum = clamp(Math.round(spectrum))
  log(s, `האידיאולוגיה של ${p.hebrewName} שונתה`)
}

/** Appoint the party leader. An outside politician is brought into the party (and the Knesset seat count is unchanged). */
export function setLeaderDirect(s: GameState, partyId: string, politicianId: string) {
  const p = party(s, partyId); const pl = pol(s, politicianId)
  const m = s.members.find(x => x.id === politicianId && x.status === 'active')
  if (m && m.currentPartyId !== partyId) moveMember(s, m.id, partyId, false)
  if (!m) pl.partyId = partyId
  p.leaderId = politicianId; pl.position = 'יו"ר המפלגה'
  log(s, `${pl.name} מונה/תה ליו"ר ${p.hebrewName}`)
}

/** Create a party with an optional named leader (creating the person if needed) and N seats taken proportionally from the rest. */
export function createPartyDirect(s: GameState, d: { name: string; color?: string; leaderName?: string; seats?: number; ideology?: string }) {
  const color = d.color ?? '#' + [...d.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16).padStart(6, '0').slice(0, 6)
  const np = createListParty(s, { name: d.name, color, ideology: d.ideology, memberIds: [], kind: 'list' })
  if (d.leaderName?.trim()) {
    const existing = s.politicians.find(x => x.name === d.leaderName!.trim())
    const l = existing ?? createPolitician(s, { name: d.leaderName, partyId: np.id, position: 'יו"ר המפלגה' })
    np.leaderId = l.id; l.partyId = np.id
  }
  if ((d.seats ?? 0) > 0) setPartySeats(s, np.id, d.seats!)
  log(s, `נוצרה מפלגה: ${np.hebrewName}`)
  return np
}

export function dissolvePartyDirect(s: GameState, partyId: string) {
  const p = party(s, partyId)
  // members become the independent faction of the biggest remaining party in the same political direction
  const to = [...s.parties].filter(x => x.id !== partyId && x.seats > 0).sort((a, b) => Math.abs(a.spectrum - p.spectrum) - Math.abs(b.spectrum - p.spectrum))[0]
  if (!to) throw new GameError('אין מפלגה אחרת שתקלוט את החברים.')
  for (const m of partyMembers(s, partyId)) moveMember(s, m.id, to.id, false)
  stripPartyPosts(s, partyId)
  s.government.coalitionPartyIds = s.government.coalitionPartyIds.filter(x => x !== partyId); s.government.externalSupportPartyIds = s.government.externalSupportPartyIds.filter(x => x !== partyId)
  p.seats = 0; p.popularity = 0; syncSeats(s); log(s, `${p.hebrewName} פורקה; החברים עברו אל ${to.hebrewName}`)
}

/* ───────────────────────── Government ───────────────────────── */

/**
 * Form ANY government at once. The PM is whoever the player names (even from outside the coalition parties / the Knesset);
 * the PM's party is added to the coalition. The result is accepted as established – minority or not.
 */
export function formGovernmentDirect(s: GameState, d: { primeMinisterId?: string | null; coalitionPartyIds: string[]; externalPartyIds?: string[]; keepMinisters?: boolean }) {
  const g = s.government
  const live = (ids: string[]) => ids.filter(id => s.parties.some(p => p.id === id && p.seats > 0))
  let co = live(d.coalitionPartyIds); const ext = live(d.externalPartyIds ?? []).filter(x => !co.includes(x))
  const cur = g.primeMinisterId ? s.politicians.find(x => x.id === g.primeMinisterId) : null
  const curFits = !!cur?.partyId && co.includes(cur.partyId)
  const pmId = d.primeMinisterId ?? (curFits ? g.primeMinisterId : null)
  const pm = pmId ? pol(s, pmId) : null
  if (pm?.partyId && s.parties.some(p => p.id === pm.partyId && p.seats > 0) && !co.includes(pm.partyId)) co = [pm.partyId, ...co]
  if (!co.length) throw new GameError('יש לציין לפחות מפלגה אחת בקואליציה.')
  const finalPm = pm ?? (() => { const lead = s.parties.filter(p => co.includes(p.id)).sort((a, b) => b.seats - a.seats)[0]; return lead?.leaderId ? pol(s, lead.leaderId) : null })()
  if (!finalPm) throw new GameError('לא נמצא ראש ממשלה – יש לציין מועמד.')
  for (const old of g.coalitionPartyIds) if (!co.includes(old)) stripPartyPosts(s, old)
  if (!d.keepMinisters) for (const m of g.ministries) { m.ministerId = null; m.deputyIds = [] }
  else for (const m of g.ministries) { if (m.ministerId) { const mp = s.politicians.find(x => x.id === m.ministerId)?.partyId; if (mp && !co.includes(mp)) m.ministerId = null } }
  g.coalitionPartyIds = co; g.externalSupportPartyIds = ext; g.minorityAccepted = true
  setPrimeMinister(s, finalPm.id); stripPosts(s, finalPm.id)
  const wasPhase = s.phase
  if (s.phase !== 'simulation') { s.phase = 'simulation'; s.campaign = null; s.currentTurn = Math.max(1, s.currentTurn) }
  g.formationDate = s.currentDate
  seedPartyMoods(s)
  const h = coalitionHealth(s); s.indicators.coalitionStability = Math.round(h.stability); s.indicators.coalitionTension = Math.round(h.tension)
  ensureIntl(s); refreshProfile(s); s.formationReport = buildFormationReport(s)
  const m = majorityInfo(s)
  log(s, `הוקמה ממשלה בהוראת השחקן: ${finalPm.name} · ${m.paper} מנדטים בקואליציה`)
  if (wasPhase !== 'simulation') s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'coalition', text: 'השחקן הקים ממשלה ועקף את תהליך ההרכבה' })
  // the world responds: coalition friction scales with how unusual the composition is
  const eff: Effect[] = [{ key: 'coalitionStability', delta: m.minority ? -8 : -2, reason: 'ממשלה שהוקמה בהוראה ישירה – שותפים נדרשים להסתגל' }, { key: 'publicTrust', delta: m.minority ? -2 : 0, reason: 'ממשלה ללא רוב מקררת את הציבור' }]
  react(s, 'הקמת ממשלה בהוראת השחקן', eff, { actors: co, strength: 0.7 })
  return `ממשלה הוקמה: ${finalPm.name}, ${co.length} מפלגות, ${m.paper} מנדטים.`
}

/** Replace every minister: ministers are re-assigned across the coalition proportionally to seats (round robin by quota). */
export function replaceAllMinisters(s: GameState, opts: { partyIds?: string[] } = {}) {
  const g = s.government; const co = (opts.partyIds ?? g.coalitionPartyIds).filter(id => s.parties.some(p => p.id === id && p.seats > 0))
  if (!co.length) throw new GameError('אין מפלגות קואליציה שמהן אפשר למנות.')
  const active = g.ministries.filter(m => m.active)
  for (const m of active) { m.ministerId = null; m.deputyIds = [] }
  const pm = g.primeMinisterId
  const queues = co.map(id => ({ id, seats: s.parties.find(p => p.id === id)!.seats, got: 0, pool: partyMembers(s, id).filter(m => m.id !== pm).sort((a, b) => b.politicalInfluence - a.politicalInfluence).map(m => m.id) }))
  const total = queues.reduce((t, q) => t + q.seats, 0) || 1
  let appointed = 0
  for (const m of active) {
    const q = queues.filter(x => x.pool.length).sort((a, b) => (a.got / a.seats) - (b.got / b.seats) || b.seats - a.seats)[0]; if (!q) break
    const who = q.pool.shift()!; q.got++
    appointMinister(s, m.id, who, { allowMultiple: true, allowOutsideCoalition: true }); appointed++
  }
  for (const m of s.members) if (m.status === 'active') m.rebel = false
  syncSeats(s); log(s, `כל השרים הוחלפו (${appointed} משרדים) בחלוקה יחסית של ${total} מנדטי קואליציה`)
  react(s, 'החלפת כל השרים בממשלה', [{ key: 'publicTrust', delta: -1, reason: 'ערבוב מלא של הקבינט יוצר אי-ודאות' }, { key: 'governmentPerformance', delta: -2, reason: 'שרים חדשים נדרשים להתאקלם' }], { actors: co })
  return `${appointed} שרים הוחלפו.`
}

export function appointPmDirect(s: GameState, politicianId: string) {
  const p = pol(s, politicianId); const g = s.government
  setPrimeMinister(s, politicianId); stripPosts(s, politicianId)
  if (p.partyId && s.parties.some(x => x.id === p.partyId && x.seats > 0) && !g.coalitionPartyIds.includes(p.partyId)) { g.coalitionPartyIds.push(p.partyId); g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== p.partyId) }
  g.minorityAccepted = true
  if (s.phase !== 'simulation') { s.phase = 'simulation'; s.campaign = null; g.formationDate = s.currentDate; ensureIntl(s) }
  refreshProfile(s); log(s, `${p.name} מונה/תה לראש הממשלה בהוראת השחקן`)
  react(s, `מינוי ראש ממשלה: ${p.name}`, [{ key: 'publicTrust', delta: -0.5, reason: 'החלפת ראש ממשלה בהוראה ישירה' }], { actors: p.partyId ? [p.partyId] : [] })
  return `${p.name} מונה/תה לראש הממשלה.`
}

export function appointMinisterDirect(s: GameState, ministryId: string, politicianId: string) {
  const m = s.government.ministries.find(x => x.id === ministryId); if (!m) throw new GameError('המשרד לא נמצא.')
  if (!m.active) m.active = true
  appointMinister(s, ministryId, politicianId, { allowMultiple: true, allowOutsideCoalition: true })
  log(s, `${pol(s, politicianId).name} מונה/תה לשר/ה ${m.name}`)
  return `${pol(s, politicianId).name}: ${m.name}.`
}
export { dismissMinister }

/** Bring a party in/out of the coalition at will (also moves the PM's party only if the PM allows). */
export function setPartyCoalitionDirect(s: GameState, partyId: string, role: 'coalition' | 'external' | 'opposition') {
  const p = party(s, partyId); const g = s.government
  g.coalitionPartyIds = g.coalitionPartyIds.filter(x => x !== partyId); g.externalSupportPartyIds = g.externalSupportPartyIds.filter(x => x !== partyId)
  if (role === 'coalition') g.coalitionPartyIds.push(partyId)
  else if (role === 'external') g.externalSupportPartyIds.push(partyId)
  else stripPartyPosts(s, partyId)
  p.status = role === 'opposition' ? 'dissatisfied' : 'supportive'
  g.minorityAccepted = true; log(s, `${p.hebrewName} → ${role === 'coalition' ? 'קואליציה' : role === 'external' ? 'תמיכה חיצונית' : 'אופוזיציה'}`)
  react(s, `שינוי מעמד: ${p.hebrewName}`, [{ key: 'coalitionStability', delta: role === 'opposition' ? -3 : 1, reason: 'שינוי בהרכב הקואליציה בהוראה ישירה' }], { actors: [partyId] })
}

/* ───────────────────────── Society, media, world ───────────────────────── */

/** Directly set the headline public-support indicator (and move every opinion group toward it). */
export function setPublicSupport(s: GameState, value: number) {
  const v = clamp(Math.round(value)); const d = v - s.indicators.publicSupport
  s.indicators.publicSupport = v
  for (const k of Object.keys(s.publicOpinion.groups)) s.publicOpinion.groups[k] = clamp(Math.round(s.publicOpinion.groups[k] + d))
  log(s, `התמיכה הציבורית בממשלה נקבעה ל-${v}`)
}

function pushEvent(s: GameState, e: Omit<GameEvent, 'id' | 'templateId' | 'date' | 'history' | 'fictional' | 'status'>) {
  const ev: GameEvent = { ...e, id: uid('ev'), templateId: 'omni', date: s.currentDate, history: [{ date: s.currentDate, text: 'נוצר בהוראת השחקן' }], fictional: true, status: 'ongoing' }
  s.events.push(ev); return ev
}
const FX = (key: Effect['key'], delta: number, reason: string): Effect => ({ key, delta, reason })

/** Create a political crisis (optionally between two named people). */
export function createCrisis(s: GameState, d: { title?: string; between?: [string, string]; category?: GameEvent['category'] }) {
  const [a, b] = (d.between ?? [null, null]) as [string | null, string | null]
  const title = d.title?.trim() || (a && b ? `משבר חריף בין ${a} ל${b}` : 'משבר פוליטי שנוצר בהוראת השחקן')
  const ev = pushEvent(s, { title, category: d.category ?? 'coalition', background: 'משבר שנוצר בהוראה ישירה של השחקן.', development: 'המתחים גוברים וכל הצדדים נערכים לעימות.', actors: s.government.coalitionPartyIds.slice(0, 3), interests: 'כל צד מבקש לצאת מהמשבר חזק יותר.', publicImplications: 'הציבור והתקשורת עוקבים בדריכות.', severity: 'high', availableDecisions: [], possibleOutcomes: ['הסלמה', 'פשרה', 'התפרקות'], persistent: true })
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: title, summary: 'משבר פוליטי (בדיוני) – ההתפתחויות יוצגו בדוחות הבאים.', category: 'politics', severity: 'high', partyIds: ev.actors, outlet: 'הערכת מצב (בדיוני)' })
  for (const p of s.parties.filter(x => s.government.coalitionPartyIds.includes(x.id))) { p.satisfaction = clamp(p.satisfaction - 6); p.loyalty = clamp(p.loyalty - 4) }
  react(s, title, [FX('coalitionStability', -6, 'משבר פוליטי בהוראת השחקן'), FX('publicTrust', -2, 'המשבר שחק את אמון הציבור')], { actors: ev.actors })
  log(s, title); return title
}

export function createScandal(s: GameState, d: { personId?: string | null; text?: string }) {
  const p = d.personId ? pol(s, d.personId) : null
  const title = d.text?.trim() || (p ? `פרשה תקשורתית סביב ${p.name}` : 'פרשה תקשורתית חדשה')
  const ev = pushEvent(s, { title, category: 'law', background: 'פרשה שפורסמה בתקשורת (בדיונית; נוצרה בהוראת השחקן).', development: 'כלי התקשורת מרחיבים את הסיקור והאופוזיציה דורשת הסברים.', actors: p?.partyId ? [p.partyId] : [], interests: 'הנוגעים בדבר מבקשים להכיל את הנזק.', publicImplications: 'פגיעה פוטנציאלית באמון הציבור.', severity: 'moderate', availableDecisions: [], possibleOutcomes: ['התפוגגות', 'החרפה', 'התפטרות'], persistent: true })
  if (p) { p.popularity = clamp(p.popularity - 10); p.loyalty = clamp(p.loyalty - 3); p.history.push({ date: s.currentDate, text: title }) }
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: title, summary: 'פרשה (בדיונית).', category: 'politics', severity: 'moderate', partyIds: ev.actors, outlet: 'חדשות (בדיוני)' })
  react(s, title, [FX('publicTrust', -3, 'פרשה מערערת אמון'), FX('governmentPerformance', -1.5, 'הפרשה מסיטה את הממשלה מעבודתה')], { actors: ev.actors })
  log(s, title); return title
}

export function createCampaignPush(s: GameState, d: { partyId: string; text?: string }) {
  const p = party(s, d.partyId)
  p.popularity = round1(p.popularity + 1.5); normalizePopularity(s)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `קמפיין תקשורתי רחב של ${p.hebrewName}`, summary: d.text?.trim() || 'קמפיין (בדיוני) שהוזן בהוראת השחקן.', category: 'politics', severity: 'moderate', partyIds: [p.id], outlet: 'חדשות (בדיוני)' })
  log(s, `קמפיין לטובת ${p.hebrewName}`)
}

export function internationalDevelopment(s: GameState, text: string, delta: number) {
  ensureIntl(s)
  const t = text.trim() || 'התפתחות בינלאומית שנוצרה בהוראת השחקן'
  for (const a of Object.values(s.intl)) a.relations = clamp(a.relations + delta)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: t, summary: 'התפתחות בינלאומית (בדיונית).', category: 'foreign', severity: 'moderate', partyIds: [], outlet: 'חדשות חוץ (בדיוני)' })
  react(s, t, [FX('intlRelations', delta / 4, 'התפתחות בינלאומית בהוראת השחקן')]); log(s, t)
}

export const countOutsideMembers = (s: GameState) => activeMembers(s).length
