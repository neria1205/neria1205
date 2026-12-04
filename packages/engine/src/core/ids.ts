import type { Stream } from './rng';

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

export function newId(prefix: string, rng: Stream): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALPHABET[Math.floor(rng.next() * ALPHABET.length)];
  return `${prefix}_${s}`;
}
