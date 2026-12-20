import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/social.json'
import { REG, battleOf, regionalPoll } from './regions'
import { FEED } from './feed'
import { ensureNation } from './nation'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** Phase 64-A: four social networks with different mechanics, and visits to regions / bases / ports / government and defence companies. */
interface Fmt { label: string; mult: number; risk: number }
interface Net { label: string; icon: string; blurb: string; recognition: number; reputation: number; integrity?: number; localStanding?: number; variance: number; backfire: number; backfireRep: number; hotBonus: number; viralChance?: number; viralRecognition?: number; pop: number; groups: Record<string, number>; followers: number; needRecognition?: number; formats: Record<string, Fmt> }
export interface Site { id: string; kind: string; name: string; blurb: string; need: Record<string, number>; fx: Record<string, number>; groups: Record<string, number> }
export const SOC = cfgRaw as unknown as {
  networks: Record<string, Net>; topics: Record<string, string>; followersPerRecognition: number
  interview: { bigReach: number; tones: Record<string, { label: string; recMult: number; gaffeMult: number; repBonus: number }> }
  visit: { cooldownMonths: number; regionBonus: number; regionCap: number; regionDecay: number; regionPop: number; mishap: number; mishapRep: number; siteMishap: number; kinds: Record<string, { label: string; icon: string }>; sites: Site[] }
}
export const NETS = Object.keys(SOC.networks)
export interface SocialState { gained: Record<string, number>; last: Record<string, number>; visits: Record<string, number> }
const soc = (s: GameState): SocialState => (s.career61!.social ??= { gained: {}, last: {}, visits: {} })
type CStat = 'recognition' | 'reputation' | 'integrity' | 'localStanding' | 'network'
const AXIS_OF: Record<string, string> = { economy: 'economy', security: 'security', religion: 'religion', judiciary: 'judiciary' }

export function followersOf(s: GameState, net: string): number {
  const n = SOC.networks[net]; const c = s.career; if (!n || !c) return 0
  return Math.round(n.followers + c.recognition * SOC.followersPerRecognition + (s.career61?.social?.gained[net] ?? 0))
}
export const hotness = (s: GameState, topic: string): number => { const ax = AXIS_OF[topic]; return ax ? clamp((ensureNation(s).media.agenda[ax] ?? 0) / 100, 0, 1) : 0 }
export function canPostOn(s: GameState, net: string): { ok: boolean; why: string } {
  const n = SOC.networks[net]; const k = s.career61; const c = s.career; if (!n || !k || !c) return { ok: false, why: '' }
  if (n.needRecognition && c.recognition < n.needRecognition) return { ok: false, why: `צריך הכרות ${n.needRecognition}+` }
  if (k.social?.last[net] === k.month) return { ok: false, why: 'פרסמת כאן החודש' }
  return { ok: true, why: '' }
}
const bumpGroups = (s: GameState, groups: Record<string, number>, m: number) => {
  const k = s.career61!; const gb = (k.groupBonus ??= {}); const cap = FEED.tour.bonusCap
  for (const [id, v] of Object.entries(groups)) gb[id] = round1(Math.min(cap, (gb[id] ?? 0) + v * m))
}
const popBump = (s: GameState, v: number) => { const p = s.parties.find(x => x.id === s.career?.partyId); if (p && v) { p.popularity = round1(Math.max(0.2, p.popularity + v)); normalizePopularity(s) } }

