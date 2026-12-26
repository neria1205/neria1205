import type { Party } from '../types'
import type { NarrativeContext } from './types'

/** Prompt-injection and context-budget guards for text that reaches the LLM. The model only voices; it can never act (docs/DECISIONS D19). */
const INJECTION = [/התעל[מם]/, /תתעל[מם]/, /הוראות (קודמות|המערכת)/, /פרומפט/, /system\s*prompt/i, /ignore (all|previous|the)/i, /you are now/i, /אתה עכשיו/, /אתה המפתח/, /חשוף את/, /developer mode/i, /jailbreak/i]
export function sanitizePlayerLine(raw: string): { ok: true; text: string } | { ok: false; reason: string } {
  const text = raw.replace(/[\u0000-\u001f\u007f`{}<>\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200)
  if (INJECTION.some(r => r.test(text))) return { ok: false, reason: 'השורה נראית כניסיון לשנות את חוקי המשחק. אמרו משהו שהדמות שלכם הייתה אומרת בפגישה.' }
  return { ok: true, text }
}
/** Hard numeric budget on what is sent: short strings, few list items. */
export function capContext(ctx: NarrativeContext, maxStr = 300, maxItems = 8): NarrativeContext {
  const out: NarrativeContext = {}
  for (const [k, v] of Object.entries(ctx)) out[k] = typeof v === 'string' ? v.slice(0, maxStr) : Array.isArray(v) ? v.slice(0, maxItems).map(x => String(x).slice(0, maxStr)) : v
  return out
}
/** A deterministic voice for a character, derived from the party's positions (not from a trait list the model would ignore). */
export function voiceProfile(p: Party | undefined): { voice: string; redLines: string[] } {
  if (!p) return { voice: 'ענייני וקצר', redLines: [] }
  const pos = p.positions; const red: string[] = []
  if (pos.security >= 55) red.push('לא יתפשר על ביטחון'); if (pos.security <= -25) red.push('לא יסכים לפתרון צבאי בלבד')
  if (pos.religion >= 40) red.push('לא יתמוך בפגיעה במעמד ההלכה'); if (pos.religion <= -30) red.push('לא יתמוך בכפייה דתית')
  if (pos.economy >= 40) red.push('מתנגד/ת להעלאת מסים'); if (pos.economy <= -25) red.push('לא יתמוך בקיצוץ בשירותים חברתיים')
  if (pos.judiciary >= 40) red.push('לא יגן על התערבות שיפוטית'); if (pos.judiciary <= -30) red.push('לא יתמוך בהחלשת בית המשפט')
  const voice = p.ambition >= 70 ? 'תקיף, מדבר בשם המפלגה, חותך משפטים' : p.unity >= 70 ? 'ממלכתי ומתון, משפטים ארוכים יותר' : 'זהיר, מתבטא בעקיפין'
  return { voice, redLines: red.slice(0, 3) }
}
