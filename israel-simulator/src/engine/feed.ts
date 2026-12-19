import type { GameState } from '../types'
import cfgRaw from '../../config/feed.json'
import { SEGMENTS, voteModel } from './electorate'
import { clamp, round1 } from '../utils/misc'

/** Phase 63-C: tour target groups and a fictional social feed. The feed is derived (not stored): fixed by the month and the world's mood, never touching the world RNG. */
export const FEED = cfgRaw as unknown as {
  tour: { popularityPerGroup: number; bonus: number; bonusCap: number; bonusDecay: number; fitReputation: number; mishapChance: number; mishapReputation: number; localStanding: number; recognition: number }
  emoji: Record<string, string>; topics: Record<string, string>
  feed: { perMonth: number; myMax: number; firstNames: string[]; initials: string[]; good: string[]; bad: string[]; econGood: string[]; econBad: string[]; secBad: string[]; secGood: string[]; tourSeg: string[]; mine: Record<string, string[]> }
}
export const segmentOf = (id: string) => SEGMENTS.find(x => x.id === id)
const hash = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0) / 4294967296 }
const pick = <T,>(a: T[], key: string): T => a[Math.floor(hash(key) * a.length) % a.length]

/** the player's party share inside a group (the model's number), plus the personal bonus earned by touring it */
export function groupSupport(s: GameState, segId: string): { party: number; bonus: number; total: number } {
  const pid = s.career?.partyId ?? ''; const party = voteModel(s).bySegment[segId]?.[pid] ?? 0
  const bonus = s.career61?.groupBonus?.[segId] ?? 0
  return { party: round1(party), bonus: round1(bonus), total: round1(clamp(party + bonus, 0, 100)) }
}
export interface FeedPost { id: string; author: string; group: string; text: string; likes: number; reposts: number; replies: number; mine?: boolean }
const authorOf = (key: string) => `${pick(FEED.feed.firstNames, key + 'a')} ${pick(FEED.feed.initials, key + 'b')}.`

export function makeFeed(s: GameState): FeedPost[] {
  const k = s.career61; const c = s.career; if (!k || !c) return []
  const F = FEED.feed; const out: FeedPost[] = []; const i = s.indicators
  const lastTour = k.lastTour
  for (let n = 0; n < F.perMonth; n++) {
    const key = `${k.month}|${s.seed}|${n}`; const seg = pick(SEGMENTS, key + 's'); const sup = groupSupport(s, seg.id).total
    let pool: string[]
    if (lastTour && lastTour.month === k.month && lastTour.segId === seg.id && n % 3 === 0) pool = F.tourSeg
    else if (n % 4 === 1) pool = i.economyCondition >= 60 ? F.econGood : F.econBad
    else if (n % 4 === 2) pool = i.securityCondition >= 55 ? F.secGood : F.secBad
    else pool = sup >= 40 ? F.good : F.bad
    const text = pick(pool, key + 't').replace('{player}', c.name).replace('{n}', String(Math.max(1, k.month)))
    out.push({ id: key, author: authorOf(key), group: seg.id, text, likes: Math.round(hash(key + 'l') * 80 + 10), reposts: Math.round(hash(key + 'r') * 20), replies: Math.round(hash(key + 'c') * 4) })
  }
  return out
}
export function myPosts(s: GameState): FeedPost[] {
  return (s.career61?.posts ?? []).map((p, idx) => ({ id: `m${idx}`, author: s.career?.name ?? '', group: '', text: p.text, likes: p.likes, reposts: Math.round(p.likes / 6), replies: Math.round(p.likes / 20), mine: true }))
}
/** the text of the player's post: a template by background, fixed by month and count */
export function postText(s: GameState): string {
  const k = s.career61!; const arr = FEED.feed.mine[k.background] ?? FEED.feed.good
  return pick(arr, `${k.month}|${(k.posts ?? []).length}|${s.seed}|p`)
}
export function bonusMonth(s: GameState) {
  const b = s.career61?.groupBonus; if (!b) return
  for (const id of Object.keys(b)) { b[id] = round1(Math.max(0, b[id] - FEED.tour.bonusDecay)); if (b[id] <= 0) delete b[id] }
}
