import { describe, it, expect, beforeEach, vi } from 'vitest'
import { SFX, sfx, sfxCue, sfxOn, sfxPlan, setSfx, sfxSupported, type Cue } from '../src/utils/sfx'
import { buzz } from '../src/utils/haptics'
import { newDefaultGame } from '../src/engine/scenario38'
import type { GameState } from '../src/types'

const mem: Record<string, string> = {}
const created = { ctx: 0, osc: 0, noise: 0, gains: 0, freqs: [] as number[] }
class FakeParam { setValueAtTime(v: number) { created.freqs.push(v) } exponentialRampToValueAtTime() {} }
class FakeCtx { state = 'running'; currentTime = 0; sampleRate = 8000; destination = {}
  constructor() { created.ctx++ } resume() { return Promise.resolve() }
  createGain() { created.gains++; return { gain: new FakeParam(), connect() {} } }
  createOscillator() { created.osc++; return { type: '', frequency: new FakeParam(), connect() {}, start() {}, stop() {} } }
  createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) } }
  createBufferSource() { created.noise++; return { buffer: null, connect() {}, start() {}, stop() {} } } }
beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k]; created.ctx = created.osc = created.noise = created.gains = 0; created.freqs = []
  vi.stubGlobal('localStorage', { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v } })
  vi.stubGlobal('AudioContext', FakeCtx)
  vi.spyOn(performance, 'now').mockReturnValue(0)
})
let clock = 1e6 // module-level throttle state persists across tests, so the fake clock only moves forward
const bump = () => { vi.spyOn(performance, 'now').mockImplementation(() => (clock += 1000)) }

describe('phase 93: sfx', () => {
  it('off by default, device-local preference, no audio context until needed', () => {
    expect(sfxOn()).toBe(false); expect(sfxSupported()).toBe(true); sfx('gavel'); expect(created.ctx).toBe(0)
    setSfx(true); expect(sfxOn()).toBe(true); expect(mem.sfx).toBe('1'); setSfx(false); expect(sfxOn()).toBe(false)
  })
  it('every cue has a non-empty, bounded plan; no cue needs an audio file', () => {
    for (const c of ['tap', 'tick', 'good', 'bad', 'gavel', 'breaking', 'drumroll'] as Cue[]) { const p = sfxPlan(c); expect(p.length, c).toBeGreaterThan(0); for (const t of p) { expect(t.d).toBeGreaterThan(0); expect(t.d).toBeLessThan(0.7); expect(t.g).toBeGreaterThan(0); expect(t.g).toBeLessThanOrEqual(0.6) } }
    expect(JSON.stringify(SFX)).not.toMatch(/\.(mp3|wav|ogg)/)
  })
  it('gavel is a wooden double tap (two thumps + two clicks); drum roll accelerates and swells', () => {
    const g = sfxPlan('gavel'); expect(g.filter(t => !t.noise)).toHaveLength(2); expect(g.filter(t => t.noise)).toHaveLength(2); expect(g.find(t => !t.noise && t.t > 0)!.t).toBeGreaterThan(0.1)
    const d = sfxPlan('drumroll'); expect(d).toHaveLength(SFX.cues.drumroll.taps); expect(d[d.length - 1].g).toBeGreaterThan(d[0].g)
    const gap1 = d[1].t - d[0].t; const gapN = d[d.length - 1].t - d[d.length - 2].t; expect(gapN).toBeLessThan(gap1)
  })
  it('breaking is a rising newsroom chime; bad is lower than good', () => {
    const b = sfxPlan('breaking'); expect(b[b.length - 1].f!).toBeGreaterThan(b[0].f!); expect(sfxPlan('bad')[0].f!).toBeLessThan(sfxPlan('good')[0].f!)
  })
  it('plays through Web Audio when on, throttles repeats, and stays silent when off', () => {
    setSfx(true); bump(); sfx('gavel'); expect(created.ctx).toBe(1); expect(created.osc).toBe(2); expect(created.noise).toBe(2)
    sfx('good'); expect(created.osc).toBe(4); expect(created.ctx).toBe(1)
    clock += 1e6; vi.spyOn(performance, 'now').mockReturnValue(clock); sfx('tick'); const n = created.osc; vi.spyOn(performance, 'now').mockReturnValue(clock + 10); sfx('tick'); expect(created.osc).toBe(n)
    setSfx(false); bump(); sfx('bad'); expect(created.osc).toBe(n)
  })
  it('never throws without Web Audio', () => { setSfx(true); vi.stubGlobal('AudioContext', undefined); expect(sfxSupported()).toBe(false); expect(() => sfx('gavel')).not.toThrow() })
  it('buzz() plays the synced tone (independent of the vibration setting)', () => {
    setSfx(true); bump(); buzz('good'); expect(created.osc).toBe(2); buzz('bad'); expect(created.osc).toBe(4); expect(mem.haptics).toBeUndefined()
  })
  it('cues from world changes: nemesis move / clock / severe crisis = breaking, government formed = gavel', () => {
    const prev: GameState = newDefaultGame('t', 3); const mk = (kind: string, text: string, source: 'ai' | 'system' = 'ai'): GameState => ({ ...prev, log: [...prev.log, { seq: (prev.log.at(-1)?.seq ?? 0) + 1, date: prev.currentDate, source, kind, text }] })
    expect(sfxCue(prev, prev)).toBeUndefined()
    expect(sfxCue(prev, mk('nemesis', 'יריב מושבע: דליפה'))).toBe('breaking'); expect(sfxCue(prev, mk('nemesis', 'מישהו הפך ליריב'))).toBeUndefined()
    expect(sfxCue(prev, mk('clock', 'שעון מתקתק', 'system'))).toBe('breaking'); expect(sfxCue(prev, mk('government', 'הממשלה הוקמה בראשות X', 'system'))).toBe('gavel')
    const ev = { ...prev.events[0] ?? { id: 'e1', title: 't', background: '', category: 'security', status: 'pending', history: [], actors: [], options: [] }, id: 'ev-x', severity: 'high' } as never
    expect(sfxCue(prev, { ...prev, events: [...prev.events, ev], currentEventId: 'ev-x' })).toBe('breaking')
  })
})
