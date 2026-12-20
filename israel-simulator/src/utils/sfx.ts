import cfgRaw from '../../config/sfx.json'
import type { GameState } from '../types'

/** Phase 93: optional sound effects, all synthesized with the Web Audio API (no audio files). Mirrors haptics.ts:
 *  a device-local localStorage preference (off by default), never part of a save. */
export type Cue = 'tap' | 'tick' | 'good' | 'bad' | 'gavel' | 'breaking' | 'drumroll'
export interface Tone { t: number; f?: number; f2?: number; d: number; type?: OscillatorType; g: number; noise?: boolean }
const SX = cfgRaw as unknown as { volume: number; throttleMs: number; tickEvery: number; closeMargin: number
  cues: Record<Exclude<Cue, 'drumroll'>, Tone[]> & { drumroll: { taps: number; start: number; end: number; f: number; d: number; type: OscillatorType; gFrom: number; gTo: number } } }
export const SFX = SX
const KEY = 'sfx'
export const sfxOn = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export const setSfx = (v: boolean) => { try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* ignore */ } }
type Ctor = new () => AudioContext
const ctor = (): Ctor | undefined => { const w = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }; return w.AudioContext ?? w.webkitAudioContext }
export const sfxSupported = () => !!ctor()

/** The tone list of a cue (pure; the drum roll is a run of accelerating, louder taps). */
export function sfxPlan(cue: Cue): Tone[] {
  if (cue !== 'drumroll') return SX.cues[cue]
  const r = SX.cues.drumroll; const out: Tone[] = []; let t = 0
  for (let i = 0; i < r.taps; i++) { const p = i / Math.max(1, r.taps - 1); out.push({ t, f: r.f, d: r.d, type: r.type, g: r.gFrom + (r.gTo - r.gFrom) * p }); t += r.start + (r.end - r.start) * p }
  return out
}

let ctx: AudioContext | null = null; let noiseBuf: AudioBuffer | null = null; const lastAt: Partial<Record<Cue, number>> = {}
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0)
function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * 0.1)), c.sampleRate); const d = b.getChannelData(0); let x = 12345
  for (let i = 0; i < d.length; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; d[i] = x / 2147483648 - 1 } // deterministic noise
  return (noiseBuf = b)
}
/** Play a cue if sounds are on. Safe everywhere: silently does nothing without Web Audio, with sounds off, or when throttled. */
export function sfx(cue: Cue) {
  if (!sfxOn()) return; const C = ctor(); if (!C) return
  const t0 = now(); if (t0 - (lastAt[cue] ?? -1e9) < SX.throttleMs) return; lastAt[cue] = t0
  try {
    ctx ??= new C(); const c = ctx; if (c.state === 'suspended') void c.resume()
    const at = c.currentTime + 0.005
    for (const tn of sfxPlan(cue)) {
      const g = c.createGain(); const start = at + tn.t; const end = start + tn.d
      g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, tn.g * SX.volume), start + Math.min(0.01, tn.d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, end)
      g.connect(c.destination)
      if (tn.noise) { const s = c.createBufferSource(); s.buffer = noise(c); s.connect(g); s.start(start); s.stop(end) }
      else { const o = c.createOscillator(); o.type = tn.type ?? 'sine'; o.frequency.setValueAtTime(tn.f ?? 440, start); if (tn.f2) o.frequency.exponentialRampToValueAtTime(tn.f2, end); o.connect(g); o.start(start); o.stop(end + 0.02) }
    }
  } catch { /* audio is optional */ }
}

/** Cue for what just happened in the world: a nemesis move or a ticking clock / high-severity crisis → "breaking"; a government formed → "gavel". */
export function sfxCue(prev: GameState, next: GameState): Cue | undefined {
  const last = prev.log?.length ? prev.log[prev.log.length - 1].seq : 0
  const fresh = (next.log ?? []).filter(e => e.seq > last)
  if (fresh.some(e => e.kind === 'nemesis' && e.text.startsWith('יריב מושבע:')) || fresh.some(e => e.kind === 'blackswan') || fresh.some(e => e.kind === 'clock')) return 'breaking'
  if (next.currentEventId && next.currentEventId !== prev.currentEventId) { const ev = next.events.find(e => e.id === next.currentEventId); if (ev && (ev.severity === 'high' || ev.severity === 'critical')) return 'breaking' }
  if (fresh.some(e => e.kind === 'government' && e.text.startsWith('הממשלה הוקמה'))) return 'gavel'
  return undefined
}
