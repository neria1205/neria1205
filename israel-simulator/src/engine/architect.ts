import { recordPublicMoment, removePublicMoment } from './publicRecord'
import type { PublicRecordCategory } from '../types'
import { z } from 'zod'
import type { Effect, GameState } from '../types'
import { GameError } from '../types'
import { clamp, round1 } from '../utils/misc'
import { logEvent } from './log'
import * as omni from './omni'
import { cabOf, domainById, domainOfMin } from './cabinet24'
import { createPolitician, dismissMinister, createMinistry, renameMinistry, mergeMinistries, abolishMinistry } from './government'
import { fictionalizeCharacter, generateMk } from './roster'
import { mergeParties, splitParty, moveMember, partyMembers, syncSeats, baseMember, setPartyLeader } from './members'
import { createCustomEvent, setCharacter } from './world'
import { proposeBill, ensureCommittees } from './parliament'
import { Rng } from './rng'
import { ensureNation, FOREIGN_ACTORS } from './nation'
import { isSafe } from './safety'
import { forceNemesis } from './nemesis'
import { triggerSwan } from './blackswan'
import { normalizePopularity } from './campaign'
import { uid } from '../utils/misc'

/** ARCHITECT MODE (docs/spec/02-architect.md). All operations are Zod-validated and tagged `architect` in the log.
 *  A = direct control (applied immediately, logged as an override). B = injection WITHOUT control: the world decides the outcome.
 *  The consequence setting is `settings.simulateOverrides` (true = CONSEQUENTIAL, false = FREE). */
const id = z.string().min(1).max(80)
const name = z.string().trim().min(2).max(60)
const num = z.number().finite()

