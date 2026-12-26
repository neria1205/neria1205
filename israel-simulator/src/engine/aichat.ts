import { makePromise } from './phase2'
import type { AiConversation, AiData, AiMemory, AiMemoryKind, GameState } from '../types'
import { GameError } from '../types'
import { uid } from '../utils/misc'
import { addPledge } from './pledges'
import { addMonths } from '../utils/misc'
import { logEvent } from './log'
import cfgRaw from '../../config/aichat.json'

/** AI conversations and character memory (AI-A/B). Pure state functions: no rng, no clock, no network. Text never changes game mechanics
 *  except a promise the PLAYER made, which becomes a normal career pledge (settled by the existing engine). */
export const AI = cfgRaw
export const ensureAi = (s: GameState): AiData => (s.ai ??= { v: 1, convos: {}, memories: {} })

const words = (t: string) => new Set(t.replace(/[^\u05D0-\u05EA\w ]/g, ' ').split(/\s+/).filter(w => w.length > 2))
const jaccard = (a: Set<string>, b: Set<string>) => { if (!a.size || !b.size) return 0; let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i) }
const daysBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5

export interface MemoryInput { kind: AiMemoryKind; text: string; importance: number; confidence?: number }
export interface TurnInput { charId: string; player: string; reply: string; source: 'llm' | 'template'; memories: MemoryInput[]; promise?: string }

/** Worth of a memory when space is short or when retrieving. `query` raises relevant ones. */
export function memoryScore(m: AiMemory, today: string, query?: Set<string>): number {
  const sc = AI.scoring
  const rec = Math.max(0, 1 - daysBetween(m.date, today) / sc.recencyDays)
  const kw = query ? jaccard(words(m.text), query) : 0
  return m.importance * sc.importance + rec * sc.recencyWeight + kw * sc.keywordWeight * 5 + (m.promiseId ? 3 : 0)
}
/** The few memories worth putting in front of the model. */
export function retrieveMemories(s: GameState, charId: string, line: string, n: number = AI.retrieve): AiMemory[] {
  const q = words(line); const list = s.ai?.memories[charId] ?? []
  return [...list].sort((a, b) => memoryScore(b, s.currentDate, q) - memoryScore(a, s.currentDate, q) || a.id.localeCompare(b.id)).slice(0, n)
}

export function addMemory(s: GameState, charId: string, m: MemoryInput, promiseId?: string): AiMemory | null {
  const ai = ensureAi(s); const text = m.text.replace(/\s+/g, ' ').trim().slice(0, AI.memoryTextMax); if (text.length < 4) return null
  const list = (ai.memories[charId] ??= [])
  const w = words(text)
  const dup = list.find(x => jaccard(words(x.text), w) >= AI.dedupeSimilarity)
  if (dup) { if (promiseId) dup.promiseId = promiseId; dup.importance = Math.max(dup.importance, Math.min(5, Math.max(1, Math.round(m.importance)))) as AiMemory['importance']; dup.date = s.currentDate; return dup }
  const mem: AiMemory = { id: uid('mem'), kind: m.kind, text, importance: Math.min(5, Math.max(1, Math.round(m.importance))) as AiMemory['importance'], confidence: Math.min(1, Math.max(0, m.confidence ?? 0.7)), date: s.currentDate, ...(promiseId ? { promiseId } : {}) }
  list.push(mem)
  if (list.length > AI.memoriesPerCharacter) {
    // evict the lowest-scoring one that is neither important nor a promise; if all are protected, the oldest protected one
    const cand = list.filter(x => x.id !== mem.id)
    const weak = cand.filter(x => x.importance < AI.keepImportance && !x.promiseId)
    const pool = weak.length ? weak : cand
    const out = pool.reduce((a, b) => (memoryScore(a, s.currentDate) <= memoryScore(b, s.currentDate) ? a : b))
    list.splice(list.indexOf(out), 1)
  }
  return mem
}

const fold = (c: AiConversation) => {
  const old = c.turns.splice(0, AI.turnsFolded)
  const bit = old.filter(t => t.role === 'player').map(t => t.text.slice(0, 70)).join(' · ')
  c.summary = (c.summary ? c.summary + ' | ' : '') + `${old[0]?.date ?? ''}: ${bit}`
  if (c.summary.length > AI.summaryMax) c.summary = '…' + c.summary.slice(-AI.summaryMax)
}

export function characterExists(s: GameState, id: string) { return s.members.some(m => m.id === id) || s.politicians.some(p => p.id === id) }

/** Record one exchange. The only entry point that writes `GameState.ai`. */
export function recordTurn(s: GameState, t: TurnInput) {
  if (!characterExists(s, t.charId)) throw new GameError('דמות לא קיימת', 'bad_target')
  const ai = ensureAi(s)
  if (!ai.convos[t.charId] && Object.keys(ai.convos).length >= AI.maxCharacters) throw new GameError('יותר מדי שיחות פתוחות. מחקו שיחה ישנה.', 'limit')
  const c = (ai.convos[t.charId] ??= { charId: t.charId, turns: [], summary: '', lastDate: s.currentDate, count: 0 })
  c.turns.push({ role: 'player', text: t.player.slice(0, AI.turnTextMax), date: s.currentDate }, { role: 'char', text: t.reply.slice(0, AI.turnTextMax), date: s.currentDate, source: t.source })
  c.lastDate = s.currentDate; c.count++
  while (c.turns.length > AI.turnsKept) fold(c)
  let pid: string | undefined
  const mine = s.career61 && s.career && s.members.some(m => m.id === t.charId)
  if (t.promise && mine) {
    const open = s.career61!.pledges.filter(p => p.status === 'open' && p.memberId === t.charId && p.dir === 'mine').length
    if (open < 3) {
      const pl = addPledge(s, { memberId: t.charId, dir: 'mine', kind: 'favor', text: t.promise.slice(0, AI.memoryTextMax), dueDate: addMonths(s.currentDate, AI.promiseMonths), reliable: true })
      pid = pl.id; logEvent(s, 'player', 'promise', `הבטחה בשיחה: ${pl.text}`)
    }
  }
  if (t.promise && s.career61) makePromise(s, t.charId, t.promise, pid)
  for (const m of t.memories.slice(0, AI.memoriesPerTurn)) addMemory(s, t.charId, m)
  if (pid) addMemory(s, t.charId, { kind: 'relationship', text: `השחקן הבטיח: ${t.promise}`, importance: 5, confidence: 1 }, pid)
}

export function clearConversation(s: GameState, charId: string) { if (s.ai) { delete s.ai.convos[charId]; delete s.ai.memories[charId] } }
export function forgetMemory(s: GameState, charId: string, id: string) { const l = s.ai?.memories[charId]; if (l) s.ai!.memories[charId] = l.filter(m => m.id !== id) }

/** Replace the character's LAST reply (retry). No new memory, promise or proposal: only the wording changes. */
export function retryReply(s: GameState, charId: string, reply: string, source: 'llm' | 'template') {
  const c = s.ai?.convos[charId]; const last = c?.turns[c.turns.length - 1]
  if (!c || !last || last.role !== 'char') throw new GameError('אין תשובה להחלפה.', 'bad_input')
  last.text = reply.slice(0, AI.turnTextMax); last.source = source
}
