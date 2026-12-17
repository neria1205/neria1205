import { describe, expect, it } from 'vitest';
import { content } from '@ipg/content';
import { createGame, defaultConfig, step, type Command, type GameState } from '../src';

const cfg = (seed: number) => defaultConfig(seed, { scenario: 'israel2026' });
function play(seed: number): GameState {
  let s = createGame(cfg(seed));
  let guard = 0;
  while (!s.done && guard++ < 200) {
    for (const id of Object.keys(s.pendingDecisions)) {
      const tpl = content.events.find((e) => e.id === s.pendingDecisions[id]!.templateId)!;
      s = step(s, {
        type: 'RESOLVE_DECISION',
        decisionId: id,
        optionId: tpl.options[0]!.id,
      } as Command).state;
    }
    s = step(s, { type: 'END_WEEK' }).state;
  }
  return s;
}

describe('israel2026 scenario engine', () => {
  const sc = content.scenarios.israel2026;
  it('creates all 11 real parties with leaders, targets summing to 120', () => {
    const s = createGame(cfg(1));
    expect(s.meta.scenarioId).toBe('israel2026');
    expect(
      Object.values(s.parties)
        .map((p) => p.name)
        .sort(),
    ).toEqual(sc.parties.map((p) => p.name).sort());
    expect(Object.values(s.parties).reduce((a, p) => a + p.seatTarget, 0)).toBe(120);
    for (const p of Object.values(s.parties)) expect(s.characters[p.leaderId]?.partyId).toBe(p.id);
  });
  it('no real-person secrets are generated (D-029)', () => {
    const s = createGame(cfg(2));
    for (const p of Object.values(s.parties))
      expect(s.characters[p.leaderId]!.secrets).toHaveLength(0);
  });
  it('a full no-action game reaches the election with exactly 120 seats and is deterministic', () => {
    const a = play(3);
    const k = a.elections['knesset']!;
    expect(a.done).toBe(true);
    expect(Object.values(k.seats).reduce((x, y) => x + y, 0)).toBe(120);
    for (const id of Object.keys(k.seats)) if (!k.passed.includes(id)) expect(k.seats[id]).toBe(0);
    expect(JSON.stringify(play(3).elections['knesset']!.seats)).toBe(JSON.stringify(k.seats));
  });
  it('first-poll seats track the 26th-Knesset targets on average', () => {
    const sums: Record<string, number> = {};
    for (let seed = 1; seed <= 12; seed++) {
      let s = createGame(cfg(seed));
      for (let w = 0; w < 6 && s.polls.length === 0; w++) s = step(s, { type: 'END_WEEK' }).state;
      expect(s.polls.length).toBeGreaterThan(0);
      const poll = s.polls[s.polls.length - 1];
      if (poll)
        for (const p of Object.values(s.parties))
          sums[p.key] = (sums[p.key] ?? 0) + (poll.seats[p.id] ?? 0);
    }
    for (const p of sc.parties)
      expect(Math.abs((sums[p.key] ?? 0) / 12 - p.seats26)).toBeLessThanOrEqual(3.5);
  });
});

describe('real-person safeguards (D-029)', () => {
  it('generated news and decisions never put real leaders in invented situations', () => {
    const safe = new Set(['election_result', 'primaries_result', 'poll_published']);
    for (const seed of [4, 5, 6]) {
      const s = play(seed);
      const realNames = Object.values(s.characters)
        .filter((c) => c.real)
        .map((c) => c.name);
      expect(realNames.length).toBeGreaterThanOrEqual(11);
      const byId = new Map(s.log.map((e) => [e.id, e]));
      for (const n of s.news) {
        const ev = byId.get(n.eventId);
        if (ev && safe.has(ev.type)) continue;
        for (const name of realNames)
          expect(n.headline, `${ev?.type}: ${n.headline}`).not.toContain(name);
      }
      for (const e of s.log)
        if (e.type.startsWith('event:'))
          for (const id of Object.values((e.payload['bindings'] ?? {}) as Record<string, string>))
            expect(s.characters[id]?.real ?? false).toBe(false);
    }
  });
});

describe('election night count stages', () => {
  it('are monotone, deterministic and end exactly at the final votes', () => {
    const a = play(3).elections['knesset']!;
    const b = play(3).elections['knesset']!;
    expect(a.countStages).toEqual(b.countStages);
    const st = a.countStages!;
    expect(st.map((x) => x.pct)).toEqual([25, 50, 75, 100]);
    expect(st[3]!.votes).toEqual(a.votes);
    for (let i = 1; i < st.length; i++)
      for (const id of Object.keys(a.votes))
        expect(st[i]!.votes[id]!).toBeGreaterThanOrEqual(st[i - 1]!.votes[id]!);
  });
});
