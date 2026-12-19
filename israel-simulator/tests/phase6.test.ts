import { describe, it, expect, vi } from 'vitest'
import 'fake-indexeddb/auto'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { applyRosterMode, generatePerson, realNames, generateMk } from '../src/engine/roster'
import { isSafe, blocked } from '../src/engine/safety'
import { runSim } from '../src/engine/sim'
import { checkConsistency } from '../src/engine/coalition'
import { Rng } from '../src/engine/rng'
import { narrate, clearNarrativeMemory, DEFAULT_NARRATIVE, hashKey } from '../src/narrative'
import { ROSTER_26 } from '../src/data/knesset26'

const op = (w: ReturnType<typeof newDefaultGame>, o: Record<string, unknown>) => applyAction(applyAction(w, { type: 'ARCHITECT_ENTER' }).world, { type: 'ARCHITECT_OP', operation: o }).world

describe('roster modes', () => {
  it('real mode keeps verified members and the disclaimer data', () => {
    const w = newDefaultGame('t', 1); expect(realNames(w).size).toBeGreaterThan(50)
  })
  it('fictional mode leaves no real name, keeps the world consistent', () => {
    const w = newDefaultGame('t', 2); const real = realNames(w); applyRosterMode(w, 'fictional')
    expect(realNames(w).size).toBe(0)
    for (const m of w.members) expect(real.has(m.fullName)).toBe(false)
    for (const p of w.politicians) expect(real.has(p.name)).toBe(false)
    expect(checkConsistency(w)).toEqual([]); expect(w.parties.reduce((a, p) => a + p.seats, 0)).toBe(120)
    expect(new Set(w.parties.map(p => p.hebrewName)).size).toBe(w.parties.length)
  })
  it('fictional world plays 6 years without violations; mixed mode replaces real MKs gradually', () => {
    const f = runSim({ years: 6, seed: 5, roster: 'fictional' }); expect(f.violations).toEqual([])
    const m = runSim({ years: 10, seed: 5, roster: 'mixed' }); expect(m.violations).toEqual([])
    const start = newDefaultGame('x', 5); const before = start.members.filter(x => x.dataSource === 'verified' && x.status === 'active').length
    const after = m.final.members.filter(x => x.dataSource === 'verified' && x.status === 'active').length
    expect(after).toBeLessThan(before)
  }, 120000)
  it('character generator is deterministic, never real, and traits are in range', () => {
    const w = newDefaultGame('t', 3); const a = generatePerson(w, new Rng({ rngState: 7 })); const b = generatePerson(w, new Rng({ rngState: 7 }))
    expect(a).toEqual(b); expect(realNames(w).has(a.name)).toBe(false)
    for (const v of Object.values(a.traits)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100) }
    const p = generateMk(w, new Rng({ rngState: 9 }), 'likud'); expect(p?.background).toBeTruthy(); expect(p?.source).toBe('fictional')
  })
  it('Architect can turn a real character fictional', () => {
    const w = newDefaultGame('t', 4); const real = [...w.politicians].find(p => p.source === 'verified')!
    const w2 = op(w, { op: 'fictionalize', personId: real.id })
    expect(w2.politicians.find(p => p.id === real.id)!.name).not.toBe(real.name); expect(w2.politicians.find(p => p.id === real.id)!.source).toBe('fictional')
    expect(checkConsistency(w2)).toEqual([])
  })
})

describe('real-person safety', () => {
  it('blocks sensitive text about a real person, allows political text and generic text', () => {
    const w = newDefaultGame('t', 1); const name = [...realNames(w)][0]
    expect(isSafe(`${name} נחקר בחשד לשוחד`, w)).toBe(false)
    expect(isSafe(`${name} הצהיר/ה על מדיניות התקציב`, w)).toBe(true)
    expect(isSafe('חבר כנסת בדיוני נחקר בחשד לשוחד', w)).toBe(true); expect(blocked('אלימות')).toContain('אלימות')
  })
  it('event/news source files never hard-code a real person name', () => {
    const names = [...new Set(ROSTER_26.map(r => r.name))].filter(n => n.length > 5)
    const files = import.meta.glob('../src/data/events*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    expect(Object.keys(files).length).toBeGreaterThan(5)
    for (const [f, t] of Object.entries(files)) for (const n of names) expect(t.includes(n), `${f}: ${n}`).toBe(false)
  })
})

describe('narrative layer', () => {
  const w = newDefaultGame('t', 1)
  const ok = (text: string) => vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify({ text }) }] }) }))
  const on = { ...DEFAULT_NARRATIVE, enabled: true, apiKey: 'sk-test' }
  it('works fully offline with the template provider (default)', async () => {
    clearNarrativeMemory(); const r = await narrate('headline', { topic: 'נושא-א' }, w, { settings: DEFAULT_NARRATIVE })
    expect(r.source).toBe('template'); expect(r.text.length).toBeGreaterThan(5)
    expect((await narrate('headline', { topic: 'נושא-א' }, w, { settings: DEFAULT_NARRATIVE })).text).toBe(r.text)
  })
  it('shows LLM text when enabled, caches by hash, sends the key only in the header', async () => {
    clearNarrativeMemory(); const f = ok('כותרת מנוסחת על ידי המודל להצגה')
    const r = await narrate('headline', { topic: 'נושא-ב' }, w, { settings: on, fetchImpl: f as never })
    expect(r.source).toBe('llm'); expect(r.text).toContain('המודל'); expect(f).toHaveBeenCalledTimes(1)
    const call = f.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }]
    expect(call[0]).toContain('api.anthropic.com'); expect(call[1].headers['x-api-key']).toBe('sk-test'); expect(call[1].body).not.toContain('sk-test')
    await narrate('headline', { topic: 'נושא-ב' }, w, { settings: on, fetchImpl: f as never }); expect(f).toHaveBeenCalledTimes(1)
    expect(hashKey('headline', { topic: 'x' })).toBe(hashKey('headline', { topic: 'x' }))
  })
  it('retries once on invalid output, then falls back to the template', async () => {
    clearNarrativeMemory(); const f = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: 'לא JSON' }] }) }))
    const r = await narrate('speech', { topic: 'נושא-ג' }, w, { settings: on, fetchImpl: f as never }); expect(f).toHaveBeenCalledTimes(2); expect(r.source).toBe('template')
    clearNarrativeMemory(); const bad = vi.fn(async () => ({ ok: false, status: 401, json: async () => ({}) }))
    expect((await narrate('speech', { topic: 'נושא-ד' }, w, { settings: on, fetchImpl: bad as never })).source).toBe('template')
  })
  it('rejects unsafe LLM text about a real person', async () => {
    clearNarrativeMemory(); const name = [...realNames(w)][0]
    const r = await narrate('newsReport', { topic: 'נושא-ה' }, w, { settings: on, fetchImpl: ok(`${name} נחקר בחשד לשוחד`) as never }); expect(r.source).toBe('template')
  })
  it('the API key never enters the world state', () => { expect(JSON.stringify(w)).not.toContain('sk-test') })
})
