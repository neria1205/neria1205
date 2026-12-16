import cfg from '../../config/roster.json'
import type { Axis, GameState, Party, Politician } from '../types'
import { clamp, round1 } from '../utils/misc'
import { Rng } from './rng'
import { logEvent } from './log'
import { baseMember, partyMembers, syncSeats } from './members'
import { createPolitician } from './government'

/**
 * ROSTER MODES (docs/spec/03). real = data from the verified roster; fictional = every person and party is generated;
 * mixed = starts real, real MKs retire over time and are replaced by generated fictional ones.
 * The generator never produces real names (checked against every verified name in the world).
 */
export type RosterMode = 'real' | 'fictional' | 'mixed'
export const ROSTER_LABEL: Record<RosterMode, string> = { real: 'אמיתי (על בסיס הכנסת הנוכחית)', fictional: 'בדיוני (כל הדמויות והמפלגות נוצרות)', mixed: 'מעורב (מתחיל אמיתי, מתחלף בהדרגה)' }
export type Background = keyof typeof cfg.backgrounds
export const BACKGROUND_LABEL: Record<Background, string> = { military: 'צבא וביטחון', academia: 'אקדמיה', local_gov: 'שלטון מקומי', media: 'תקשורת', business: 'עסקים', activism: 'אקטיביזם', religious: 'מסגרת דתית', law: 'משפט', other: 'אחר' }
export const TRAIT_KEYS = ['charisma', 'ambition', 'intelligence', 'experience', 'negotiation', 'media', 'leadership', 'integrity', 'loyalty', 'riskTolerance', 'ideologicalCommitment', 'strategy'] as const
export type Traits = Record<(typeof TRAIT_KEYS)[number], number>

const FIRST_M = ['נועם', 'אורי', 'עידו', 'גל', 'יובל', 'אסף', 'עמית', 'רן', 'איתי', 'תום', 'דור', 'שחר', 'ארז', 'אלון', 'מתן']
const FIRST_F = ['מיכל', 'שירה', 'דנה', 'תמר', 'הילה', 'ליאת', 'נועה', 'ענת', 'רוני', 'יעל', 'מורן', 'עדי', 'אורית', 'קרן', 'שרון']
const LAST = ['אלמוג', 'נריה', 'שלגי', 'ורדימון', 'כרמלי', 'אשכנזי-רם', 'הדרי', 'סלעי', 'זמיר', 'עינבר', 'טלמור', 'גבעתי', 'רוזנברג-ים', 'בןארי', 'פרחי', 'שמרוני', 'אופק', 'הראל-דן', 'לבנוני', 'ירדני', 'כספי', 'מגידו', 'דגן-רז', 'קדרון', 'אביבי']
const PARTY_A = ['המסלול', 'הדרך', 'האופק', 'הבית', 'הקול', 'הכוח', 'האומה', 'העתיד', 'הנחל', 'ההר', 'השער', 'הגשר']
const PARTY_B = ['החדש', 'המשותף', 'הדמוקרטי', 'הלאומי', 'החברתי', 'הירוק', 'הליברלי', 'הצעיר', 'האזרחי', 'הממלכתי']

export const realNames = (s: GameState): Set<string> => new Set([
  ...s.members.filter(m => m.dataSource === 'verified').map(m => m.fullName),
  ...s.politicians.filter(p => p.source === 'verified').map(p => p.name),
])
const usedNames = (s: GameState) => new Set([...s.members.map(m => m.fullName), ...s.politicians.map(p => p.name)])

export function generateName(s: GameState, rng: Rng, gender?: 'm' | 'f'): { name: string; gender: 'm' | 'f' } {
  const used = usedNames(s); const real = realNames(s)
  for (let i = 0; i < 200; i++) {
    const g = gender ?? (rng.chance(0.5) ? 'm' : 'f'); const name = `${rng.pick(g === 'm' ? FIRST_M : FIRST_F)} ${rng.pick(LAST)}`
    if (!used.has(name) && !real.has(name)) return { name, gender: g }
  }
  const g = gender ?? 'm'; return { name: `${rng.pick(g === 'm' ? FIRST_M : FIRST_F)} ${rng.pick(LAST)} ${used.size}`, gender: g }
}

