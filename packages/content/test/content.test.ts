import { describe, expect, it } from 'vitest';
import { content } from '../src';

describe('content', () => {
  it('validates through Zod and is internally consistent', () => {
    expect(content.parties).toHaveLength(8);
    expect(content.segments).toHaveLength(12);
    expect(content.characters).toHaveLength(16);
    expect(content.events).toHaveLength(20);
    expect(content.segments.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 6);
    expect(content.parties.reduce((s, p) => s + p.seatTarget, 0)).toBe(120);
    const keys = new Set(content.characters.map((c) => c.key));
    for (const p of content.parties) expect(keys.has(p.leader)).toBe(true);
    for (const c of content.cities)
      expect(Object.values(c.mix).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });
});
