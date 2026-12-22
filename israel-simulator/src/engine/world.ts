import { leakTick } from './realism4'
import { coupFactor } from './realism2'
import type { Effect, GameState, Politician, Storyline, StorylineKind } from '../types'
import { GameError } from '../types'
import { clamp, round1, uid } from '../utils/misc'
import { Rng } from './rng'
import { grievance, remember, traitsOf } from './memory'
import { leaveCoalition } from './politics'
import { partyMembers, setPartyLeader } from './members'
import { parliamentTick, canAct } from './parliament'
import { runAction } from './action'
import { dismissMinister } from './government'

/**
 * LIVING WORLD ENGINE. Every turn `worldTick` lets independent actors act on conditions that really exist in the
 * game state (satisfaction, memory, traits, economy) – no unrelated random events. Developments are persistent
 * storylines with stages, pressure, player interventions, resolutions and long-term consequences.
 * The player may start, steer or force-resolve anything (god mode); otherwise the world runs by itself.
 */

export const KIND_LABEL: Record<StorylineKind, string> = { coalition_ultimatum: 'אולטימטום קואליציוני', leadership_challenge: 'אתגר מנהיגות', opposition_campaign: 'קמפיין האופוזיציה', recession: 'האטה כלכלית', power_base: 'בניית בסיס כוח', minister_dissent: 'מרד שר', custom: 'אירוע מותאם' }
const STAGES: Record<StorylineKind, string[]> = {
  coalition_ultimatum: ['דרישות בדלתיים סגורות', 'איום פומבי בפרישה', 'משבר גלוי', 'הכרעה'],
  leadership_challenge: ['שמועות על מרד', 'גיוס תומכים', 'אתגר פומבי', 'הכרעה'],
  opposition_campaign: ['פתיחת מתקפה', 'הסלמה תקשורתית', 'מחאה ציבורית', 'הכרעה'],
  recession: ['סימני האטה', 'האטה מוכרת', 'פגיעה בשוק העבודה', 'הכרעה'],
  power_base: ['קשרים ותמיכה', 'מעגל נאמנים', 'התרחקות מההנהגה', 'הכרעה'],
  minister_dissent: ['שיחות פרטיות עם בעלי ברית', 'דרישת סמכויות נוספות', 'דליפה לעיתונאי', 'חשיפה פומבית ותגובת השותפות', 'הכרעה: פשרה, הסלמה או התפטרות'],
  custom: ['פתיחה', 'התפתחות', 'הכרעה'],
}
export const INTERVENTIONS: Record<StorylineKind, { id: string; label: string; hint: string }[]> = {
  coalition_ultimatum: [{ id: 'concede', label: 'היענות לדרישות', hint: 'מרגיע את המפלגה אך מרגיז אחרות' }, { id: 'mediate', label: 'תיווך', hint: 'מוריד מתח במעט' }, { id: 'confront', label: 'עימות', hint: 'מסלים את המשבר' }],
  leadership_challenge: [{ id: 'concede', label: 'מינוי למשרה בכירה', hint: 'מרצה את המאתגר' }, { id: 'mediate', label: 'תיווך פנימי', hint: 'מוריד מתח במעט' }, { id: 'confront', label: 'דיכוי המרד', hint: 'מסלים וחושף שבריריות' }],
  opposition_campaign: [{ id: 'mediate', label: 'מסע הסברה', hint: 'מקטין את ההשפעה במעט' }, { id: 'concede', label: 'שינוי מדיניות', hint: 'מקטין משמעותית, פוגע בשותפים' }, { id: 'confront', label: 'התקפת נגד', hint: 'מקטב ומסלים' }],
  recession: [{ id: 'concede', label: 'חבילת תמיכה', hint: 'מקטינה את ההאטה, מגדילה גירעון' }, { id: 'mediate', label: 'צעדים מתונים', hint: 'מקטינים מעט' }, { id: 'confront', label: 'התעלמות', hint: 'ההאטה מעמיקה' }],
  power_base: [{ id: 'concede', label: 'הענקת סמכויות', hint: 'מרצה, מחזק אותו עוד' }, { id: 'mediate', label: 'שיחה אישית', hint: 'מוריד מתח במעט' }, { id: 'confront', label: 'צמצום סמכויות', hint: 'מסלים את העימות' }],
  minister_dissent: [{ id: 'concede', label: 'פשרה והענקת סמכויות', hint: 'מרצה את השר' }, { id: 'mediate', label: 'שיחה אישית', hint: 'מוריד מתח במעט' }, { id: 'confront', label: 'איום בפיטורים', hint: 'מסלים, אולי עד התפטרות' }],
  custom: [{ id: 'concede', label: 'הרגעה', hint: 'מקטין לחץ משמעותית' }, { id: 'mediate', label: 'ניהול', hint: 'מקטין לחץ במעט' }, { id: 'confront', label: 'החרפה', hint: 'מגביר לחץ' }],
}
const nm = (s: GameState, id: string) => s.politicians.find(p => p.id === id)?.name ?? '—'
const log = (st: Storyline, s: GameState, text: string) => { st.log.push({ date: s.currentDate, text }); if (st.log.length > 30) st.log.shift() }
const active = (s: GameState, kind?: StorylineKind) => s.storylines.filter(x => x.status === 'active' && (!kind || x.kind === kind))
const busy = (s: GameState, kind: StorylineKind, key: string) => s.storylines.some(x => x.status === 'active' && x.kind === kind && (x.partyIds.includes(key) || x.involved.includes(key)))
const recently = (s: GameState, kind: StorylineKind, key: string) => s.storylines.some(x => x.kind === kind && (x.partyIds.includes(key) || x.involved.includes(key)) && Date.parse(s.currentDate) - Date.parse(x.startDate) < 120 * 864e5)

