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

  it('israel2026 scenario: 120 seats, valid references, all parties above threshold', () => {
    const sc = content.scenarios.israel2026;
    expect(sc.parties.reduce((a, p) => a + p.seats26, 0)).toBe(120);
    const keys = new Set(sc.parties.map((p) => p.key));
    for (const p of sc.parties) {
      for (const k of [...p.partners, ...p.rivals])
        expect(keys.has(k), `${p.key}->${k}`).toBe(true);
      expect(Object.keys(p.ideology).sort()).toEqual([...sc.axes].sort());
      expect(p.seats26).toBeGreaterThanOrEqual(4);
    }
    expect(sc.verified).toBe(false);
  });
});