export interface GeneratedPerson { name: string; gender: 'm' | 'f'; birthYear: number; background: Background; ideology: Record<Axis, number>; traits: Traits }
const BG_BONUS: Record<Background, Partial<Traits>> = {
  military: { leadership: 1, strategy: 1, riskTolerance: 1 }, academia: { intelligence: 1, ideologicalCommitment: 1 }, local_gov: { experience: 1, negotiation: 1 },
  media: { media: 1, charisma: 1 }, business: { strategy: 1, ambition: 1 }, activism: { ideologicalCommitment: 1, charisma: 1 },
  religious: { loyalty: 1, ideologicalCommitment: 1 }, law: { integrity: 1, negotiation: 1 }, other: {},
}
/** Character generator: realistic distributions (background-weighted traits), seeded, never real. */
export function generatePerson(s: GameState, rng: Rng, opts: { positions?: Record<Axis, number>; gender?: 'm' | 'f'; background?: Background } = {}): GeneratedPerson {
  const { name, gender } = generateName(s, rng, opts.gender)
  const background = opts.background ?? (rng.weighted((Object.keys(cfg.backgrounds) as Background[]).map(b => ({ item: b, weight: cfg.backgrounds[b] }))) as Background)
  const traits = {} as Traits
  for (const k of TRAIT_KEYS) traits[k] = Math.round(clamp(cfg.traits.base + rng.range(-cfg.traits.spread, cfg.traits.spread) + (BG_BONUS[background][k] ?? 0) * cfg.traits.backgroundBonus))
  const year = Number(s.currentDate.slice(0, 4))
  const base = opts.positions ?? { security: 0, economy: 0, religion: 0, judiciary: 0 }
  const ideology = Object.fromEntries((Object.keys(base) as Axis[]).map(a => [a, Math.round(clamp(base[a] + rng.range(-25, 25), -100, 100))])) as Record<Axis, number>
  return { name, gender, birthYear: year - rng.int(cfg.birth.minAge, cfg.birth.maxAge), background, ideology, traits }
}
export function applyGenerated(p: Politician, g: GeneratedPerson) {
  p.background = g.background; p.traits = g.traits; p.birthYear = g.birthYear; p.positions = { ...g.ideology }
  p.leadership = Math.round((g.traits.leadership + g.traits.charisma) / 2); p.influence = Math.round((g.traits.experience + g.traits.negotiation + g.traits.media) / 3)
  p.loyalty = g.traits.loyalty; p.popularity = Math.round(20 + g.traits.charisma / 3)
  p.personality = `דמות בדיונית שנוצרה במחולל (${BACKGROUND_LABEL[g.background]})`
}

/** Creates a fictional MK replacing the last one on the party list (or the given one) – same mechanics as Architect injection. */
export function generateMk(s: GameState, rng: Rng, partyId: string, replaceId?: string): Politician | null {
  const party = s.parties.find(p => p.id === partyId); if (!party) return null
  const target = replaceId ? s.members.find(m => m.id === replaceId) : partyMembers(s, party.id).filter(m => m.id !== party.leaderId && !m.isMinister).sort((a, b) => b.originalListPosition - a.originalListPosition)[0]
  if (!target) return null
  const g = generatePerson(s, rng, { positions: party.positions })
  const p = createPolitician(s, { name: g.name, partyId: party.id, position: 'חבר/ת כנסת' }); applyGenerated(p, g); p.source = 'fictional'; p.autonomy = 'auto'; p.history = [{ date: s.currentDate, text: 'נוצר/ה במחולל הדמויות' }]
  target.status = 'replaced'
  const mk = baseMember(p.id, g.name, party.id, target.originalListPosition, 'replacement', false); mk.leadershipAmbition = g.traits.ambition; mk.loyaltyToLeader = g.traits.loyalty
  s.members.push(mk); syncSeats(s)
  return p
}

