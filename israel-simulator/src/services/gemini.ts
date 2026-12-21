import type { FetchLike } from '../narrative/api'

/** Direct browser → Google Generative Language API with the player's own device-local key (never stored in saves / exports / the bundle). */
export const GEMINI_MODEL = 'gemini-2.5-flash'
export const GEMINI_HOST = 'https://generativelanguage.googleapis.com'
export interface GeminiOpts { apiKey: string; model: string; system: string; user: string; maxTokens?: number; fetchImpl?: FetchLike }
export type GeminiResult = { ok: true; json: unknown } | { ok: false; status?: number; message: string }
const STATUS: Record<number, string> = { 400: 'הבקשה נדחתה (400): בדקו את שם המודל.', 401: 'המפתח אינו תקין.', 403: 'אין למפתח הרשאה.', 404: 'המודל אינו זמין למפתח.', 429: 'חריגה ממגבלת הקצב.' }
export async function callGeminiJson(o: GeminiOpts): Promise<GeminiResult> {
  const doFetch: FetchLike = o.fetchImpl ?? ((u, i) => fetch(u, i) as never)
  const body = { systemInstruction: { parts: [{ text: o.system }] }, contents: [{ role: 'user', parts: [{ text: o.user }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8, maxOutputTokens: o.maxTokens ?? 600, thinkingConfig: { thinkingBudget: 0 } } }
  let res: Awaited<ReturnType<FetchLike>>
  try { res = await doFetch(`${GEMINI_HOST}/v1beta/models/${encodeURIComponent(o.model)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': o.apiKey }, body: JSON.stringify(body) }) } catch { return { ok: false, message: 'שגיאת רשת: אין חיבור לספק.' } }
  let j: unknown = null; try { j = await res.json() } catch { /* optional */ }
  if (!res.ok) return { ok: false, status: res.status, message: STATUS[res.status] ?? (res.status >= 500 ? 'שגיאת שרת אצל הספק.' : 'הבקשה נכשלה.') }
  const text = ((j as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates?.[0]?.content?.parts ?? []).map(p => p.text ?? '').join('')
  const m = text.match(/\{[\s\S]*\}/); if (!m) return { ok: false, message: 'התשובה אינה בפורמט JSON.' }
  try { return { ok: true, json: JSON.parse(m[0]) } } catch { return { ok: false, message: 'התשובה אינה בפורמט JSON.' } }
}
