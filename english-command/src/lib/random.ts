/** Small seeded PRNG (mulberry32) so generators are deterministic in tests. */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickN<T>(arr: readonly T[], n: number, rng: Rng = Math.random): T[] {
  return shuffle(arr, rng).slice(0, n);
}

/**
 * Places `correct` among `distractors` at a random index, avoiding the
 * positions listed in `avoid` when possible (prevents the correct answer from
 * sitting in the same slot on consecutive questions).
 */
export function placeAnswer<T>(
  correct: T,
  distractors: readonly T[],
  rng: Rng = Math.random,
  avoid: number[] = [],
): { options: T[]; answer: number } {
  const total = distractors.length + 1;
  const allowed = Array.from({ length: total }, (_, i) => i).filter((i) => !avoid.includes(i));
  const pool = allowed.length ? allowed : Array.from({ length: total }, (_, i) => i);
  const answer = pool[Math.floor(rng() * pool.length)];
  const rest = shuffle(distractors, rng);
  const options: T[] = [];
  for (let i = 0, d = 0; i < total; i++) options.push(i === answer ? correct : rest[d++]);
  return { options, answer };
}
