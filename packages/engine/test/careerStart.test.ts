import { describe, expect, it } from 'vitest';
import { ARCHETYPES, createGame, defaultConfig, step } from '../src';

const base = (over: Parameters<typeof defaultConfig>[1]) =>
  defaultConfig(7, { scenario: 'israel2026', ...over });

describe('career starting positions', () => {
  it('branch head starts as the active chair of the chosen party in their city', () => {
    const s = createGame(base({ archetype: 'branch_head', startPartyKey: 'democrats' }));
    const pl = s.characters[s.playerId]!;
    const party = Object.values(s.parties).find((p) => p.key === 'democrats')!;
    expect(pl.partyId).toBe(party.id);
    expect(pl.positions.some((p) => p.kind === 'branch_chair' && p.toWeek === undefined)).toBe(true);
    const chairs = Object.values(s.characters).filter((c) =>
      c.positions.some(
        (p) =>
          p.kind === 'branch_chair' &&
          p.toWeek === undefined &&
          p.partyId === party.id &&
          p.branchCity === pl.city,
      ),
    );
    expect(chairs.map((c) => c.id)).toEqual([pl.id]);
  });
  it('adviser and youth leader start inside a party; commentator stays unaffiliated', () => {
    const a = createGame(base({ archetype: 'party_adviser', startPartyKey: 'likud' }));
    expect(a.characters[a.playerId]!.partyId).toBeTruthy();
    const y = createGame(base({ archetype: 'youth_leader', startPartyKey: 'democrats' }));
    expect(y.characters[y.playerId]!.positions.length).toBeGreaterThan(0);
    const c = createGame(base({ archetype: 'commentator' }));
    expect(c.characters[c.playerId]!.partyId).toBeUndefined();
  });
  it('rejects a start party that the archetype requires but is missing or closed', () => {
    expect(() => createGame(base({ archetype: 'branch_head' }))).toThrow();
    expect(() => createGame(base({ archetype: 'branch_head', startPartyKey: 'nope' }))).toThrow();
  });
  it('every archetype has a Hebrew name, and start archetypes declare a position', () => {
    for (const a of Object.values(ARCHETYPES)) expect(a.nameHe.length).toBeGreaterThan(0);
    expect(ARCHETYPES.branch_head.start).toBe('branch_chair');
  });
  it('a game started as branch head plays on deterministically', () => {
    const run = () => {
      let s = createGame(base({ archetype: 'branch_head', startPartyKey: 'democrats' }));
      for (let i = 0; i < 8; i++) s = step(s, { type: 'END_WEEK' }).state;
      return JSON.stringify(s.characters[s.playerId]);
    };
    expect(run()).toBe(run());
  });
});