/** Turn an existing (real) character into a fictional one in place (Architect, fictional start, mixed-mode leader handover). */
export function fictionalizeCharacter(s: GameState, id: string, rng: Rng, name?: string): string {
  const m = s.members.find(x => x.id === id); const pol = s.politicians.find(x => x.id === id)
  if (!m && !pol) throw new Error('דמות לא נמצאה.')
  const party = s.parties.find(p => p.id === (m?.currentPartyId ?? pol?.partyId))
  const g = generatePerson(s, rng, { positions: party?.positions }); const newName = name?.trim() || g.name
  if (m) { m.fullName = newName; m.dataSource = 'fictional'; delete m.biography; delete m.recordedRole; delete m.recordedFaction; delete m.lastVerified; delete m.politicalExperience }
  if (pol) { pol.name = newName; pol.source = 'fictional'; pol.history.push({ date: s.currentDate, text: 'הוחלפה זהות לדמות בדיונית' }); const keepPos = pol.positions; applyGenerated(pol, g); pol.positions = keepPos; pol.position = pol.position }
  return newName
}

function fictionalParty(p: Party, i: number, used: Set<string>) {
  let name = ''; for (let k = 0; k < 50; k++) { name = `${PARTY_A[(i + k * 5) % PARTY_A.length]} ${PARTY_B[(i * 3 + k) % PARTY_B.length]}`; if (!used.has(name)) break }
  used.add(name); p.name = name; p.hebrewName = name; p.shortName = name.split(' ')[0]
}
/** Applies a roster mode to a fresh world. */
export function applyRosterMode(s: GameState, mode: RosterMode) {
  s.settings.rosterMode = mode
  if (mode !== 'fictional') return
  const rng = new Rng({ rngState: (s.seed ^ 0x7a3c1e5d) >>> 0 })
  const used = new Set<string>(); s.parties.forEach((p, i) => fictionalParty(p, i, used))
  for (const rec of s.electionHistory) for (const p of s.parties) if (rec.names[p.id] !== undefined) rec.names[p.id] = p.hebrewName
  for (const m of s.members) if (m.dataSource === 'verified') fictionalizeCharacter(s, m.id, rng)
  for (const p of s.politicians) if (p.source === 'verified') fictionalizeCharacter(s, p.id, rng)
  for (const m of s.members) if (m.dataSource === 'fictional' && m.fullName.startsWith('מועמד/ת בדיוני/ת')) { const g = generateName(s, rng); m.fullName = g.name; const pol = s.politicians.find(x => x.id === m.id); if (pol) pol.name = g.name }
  logEvent(s, 'system', 'roster', 'נוצר עולם בדיוני: כל הדמויות והמפלגות נוצרו במחולל.')
}

/** Mixed mode: real MKs retire at a configured rate and are replaced by generated people; long-serving real leaders hand over. */
export function rosterTick(s: GameState, months: number, rng: Rng) {
  if (s.settings.rosterMode !== 'mixed') return
  const c = cfg.mixed; const f = months / 12
  for (const m of s.members.filter(x => x.status === 'active' && x.dataSource === 'verified' && !x.isMinister && !x.rebel)) {
    const party = s.parties.find(p => p.id === m.currentPartyId); if (!party || party.leaderId === m.id || m.id === s.career?.personId) continue
    if (rng.chance(c.mkRetirePerYear * f)) { const old = m.fullName; const p = generateMk(s, rng, party.id, m.id); if (p) logEvent(s, 'system', 'roster', `${old} פרש/ה מהכנסת; ${p.name} נכנס/ת במקומו/ה (דמות בדיונית)`) }
  }
  for (const party of s.parties.filter(p => p.leaderId && p.seats > 0 && p.leaderId !== s.career?.personId)) {
    const pol = s.politicians.find(x => x.id === party.leaderId); if (!pol || pol.source !== 'verified') continue
    if (rng.chance(c.leaderRetirePerYear * f * (Number(s.currentDate.slice(0, 4)) - Number(s.createdAt.slice(0, 4)) >= c.leaderHandoverYears ? 2 : 0.25))) {
      const old = pol.name; const nn = fictionalizeCharacter(s, pol.id, rng); logEvent(s, 'system', 'roster', `${old} סיים/ה את תפקידו/ה כיו״ר ${party.shortName}; ${nn} (דמות בדיונית) מנהיג/ה את המפלגה`)
    }
  }
  void round1
}
