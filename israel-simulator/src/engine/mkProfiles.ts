import raw from '../../config/mk26_profiles_120.json'

/** The four 1-10 simulator scores of an MK (the database marks them as our own estimate from public positions and votes). */
export interface MkAxes { security: number; religion: number; economy: number; judiciary: number }
export interface Mk26Profile {
  id: string
  /** id of the matching entry in ROSTER_26 (src/data/knesset26.ts) */
  rosterId?: string
  name: string
  faction: string
  facts: Record<string, string>
  /** 'תדמית ציבורית', 'סגנון הנהגה', 'אידאולוגיה', 'בעלי ברית', 'יריבים', 'שאיפות' */
  assessment: Record<string, string>
  perception: Record<string, string>
  game: { axes?: Partial<MkAxes> } & Record<string, unknown> & { 'התנהגות צפויה במשחק'?: string }
}
interface Raw { mks: Mk26Profile[] }
export const MK26_PROFILES: readonly Mk26Profile[] = (raw as unknown as Raw).mks

/** normalise a name for matching: unify dashes / quotes / apostrophes and collapse whitespace */
export const normName = (n: string): string => n.replace(/[\u2010-\u2015\u05BE-]/g, ' ').replace(/[\u05F3\u2019\u2018`´]/g, "'").replace(/[\u05F4\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim()
const squash = (n: string): string => normName(n).replace(/[\s'"]/g, '')

const byName = new Map<string, Mk26Profile>(); const byRoster = new Map<string, Mk26Profile>()
for (const p of MK26_PROFILES) { byName.set(squash(p.name), p); if (p.rosterId) byRoster.set(p.rosterId, p) }

/** profile by (normalised) name; also resolves the roster spelling of the same person through the roster id link */
export function getMkProfileByName(name: string): Mk26Profile | undefined {
  const k = squash(name); const direct = byName.get(k); if (direct) return direct
  for (const [key, p] of byName) if (key.length > 6 && (k.includes(key) || key.includes(k)) && k.length > 6) return p
  return undefined
}
export const getMkProfileByRosterId = (id: string): Mk26Profile | undefined => byRoster.get(id)
/** profile of a game member: roster id first (exact), then name */
export const getMkProfileFor = (m: { id: string; fullName: string }): Mk26Profile | undefined => byRoster.get(m.id) ?? getMkProfileByName(m.fullName)

const clampAxis = (v: unknown): number | undefined => (typeof v === 'number' && v >= 1 && v <= 10 ? v : undefined)
export function axesOf(p: Mk26Profile | undefined): MkAxes | undefined {
  const a = p?.game?.axes; if (!a) return undefined
  const security = clampAxis(a.security), religion = clampAxis(a.religion), economy = clampAxis(a.economy), judiciary = clampAxis(a.judiciary)
  return security && religion && economy && judiciary ? { security, religion, economy, judiciary } : undefined
}
export const getMkAxes = (name: string): MkAxes | undefined => axesOf(getMkProfileByName(name))

const splitNames = (s: string | undefined): string[] => (s ?? '').split(/[,،]/).map(x => x.replace(/\([^)]*\)/g, '').trim()).filter(x => x.length > 1)
export function getMkRelations(name: string): { allies: string[]; rivals: string[] } {
  const p = getMkProfileByName(name)
  return { allies: splitNames(p?.assessment['בעלי ברית']), rivals: splitNames(p?.assessment['יריבים']) }
}
/** leadership style / aspirations / expected game behaviour as written in the database (undefined when the MK has no profile) */
export function getMkNarrative(m: { id: string; fullName: string }): { style?: string; aspiration?: string; behavior?: string; ideology?: string } | undefined {
  const p = getMkProfileFor(m); if (!p) return undefined
  return { style: p.assessment['סגנון הנהגה'], aspiration: p.assessment['שאיפות'], behavior: p.game['התנהגות צפויה במשחק'] as string | undefined, ideology: p.assessment['אידאולוגיה'] }
}
