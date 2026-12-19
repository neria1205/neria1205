import type { MemoryInput } from '../engine/aichat'
import type { ChatContext } from './context'

/** Offline / fallback conversation: deterministic, in the character's voice. Also extracts memories from the PLAYER's own words. */
const has = (t: string, ...r: RegExp[]) => r.some(x => x.test(t))
const TOPICS: [RegExp, string][] = [[/ביטחון|צבא|מלחמה/, 'ביטחון'], [/כלכל|מסים|יוקר|תקציב/, 'כלכלה'], [/דת|הלכה|חרד|גיוס/, 'דת ומדינה'], [/משפט|בג"?ץ|שופט/, 'מערכת המשפט'], [/חברה|דיור|בריאות|חינוך/, 'חברה']]
export const PROMISE_RE = /(אני )?(מבטיח|מבטיחה|מתחייב|מתחייבת|אתמוך בך|אעמוד בזה)/
export const detectPromise = (line: string): string | undefined => (PROMISE_RE.test(line) ? line.slice(0, 140) : undefined)
const hash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 } return h }

export function templateReply(c: ChatContext, count: number): string {
  const l = c.playerLine; const pick = <T,>(a: T[]) => a[hash(c.card.name + l + count) % a.length]
  const idl = c.card.ideology ? c.card.ideology.slice(0, 40) : ''; const want = (c.card.wants[0] ?? '').replace(/^שאיפה: /, '')
  const warm = c.card.trust >= 60; const cold = c.card.trust < 35
  const mem = c.memories[0] ? ` אני זוכר/ת ש${c.memories[0].replace(/^השחקן /, 'אמרת: ').slice(0, 90)}.` : ''
  let body: string
  if (has(l, PROMISE_RE)) body = pick(warm ? ['אני רושם/ת לפניי את ההבטחה. אני מקווה שתעמדו בה.', 'טוב לשמוע. אבל אני שופט/ת לפי מעשים, לא מילים.'] : ['הבטחות כבר שמעתי. תראו לי מעשים.', 'נראה אם תעמדו בזה. אין לי סיבה להאמין עדיין.'])
  else if (has(l, /תמכו|תצביע|בעד|להצטרף|ברית|קואליציה/)) body = c.card.redLines.length && !warm ? `אני לא מבטיח/ה כלום. ${c.card.redLines[0]}, ואם זה על הפרק – התשובה תהיה שלילית.` : pick(['אני פתוח/ה לשמוע, אבל המפלגה שלי קובעת קווים.', 'זה תלוי במה שיוצע בפועל. בואו נדבר פרטים.'])
  else if (has(l, /איום|אכריח|אסיים לך|אחסל/)) body = 'איומים לא עובדים עליי. אם רוצים לדבר, נדבר בכבוד.'
  else if (has(l, /שלום|היי|מה נשמע|בוקר|ערב/)) body = pick(['שלום. בוא/י לעניין, הזמן קצר.', 'שלום, טוב לראות אותך. על מה רצית לדבר?'])
  else body = pick(['אני שומע/ת. תפרט/י מה בדיוק אתה/ה מציע/ה.', 'נקודה מעניינת. איפה זה פוגש את מה שחשוב למפלגה שלי?', 'אני אחשוב על זה. בינתיים, ספר/י לי עוד.'])
  const meet = c.meeting ? { yes: ' ההצעה שלך מתקבלת אצלי בברכה.', maybe: ' אני עוד לא סגור/ה על זה.', no: ' אני לא יכול/ה לעמוד מאחורי זה.' }[c.meeting.outcome] ?? '' : ''
  const need = c.meeting && has(l, /תמכו|תצביע|בעד|ברית|הצעה|חוק|עסקה|מוכן/) ? (want ? ` מה שחשוב לי עכשיו: ${want.slice(0, 60)}.` : idl ? ` אני פועל/ת לפי העמדות של ${c.card.party} (${idl}).` : '') : ''
  body += meet + need
  const tone = cold ? 'בקצרה: ' : warm ? '' : ''
  return `${tone}${body}${cold ? '' : mem}`.trim()
}
export function extractMemories(line: string, who: string): MemoryInput[] {
  const out: MemoryInput[] = []
  const pr = detectPromise(line)
  if (pr) out.push({ kind: 'relationship', text: `השחקן הבטיח: ${pr.slice(0, 100)}`, importance: 5, confidence: 0.9 })
  for (const [r, t] of TOPICS) if (r.test(line)) { out.push({ kind: 'political', text: `השחקן העלה בשיחה עם ${who} את נושא ${t}`, importance: 3, confidence: 0.8 }); break }
  if (/איום|אכריח|אחסל/.test(line)) out.push({ kind: 'relationship', text: 'השחקן נקט שפה מאיימת', importance: 4, confidence: 0.9 })
  return out
}