/** a party that had a leadership fight (won or lost) in the last 36 months is not challenged again */
export const recentlyLeadership = (s: GameState, partyId: string) => s.storylines.some(x => x.kind === 'leadership_challenge' && x.partyIds.includes(partyId) && Date.parse(s.currentDate) - Date.parse(x.startDate) < 1095 * 864e5)

/** Start a storyline (also used by the player in god mode). Returns it. */
export function startStoryline(s: GameState, kind: StorylineKind, d: { title: string; background: string; trigger: string; involved?: string[]; partyIds?: string[]; pressure?: number }): Storyline {
  const st: Storyline = { id: uid('sl'), kind, title: d.title, background: d.background, trigger: d.trigger, involved: d.involved ?? [], partyIds: d.partyIds ?? [], startDate: s.currentDate, stage: 0, stages: STAGES[kind], pressure: d.pressure ?? 25, status: 'active', log: [], interventions: [] }
  log(st, s, `נפתחה עלילה: ${d.trigger}`)
  s.storylines.push(st)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: d.title, summary: d.trigger, category: 'politics', severity: 'moderate', partyIds: st.partyIds, outlet: 'הערכת מצב (בדיוני)' })
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'event', text: `עלילה: ${d.title}` })
  return st
}

/** Player intervention. Changes pressure, relationships and memory – never silently reverses anything. */
export function intervene(s: GameState, id: string, option: string): string {
  const st = s.storylines.find(x => x.id === id); if (!st || st.status !== 'active') throw new GameError('העלילה אינה פעילה.')
  const pm = s.government.primeMinisterId; const who = st.involved[0]
  const opt = INTERVENTIONS[st.kind].find(o => o.id === option); if (!opt) throw new GameError('התערבות לא מוכרת.')
  const party = s.parties.find(p => p.id === st.partyIds[0])
  if (option === 'concede') {
    st.pressure = clamp(st.pressure - 30); remember(s, who, { kind: 'supported', otherId: pm ?? undefined, text: 'נענה לדרישותיו', weight: 0.7 })
    for (const p of s.parties.filter(x => s.government.coalitionPartyIds.includes(x.id) && x.id !== party?.id)) p.satisfaction = clamp(p.satisfaction - 2)
    if (party) party.satisfaction = clamp(party.satisfaction + 8)
    if (st.kind === 'recession') { s.economy.deficit = round1(s.economy.deficit + 0.5); s.economy.gdpGrowth = round1(s.economy.gdpGrowth + 0.4) }
    if (st.kind === 'opposition_campaign') s.indicators.publicSupport = clamp(s.indicators.publicSupport + 1)
  } else if (option === 'mediate') {
    st.pressure = clamp(st.pressure - 14); remember(s, who, { kind: 'supported', otherId: pm ?? undefined, text: 'תיווך להרגעת המצב', weight: 0.3 })
  } else {
    st.pressure = clamp(st.pressure + 16); remember(s, who, { kind: 'criticized', otherId: pm ?? undefined, text: 'הממשלה בחרה בעימות', weight: 0.7 })
    if (st.kind === 'recession') s.economy.gdpGrowth = round1(s.economy.gdpGrowth - 0.3)
    if (party) party.loyalty = clamp(party.loyalty - 6)
  }
  st.interventions.push(`${s.currentDate}: ${opt.label}`); log(st, s, `התערבות: ${opt.label}`)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'command', text: `התערבות בעלילה "${st.title}": ${opt.label}` })
  return `${opt.label} – לחץ העלילה ${Math.round(st.pressure)}.`
}

