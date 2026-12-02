/** Generated feedback tones (Web Audio). No audio files, works offline. */
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    return ctx;
  } catch {
    return null;
  }
}

export type SoundKind = 'correct' | 'wrong' | 'complete' | 'tick';

const PATTERNS: Record<SoundKind, [number, number][]> = {
  correct: [[660, 0.08], [880, 0.1]],
  wrong: [[220, 0.16]],
  complete: [[523, 0.1], [659, 0.1], [784, 0.16]],
  tick: [[1000, 0.03]],
};

export function playSound(kind: SoundKind) {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  let t = c.currentTime;
  for (const [freq, dur] of PATTERNS[kind]) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    t += dur;
  }
}
