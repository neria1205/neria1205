import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { CSP } from '../vite.csp'
import { callStructured, classify, ERROR_TEXT, MODELS, testConnection, type FetchLike } from '../src/narrative/api'
import { llmReply, ChatReplySchema } from '../src/ai/llm'
import { exportSave } from '../src/engine/validate'
import { newDefaultGame } from '../src/engine/scenario38'
import { buildChatContext } from '../src/ai/context'
import { DEFAULT_NARRATIVE } from '../src/narrative/types'
import { AnthropicProvider } from '../src/narrative/anthropic'

const SRC = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const files = Object.keys(SRC); const readFileSync = (f: string, _e?: string) => SRC[f.startsWith('/') ? f : '/' + f]
const KEY = 'sk-ant-TESTSECRET-123456'
const resp = (status: number, body: unknown): FetchLike => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body })
const textOk = (t: string, stop = 'end_turn') => ({ content: [{ type: 'text', text: t }], stop_reason: stop })

describe('B9 XSS / CSP / key hygiene', () => {
  it('no innerHTML / dangerouslySetInnerHTML / document.write / eval anywhere in src', () => {
    for (const f of files) { const t = readFileSync(f, 'utf8'); expect(t, f).not.toMatch(/dangerouslySetInnerHTML|\.innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/) }
  })
  it('no console output in src except the key-free truncation warning', () => {
    for (const f of files) for (const l of readFileSync(f, 'utf8').split('\n')) if (/console\.(log|error|info|debug|warn)/.test(l)) expect(l, f).toContain('[ai] stop_reason=max_tokens')
  })
  it('the key is never interpolated into a message, log or error', () => {
    for (const f of ['src/narrative/api.ts', 'src/narrative/anthropic.ts', 'src/ai/llm.ts']) { const t = readFileSync(f, 'utf8'); expect(t.replace(/'x-api-key': o\.apiKey/, ''), f).not.toMatch(/\$\{[^}]*apiKey|\+\s*[\w.]*apiKey/) }
  })
  it('CSP limits connect-src to self + the API host and forbids objects/frames/forms', () => {
    expect(CSP).toContain("connect-src 'self' https://api.anthropic.com https://generativelanguage.googleapis.com"); expect(CSP).toContain("object-src 'none'"); expect(CSP).toContain("frame-src 'none'"); expect(CSP).toContain("form-action 'none'")
    expect(CSP.match(/connect-src [^;]*/)![0]).not.toContain('*')
  })
  it('an export / save never contains the API key', async () => {
    const w = newDefaultGame('x', 1)
    // the key lives only in the device-local narrative store; even if it was typed into a chat line it is not part of the world
    const text = exportSave(w, '2026-01-01'); expect(text).not.toContain(KEY); expect(text).not.toMatch(/apiKey|x-api-key/)
    const ctx = buildChatContext(w, w.members.find(m => m.status === 'active')!.id, 'שלום', undefined)
    expect(JSON.stringify(ctx ?? {})).not.toContain(KEY)
  })
  it('the request carries the key only in the x-api-key header; errors never echo it', async () => {
    let init: { headers: Record<string, string>; body: string } | undefined
    const f: FetchLike = async (_u, i) => { init = i; return { ok: false, status: 401, json: async () => ({ error: { type: 'authentication_error', message: `invalid x-api-key ${KEY}` } }) } }
    const r = await testConnection({ apiKey: KEY, model: 'claude-haiku-5-5' }, f)
    expect(init!.headers['x-api-key']).toBe(KEY); expect(init!.body).not.toContain(KEY); expect(JSON.stringify(r)).not.toContain(KEY)
  })
})

