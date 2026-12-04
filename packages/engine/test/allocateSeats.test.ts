import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { allocateSeats, dHondt } from '../src/election/allocateSeats';
import { lawAt, unverifiedLawFields } from '../src/rules/electionLaw';

const law = lawAt('2027-01-03');
const votes = {
  A: 1180000,
  B: 905000,
  C: 610000,
  D: 402000,
  E: 355000,
  F: 301000,
  G: 268000,
  H: 243000,
  I: 231000,
  J: 176000,
  K: 95000,
};
const agreements: Array<[string, string]> = [
  ['A', 'E'],
  ['B', 'H'],
  ['F', 'G'],
];

describe('allocateSeats golden (SPEC §9)', () => {
  const r = allocateSeats({ votes, agreements, law });
  it('threshold, quota and first allocation', () => {
    // valid = 4,766,000; 4,766,000 * 3.25% = 154,895 -> K (95,000) fails
    expect(r.audit.validVotes).toBe(4766000);
    expect(r.threshold).toBe(154895);
    expect(r.passed).not.toContain('K');
    // passed votes 4,671,000 / 120 = 38,925.0
    expect(r.quota).toBe(38925);
    expect(r.audit.firstTotal).toBe(115);
  });
  it('order of the 5 surplus wins', () => {
    const w = r.audit.rounds.filter((x) => x.stage === 'surplus').map((x) => x.winner);
    // F+G 569000/14, I 231000/6, A+E 1535000/40, B+H 1148000/30, C 610000/16
    expect(w).toEqual(['F', 'I', 'A', 'B', 'C']);
  });
  it('split inside pairs', () => {
    const s = r.audit.rounds.filter((x) => x.stage === 'split').map((x) => x.winner);
    expect(s.sort()).toEqual(['A', 'B', 'G']);
  });
  it('final result', () => {
    expect(r.seats).toEqual({
      A: 31,
      B: 24,
      C: 16,
      D: 10,
      E: 9,
      F: 7,
      G: 7,
      H: 6,
      I: 6,
      J: 4,
      K: 0,
    });
  });
});

describe('allocateSeats degenerate input', () => {
  it('regression: floored quota over-allocation still sums to 120', () => {
    const res = allocateSeats({ votes: { A: 104, B: 17 }, agreements: [], law });
    expect(Object.values(res.seats).reduce((a, b) => a + b, 0)).toBe(120);
  });
});

describe('allocateSeats properties', () => {
  const arb = fc.array(fc.integer({ min: 0, max: 900000 }), { minLength: 2, maxLength: 12 });
  it('sums to 120, below-threshold gets 0, matches d’Hondt without agreements', () => {
    fc.assert(
      fc.property(arb, (arr) => {
        fc.pre(arr.some((v) => v > 0));
        const v: Record<string, number> = {};
        arr.forEach((x, i) => (v[`L${String(i).padStart(2, '0')}`] = x));
        const res = allocateSeats({ votes: v, agreements: [], law });
        const total = Object.values(res.seats).reduce((a, b) => a + b, 0);
        if (res.passed.length === 0) return true;
        expect(total).toBe(120);
        for (const id of Object.keys(v))
          if (!res.passed.includes(id)) expect(res.seats[id]).toBe(0);
        const pv: Record<string, number> = {};
        for (const id of res.passed) pv[id] = v[id] as number;
        const d = dHondt(pv, 120);
        for (const id of res.passed) expect(res.seats[id]).toBe(d[id]);
        return true;
      }),
      { numRuns: 10000 },
    );
  });
});

describe('election law', () => {
  it.todo('all law fields verified (blocked: ' + unverifiedLawFields(law).join(', ') + ')');
});