export const OpSchema = z.discriminatedUnion('op', [
  // A. direct control – seats, rules, state
  z.object({ op: z.literal('setSeats'), targets: z.record(z.string(), z.number().int().min(0).max(120)) }),
  z.object({ op: z.literal('setPartySeats'), partyId: id, n: z.number().int().min(0).max(120) }),
  z.object({ op: z.literal('setRule'), key: z.enum(['threshold', 'termYears', 'campaignWeeks', 'budgetDeadlineMonths', 'norwegianLaw']), value: z.union([num, z.boolean()]) }),
  z.object({ op: z.literal('addBasicLaw'), text: name }),
  z.object({ op: z.literal('setElectionDate'), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() }),
  z.object({ op: z.literal('setPopularity'), partyId: id, pct: num.min(0).max(100) }),
  z.object({ op: z.literal('setIndicator'), key: z.enum(['coalitionStability', 'publicSupport', 'economyCondition', 'securityCondition', 'governmentPerformance', 'publicTrust', 'intlRelations', 'socialCohesion']), value: num.min(0).max(100) }),
  z.object({ op: z.literal('setEconomy'), key: z.enum(['gdpGrowth', 'inflation', 'unemployment', 'deficit', 'debt', 'defenseSpend', 'costOfLiving']), value: num.min(-50).max(500) }),
  // parties
  z.object({ op: z.literal('createParty'), name, color: z.string().optional(), leaderName: z.string().optional(), seats: z.number().int().min(0).max(120).optional(), ideology: z.string().optional() }),
  z.object({ op: z.literal('deleteParty'), partyId: id }),
  z.object({ op: z.literal('mergeParties'), keepId: id, absorbId: id, name: z.string().optional() }),
  z.object({ op: z.literal('splitParty'), partyId: id, memberIds: z.array(id).min(1), name }),
  z.object({ op: z.literal('setLeader'), partyId: id, personId: id }),
  z.object({ op: z.literal('setIdeology'), partyId: id, ideology: z.string().min(1).max(60), spectrum: num.min(0).max(100).optional() }),
  // government
  z.object({ op: z.literal('appointPm'), personId: id }),
  z.object({ op: z.literal('formGovernment'), pmId: id.optional(), coalitionPartyIds: z.array(id).min(1), externalPartyIds: z.array(id).optional() }),
  z.object({ op: z.literal('appointMinister'), ministryId: id, personId: id }),
  z.object({ op: z.literal('dismissMinister'), ministryId: id }),
  z.object({ op: z.literal('createMinistry'), name }),
  z.object({ op: z.literal('renameMinistry'), ministryId: id, name }),
  z.object({ op: z.literal('mergeMinistries'), fromId: id, intoId: id, name: z.string().optional() }),
  z.object({ op: z.literal('abolishMinistry'), ministryId: id }),
  z.object({ op: z.literal('assignDomain'), ministryId: id, domain: z.string().max(20) }),
  z.object({ op: z.literal('setDomainScore'), domain: z.string().max(20), value: num.min(0).max(100) }),
  z.object({ op: z.literal('setCabinetSize'), mode: z.enum(['full', 'merged']) }),
  // characters
  z.object({ op: z.literal('createCharacter'), name, partyId: id.nullable(), ambitions: z.string().optional() }),
  z.object({ op: z.literal('editCharacter'), personId: id, patch: z.object({ name: name.optional(), ambitions: z.string().max(100).optional(), loyalty: num.min(0).max(100).optional(), popularity: num.min(0).max(100).optional(), influence: num.min(0).max(100).optional(), leadership: num.min(0).max(100).optional() }) }),
  z.object({ op: z.literal('moveCharacter'), personId: id, partyId: id }),
  z.object({ op: z.literal('removeCharacter'), personId: id }),
  z.object({ op: z.literal('setRelationship'), a: id, b: id, value: num.min(-100).max(100) }),
  z.object({ op: z.literal('setAutonomy'), personId: id, autonomy: z.enum(['auto', 'directed', 'player']), objective: z.string().max(100).optional(), blocked: z.array(z.enum(['bills', 'storylines'])).optional() }),
  z.object({ op: z.literal('setConsequence'), mode: z.enum(['FREE', 'CONSEQUENTIAL']) }),
  // 62-B: security, foreign relations and news from inside a career
  z.object({ op: z.literal('setSecurity'), key: z.enum(['threat', 'readiness', 'confidence', 'cabinetUnity']), value: num.min(0).max(100) }),
  z.object({ op: z.literal('setForeign'), actorId: id, key: z.enum(['relation', 'trade', 'coop', 'trust', 'pressure']), value: num.min(-100).max(100) }),
  z.object({ op: z.literal('injectNews'), headline: z.string().min(6).max(110), category: z.enum(['politics', 'security', 'economy', 'society', 'foreign']), severity: z.enum(['low', 'moderate', 'high', 'critical']) }),
  // B. injection without control
  z.object({ op: z.literal('injectBill'), topic: z.enum(['economy', 'security', 'religion', 'judiciary', 'society']), title: z.string().max(100).optional(), sponsorId: id.nullable().optional(), stage: z.enum(['proposed', 'committee', 'final']) }),
  z.object({ op: z.literal('injectEvent'), kind: z.enum(['war', 'economic_crisis', 'scandal', 'disaster', 'protest', 'diplomatic']), intensity: z.number().int().min(1).max(3), durationMonths: z.number().int().min(1).max(36), involved: z.array(id).max(6).optional(), partyIds: z.array(id).max(8).optional(), title: z.string().max(100).optional() }),
  z.object({ op: z.literal('chaos'), kind: z.enum(['crisis', 'polls', 'leader', 'nemesis', 'swan']) }),
  z.object({ op: z.literal('injectCharacter'), name, partyId: id, drive: z.enum(['leader', 'minister', 'rebel', 'none']) }),
  z.object({ op: z.literal('fictionalize'), personId: id, name: name.optional() }),
  z.object({ op: z.literal('generateCharacter'), partyId: id }),
  z.object({ op: z.literal('injectStoryline'), chain: z.array(z.enum(['war', 'economic_crisis', 'scandal', 'disaster', 'protest', 'diplomatic'])).min(2).max(4), intensity: z.number().int().min(1).max(3), spacingMonths: z.number().int().min(1).max(12) }),
])
export type ArchitectOp = z.infer<typeof OpSchema>

