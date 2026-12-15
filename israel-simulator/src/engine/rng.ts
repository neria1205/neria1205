/** Seeded, reproducible PRNG (mulberry32). State lives in GameState.rngState so saves are reproducible. */
export function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) >>> 0
  const newState = t
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, newState]
}

/** Mutable RNG facade that writes its state back into an owning object. */
export class Rng {
  constructor(private holder: { rngState: number }) {}
  next(): number {
    const [v, s] = nextRandom(this.holder.rngState)
    this.holder.rngState = s
    return v
  }
  range(min: number, max: number): number { return min + this.next() * (max - min) }
  int(min: number, max: number): number { return Math.floor(this.range(min, max + 1)) }
  chance(p: number): boolean { return this.next() < p }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)] }
  /** weighted pick; items with weight<=0 are never chosen */
  weighted<T>(items: { item: T; weight: number }[]): T | null {
    const total = items.reduce((a, b) => a + Math.max(0, b.weight), 0)
    if (total <= 0) return null
    let r = this.next() * total
    for (const it of items) { r -= Math.max(0, it.weight); if (r <= 0) return it.item }
    return items[items.length - 1].item
  }
}
