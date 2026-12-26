import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/speech61.json'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import { logEvent } from './log'
import { bioMod, BIO } from './biographyTraits'

export type Kind = 'plenum' | 'convention' | 'activists' | 'recruit' | 'video' | 'article' | 'message'
export type Tone = 'state' | 'firm' | 'viral'
export const SPEECH = cfgRaw as unknown as { kinds: Record<Kind, { label: string; stat: Record<string, [number, number]>; camp?: [number, number]; flopFactor: number; base: number; influenceWeight: number; primariesMultiplier?: number; funds?: number; free?: boolean }>; topics: Record<string, string> }
const STATS = ['recognition', 'network', 'influence', 'reputation', 'closeness'] as const

export const TONES = (cfgRaw as unknown as { tones: Record<Tone, { label: string; goodBonus: number; mult: number; extra: Record<string, [number, number]>; followersShare?: number; headline?: boolean }> }).tones
export const speechDone = (s: GameState, kind: Kind) => s.career61?.speeches?.[kind] === s.career61?.month
export function speechBlocked(s: GameState, kind: Kind): string {
  const k = s.career61; const c = s.career; if (!k || !c) return 'אין קריירה פעילה'
  if (c.legacy) return 'הקריירה הסתיימה'
  const d = SPEECH.kinds[kind]
  if (k.actionsLeft <= 0 && !d?.free) return 'נגמרו הפעולות החודש'
  if (d?.funds && k.funds < -d.funds) return `צריך ₪${-d.funds}K`
  if (speechDone(s, kind)) return 'כבר נעשה החודש'
  if (kind === 'plenum' && !s.members.some(m => m.id === c.personId && m.status === 'active')) return 'רק ח"כ מכהן/ת נואם/ת במליאה'
  if (kind !== 'plenum' && !c.partyId) return 'דורש חברות במפלגה'
  return ''
}
/** 1 action. Outcome from a side rng stream (never the world's): a good speech gives the full effect, a flat one 40–50%. */
export function giveSpeech(s: GameState, kind: Kind, topic?: string, tone?: Tone) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  const why = speechBlocked(s, kind); if (why) throw new GameError(why, 'SPEECH_BLOCKED')
  const d = SPEECH.kinds[kind]; if (!d) throw new GameError('סוג נאום לא מוכר.', 'BAD_SPEECH')
  const rng = new Rng({ rngState: ((s.rngState ^ Math.imul(k.month + 11, 2246822519) ^ Math.imul(Object.keys(k.speeches ?? {}).length + 1, 3266489917)) >>> 0) || 1 } as GameState)
  const tn = kind === 'plenum' && tone ? TONES[tone] : undefined
  const bioBonus = (tone === 'viral' && kind === 'plenum' ? bioMod(s, 'viralMultiplier') * BIO.speech.viralToneChance : 0) + (topic === BIO.speech.securityTopic ? bioMod(s, 'securitySpeechBonus') : 0) + (topic === BIO.speech.economyTopic ? bioMod(s, 'economySpeechBonus') : 0)
  const good = rng.chance(clamp(d.base + c.influence * d.influenceWeight + (tn?.goodBonus ?? 0) + bioBonus * BIO.speech.chanceScale, 0.1, 0.95))
  const mult = (tn?.mult ?? 1) * (good ? 1 : d.flopFactor) * (kind === 'activists' && (s.phase === 'campaign' || s.phase === 'election') ? d.primariesMultiplier ?? 1 : 1)
  const parts: string[] = []
  for (const [key, [lo, hi]] of Object.entries(d.stat)) { const v = round1(rng.range(lo, hi) * mult); const kk = key as typeof STATS[number]; c[kk] = round1(clamp(c[kk] + v)); parts.push(`${v > 0 ? '+' : ''}${v} ${key}`) }
  if (tn) for (const [key, [lo, hi]] of Object.entries(tn.extra)) { const v = round1(rng.range(lo, hi) * mult); const kk = key as typeof STATS[number]; c[kk] = round1(clamp(c[kk] + v)); parts.push(`+${v} ${key}`) }
  let viral = false
  if (tn?.followersShare && good) { // a viral plenum clip: followers on every network and a headline
    viral = true; const st = (k.social ??= { gained: {}, last: {}, visits: {} })
    for (const net of Object.keys(st.gained)) st.gained[net] = Math.round(st.gained[net] * (1 + tn.followersShare) + 200)
    if (!Object.keys(st.gained).length) st.gained = { x: 500, instagram: 300, tiktok: 600, youtube: 200 }
    s.news.unshift({ id: `news-speech-${k.month}`, date: s.currentDate, headline: `הנאום של ${c.name} במליאה הפך לוויראלי`, summary: 'קטעים מהנאום מופצים ברשתות. הסיפור בדיוני.', category: 'politics', severity: 'low', partyIds: [], outlet: 'המשחק' })
  }
  if (d.camp && k.camp) k.camp.power = round1(clamp(k.camp.power + rng.range(d.camp[0], d.camp[1]) * mult))
  ;(k.speeches ??= {})[kind] = k.month; if (!d.free) k.actionsLeft -= 1
  if (d.funds) k.funds += d.funds
  const tl = topic && SPEECH.topics[topic] ? ` בנושא ${SPEECH.topics[topic]}` : ''
  const tt = tn ? ` · ${tn.label}` : ''
  c.history.unshift({ date: s.currentDate, text: `${d.label}${tl}${tt}: ${viral ? 'נאום ויראלי' : good ? 'נאום חזק' : 'נאום חלש'}.` }); c.history.length = Math.min(c.history.length, 60)
  logEvent(s, 'player', 'career', `${d.label}${tl}${tt}: ${good ? 'נאום חזק' : 'נאום חלש'} (${parts.join(', ')})`)
}