const fx = (key: Effect['key'], delta: number, reason: string): Effect => ({ key, delta, reason })
/** Preset (title, labels, good/bad effects) per injected event kind. The player picks type/intensity/duration/entities – never the outcome. */
const EVENT_PRESETS: Record<string, { title: string; stages: string[]; bad: Effect[]; good: Effect[] }> = {
  war: { title: 'הסלמה ביטחונית', stages: ['התראות', 'הסלמה', 'פעולה צבאית', 'הכרעה'], bad: [fx('securityCondition', -8, 'הסלמה'), fx('publicTrust', -3, 'כשל נתפס'), fx('coalitionStability', -4, 'מתיחות קואליציונית')], good: [fx('securityCondition', 4, 'הרתעה'), fx('publicSupport', 2, 'אחדות לאומית')] },
  economic_crisis: { title: 'משבר כלכלי', stages: ['סימנים ראשונים', 'האטה', 'משבר אשראי', 'התאוששות או קריסה'], bad: [fx('economyCondition', -9, 'משבר'), fx('unemployment', 2, 'פיטורים'), fx('publicSupport', -4, 'כעס ציבורי')], good: [fx('economyCondition', 3, 'התייצבות'), fx('investment', 1, 'חזרת ביטחון')] },
  scandal: { title: 'פרשה פוליטית כללית', stages: ['פרסום', 'סערה תקשורתית', 'דרישות להתפטרות', 'הכרעה'], bad: [fx('publicTrust', -6, 'פרשה'), fx('governmentPerformance', -3, 'הסחת דעת')], good: [fx('publicTrust', 1, 'הפרשה נסגרה')] },
  disaster: { title: 'אסון טבע', stages: ['התרעה', 'פגיעה', 'טיפול בנזק', 'שיקום'], bad: [fx('infrastructure', -6, 'נזק'), fx('governmentPerformance', -3, 'ביקורת על ההיערכות'), fx('deficit', 0.8, 'עלות שיקום')], good: [fx('socialCohesion', 3, 'סולידריות'), fx('publicTrust', 1, 'טיפול יעיל')] },
  protest: { title: 'גל מחאה', stages: ['התעוררות', 'הפגנות המוניות', 'שביתות', 'הכרעה'], bad: [fx('publicSupport', -5, 'מחאה'), fx('socialCohesion', -4, 'קיטוב'), fx('coalitionStability', -3, 'לחץ')], good: [fx('socialCohesion', 2, 'פשרה'), fx('publicTrust', 1, 'הקשבה')] },
  diplomatic: { title: 'פריצת דרך דיפלומטית', stages: ['מגעים', 'מו"מ', 'הסכם עקרוני', 'חתימה או כישלון'], bad: [fx('intlRelations', -3, 'כשל מו"מ'), fx('coalitionStability', -2, 'התנגדות פנימית')], good: [fx('intlRelations', 7, 'הסכם'), fx('publicSupport', 2, 'הישג מדיני'), fx('economyCondition', 1.5, 'נורמליזציה')] },
}
const SEV = ['minor', 'moderate', 'critical'] as const

const ensureActive = (s: GameState) => { if (!s.architect?.active) throw new GameError('מצב ארכיטקט אינו פעיל. היכנסו אליו תחילה.', 'NOT_ARCHITECT') }
const label = (o: ArchitectOp): string => `ארכיטקט: ${o.op}`

export function enterArchitect(s: GameState) {
  if (s.architect?.active) return
  if (s.career61?.weekly) throw new GameError('באתגר השבוע אי אפשר להשתמש במצב במאי: כולם משחקים את אותו עולם.', 'WEEKLY_NO_ARCHITECT')
  s.architect = { active: true, enteredAt: s.currentDate, wasPaused: s.settings.paused, ops: 0, overrides: 0 }
  s.settings.paused = true
  logEvent(s, 'architect', 'enter', 'כניסה למצב ארכיטקט – הסימולציה מושהית')
}
export function exitArchitect(s: GameState, resume: boolean) {
  if (!s.architect?.active) return
  const a = s.architect; s.architect = { ...a, active: false }
  s.settings.paused = resume ? false : true
  logEvent(s, 'architect', 'exit', `יציאה ממצב ארכיטקט (${a.ops} פעולות, ${a.overrides} עקיפות) – ${resume ? 'הסימולציה חודשה' : 'הסימולציה נשארה מושהית'}`)
}

