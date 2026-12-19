import { toJSONSchema, type z } from 'zod'

/** One place for the Anthropic Messages call (BYOK, browser → provider). Never logs or returns the key; errors are classified, not echoed. */
export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>
export const API_URL = 'https://api.anthropic.com/v1/messages'
export const API_HOST = 'https://api.anthropic.com'
export const API_VERSION = '2023-06-01'
export const MODELS = [{ id: 'claude-haiku-5-5', label: 'Haiku 5.5 (ברירת מחדל, זול)' }, { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5' }] as const

export type LlmErrorKind = 'invalid_key' | 'no_access' | 'unknown_model' | 'rate_limit' | 'no_credit' | 'bad_request' | 'server' | 'network' | 'parse'
export const ERROR_TEXT: Record<LlmErrorKind, string> = {
  invalid_key: 'המפתח אינו תקין (401). בדקו שהעתקתם אותו במלואו.',
  no_access: 'אין למפתח הרשאה (403). ייתכן שהוא מוגבל או שהארגון חסום.',
  unknown_model: 'המודל אינו מוכר או אינו זמין למפתח (404). בחרו מודל אחר.',
  rate_limit: 'חריגה ממגבלת הקצב (429). נסו שוב בעוד דקה.',
  no_credit: 'אין יתרת קרדיט בחשבון ה-API. מנוי Claude Pro אינו כולל קרדיט API; יש להוסיף קרדיט ב-Console.',
  bad_request: 'הבקשה נדחתה (400). בדקו את שם המודל.',
  server: 'שגיאת שרת אצל הספק. נסו שוב מאוחר יותר.',
  network: 'שגיאת רשת: אין חיבור לספק (או שהדפדפן חוסם את הבקשה).',
  parse: 'המודל החזיר תשובה שאינה בפורמט הנדרש.',
}
export interface LlmError { kind: LlmErrorKind; status?: number; message: string }
export interface LlmOk { ok: true; text: string; toolInput?: unknown; stopReason?: string }
export type LlmResult = LlmOk | { ok: false; error: LlmError }
const err = (kind: LlmErrorKind, status?: number): { ok: false; error: LlmError } => ({ ok: false, error: { kind, status, message: ERROR_TEXT[kind] } })

export function classify(status: number, body: unknown): LlmErrorKind {
  const b = body as { error?: { type?: string; message?: string } } | null; const t = `${b?.error?.type ?? ''} ${b?.error?.message ?? ''}`.toLowerCase()
  if (/credit|balance|billing/.test(t)) return 'no_credit'
  if (status === 401) return 'invalid_key'; if (status === 403) return 'no_access'; if (status === 404) return 'unknown_model'; if (status === 429) return 'rate_limit'
  if (status === 402) return 'no_credit'; if (status >= 500) return 'server'; return 'bad_request'
}

export interface CallOpts { apiKey: string; model: string; system: string; user: string; maxTokens: number; tool?: { name: string; description: string; schema: z.ZodType }; fetchImpl?: FetchLike; onTruncated?: () => void }
/** A single request. No retries here: network and 4xx errors are never retried immediately. */
export async function callAnthropic(o: CallOpts): Promise<LlmResult> {
  const doFetch: FetchLike = o.fetchImpl ?? ((u, i) => fetch(u, i) as never)
  const body: Record<string, unknown> = { model: o.model, max_tokens: o.maxTokens, system: o.system, messages: [{ role: 'user', content: o.user }] }
  if (o.tool) { body.tools = [{ name: o.tool.name, description: o.tool.description, input_schema: toJsonSchema(o.tool.schema) }]; body.tool_choice = { type: 'tool', name: o.tool.name } }
  let res: Awaited<ReturnType<FetchLike>>
  try { res = await doFetch(API_URL, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': o.apiKey, 'anthropic-version': API_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) }) } catch { return err('network') }
  let j: unknown = null; try { j = await res.json() } catch { /* body optional on errors */ }
  if (!res.ok) return err(classify(res.status, j), res.status)
  const r = j as { content?: { type: string; text?: string; input?: unknown }[]; stop_reason?: string }
  if (r.stop_reason === 'max_tokens') o.onTruncated?.()
  const tu = (r.content ?? []).find(c => c.type === 'tool_use')
  return { ok: true, text: (r.content ?? []).map(c => (c.type === 'text' ? c.text ?? '' : '')).join(''), toolInput: tu?.input, stopReason: r.stop_reason }
}
function toJsonSchema(s: z.ZodType): Record<string, unknown> { const j = toJSONSchema(s, { target: 'draft-7', io: 'input' }) as Record<string, unknown>; delete j.$schema; return j }

/** Structured result: tool input if present, else the first JSON object in the text. Throws only on a schema/format error. */
export function parseOutput<T>(r: LlmOk, schema: z.ZodType<T>): T {
  if (r.toolInput !== undefined) return schema.parse(r.toolInput)
  const m = r.text.match(/\{[\s\S]*\}/); if (!m) throw new Error('parse'); return schema.parse(JSON.parse(m[0]))
}
/** Up to 2 attempts, and a second one ONLY when the first failed on schema parsing. Returns the value, or the classified error. */
export async function callStructured<T>(o: CallOpts & { schema: z.ZodType<T> }): Promise<{ ok: true; value: T } | { ok: false; error: LlmError }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await callAnthropic(o); if (!r.ok) return r
    try { return { ok: true, value: parseOutput(r, o.schema) } } catch { /* schema error: retry once */ }
  }
  return err('parse')
}

/** Settings "בדיקת חיבור": a tiny real request that reports the real failure class (never the key). */
export async function testConnection(cfg: { apiKey: string; model: string }, fetchImpl?: FetchLike): Promise<{ ok: boolean; message: string; kind?: LlmErrorKind }> {
  if (!cfg.apiKey) return { ok: false, message: 'לא הוזן מפתח.' }
  const r = await callAnthropic({ apiKey: cfg.apiKey, model: cfg.model, system: 'Reply with the single word: ok', user: 'ping', maxTokens: 16, fetchImpl })
  return r.ok ? { ok: true, message: `החיבור תקין (מודל ${cfg.model}).` } : { ok: false, message: r.error.message, kind: r.error.kind }
}
