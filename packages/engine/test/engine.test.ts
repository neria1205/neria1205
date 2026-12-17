import { describe, expect, it } from 'vitest';
import { content } from '@ipg/content';
import {
  createGame,
  createRng,
  defaultConfig,
  memoryWeight,
  step,
  type Command,
  type GameState,
} from '../src';
import { ACTIONS } from '../src/actions';

function fnv(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16);
}
const hash = (s: GameState): string => fnv(JSON.stringify(s));

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}

/** Deterministic pseudo-random command list generated from a seed (not from engine state). */
function commands(state: GameState, n: number, seed: number): Command[] {
  const r = createRng({ seed, cursors: {} }).fork('cmds');
  const cmds: Command[] = [];
  const ids = Object.keys(ACTIONS) as Array<keyof typeof ACTIONS>;
  for (let i = 0; i < n; i++) {
    if (r.chance(0.3)) cmds.push({ type: 'END_WEEK' });
    else
      cmds.push({
        type: 'PLAYER_ACTION',
        actionId: r.pick(ids),
        params: {
          partyId: Object.keys(state.parties)[r.int(0, 2)] as string,
          axis: 'security',
          stance: r.int(-100, 100),
        },
      });
  }
  return cmds;
}

function run(seed: number, cmds: Command[]): GameState {
  let s = createGame(defaultConfig(seed));
  for (const c of cmds) {
    const r = step(s, c);
    s = r.state;
    for (const d of Object.values(s.pendingDecisions)) {
      const t = content.events.find((e) => e.id === d.templateId)!;
      s = step(s, { type: 'RESOLVE_DECISION', decisionId: d.id, optionId: t.options[0]!.id }).state;
    }
  }
  return s;
}

describe('determinism', () => {
  const base = createGame(defaultConfig(42));
  const cmds = commands(base, 50, 7);
  it('same seed + same 50 commands twice -> same state hash', () => {
    expect(hash(run(42, cmds))).toBe(hash(run(42, cmds)));
  });
  it('different seeds differ', () => {
    expect(hash(run(42, cmds))).not.toBe(hash(run(43, cmds)));
  });
  it('step never mutates its input (deep-frozen input)', () => {
    const s = deepFreeze(createGame(defaultConfig(5)));
    expect(() => step(s, { type: 'END_WEEK' })).not.toThrow();
    expect(() => step(s, { type: 'PLAYER_ACTION', actionId: 'rest', params: {} })).not.toThrow();
  });
  it('invalid action returns an error instead of throwing, state unchanged', () => {
    const s = createGame(defaultConfig(5));
    const r = step(s, { type: 'PLAYER_ACTION', actionId: 'branch_activity', params: {} });
    expect(r.errors[0]?.reasonHe).toBeTruthy();
    expect(r.state).toBe(s);
  });
});

describe('rng streams', () => {
  it('adding a draw in stream "polls" does not change stream "events"', () => {
    const a = createRng({ seed: 9, cursors: {} });
    const b = createRng({ seed: 9, cursors: {} });
    a.fork('polls').next();
    a.fork('polls').next();
    const ea = [a.fork('events').next(), a.fork('events').next()];
    const eb = [b.fork('events').next(), b.fork('events').next()];
    expect(ea).toEqual(eb);
  });
});

describe('memory decay', () => {
  it('a memory with half-life 52 is worth half after 52 weeks (hand-computed: 40 * 0.5 = 20)', () => {
    const m = {
      id: 'm',
      holderId: 'a',
      aboutId: 'b',
      week: 0,
      kind: 'helped' as const,
      weight: 40,
      halfLifeWeeks: 52,
      sourceEventId: 'e',
    };
    expect(memoryWeight(m, 52)).toBeCloseTo(20, 9);
    expect(memoryWeight(m, 104)).toBeCloseTo(10, 9);
  });
});

describe('world generation', () => {
  const s = createGame(defaultConfig(1));
  it('has 8 parties, 12 segments, ~60 characters and valid references', () => {
    expect(Object.keys(s.parties)).toHaveLength(8);
    expect(Object.keys(s.segments)).toHaveLength(12);
    const chars = Object.keys(s.characters).length - 1;
    expect(chars).toBeGreaterThanOrEqual(55);
    expect(chars).toBeLessThanOrEqual(70);
    for (const c of Object.values(s.characters)) {
      if (c.partyId) expect(s.parties[c.partyId]).toBeTruthy();
      if (c.campId) expect(s.camps[c.campId]).toBeTruthy();
    }
    for (const p of Object.values(s.parties)) expect(s.characters[p.leaderId]).toBeTruthy();
  });
  it('segment shares sum to 1 and player is 21', () => {
    expect(Object.values(s.segments).reduce((a, b) => a + b.share, 0)).toBeCloseTo(1, 6);
    const pl = s.characters[s.playerId]!;
    expect(Math.floor((0 - pl.birthWeek) / 52.1775)).toBe(21);
  });
});