/** Direct ops that rewrite the world are "overrides"; when CONSEQUENTIAL and no omni function already simulated a reaction, the world reacts. */
const DIRECT_WITH_REACTION = new Set(['setSecurity', 'setForeign', 'setIndicator', 'setEconomy', 'setPopularity', 'setRule', 'removeCharacter', 'moveCharacter', 'dismissMinister', 'deleteParty'])

export function architectOp(s: GameState, input: unknown) {
  ensureActive(s)
  const parsed = OpSchema.safeParse(input); if (!parsed.success) throw new GameError('פעולת ארכיטקט לא תקינה: ' + (parsed.error.issues[0]?.message ?? ''), 'BAD_ARCHITECT_OP')
  const o = parsed.data; const rng = new Rng(s)
  const injected = o.op.startsWith('inject') || (o.op === 'chaos' && ['crisis', 'nemesis', 'swan'].includes(o.kind)); let note = ''
  switch (o.op) {
    case 'setSeats': omni.setSeatDistribution(s, o.targets); break
    case 'setPartySeats': omni.setPartySeats(s, o.partyId, o.n); break
    case 'setRule': {
      s.settings.rules ??= {}
      if (o.key === 'threshold') { omni.setThreshold(s, Number(o.value)) }
      else if (o.key === 'norwegianLaw') s.settings.rules.norwegianLaw = !!o.value
      else s.settings.rules[o.key] = clamp(Math.round(Number(o.value)), 1, 12 * 8)
      note = `${o.key} = ${o.value}`; break
    }
    case 'addBasicLaw': (s.settings.rules ??= {}).basicLaws = [...(s.settings.rules.basicLaws ?? []), o.text]; note = o.text; break
    case 'setElectionDate': omni.setElectionDate(s, o.date); break
    case 'setPopularity': omni.setPartyPopularity(s, o.partyId, o.pct); break
    case 'setIndicator': s.indicators[o.key] = round1(o.value); note = `${o.key} = ${o.value}`; break
    case 'setSecurity': { const n = ensureNation(s); (n.security as unknown as Record<string, number>)[o.key] = round1(o.value); note = `${o.key} = ${o.value}`; break }
    case 'setForeign': {
      if (!FOREIGN_ACTORS.some(a => a.id === o.actorId)) throw new GameError('גורם חוץ לא מוכר.')
      const n = ensureNation(s); const f = n.foreign[o.actorId]; if (!f) throw new GameError('גורם חוץ לא מוכר.'); f[o.key] = round1(o.value); note = `${o.actorId}.${o.key} = ${o.value}`; break
    }
    case 'injectNews': {
      if (!isSafe(o.headline, s)) throw new GameError('הכותרת נחסמה: היא אינה עומדת בכללי הבטיחות על אנשים אמיתיים.', 'unsafe')
      s.news.unshift({ id: uid('news'), date: s.currentDate, headline: o.headline.trim(), summary: 'כותרת שהוזרקה במצב במאי (בדיוני)', category: o.category, severity: o.severity, partyIds: [], outlet: 'במאי (בדיוני)' })
      if (s.news.length > 1000) s.news.length = 1000
      note = o.headline; break
    }
    case 'setEconomy': (s.economy as unknown as Record<string, number>)[o.key] = round1(o.value); note = `${o.key} = ${o.value}`; break
    case 'createParty': omni.createPartyDirect(s, o); break
    case 'deleteParty': { const to = s.parties.filter(p => p.id !== o.partyId && p.seats > 0).sort((a, b) => b.seats - a.seats)[0]; if (!to) throw new GameError('אי אפשר למחוק את המפלגה האחרונה.'); omni.dissolvePartyDirect(s, o.partyId); break }
    case 'mergeParties': mergeParties(s, o.keepId, o.absorbId, { name: o.name }); break
    case 'splitParty': { const origin = s.parties.find(p => p.id === o.partyId); if (!origin) throw new GameError('המפלגה לא קיימת.'); splitParty(s, { partyId: o.partyId, memberIds: o.memberIds, name: o.name, color: '#64748b', type: 'faction', coalition: 'same' }); break }
    case 'setLeader': omni.setLeaderDirect(s, o.partyId, o.personId); break
    case 'setIdeology': omni.setPartyIdeology(s, o.partyId, o.ideology, o.spectrum); break
    case 'appointPm': omni.appointPmDirect(s, o.personId); break
    case 'formGovernment': omni.formGovernmentDirect(s, { primeMinisterId: o.pmId ?? null, coalitionPartyIds: o.coalitionPartyIds, externalPartyIds: o.externalPartyIds }); break
    case 'appointMinister': omni.appointMinisterDirect(s, o.ministryId, o.personId); break
    case 'dismissMinister': dismissMinister(s, o.ministryId); break
    case 'createMinistry': createMinistry(s, o.name); break
    case 'renameMinistry': { const m = s.government.ministries.find(x => x.id === o.ministryId); const d = m && domainOfMin(s, m); renameMinistry(s, o.ministryId, o.name); if (d) cabOf(s).map = { ...cabOf(s).map, [o.ministryId]: d.id }; break }
    case 'assignDomain': { const mm = s.government.ministries.find(x => x.id === o.ministryId); if (!mm) throw new GameError('המשרד לא נמצא.'); const c = cabOf(s); const map = { ...c.map }; if (!o.domain) delete map[o.ministryId]; else { if (!domainById(o.domain)) throw new GameError('תחום לא מוכר.'); map[o.ministryId] = o.domain; mm.domainId = o.domain } if (!o.domain) mm.domainId = undefined; c.map = map; break }
    case 'setDomainScore': { if (!domainById(o.domain)) throw new GameError('תחום לא מוכר.'); cabOf(s).scores[o.domain] = o.value; break }
    case 'setCabinetSize': cabOf(s).size = o.mode; break
    case 'mergeMinistries': mergeMinistries(s, o.fromId, o.intoId, o.name); break
    case 'abolishMinistry': abolishMinistry(s, o.ministryId); break
    case 'createCharacter': { const p = createPolitician(s, { name: o.name, partyId: o.partyId }); if (o.ambitions) p.ambitions = o.ambitions; break }
    case 'editCharacter': { const p = s.politicians.find(x => x.id === o.personId); if (!p) throw new GameError('הדמות לא נמצאה.'); Object.assign(p, o.patch); const m = s.members.find(x => x.id === p.id); if (m && o.patch.name) m.fullName = o.patch.name; if (m && o.patch.influence !== undefined) m.politicalInfluence = o.patch.influence; p.history.push({ date: s.currentDate, text: 'נערך במצב ארכיטקט' }); break }
    case 'moveCharacter': { const m = s.members.find(x => x.id === o.personId && x.status === 'active'); if (m) moveMember(s, m.id, o.partyId, false); else { const p = s.politicians.find(x => x.id === o.personId); if (!p) throw new GameError('הדמות לא נמצאה.'); p.partyId = o.partyId }; break }
    case 'removeCharacter': {
      const m = s.members.find(x => x.id === o.personId && x.status === 'active')
      if (m) { m.status = 'resigned'; const pa = s.parties.find(x => x.id === m.currentPartyId); if (pa?.leaderId === m.id) pa.leaderId = partyMembers(s, pa.id).filter(x => x.id !== m.id)[0]?.id ?? null }
      s.politicians = s.politicians.filter(p => p.id !== o.personId)
      for (const mi of s.government.ministries) { if (mi.ministerId === o.personId) mi.ministerId = null; mi.deputyIds = mi.deputyIds.filter(d => d !== o.personId) }
      if (s.government.primeMinisterId === o.personId) s.government.primeMinisterId = null
      syncSeats(s); note = 'הדמות הוסרה (המושב מתפנה למחליף ברשימה בבחירות הבאות)'; break
    }
    case 'setRelationship': { const a = s.politicians.find(p => p.id === o.a); const b = s.politicians.find(p => p.id === o.b); if (!a || !b) throw new GameError('הדמות לא נמצאה.'); a.relationships[b.id] = Math.round(o.value); b.relationships[a.id] = Math.round(o.value); break }
    case 'setAutonomy': setCharacter(s, o.personId, { autonomy: o.autonomy, objective: o.objective, blocked: o.blocked }); break
    case 'setConsequence': s.settings.simulateOverrides = o.mode === 'CONSEQUENTIAL'; note = o.mode; break
    case 'injectBill': {
      const b = proposeBill(s, { topic: o.topic, title: o.title, sponsorId: o.sponsorId ?? null, kind: 'private', template: rng.int(0, 3) })
      b.mode = 'auto'
      if (o.stage !== 'proposed') { ensureCommittees(s); b.stage = o.stage === 'committee' ? 'committee' : 'final'; b.delayTurns = 0 }
      note = `${b.title} (שלב: ${o.stage}) – הכנסת תצביע לפי הלוגיקה שלה`; break
    }
    case 'injectEvent': {
      const pr = EVENT_PRESETS[o.kind]; const n = Math.max(2, Math.min(4, Math.ceil(o.durationMonths / 3) + 1))
      const st = createCustomEvent(s, { title: o.title?.trim() || pr.title, background: `אירוע שהוזרק במצב ארכיטקט (${o.kind}, עוצמה ${o.intensity}). התפתחותו והכרעתו נקבעות על ידי העולם.`, severity: SEV[o.intensity - 1], involved: o.involved, partyIds: o.partyIds, stages: pr.stages.slice(0, n), mode: 'auto', good: pr.good, bad: pr.bad.map(e => ({ ...e, delta: e.delta * (0.6 + o.intensity * 0.4) })) })
      st.pressure = 15 + o.intensity * 8; note = `${st.title} – התפתחות לפי העולם`; break
    }
    case 'chaos': {
      const side = (salt: number) => new Rng({ rngState: ((s.rngState ^ Math.imul(s.architect!.ops + salt + 5, 2246822519)) >>> 0) || 1 } as GameState)
      const r = side(94)
      if (o.kind === 'crisis') {
        const kinds = ['war', 'economic_crisis', 'scandal', 'disaster', 'protest'] as const; const kind = kinds[r.int(0, kinds.length - 1)]; const pr = EVENT_PRESETS[kind]; const intensity = r.int(1, 3)
        const st = createCustomEvent(s, { title: pr.title, background: `משבר פתאומי שהוזרק ב"מה אם?" (${kind}, עוצמה ${intensity}). ההתפתחות נקבעת על ידי העולם.`, severity: SEV[intensity - 1], stages: pr.stages.slice(0, 3), mode: 'auto', good: pr.good, bad: pr.bad.map(e => ({ ...e, delta: e.delta * (0.6 + intensity * 0.4) })) })
        st.pressure = 15 + intensity * 8; note = `${st.title} – התפתחות לפי העולם`
      } else if (o.kind === 'polls') {
        const ps = s.parties.filter(p => p.popularity > 0); for (const p of ps) p.popularity = Math.max(0, Math.round((p.popularity + r.range(-3, 3)) * 10) / 10)
        normalizePopularity(s); note = 'הסקרים הוטלטלו'
      } else if (o.kind === 'leader') {
        const ps = s.parties.filter(p => p.seats >= 4 && p.leaderId && p.id !== s.career?.partyId && partyMembers(s, p.id).some(m => m.id !== p.leaderId && m.id !== s.career?.personId))
        if (!ps.length) throw new GameError('אין מפלגה מתאימה להחלפת יו"ר.')
        const p = ps[r.int(0, ps.length - 1)]; const pool = partyMembers(s, p.id).filter(m => m.id !== p.leaderId && m.id !== s.career?.personId); const m = pool[r.int(0, pool.length - 1)]
        setPartyLeader(s, p.id, m.id); note = `${m.fullName} הוא/היא היו"ר החדש/ה של ${p.hebrewName}`
      } else if (o.kind === 'nemesis') {
        const nm = forceNemesis(s, s.architect!.ops); if (!nm) throw new GameError('יריב מושבע זמין רק בקריירה פעילה.'); note = `${nm} הוכרז/ה כיריב/ה מושבע/ת`
      } else {
        const sw = triggerSwan(s, undefined, s.architect!.ops); if (!sw) throw new GameError('לא נמצא ברבור שחור מתאים כרגע.'); note = sw.text
      }
      break
    }
    case 'injectCharacter': {
      const party = s.parties.find(p => p.id === o.partyId); if (!party || party.seats < 1) throw new GameError('בחרו מפלגה עם מנדטים.')
      const last = partyMembers(s, party.id).filter(m => m.id !== party.leaderId).sort((a, b) => b.originalListPosition - a.originalListPosition)[0]
      const p = createPolitician(s, { name: o.name, partyId: party.id, position: 'חבר/ת כנסת' }); p.autonomy = 'auto'
      if (last) { last.status = 'replaced'; const mk = baseMember(p.id, o.name, party.id, last.originalListPosition, 'replacement', false); mk.fullName = o.name; mk.leadershipAmbition = o.drive === 'leader' ? 95 : o.drive === 'rebel' ? 70 : 50; mk.loyaltyToLeader = o.drive === 'rebel' ? 20 : 55; s.members.push(mk) }
      p.ambitions = { leader: 'להוביל את המפלגה', minister: 'להיות שר', rebel: 'להתנגד להנהגה', none: 'לא הוגדר' }[o.drive]; p.loyalty = o.drive === 'rebel' ? 25 : 60; p.traitOverrides = { ambition: o.drive === 'none' ? 40 : 90 }
      syncSeats(s); note = `${o.name} נכנס/ת לעולם ופועל/ת לפי התכונות`; break
    }
    case 'fictionalize': { const old = s.politicians.find(x => x.id === o.personId)?.name ?? s.members.find(x => x.id === o.personId)?.fullName ?? ''; const nn = fictionalizeCharacter(s, o.personId, rng, o.name); note = `${old} הוחלף/ה בדמות בדיונית: ${nn}`; break }
    case 'generateCharacter': { const p = generateMk(s, rng, o.partyId); if (!p) throw new GameError('אין חבר כנסת להחלפה במפלגה זו.'); note = `המחולל יצר את ${p.name} (${p.background})`; break }
    case 'injectStoryline': {
      let prev: string | undefined
      o.chain.forEach((k, i) => { const pr = EVENT_PRESETS[k]; const st = createCustomEvent(s, { title: `${pr.title} (שלב ${i + 1} בשרשרת)`, background: 'חלק משרשרת עלילה שהוזרעה במצב ארכיטקט.', severity: SEV[o.intensity - 1], stages: pr.stages.slice(0, 3), mode: 'auto', good: pr.good, bad: pr.bad, linkedTo: prev, delayMonths: i === 0 ? 0 : i * o.spacingMonths }); prev = st.id })
      note = `שרשרת של ${o.chain.length} אירועים`; break
    }
  }
  s.architect!.ops++
  if (s.career61) s.career61.directed = (s.career61.directed ?? 0) + 1 // the career is marked: it is no longer a clean run
  if (!injected) s.architect!.overrides++
  logEvent(s, 'architect', injected ? 'inject' : 'override', `${label(o)}${note ? ' · ' + note : ''}${injected ? ' (הזרקה – התוצאה נקבעת על ידי העולם)' : ' (עקיפה ישירה)'}`)
  if (!injected && s.settings.simulateOverrides && DIRECT_WITH_REACTION.has(o.op) && s.phase === 'simulation') omni.react(s, label(o), [fx('publicTrust', -1.5, 'שינוי בלתי מוסבר במציאות פוגע באמון')], { strength: 0.4 })
}

/** Phase 3A: Architect Mode edits of the player's public record (scars and achievements) */
export function architectRecordAdd(s: GameState, a: { kind: 'scar' | 'achievement'; category: PublicRecordCategory; title: string; quote?: string; weight?: 1 | 2 | 3 }) {
  ensureActive(s); const e = recordPublicMoment(s, { kind: a.kind, category: a.category, title: a.title, quote: a.quote ?? a.title, weight: a.weight ?? 2 })
  if (!e) throw new GameError('רשומה דומה כבר קיימת ב-60 הימים האחרונים.', 'DUPLICATE_RECORD')
  logEvent(s, 'architect', 'record', `ארכיטקט: נוספה רשומה ציבורית (${a.kind === 'scar' ? 'צלקת' : 'הישג'}): ${a.title}`); return e
}
export function architectRecordRemove(s: GameState, id: string) {
  ensureActive(s); if (!removePublicMoment(s, id)) throw new GameError('הרשומה לא נמצאה.', 'NO_RECORD'); logEvent(s, 'architect', 'record', 'ארכיטקט: הוסרה רשומה ציבורית')
}
