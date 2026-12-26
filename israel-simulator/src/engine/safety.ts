import type { GameState } from '../types'
import { realNames } from './roster'

/**
 * Real-person safety (docs/spec/03). Text that mentions a REAL person must not contain criminal acts, sexual content, racism,
 * violence, health conditions or death. Used on every narrative output (LLM or template) before it is displayed.
 */
export const BLOCKLIST: string[] = [
  'פשע', 'פלילי', 'כתב אישום', 'נאשם', 'הורשע', 'מאסר', 'שוחד', 'מרמה', 'הונאה', 'גניבה', 'חקירה במשטרה', 'מין', 'מיני', 'אונס', 'הטרדה', 'פורנו',
  'גזען', 'גזענות', 'נאצי', 'הרג', 'רצח', 'אלימות', 'תקף', 'דקר', 'ירה ב', 'מחלה', 'סרטן', 'אושפז', 'בבית חולים', 'מצבו הרפואי', 'התקף לב', 'מת ', 'מתה ', 'מוות', 'נפטר', 'הלוויה', 'התאבד', 'שחיתות', 'מקבל כספים', 'שיחה פרטית', 'כוונה סודית', 'נטייה',
]
export const SAFE_NOTE = 'לגבי אדם אמיתי: אסור לכתוב על מעשה פלילי, תוכן מיני, גזענות, אלימות, מצב בריאותי או מוות. רק עניינים פוליטיים כלליים ומחלוקות מדיניות.'

export const mentionsReal = (text: string, s: Pick<GameState, 'members' | 'politicians'>): string[] => [...realNames(s as GameState)].filter(n => n && text.includes(n))
/** Hebrew word-start match (optional one-letter prefixes) so that e.g. a name containing "מין" is not a hit. */
const re = (w: string) => new RegExp(`(^|[^\u05D0-\u05EA])[והבלמשכ]{0,2}${w.trim()}${/\s$/.test(w) ? '(?![\u05D0-\u05EA])' : ''}`) // a trailing space in the list means "whole word"
const PATTERNS = BLOCKLIST.map(w => ({ w, r: re(w) }))
export const blocked = (text: string): string[] => PATTERNS.filter(p => p.r.test(text)).map(p => p.w)

/** true when the text may be shown. Text without a real person is only checked for being non-empty. */
export function isSafe(text: string, s: Pick<GameState, 'members' | 'politicians'>): boolean {
  if (!text.trim()) return false
  const names = mentionsReal(text, s)
  if (names.length === 0) return true
  return blocked(names.reduce((t, n) => t.split(n).join(' '), text)).length === 0
}
