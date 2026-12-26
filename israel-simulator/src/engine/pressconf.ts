import type { GameState, PressResult } from '../types'
import { GameError } from '../types'
import cfg from '../../config/pressconf.json'
import { MEDIA_OUTLETS } from './contactsRoster'
import { allyOf, AL } from './allies'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'

/** PHASE 98 – מסיבת עיתונאים: only the PM, a minister or a party leader may hold one. Topic + tone + answers to 2 outlet questions → trust / media trust / poll impact + a headline. */
export const PC = cfg as unknown as {
  fitScale: number; pollFit: number; pollCap: number; trustCap: number; mediaCap: number; gaffe: { trust: number; media: number; poll: number }; reputation: number
  topics: { id: string; he: string; metric: string }[]; tones: { id: string; he: string; trust: number; media: number; poll: number; gaffe: number }[]
  answers: { id: string; he: string; trust: number; media: number; poll: number }[]; outlets: string[]; questions: Record<string, string[]>
}
export const LOCK_TEXT = 'נעול · נדרש תיק שר או ראשות מפלגה'
export function pressRole(s: GameState): { isPM: boolean; isMinister: boolean; isPartyLeader: boolean } {
  const me = s.career?.personId; if (!me) return { isPM: false, isMinister: false, isPartyLeader: false }
  return { isPM: s.government.primeMinisterId === me, isMinister: s.government.ministries.some(m => m.active && m.ministerId === me), isPartyLeader: s.parties.some(p => p.leaderId === me && p.kind !== 'faction') }
}
export const canHoldPressConference = (s: GameState): boolean => { const r = pressRole(s); return r.isPM || r.isMinister || r.isPartyLeader }
export const pressUsed = (s: GameState): boolean => s.career61?.pressAt === s.career61?.month
const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
export interface PressQuestion { id: string; outletId: string; outletName: string; text: string }
/** the two questions for a topic this month: deterministic (seed + month + topic), each from a different outlet */
export function pressQuestions(s: GameState, topic: string): PressQuestion[] {
  const bank = PC.questions[topic] ?? []; const month = s.career61?.month ?? 0; const first = hash(`${s.seed}|${month}|${topic}`) % PC.outlets.length
  return bank.slice(0, 2).map((text, i) => { const oid = PC.outlets[(first + i * 3) % PC.outlets.length]; const o = MEDIA_OUTLETS.find(x => x.id === oid); return { id: `${topic}-${i}`, outletId: oid, outletName: o?.name ?? oid, text } })
}
const fitOf = (s: GameState, topic: string): number => {
  const t = PC.topics.find(x => x.id === topic)!; if (t.metric === 'crisis') return s.events.some(e => e.status === 'ongoing' || e.status === 'pending') ? 0.5 : -0.5
  return clamp(((s.indicators as unknown as Record<string, number>)[t.metric] - 50) / 50, -1, 1)
}
export function pressConference(s: GameState, a: { topic: string; tone: string; answers: string[] }): PressResult {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER'); if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  if (!canHoldPressConference(s)) throw new GameError('מסיבת עיתונאים זמינה רק לראש הממשלה, לשרים ולראשי מפלגות.', 'LOCKED')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה. לחצו "סיום החודש".', 'NO_ACTIONS'); if (pressUsed(s)) throw new GameError('כבר קיימתם מסיבת עיתונאים החודש.', 'ALREADY')
  const topic = PC.topics.find(x => x.id === a.topic); const tone = PC.tones.find(x => x.id === a.tone); if (!topic || !tone) throw new GameError('בחרו נושא וסגנון.', 'BAD_INPUT')
  const qs = pressQuestions(s, topic.id); if (a.answers.length !== qs.length) throw new GameError('ענו על כל השאלות.', 'BAD_INPUT')
  const ans = a.answers.map(id => PC.answers.find(x => x.id === id)); if (ans.some(x => !x)) throw new GameError('תשובה לא מוכרת.', 'BAD_INPUT')
  const fit = fitOf(s, topic.id); const rng = new Rng({ rngState: (((s.rngState ^ Math.imul(hash(`${topic.id}|${tone.id}|${a.answers.join()}`) + 3, 2246822519)) + Math.imul(k.month + 7, 40503)) >>> 0) || 1 } as GameState)
  let trust = ans.reduce((n, x) => n + x!.trust, 0) * tone.trust + fit * PC.fitScale; let media = ans.reduce((n, x) => n + x!.media, 0) * tone.media; let poll = ans.reduce((n, x) => n + x!.poll, 0) * tone.poll + fit * PC.pollFit
  const gaffe = rng.chance(tone.gaffe); if (gaffe) { trust += PC.gaffe.trust; media += PC.gaffe.media; poll += PC.gaffe.poll }
  trust = round1(clamp(trust, -PC.trustCap, PC.trustCap)); media = round1(clamp(media, -PC.mediaCap, PC.mediaCap)); poll = round1(clamp(poll, -PC.pollCap, PC.pollCap))
  s.indicators.publicTrust = clamp(round1(s.indicators.publicTrust + trust))
  const st = allyOf(s); st.mediaTrust = round1(clamp(st.mediaTrust + media, 0, AL.journalist.mediaTrustCap))
  const party = s.parties.find(p => p.id === c.partyId); if (party) { party.popularity = Math.max(0.2, round1(party.popularity + poll)); normalizePopularity(s) }
  c.reputation = round1(clamp(c.reputation + (trust > 0 ? PC.reputation : -PC.reputation)))
  const good = trust + media > 0; const headline = `${c.name} במסיבת עיתונאים בנושא ${topic.he}: ${gaffe ? 'פליטת פה בשאלות הקשות' : good ? 'הופעה משכנעת מול העיתונאים' : 'ביקורת על התשובות'}`
  s.news.unshift({ id: `news-press-${k.month}`, date: s.currentDate, headline, summary: `${qs.map(q => q.outletName).join(' ו')} שאלו. סגנון ${tone.he}.`, category: 'politics', severity: 'low', partyIds: party ? [party.id] : [], outlet: qs[0].outletName } as GameState['news'][number])
  const res: PressResult = { month: k.month, topic: topic.id, tone: tone.id, trust, media, poll, gaffe, headline }
  k.pressAt = k.month; k.pressLast = res; k.actionsLeft -= 1
  logEvent(s, 'player', 'career', `${headline} (אמון הציבור ${trust >= 0 ? '+' : '−'}${Math.abs(trust)}, אמון בתקשורת ${media >= 0 ? '+' : '−'}${Math.abs(media)}, סקר ${poll >= 0 ? '+' : '−'}${Math.abs(poll)})`)
  return res
}
