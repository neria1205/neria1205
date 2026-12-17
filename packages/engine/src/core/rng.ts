export interface RngState {
  seed: number;
  cursors: Record<string, number>;
}

function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Counter-based mulberry32: draw k of stream `name` depends only on (seed, name, k). */
function draw(seed: number, name: string, k: number): number {
  let a = ((seed ^ hashStr(name)) + Math.imul(k, 0x6d2b79f5)) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  a = (t ^ (t >>> 14)) >>> 0;
  return a / 4294967296;
}

export interface Stream {
  next(): number;
  int(a: number, b: number): number;
  normal(mu: number, sigma: number): number;
  pick<T>(arr: readonly T[]): T;
  weighted<T>(items: ReadonlyArray<{ item: T; weight: number }>): T;
  shuffle<T>(arr: readonly T[]): T[];
  chance(p: number): boolean;
}

export interface Rng {
  fork(name: string): Stream;
}

export function createRng(state: RngState): Rng {
  return {
    fork(name: string): Stream {
      const next = (): number => {
        const k = (state.cursors[name] ?? 0) + 1;
        state.cursors[name] = k;
        return draw(state.seed, name, k);
      };
      const stream: Stream = {
        next,
        int: (a, b) => a + Math.floor(next() * (b - a + 1)),
        normal: (mu, sigma) => {
          const u1 = Math.max(next(), 1e-12);
          const u2 = next();
          return mu + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        },
        pick: (arr) => {
          if (arr.length === 0) throw new Error('pick from empty array');
          return arr[Math.floor(next() * arr.length)] as (typeof arr)[number];
        },
        weighted: (items) => {
          const total = items.reduce((s, i) => s + Math.max(0, i.weight), 0);
          if (items.length === 0) throw new Error('weighted from empty array');
          let r = next() * total;
          for (const it of items) {
            r -= Math.max(0, it.weight);
            if (r < 0) return it.item;
          }
          return (items[items.length - 1] as (typeof items)[number]).item;
        },
        shuffle: (arr) => {
          const out = [...arr];
          for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(next() * (i + 1));
            [out[i], out[j]] = [out[j] as (typeof out)[number], out[i] as (typeof out)[number]];
          }
          return out;
        },
        chance: (p) => next() < p,
      };
      return stream;
    },
  };
}

export function hashSeed(s: string): number {
  return hashStr(s);
}

/** Stateless deterministic stream used for lazy hydration keyed by an id. */
export function streamFromKey(seed: number, key: string): Stream {
  const local: RngState = { seed, cursors: {} };
  return createRng(local).fork(key);
}