describe('B10 models', () => {
  it('Haiku 5.5 is the default and Sonnet 5.5 is offered', () => { expect(DEFAULT_NARRATIVE.model).toBe('claude-haiku-5-5'); expect(MODELS.map(m => m.id)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5']) })
})

describe('B10 connection test shows the real error', () => {
  const T = (status: number, body: unknown = {}) => testConnection({ apiKey: KEY, model: 'm' }, resp(status, body))
  it.each([[401, 'invalid_key'], [403, 'no_access'], [404, 'unknown_model'], [429, 'rate_limit'], [500, 'server'], [400, 'bad_request']] as const)('HTTP %i → %s', async (st, kind) => {
    const r = await T(st); expect(r.ok).toBe(false); expect(r.kind).toBe(kind); expect(r.message).toBe(ERROR_TEXT[kind])
  })
  it('no credit is recognised from the error body (400 invalid_request)', async () => {
    const r = await T(400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API' } }); expect(r.kind).toBe('no_credit'); expect(r.message).toContain('קרדיט')
  })
  it('network failure', async () => { const r = await testConnection({ apiKey: KEY, model: 'm' }, async () => { throw new TypeError('Failed to fetch') }); expect(r.kind).toBe('network') })
  it('success', async () => { const r = await T(200, textOk('ok')); expect(r.ok).toBe(true); expect(r.message).toContain('תקין') })
  it('classify is pure', () => { expect(classify(401, null)).toBe('invalid_key') })
})

describe('B10 structured output and retry rules', () => {
  const S = z.object({ text: z.string().min(5) })
  const run = (f: FetchLike) => callStructured({ apiKey: KEY, model: 'm', system: 's', user: 'u', maxTokens: 100, tool: { name: 't', description: 'd', schema: S }, schema: S, fetchImpl: f })
  it('sends a tool definition with tool_choice and reads tool_use input', async () => {
    let body: Record<string, unknown> = {}
    const r = await run(async (_u, i) => { body = JSON.parse(i.body); return { ok: true, status: 200, json: async () => ({ content: [{ type: 'tool_use', input: { text: 'שלום עולם' } }], stop_reason: 'tool_use' }) } })
    expect(r).toEqual({ ok: true, value: { text: 'שלום עולם' } })
    expect((body.tools as { name: string; input_schema: { properties: object } }[])[0].input_schema.properties).toHaveProperty('text'); expect(body.tool_choice).toEqual({ type: 'tool', name: 't' })
  })
  it('falls back to JSON in text when no tool_use block is returned', async () => { expect(await run(resp(200, textOk('{"text":"שלום עולם"}')))).toEqual({ ok: true, value: { text: 'שלום עולם' } }) })
  it('retries ONCE on a schema error', async () => {
    let n = 0; const r = await run(async () => { n++; return { ok: true, status: 200, json: async () => textOk(n === 1 ? 'not json' : '{"text":"שלום עולם"}') } })
    expect(n).toBe(2); expect(r.ok).toBe(true)
    let m = 0; const r2 = await run(async () => { m++; return { ok: true, status: 200, json: async () => textOk('still not json') } }); expect(m).toBe(2); expect(r2.ok).toBe(false)
  })
  it('never retries on network or 4xx/5xx errors', async () => {
    for (const mk of [() => { throw new TypeError('x') }, null] as const) { /* both below */ void mk }
    let n = 0; await run(async () => { n++; throw new TypeError('offline') }); expect(n).toBe(1)
    for (const st of [400, 401, 403, 404, 429, 500]) { let k = 0; await run(async () => { k++; return { ok: false, status: st, json: async () => ({}) } }); expect(k, String(st)).toBe(1) }
  })
  it('chat reply: tool_use works, a network error falls back (null) with a single call, max_tokens is 1200 and truncation is reported', async () => {
    const w = newDefaultGame('x', 1); const id = w.members.find(m => m.status === 'active')!.id
    const ctx = buildChatContext(w, id, 'שלום, מה שלומך היום?')!
    const st = { ...DEFAULT_NARRATIVE, enabled: true, apiKey: KEY }
    let body: { max_tokens: number } = { max_tokens: 0 }
    const ok = await llmReply(ctx, { settings: st, fetchImpl: async (_u, i) => { body = JSON.parse(i.body); return { ok: true, status: 200, json: async () => ({ content: [{ type: 'tool_use', input: { reply: 'שלום, טוב לשמוע ממך.', memories: [] } }], stop_reason: 'end_turn' }) } } })
    expect(ok?.reply).toContain('שלום'); expect(body.max_tokens).toBe(1200)
    let calls = 0; expect(await llmReply(ctx, { settings: st, fetchImpl: async () => { calls++; throw new TypeError('offline') } })).toBeNull(); expect(calls).toBe(1)
    expect(ChatReplySchema.safeParse({ reply: 'שלום גם לך.' }).success).toBe(true)
  })
  it('truncation (stop_reason max_tokens) calls the hook', async () => {
    let t = 0; await callStructured({ apiKey: KEY, model: 'm', system: 's', user: 'u', maxTokens: 10, schema: S, fetchImpl: resp(200, { content: [{ type: 'text', text: '{"text":"שלום עולם"}' }], stop_reason: 'max_tokens' }), onTruncated: () => { t++ } }); expect(t).toBe(1)
  })
  it('narrative provider throws only a classified kind (no key)', async () => {
    const p = new AnthropicProvider({ apiKey: KEY, model: 'm' }, resp(401, {}))
    await expect(p.generate('headline', {}, S)).rejects.toThrow('invalid_key')
  })
})