/** the first social post each month costs no action */
export const socialFreeLeft = (s: GameState) => !!s.career61 && s.career61.socialFree !== s.career61.month
export function socialAction(s: GameState, a: { net: string; format: string; topic: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const free = socialFreeLeft(s)
  if (!free && k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const n = SOC.networks[a.net]; if (!n) throw new GameError('רשת לא מוכרת.', 'NO_TARGET')
  const f = n.formats[a.format]; if (!f) throw new GameError('פורמט לא מוכר.', 'BAD_FORMAT')
  if (!SOC.topics[a.topic]) throw new GameError('נושא לא מוכר.', 'BAD_TOPIC')
  const can = canPostOn(s, a.net); if (!can.ok) throw new GameError(`${n.label}: ${can.why}.`, 'LOCKED')
  const rng = new Rng(s); const st = soc(s); const hot = hotness(s, a.topic)
  const m = Math.max(0.2, f.mult * (1 + hot * n.hotBonus) * (1 + rng.range(-n.variance, n.variance) * 0.5))
  const parts: string[] = []; const add = (key: CStat, v: number) => { c[key] = round1(clamp(c[key] + v)); parts.push(`${{ recognition: 'הכרות', reputation: 'מוניטין', integrity: 'יושרה', localStanding: 'מעמד מקומי', network: 'קשרים' }[key]} ${v > 0 ? '+' : ''}${round1(v)}`) }
  let outcome: 'ok' | 'viral' | 'backfire' = 'ok'
  if (rng.chance(clamp(n.backfire * f.risk, 0.01, 0.8))) {
    outcome = 'backfire'; add('reputation', n.backfireRep); add('recognition', round1(n.recognition * m * 0.4))
  } else {
    if (n.viralChance && rng.chance(n.viralChance * f.mult)) { outcome = 'viral'; add('recognition', n.viralRecognition ?? 0) }
    add('recognition', round1(n.recognition * m)); if (n.reputation) add('reputation', round1(n.reputation * m))
    if (n.integrity) add('integrity', round1(n.integrity * m)); if (n.localStanding) add('localStanding', round1(n.localStanding * m))
    bumpGroups(s, n.groups, m); popBump(s, round1(n.pop * m))
  }
  const gain = Math.round(n.followers * 0.06 * m * (outcome === 'viral' ? 4 : outcome === 'backfire' ? -0.3 : 1)); st.gained[a.net] = Math.max(0, (st.gained[a.net] ?? 0) + gain); st.last[a.net] = k.month
  const text = `${f.label} על ${SOC.topics[a.topic]}`
  ;(k.posts ??= []).unshift({ month: k.month, text: `${n.label} · ${text}`, likes: Math.max(5, Math.round(followersOf(s, a.net) * 0.02 * m)) , net: a.net }); if (k.posts.length > FEED.feed.myMax) k.posts.length = FEED.feed.myMax
  if (free) k.socialFree = k.month; else k.actionsLeft -= 1
  k.tasks = { ...(k.tasks ?? {}), post: k.month }
  logEvent(s, 'player', 'social', `${n.label} · ${text}: ${outcome === 'viral' ? 'הפך לויראלי! ' : outcome === 'backfire' ? 'התהפך עליך. ' : ''}${parts.join(', ')}`)
}

export const siteOf = (id: string) => SOC.visit.sites.find(x => x.id === id)
export function siteLock(s: GameState, site: Site): string {
  const c = s.career!; for (const [k, v] of Object.entries(site.need)) if ((c as unknown as Record<string, number>)[k] < v) return `צריך ${{ recognition: 'הכרות', reputation: 'מוניטין' }[k] ?? k} ${v}+`
  return ''
}
export function visitAction(s: GameState, a: { kind: 'region' | 'site'; id: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  const st = soc(s); const V = SOC.visit; const key = `${a.kind}:${a.id}`; const last = st.visits[key]
  if (last !== undefined && k.month - last < V.cooldownMonths) throw new GameError(`ביקרתם שם לאחרונה. אפשר שוב בעוד ${V.cooldownMonths - (k.month - last)} חודשים.`, 'COOLDOWN')
  const rng = new Rng(s); const parts: string[] = []
  const add = (key2: string, v: number) => { const kk = key2 as CStat; c[kk] = round1(clamp(c[kk] + v)); parts.push(`${{ recognition: 'הכרות', reputation: 'מוניטין', integrity: 'יושרה', localStanding: 'מעמד מקומי', network: 'קשרים' }[key2] ?? key2} ${v > 0 ? '+' : ''}${round1(v)}`) }
  if (a.kind === 'region') {
    const r = REG.regions.find(x => x.id === a.id); if (!r) throw new GameError('אזור לא מוכר.', 'NO_TARGET')
    st.visits[key] = k.month; k.actionsLeft -= 1
    if (rng.chance(V.mishap)) { add('reputation', V.mishapRep); logEvent(s, 'player', 'visit', `סיור ב${r.name} שהשתבש: ${parts.join(', ')}`); return }
    const rb = (k.regionBonus ??= {}); const gain = round1(V.regionBonus * rng.range(0.85, 1.15) * battleOf(s, r.id).multiplier); rb[r.id] = round1(Math.min(V.regionCap, (rb[r.id] ?? 0) + gain))
    add('localStanding', 2.5); add('recognition', 1.5); add('reputation', 0.5); popBump(s, round1(V.regionPop * r.weight / 20))
    logEvent(s, 'player', 'visit', `סיור ב${r.name}: תמיכה אזורית +${gain}, ${parts.join(', ')}`); return
  }
  const site = siteOf(a.id); if (!site) throw new GameError('אתר לא מוכר.', 'NO_TARGET')
  const lock = siteLock(s, site); if (lock) throw new GameError(`${site.name}: ${lock}.`, 'LOCKED')
  st.visits[key] = k.month; k.actionsLeft -= 1
  if (rng.chance(V.siteMishap)) { add('reputation', V.mishapRep); logEvent(s, 'player', 'visit', `ביקור ב${site.name} שהשתבש: ${parts.join(', ')}`); return }
  const m = rng.range(0.85, 1.15)
  for (const [kk, v] of Object.entries(site.fx)) add(kk, round1(v * m))
  bumpGroups(s, site.groups, m)
  logEvent(s, 'player', 'visit', `ביקור ב${site.name}: ${parts.join(', ')}`)
}
export function regionSupport(s: GameState, regionId: string): { party: number; bonus: number } {
  const pid = s.career?.partyId; const row = regionalPoll(s).find(r => r.id === regionId)
  const party = (row?.all ?? row?.shares ?? []).find(x => x.partyId === pid)?.pct ?? 0
  return { party: round1(party), bonus: round1(s.career61?.regionBonus?.[regionId] ?? 0) }
}
export function socialMonth(s: GameState) {
  const rb = s.career61?.regionBonus; if (!rb) return
  for (const id of Object.keys(rb)) { rb[id] = round1(Math.max(0, rb[id] - SOC.visit.regionDecay)); if (rb[id] <= 0) delete rb[id] }
}
