import type { BioTrait, GameState } from '../types'
import cfgRaw from '../../config/biography.json'

/** Phase 87: deterministic Hebrew biography parser. Free text + age + city -> up to N traits whose modifiers feed meetings, speeches, committees, field work and the opening. No randomness, no LLM. */
interface TraitDef { id: string; label: string; icon: string; keywords: string[]; ageMax?: number; ageMin?: number; peripheryCity?: boolean; mods: Record<string, number>; tag?: string; pills: { t: string; k: 'buff' | 'special' | 'tradeoff' }[] }
export const BIO = cfgRaw as unknown as {
  maxTraits: number; maxChars: number; periphery: string[]; startMap: Record<string, { stat: string; factor: number }>; fundsPerShekel: number
  meeting: { scale: number; veteranAge: number; defenseSpectrum: [number, number]; leaderOfficialBonus: number; skepticLine: string; respectLine: string; officialLine: string }
  speech: { viralToneChance: number; chanceScale: number; securityTopic: string; economyTopic: string }
  committee: { ripePerLegislationPoint: number; persuadePerCommitteePoint: number }; field: { effectScale: number }
  news: { intro: string; introSummary: string; young: string; youngSummary: string; maxBioLen: number }
  chips: { label: string; text: string }[]; traits: TraitDef[]; orientations: { id: string; label: string; spectrum: number }[]; partyNameMax: number
}
const norm = (t: string) => t.replace(/[״”“]/g, '"').replace(/[׳’‘]/g, "'").replace(/[־–—]/g, '-').toLowerCase()

export function parseBiographyTraits(o: { bioText: string; age?: number; city?: string; profession?: string }): BioTrait[] {
  const text = norm(`${o.bioText ?? ''} ${o.profession ?? ''}`); const city = norm(o.city ?? ''); const age = o.age && o.age > 0 ? o.age : undefined
  const out: BioTrait[] = []
  for (const d of BIO.traits) {
    const kw = d.keywords.some(k => text.includes(norm(k)))
    const byAge = (d.ageMax !== undefined && age !== undefined && age <= d.ageMax) || (d.ageMin !== undefined && age !== undefined && age >= d.ageMin)
    const byCity = !!d.peripheryCity && !!city && BIO.periphery.some(p => city.includes(norm(p)) || text.includes(norm(p)))
    if (kw || byAge || byCity) out.push({ id: d.id, label: d.label, mods: { ...d.mods }, ...(d.tag ? { tag: d.tag } : {}) })
    if (out.length >= BIO.maxTraits) break
  }
  return out
}
export const traitDef = (id: string) => BIO.traits.find(t => t.id === id)
/** sum of one modifier over the player's active traits (0 when none) */
export const bioMod = (s: GameState, key: string): number => (s.career61?.bioTraits ?? []).reduce((t, x) => t + (x.mods[key] ?? 0), 0)
export const hasTrait = (s: GameState, id: string) => !!s.career61?.bioTraits?.some(t => t.id === id)
/** short Hebrew summary used in the opening headline */
export const bioSummary = (text: string) => { const t = text.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, ''); return t.length > BIO.news.maxBioLen ? t.slice(0, BIO.news.maxBioLen).replace(/\s+\S*$/, '') + '…' : t }

/** Opening effect on starting stats and funds (applied once, never for real MKs). Returns the stat deltas for the history line. */
export function applyBioStart(s: GameState) {
  const k = s.career61; const c = s.career; if (!k || !c || !k.bioTraits?.length) return
  const delta: Record<string, number> = {}
  for (const t of k.bioTraits) for (const [key, v] of Object.entries(t.mods)) { const m = BIO.startMap[key]; if (m) delta[m.stat] = (delta[m.stat] ?? 0) + v * m.factor }
  for (const [stat, v] of Object.entries(delta)) { const key = stat as 'reputation' | 'integrity' | 'influence' | 'recognition' | 'localStanding'; c[key] = Math.round(Math.max(0, Math.min(100, c[key] + v)) * 10) / 10 }
  const funds = bioMod(s, 'startingFunds'); if (funds) k.funds += Math.round(funds * BIO.fundsPerShekel)
}
/** What a trait does to a specific action, for the small pills shown on action cards. */
export function bioHints(s: GameState, ctx: { topic?: string; tone?: string; kind?: 'speech' | 'field' | 'committee' }): { t: string; tone: 'buff' | 'tradeoff' }[] {
  const out: { t: string; tone: 'buff' | 'tradeoff' }[] = []
  const v = bioMod(s, 'viralMultiplier')
  if (ctx.kind === 'speech') {
    if (ctx.tone === 'viral' && v) out.push({ t: `רקע אישי: ויראליות ${v > 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`, tone: v > 0 ? 'buff' : 'tradeoff' })
    if (ctx.topic === BIO.speech.securityTopic && bioMod(s, 'securitySpeechBonus')) out.push({ t: `רקע קרבי: נאום ביטחוני +${Math.round(bioMod(s, 'securitySpeechBonus') * 100)}%`, tone: 'buff' })
    if (ctx.topic === BIO.speech.economyTopic && bioMod(s, 'economySpeechBonus')) out.push({ t: `רקע כלכלי: נאום כלכלי +${Math.round(bioMod(s, 'economySpeechBonus') * 100)}%`, tone: 'buff' })
  }
  if (ctx.kind === 'field' && bioMod(s, 'fieldActionBonus')) out.push({ t: `רקע שטח: פעולות שטח +${Math.round(bioMod(s, 'fieldActionBonus') * 100)}%`, tone: 'buff' })
  if (ctx.kind === 'committee' && (bioMod(s, 'committeeInfluence') || bioMod(s, 'legislationPassBonus'))) out.push({ t: 'רקע משפטי: השפעה בוועדות', tone: 'buff' })
  return out
}
