import type { CareerState, GameState } from '../types'
import { GameError } from '../types'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import cfg from '../../config/progression.json'

export const careerConfig = cfg
export type CareerActionId = keyof typeof cfg.actions
export const CAREER_ACTIONS: { id: CareerActionId; label: string; hint: string }[] = [
  { id: 'post', label: 'פוסט ברשת', hint: 'זול ומהיר, מעט חשיפה' },
  { id: 'demo', label: 'הפגנה', hint: 'חשיפה גבוהה, מכירים אנשים, מעט סיכון' },
  { id: 'ngo', label: 'פעילות בעמותה', hint: 'בונה קשרים ומוניטין' },
  { id: 'oped', label: 'מאמר דעה', hint: 'חשיפה בינונית-גבוהה' },
  { id: 'joinMovement', label: 'הצטרפות לתנועה', hint: 'מרחיב את רשת הקשרים' },
]

export function startCareer(s: GameState, name: string) {
  const n = name.trim(); if (n.length < 2) throw new GameError('יש להזין שם לדמות.', 'BAD_NAME')
  s.career = { name: n, tier: 1, subStage: '1.1', recognition: 2, network: 0, integrity: 80, apLeft: cfg.actionPointsPerWeek, weeks: 0, history: [{ date: s.currentDate, text: `${n} מתחיל/ה את הדרך כפעיל/ה (1.1).` }] }
  logEvent(s, 'player', 'career', `${n} מתחיל/ה קריירה ציבורית`)
}

export function careerAct(s: GameState, act: CareerActionId) {
  const c = s.career; if (!c) throw new GameError('אין דמות קריירה. התחילו קריירה תחילה.', 'NO_CAREER')
  const a = cfg.actions[act]; if (!a) throw new GameError('פעולה לא מוכרת.', 'BAD_ACTION')
  if (c.apLeft < a.ap) throw new GameError('אין מספיק נקודות פעולה השבוע. התקדמו שבוע.', 'NO_AP')
  c.apLeft -= a.ap
  const rng = new Rng(s)
  c.recognition = round1(clamp(c.recognition + a.recognition * rng.range(0.8, 1.2)))
  c.network = round1(c.network + a.network)
  let text = `${CAREER_ACTIONS.find(x => x.id === act)!.label}: הכרות +${a.recognition}${a.network ? `, קשרים +${a.network}` : ''}`
  if (a.integrityRisk && rng.chance(a.integrityRisk)) { c.integrity = round1(clamp(c.integrity - 8)); c.recognition = round1(Math.max(0, c.recognition - 2)); text += ' · פעולה שנויה במחלוקת פגעה במוניטין.' }
  c.history.unshift({ date: s.currentDate, text }); c.history.length = Math.min(c.history.length, 40)
  logEvent(s, 'player', 'career', text)
  checkAdvance(s)
}

/** Weekly tick: action points refill and recognition slowly fades when the player is inactive. */
export function careerTick(s: GameState, weeks: number) {
  const c = s.career; if (!c || weeks <= 0) return
  c.weeks += weeks
  c.apLeft = cfg.actionPointsPerWeek
  c.recognition = round1(Math.max(0, c.recognition - cfg.decay.recognitionPerWeek * weeks))
}

export function advanceProgress(c: CareerState) {
  return { recognition: clamp((c.recognition / cfg.activist.recognitionToAdvance) * 100), network: clamp((c.network / cfg.activist.networkToAdvance) * 100) }
}

function checkAdvance(s: GameState) {
  const c = s.career!
  if (c.subStage === '1.1' && c.recognition >= cfg.activist.recognitionToAdvance && c.network >= cfg.activist.networkToAdvance) {
    c.subStage = '1.2'
    const t = 'התקדמות: פעיל/ה מוכר/ת עם רשת קשרים – שלב 1.2 (פעיל מפלגה). שאר השלבים ייבנו בשלב 3.'
    c.history.unshift({ date: s.currentDate, text: t }); logEvent(s, 'system', 'career', t)
  }
}
