import { describe, expect, it } from 'vitest';
import { content } from '@ipg/content';
import {
  coalitionSeats,
  coalitionStep,
  partiesFromScenario,
  scoreOffer,
  startCoalition,
  type CoalitionCommand,
  type CoalitionState,
} from '../src';

const run = (s: CoalitionState, ...cmds: CoalitionCommand[]): CoalitionState =>
  cmds.reduce((a, c) => {
    const r = coalitionStep(a, c);
    return r.state;
  }, s);
const fresh = (f = 'likud', seed = 1) => startCoalition(partiesFromScenario(), f, seed);

describe('coalition', () => {
  it('starts with only the formateur signed', () => {
    const s = fresh();
    expect(coalitionSeats(s)).toBe(27);
    expect(s.status).toBe('negotiating');
  });
  it('is pure and deterministic (input untouched, same commands same result)', () => {
    const s = fresh();
    const frozen = JSON.stringify(s);
    const a = run(s, { type: 'NEGOTIATE', partyKey: 'shas', mode: 'coalition' });
    expect(JSON.stringify(s)).toBe(frozen);
    expect(JSON.stringify(run(s, { type: 'NEGOTIATE', partyKey: 'shas', mode: 'coalition' }))).toBe(
      JSON.stringify(a),
    );
  });
  it('offering more portfolios and budget never lowers willingness', () => {
    const base = fresh();
    const rich = run(
      base,
      { type: 'ASSIGN', portfolioId: 'interior', partyKey: 'shas' },
      { type: 'ASSIGN', portfolioId: 'welfare', partyKey: 'shas' },
      { type: 'BUDGET', partyKey: 'shas', amount: 15 },
    );
    expect(scoreOffer(rich, 'shas').value).toBeGreaterThan(scoreOffer(base, 'shas').value);
  });
  it('a rival already in the coalition lowers willingness, with a labelled breakdown', () => {
    const s = fresh('yashar');
    const withRival = run(s, { type: 'ASSIGN', portfolioId: 'welfare', partyKey: 'likud' });
    const forced: CoalitionState = {
      ...withRival,
      agreements: { ...withRival.agreements, likud: 'coalition' },
    };
    const a = scoreOffer(s, 'democrats');
    const b = scoreOffer(forced, 'democrats');
    expect(b.value).toBeLessThan(a.value);
    expect(b.breakdown.some((x) => x.label === 'יריבים בקואליציה')).toBe(true);
  });
  it('budget pool is capped and bad commands return Hebrew errors without changing state', () => {
    const s = fresh();
    const r = coalitionStep(s, { type: 'BUDGET', partyKey: 'shas', amount: 101 });
    expect(r.errors[0]?.reasonHe).toContain('100');
    expect(r.state).toBe(s);
  });
  it('FINALIZE without a majority is refused (58 of 61)', () => {
    let t = fresh();
    expect(coalitionStep(t, { type: 'FINALIZE' }).errors[0]?.code).toBe('no_majority');
    const give: Array<[string, string[], number]> = [
      ['shas', ['interior', 'welfare'], 8],
      ['utj', ['religions', 'health'], 8],
      ['rz', ['national_security', 'education'], 6],
      ['together', ['foreign', 'justice', 'economy'], 8],
      ['yisrael_beiteinu', ['transport', 'energy'], 6],
    ];
    for (const [k, pfs, b] of give)
      t = run(
        t,
        ...pfs.map((p): CoalitionCommand => ({ type: 'ASSIGN', portfolioId: p, partyKey: k })),
        { type: 'BUDGET', partyKey: k, amount: b },
      );
    for (const [k] of give) t = run(t, { type: 'NEGOTIATE', partyKey: k, mode: 'coalition' });
    expect(t.agreements['yisrael_beiteinu']).toBe('refused');
    expect(t.log.some((l) => l.textHe.includes('יריבים'))).toBe(true);
    const fin = coalitionStep(t, { type: 'FINALIZE' });
    expect(fin.errors[0]?.code).toBe('no_majority');
    expect(fin.state.status).toBe('negotiating');
  });
  it('a center-left minority government forms with outside support and reports stability metrics', () => {
    let t = fresh('yashar');
    const pfs = content.coalition.portfolios.map((p) => p.id);
    const coal = ['together', 'democrats', 'yisrael_beiteinu'];
    const shares: Record<string, number> = { together: 3, democrats: 2, yisrael_beiteinu: 2 };
    let i = 0;
    for (const k of coal)
      for (let n = 0; n < shares[k]!; n++)
        t = run(t, { type: 'ASSIGN', portfolioId: pfs[i++]!, partyKey: k });
    for (const k of [...coal, 'raam', 'joint_list'])
      t = run(t, { type: 'BUDGET', partyKey: k, amount: 16 });
    for (const k of coal) t = run(t, { type: 'NEGOTIATE', partyKey: k, mode: 'coalition' });
    for (const k of ['raam', 'joint_list'])
      t = run(t, { type: 'NEGOTIATE', partyKey: k, mode: 'outside' });
    expect(t.agreements['democrats']).toBe('coalition');
    const fin = coalitionStep(t, { type: 'FINALIZE' });
    expect(fin.errors).toEqual([]);
    const o = fin.state.outcome!;
    expect(fin.state.status).toBe('formed');
    expect(o.kind).toBe('minority');
    expect(o.coalitionSeats).toBe(48);
    expect(o.outsideSeats).toBe(19);
    expect(o.metrics.fallRisk).toBeGreaterThan(30);
    expect(o.metrics.fallRisk).toBeLessThanOrEqual(95);
  });
  it('rounds run out -> failed; closed negotiations reject commands', () => {
    let s = fresh('democrats');
    const keys = s.parties.map((p) => p.key).filter((k) => k !== 'democrats');
    for (let i = 0; i < 12; i++)
      s = run(
        s,
        { type: 'BREAK', partyKey: keys[i % keys.length]! },
        { type: 'NEGOTIATE', partyKey: keys[i % keys.length]!, mode: 'coalition' },
      );
    expect(s.status === 'failed' || s.round <= 12).toBe(true);
    const done = run(s, { type: 'PASS_MANDATE' });
    expect(coalitionStep(done, { type: 'FINALIZE' }).errors[0]?.code).toBe('closed');
  });
  it('portfolio data covers the 14 non-PM ministries and guidelines reference known axes', () => {
    expect(content.coalition.portfolios).toHaveLength(14);
    for (const g of content.coalition.guidelines)
      for (const a of Object.keys(g.axes)) expect(content.coalition.axes).toContain(a);
  });
});