/** God mode: end a storyline with the outcome the player chooses (bad = escalation consequences apply). */
export function forceResolve(s: GameState, id: string, bad: boolean) {
  const st = s.storylines.find(x => x.id === id); if (!st || st.status !== 'active') throw new GameError('העלילה אינה פעילה.')
  resolve(s, st, bad, true)
}

function resolve(s: GameState, st: Storyline, bad: boolean, forced = false) {
  const cons: string[] = []; const who = st.involved[0]; const party = s.parties.find(p => p.id === st.partyIds[0])
  switch (st.kind) {
    case 'coalition_ultimatum':
      if (bad && party && s.government.coalitionPartyIds.includes(party.id)) { leaveCoalition(s, party.id, `${party.shortName} פרשה אחרי אולטימטום שלא נענה`); cons.push(`${party.hebrewName} עזבה את הקואליציה`) }
      else if (party) { party.satisfaction = clamp(party.satisfaction + 10); cons.push(`${party?.hebrewName ?? ''} הוסדרה ונשארה בקואליציה`) } break
    case 'leadership_challenge':
      if (bad && party && who && partyMembers(s, party.id).some(m => m.id === who)) {
        const old = party.leaderId; setPartyLeader(s, party.id, who); remember(s, old, { kind: 'betrayed', otherId: who, text: 'הודח מראשות המפלגה', weight: 1 })
        party.unity = clamp(party.unity - 12); cons.push(`${nm(s, who)} תפס/ה את ראשות ${party.hebrewName}`)
        if (party.id === s.politicians.find(p => p.id === s.government.primeMinisterId)?.partyId && party.leaderId) { s.government.primeMinisterId = party.leaderId; cons.push('ראש הממשלה הוחלף') }
      } else { remember(s, who, { kind: 'denied', text: 'אתגר המנהיגות נכשל', weight: 0.6 }); if (party) party.unity = clamp(party.unity + 4); cons.push('המנהיג הנוכחי שרד') } break
    case 'opposition_campaign':
      if (bad) { s.indicators.publicSupport = clamp(s.indicators.publicSupport - 4); s.indicators.publicTrust = clamp(s.indicators.publicTrust - 2); cons.push('אמון הציבור בממשלה נפגע') }
      else { s.indicators.publicSupport = clamp(s.indicators.publicSupport + 1); cons.push('הקמפיין דעך') } break
    case 'recession':
      if (bad) { s.economy.unemployment = round1(s.economy.unemployment + 1); s.economy.gdpGrowth = round1(s.economy.gdpGrowth - 0.8); cons.push('האבטלה עלתה והצמיחה נחלשה') }
      else { s.economy.gdpGrowth = round1(s.economy.gdpGrowth + 0.6); cons.push('המשק התאושש') } break
    case 'power_base':
      if (bad && who) { const p = s.politicians.find(x => x.id === who); if (p) { p.popularity = clamp(p.popularity + 8); p.loyalty = clamp(p.loyalty - 15) }
        const mk = s.members.find(m => m.id === who && m.status === 'active'); if (mk) mk.rebel = true; if (party) party.unity = clamp(party.unity - 8); cons.push(`${nm(s, who)} התחזק/ה והפך/ה למורד/ת`)
        if (party && party.unity < 48 && !recentlyLeadership(s, party.id) && !busy(s, 'leadership_challenge', party.id)) startStoryline(s, 'leadership_challenge', { title: `אתגר מנהיגות ב${party.hebrewName}`, background: `${nm(s, who)} בנה/תה בסיס כוח עצמאי.`, trigger: `${nm(s, who)} מאתגר/ת את ההנהגה אחרי שבנה/תה בסיס כוח`, involved: [who], partyIds: [party.id], pressure: 35 }) }
      else { const p = s.politicians.find(x => x.id === who); if (p) p.loyalty = clamp(p.loyalty + 8); cons.push('הבסיס שלו התפוגג') } break
    case 'minister_dissent': {
      const m = s.government.ministries.find(x => x.ministerId === who)
      if (bad && m) { dismissMinister(s, m.id); remember(s, who, { kind: 'dismissed', text: 'התפטר/ה אחרי סכסוך עם ראש הממשלה', weight: 1 }); if (party) { party.satisfaction = clamp(party.satisfaction - 8); party.unity = clamp(party.unity - 5) }; s.indicators.coalitionStability = clamp(s.indicators.coalitionStability - 5); cons.push(`${nm(s, who)} התפטר/ה מתפקיד שר ${m.name}`) }
      else { remember(s, who, { kind: 'supported', text: 'הושגה פשרה', weight: 0.5 }); cons.push('הושגה פשרה והשר נשאר') } break }
    case 'custom': {
      const fx = (bad ? st.customEffects?.bad : st.customEffects?.good) ?? []
      if (fx.length) { runAction(s, { label: `${st.title}: ${bad ? 'הסלמה' : 'הסדרה'}`, kind: 'event', stance: {}, effects: fx.map(e => ({ ...e })), strength: 0.5, overridden: true, actors: st.partyIds }); cons.push(...fx.map(e => `${e.key} ${e.delta > 0 ? '+' : ''}${e.delta}`)) }
      else cons.push(bad ? 'האירוע הסתיים בהסלמה' : 'האירוע הוסדר'); break }
  }
  st.status = 'resolved'; st.outcome = `${bad ? 'הסלמה' : 'הסדרה'}${forced ? ' (בהוראת השחקן)' : ''}`; st.consequences = cons; log(st, s, `${st.outcome}: ${cons.join(' · ')}`)
  s.timeline.push({ id: uid('tl'), date: s.currentDate, kind: 'event', text: `עלילה הסתיימה – ${st.title}: ${cons.join(' · ')}` })
  const next = st.linkedTo ? s.storylines.find(x => x.id === st.linkedTo && x.status === 'scheduled') : undefined
  if (next) activateNow(s, next.id, `המשך ישיר של "${st.title}"`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${st.title}: ${st.outcome}`, summary: cons.join(' · '), category: 'politics', severity: bad ? 'high' : 'low', partyIds: st.partyIds, outlet: 'הערכת מצב (בדיוני)' })
}

/** Everything that tends to push a storyline's pressure up each turn (grounded in state). */
function drift(s: GameState, st: Storyline): number {
  let d = 4 + st.stage * 2
  const party = s.parties.find(p => p.id === st.partyIds[0])
  if (st.kind === 'coalition_ultimatum' && party) d += (50 - party.satisfaction) * 0.15
  if ((st.kind === 'leadership_challenge' || st.kind === 'power_base') && party && party.unity >= 55) d -= 6 // a united party lets the challenge cool down
  if (st.kind === 'leadership_challenge' && party) d += (60 - party.unity) * 0.12
  if (st.kind === 'opposition_campaign') d += (50 - s.indicators.publicSupport) * 0.18
  if (st.kind === 'recession') d += s.economy.gdpGrowth < 0 ? 3 : -2
  if (st.kind === 'power_base') d += (traitsOf(s.politicians.find(p => p.id === st.involved[0]) ?? s.politicians[0]).ambition - 50) * 0.08
  // overlapping storylines feed each other
  d += Math.max(0, active(s).length - 1) * 1.2
  if (st.kind !== 'recession' && active(s, 'recession').length) d += 1.5
  return d
}

/** One simulation tick (called once per turn). Deterministic given the seed; creates only condition-based developments. */
export function worldTick(s: GameState, rng: Rng): string[] {
  const out: string[] = []
  if (s.phase !== 'simulation') return out
  s.storylines ??= []; s.bills ??= []; s.committees ??= []
  out.push(...parliamentTick(s, rng)); leakTick(s, rng)
  // 1) grievances: ambitious MKs of coalition parties without posts remember being excluded
  const posts = new Set([s.government.primeMinisterId, ...s.government.ministries.map(m => m.ministerId), ...s.government.extraPositions.map(e => e.holderId)])
  for (const id of s.government.coalitionPartyIds) {
    const members = partyMembers(s, id).slice(0, 8)
    for (const m of members) { const p = s.politicians.find(x => x.id === m.id); if (p && !posts.has(p.id) && traitsOf(p).ambition > 70 && p.id !== s.parties.find(x => x.id === id)?.leaderId && rng.chance(0.15)) remember(s, p.id, { kind: 'excluded', text: 'לא קיבל תפקיד בממשלה', weight: 0.5 }) }
  }
  // 2) scheduled events whose date has come
  for (const st of s.storylines.filter(x => x.status === 'scheduled' && x.startAt && x.startAt <= s.currentDate)) { activateNow(s, st.id, 'הגיע מועד הפעלה'); out.push(`נפתח: ${st.title}`) }
  // 3) advance active storylines (storylines under player control never move on their own)
  for (const st of active(s)) {
    if (st.mode === 'player') continue
    st.pressure = clamp(round1(st.pressure + drift(s, st) + rng.range(-1.5, 1.5)))
    const need = (st.stage + 1) * (100 / st.stages.length)
    if (st.pressure >= need && st.stage < st.stages.length - 1) { st.stage++; log(st, s, `שלב חדש: ${st.stages[st.stage]}`); out.push(`${st.title}: ${st.stages[st.stage]}`) }
    else if (st.stage === st.stages.length - 1) { let bad = st.pressure >= 60 || rng.chance(st.pressure / 150)
      if (st.kind === 'leadership_challenge') { // incumbent-favoured: the final vote is a real contest, not a foregone conclusion
        const pa = s.parties.find(p => p.id === st.partyIds[0]); const ld = s.politicians.find(x => x.id === pa?.leaderId); const ch = s.politicians.find(x => x.id === st.involved[0])
        bad = rng.chance(clamp(0.18 + Math.max(0, 50 - (pa?.unity ?? 50)) * 0.006 + ((ch?.popularity ?? 40) - (ld?.popularity ?? 50)) * 0.005, 0.10, 0.50)) }
      resolve(s, st, bad); out.push(`${st.title} הסתיימה: ${st.outcome}`) }
    else if (st.pressure < 8) { resolve(s, st, false); out.push(`${st.title} דעכה`) }
  }
  // 4) new developments from real conditions (max 3 active at once)
  if (active(s).length >= 3) return out
  const coalition = s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id) && p.seats > 0)
  const pmParty = s.politicians.find(p => p.id === s.government.primeMinisterId)?.partyId
  for (const p of coalition) {
    if (p.id === pmParty || busy(s, 'coalition_ultimatum', p.id) || recently(s, 'coalition_ultimatum', p.id)) continue
    const angry = p.satisfaction < 42 || p.status === 'demanding' || p.status === 'threatening'
    if (angry && rng.chance(0.35)) {
      const lead = p.leaderId ?? undefined
      if (lead && !allows(s, lead, 'storylines')) continue
      const reps = s.politicians.filter(x => x.partyId === p.id)
      if (reps.length && !reps.some(x => allows(s, x.id, 'storylines'))) continue // nobody in the party may act on their own
      startStoryline(s, 'coalition_ultimatum', { title: `אולטימטום של ${p.hebrewName}`, background: `שביעות הרצון של ${p.hebrewName} נמוכה (${Math.round(p.satisfaction)}).`, trigger: `${p.hebrewName} דורשת התחשבות בהסכמים ובתיקים`, involved: lead ? [lead] : [], partyIds: [p.id], pressure: 30 + (50 - p.satisfaction) * 0.5 })
      out.push(`${p.hebrewName} פתחה באולטימטום.`); if (active(s).length >= 3) return out
    }
  }
  for (const p of s.parties.filter(x => x.seats >= 3 && x.leaderId)) {
    if (busy(s, 'leadership_challenge', p.id) || recentlyLeadership(s, p.id)) continue
    const leader = s.politicians.find(x => x.id === p.leaderId); if (!leader) continue
    const challenger = partyMembers(s, p.id).map(m => s.politicians.find(x => x.id === m.id)!).filter(x => x && x.id !== p.leaderId && allows(s, x.id, 'storylines'))
      .map(x => ({ x, score: traitsOf(x).ambition + grievance(x) * 25 + (x.popularity - leader.popularity) * 0.4 })).sort((a, b) => b.score - a.score)[0]
    const mine = p.leaderId === s.career?.personId
    const weak = mine ? p.unity < 30 : p.unity < 42 && leader.popularity < 28
    const resist = (leader.loyalty >= 65 || p.seats <= 5 ? 0.35 : 1) * coupFactor(p)
    if (challenger && challenger.score > 85 && weak && rng.chance(0.04 * resist)) {
      startStoryline(s, 'leadership_challenge', { title: `אתגר מנהיגות ב${p.hebrewName}`, background: `${challenger.x.name} שאפתני/ת ולא מרוצה; אחדות המפלגה ${Math.round(p.unity)}.`, trigger: `${challenger.x.name} מאתגר/ת את ${leader.name}`, involved: [challenger.x.id], partyIds: [p.id], pressure: 30 })
      out.push(`אתגר מנהיגות ב${p.hebrewName}.`); if (active(s).length >= 3) return out
    }
  }
  if (!busy(s, 'opposition_campaign', 'x') && !active(s, 'opposition_campaign').length && (s.indicators.governmentPerformance < 50 || s.indicators.publicSupport < 45) && rng.chance(0.3)) {
    const opp = s.parties.filter(p => p.seats > 0 && !s.government.coalitionPartyIds.includes(p.id) && !s.government.externalSupportPartyIds.includes(p.id)).sort((a, b) => b.seats - a.seats)[0]
    if (opp) { startStoryline(s, 'opposition_campaign', { title: `${opp.hebrewName} פותחת בקמפיין נגד הממשלה`, background: `ביצועי הממשלה ${Math.round(s.indicators.governmentPerformance)}, תמיכה ציבורית ${Math.round(s.indicators.publicSupport)}.`, trigger: `${opp.hebrewName} מנצלת את חולשת הממשלה`, involved: opp.leaderId ? [opp.leaderId] : [], partyIds: [opp.id], pressure: 25 }); out.push(`${opp.hebrewName} פתחה בקמפיין.`); if (active(s).length >= 3) return out }
  }
  if (!active(s, 'recession').length && !recentlyAny(s, 'recession') && s.economy.gdpGrowth < 0.5 && rng.chance(0.4)) {
    startStoryline(s, 'recession', { title: 'האטה כלכלית', background: `צמיחה ${s.economy.gdpGrowth}%, אבטלה ${s.economy.unemployment}%.`, trigger: 'האטה כלכלית מתפתחת', pressure: 25 }); out.push('נפתחה עלילת האטה כלכלית.'); if (active(s).length >= 3) return out
  }
  for (const m of s.government.ministries.filter(x => x.active && x.ministerId && x.ministerId !== s.government.primeMinisterId)) {
    const p = s.politicians.find(x => x.id === m.ministerId); if (!p || !allows(s, p.id, 'storylines')) continue
    const t = traitsOf(p)
    // a minister who feels wronged and is not loyal picks a fight with the PM instead of quietly building power
    if (!busy(s, 'minister_dissent', p.id) && !recently(s, 'minister_dissent', p.id) && p.loyalty < 55 && t.ambition > 55 && grievance(p) + (p.loyalty < 40 ? 0.6 : 0) > 0.4 && rng.chance(0.3)) {
      startStoryline(s, 'minister_dissent', { title: `${p.name} בסכסוך עם ראש הממשלה`, background: `שר ${m.name}; נאמנות ${Math.round(p.loyalty)}, שאפתנות ${t.ambition}.`, trigger: `${p.name} לא מרוצה ממעמדו/ה ומשוחח/ת עם בעלי ברית`, involved: [p.id], partyIds: p.partyId ? [p.partyId] : [], pressure: 25 }); out.push(`${p.name} בסכסוך עם ראש הממשלה.`); if (active(s).length >= 3) return out; continue
    }
    if (busy(s, 'power_base', p.id) || recently(s, 'power_base', p.id)) continue
    if (t.ambition > 72 && p.popularity > 52 && rng.chance(0.15)) { startStoryline(s, 'power_base', { title: `${p.name} בונה בסיס כוח עצמאי`, background: `שר ${m.name} עם שאפתנות ${t.ambition} ופופולריות ${Math.round(p.popularity)}.`, trigger: `${p.name} מגבש/ת מעגל תומכים`, involved: [p.id], partyIds: p.partyId ? [p.partyId] : [], pressure: 25 }); out.push(`${p.name} בונה בסיס כוח.`); break }
  }
  return out
}
/** character autonomy: 'player'/'off' or an explicit restriction stops independent initiatives */
function allows(s: GameState, personId: string, what: 'bills' | 'storylines'): boolean {
  const p = s.politicians.find(x => x.id === personId); return !p || (canAct(p) && !(p.blocked ?? []).includes(what))
}
export const allowsBills = (s: GameState, personId: string) => allows(s, personId, 'bills')
const recentlyAny = (s: GameState, kind: StorylineKind) => s.storylines.some(x => x.kind === kind && Date.parse(s.currentDate) - Date.parse(x.startDate) < 180 * 864e5)

/* ───────── Event Control Center API (god mode) ───────── */
export function activateNow(s: GameState, id: string, why = 'הופעל בהוראת השחקן') {
  const st = s.storylines.find(x => x.id === id); if (!st || (st.status !== 'scheduled' && st.status !== 'cancelled')) throw new GameError('אי אפשר להפעיל עלילה זו.')
  st.status = 'active'; st.startDate = s.currentDate; st.startAt = undefined; log(st, s, why)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: st.title, summary: st.trigger, category: 'politics', severity: 'moderate', partyIds: st.partyIds, outlet: 'הערכת מצב (בדיוני)' })
}
export interface CustomEventSpec { title: string; background?: string; trigger?: string; severity?: Storyline['severity']; involved?: string[]; partyIds?: string[]; stages?: string[]; mode?: 'auto' | 'player'; delayMonths?: number; linkedTo?: string; good?: Effect[]; bad?: Effect[] }
export function createCustomEvent(s: GameState, d: CustomEventSpec): Storyline {
  if (!d.title.trim()) throw new GameError('יש להזין כותרת לאירוע.')
  const st = startStoryline(s, 'custom', { title: d.title.trim(), background: d.background ?? 'אירוע שנוצר על ידי השחקן.', trigger: d.trigger ?? 'נוצר בהוראת השחקן', involved: d.involved, partyIds: d.partyIds })
  st.stages = d.stages && d.stages.length >= 2 ? d.stages.slice(0, 6) : STAGES.custom; st.severity = d.severity ?? 'moderate'; st.mode = d.mode ?? 'auto'; st.linkedTo = d.linkedTo
  st.customEffects = { good: d.good ?? [], bad: d.bad ?? [] }
  if (d.delayMonths && d.delayMonths > 0) { const dt = new Date(s.currentDate + 'T00:00:00Z'); dt.setUTCMonth(dt.getUTCMonth() + d.delayMonths); st.status = 'scheduled'; st.startAt = dt.toISOString().slice(0, 10); st.log.push({ date: s.currentDate, text: `מתוזמן ל-${st.startAt}` }); s.news.shift(); s.timeline.pop() }
  return st
}
export function editStoryline(s: GameState, id: string, patch: Partial<Pick<Storyline, 'title' | 'background' | 'severity' | 'mode' | 'pressure' | 'involved' | 'partyIds' | 'linkedTo'>> & { stage?: number }) {
  const st = s.storylines.find(x => x.id === id); if (!st) throw new GameError('העלילה לא נמצאה.')
  if (patch.title !== undefined && !patch.title.trim()) throw new GameError('כותרת ריקה.')
  Object.assign(st, { ...patch, stage: undefined }); if (patch.stage !== undefined) st.stage = Math.max(0, Math.min(st.stages.length - 1, patch.stage))
  if (patch.pressure !== undefined) st.pressure = clamp(patch.pressure)
  log(st, s, 'נערכה בהוראת השחקן')
}
export function delayStoryline(s: GameState, id: string, months: number) {
  const st = s.storylines.find(x => x.id === id); if (!st || st.status === 'resolved') throw new GameError('אי אפשר לדחות עלילה שהסתיימה.')
  const dt = new Date((st.startAt ?? s.currentDate) + 'T00:00:00Z'); dt.setUTCMonth(dt.getUTCMonth() + Math.max(1, Math.round(months)))
  st.status = 'scheduled'; st.startAt = dt.toISOString().slice(0, 10); log(st, s, `נדחתה ל-${st.startAt}`)
}
export function cancelStoryline(s: GameState, id: string) { const st = s.storylines.find(x => x.id === id); if (!st || st.status === 'resolved') throw new GameError('אי אפשר לבטל.'); st.status = 'cancelled'; log(st, s, 'בוטלה בהוראת השחקן') }
export function deleteStoryline(s: GameState, id: string) { s.storylines = s.storylines.filter(x => x.id !== id).map(x => (x.linkedTo === id ? { ...x, linkedTo: undefined } : x)) }

/** Character control: autonomy mode, restrictions, objective, attribute overrides, and forced actions. */
export function setCharacter(s: GameState, personId: string, patch: { autonomy?: 'auto' | 'directed' | 'player'; blocked?: ('bills' | 'storylines')[]; priority?: Politician['priority'] | null; objective?: string; loyalty?: number; traits?: Record<string, number> }) {
  const p = s.politicians.find(x => x.id === personId); if (!p) throw new GameError('הדמות לא נמצאה.')
  if (patch.autonomy) p.autonomy = patch.autonomy
  if (patch.blocked) p.blocked = patch.blocked
  if (patch.priority !== undefined) p.priority = patch.priority ?? undefined
  if (patch.objective !== undefined) { p.objective = patch.objective; if (patch.objective.trim()) p.ambitions = patch.objective.trim() }
  if (patch.loyalty !== undefined) p.loyalty = clamp(Math.round(patch.loyalty))
  if (patch.traits) p.traitOverrides = { ...(p.traitOverrides ?? {}), ...patch.traits }
  p.history.push({ date: s.currentDate, text: 'הגדרות אוטונומיה עודכנו על ידי השחקן' })
}
/** Cancel every active storyline this character is involved in. */
export function cancelCharacterActions(s: GameState, personId: string): number {
  const mine = s.storylines.filter(x => x.status !== 'resolved' && x.status !== 'cancelled' && x.involved.includes(personId)); for (const st of mine) { st.status = 'cancelled'; log(st, s, 'בוטלה בהוראת השחקן') } return mine.length
}
/** Force a specific independent action now (works in every autonomy mode). */
export function forceCharacterAction(s: GameState, personId: string, action: 'dissent' | 'challenge' | 'powerbase') {
  const p = s.politicians.find(x => x.id === personId); if (!p) throw new GameError('הדמות לא נמצאה.')
  const party = s.parties.find(x => x.id === p.partyId)
  if (action === 'challenge') { if (!party) throw new GameError('לדמות אין מפלגה.'); return startStoryline(s, 'leadership_challenge', { title: `${p.name} מאתגר/ת את הנהגת ${party.hebrewName}`, background: 'אתגר בהוראת השחקן.', trigger: `${p.name} מכריז/ה על אתגר`, involved: [p.id], partyIds: [party.id], pressure: 35 }) }
  if (action === 'powerbase') return startStoryline(s, 'power_base', { title: `${p.name} בונה בסיס כוח`, background: 'בהוראת השחקן.', trigger: `${p.name} מגבש/ת תומכים`, involved: [p.id], partyIds: party ? [party.id] : [], pressure: 30 })
  return startStoryline(s, 'minister_dissent', { title: `${p.name} בסכסוך עם ראש הממשלה`, background: 'בהוראת השחקן.', trigger: `${p.name} פותח/ת בעימות`, involved: [p.id], partyIds: party ? [party.id] : [], pressure: 35 })
}
