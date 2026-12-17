import { describe, expect, it } from 'vitest';
import { createGame, defaultConfig, replay, step, type Command } from '@ipg/engine';
import { weekCheckpoints } from './history';

describe('decision history', () => {
  const cfg = defaultConfig(5);
  const cmds: Command[] = [
    { type: 'PLAYER_ACTION', actionId: 'rest', params: {} },
    { type: 'END_WEEK' },
    { type: 'END_WEEK' },
    { type: 'END_WEEK' },
  ];
  it('groups commands per week with replay checkpoints', () => {
    const w = weekCheckpoints(cmds);
    expect(w.map((x) => x.startIdx)).toEqual([0, 2, 3]);
    expect(w[0]!.labels).toHaveLength(1);
    expect(w[1]!.labels).toHaveLength(0);
  });
  it('rewinding via replay of the prefix equals the state at that point', () => {
    let s = createGame(cfg);
    const snaps: string[] = [JSON.stringify(s)];
    for (const c of cmds) {
      s = step(s, c).state;
      snaps.push(JSON.stringify(s));
    }
    const norm = (x: string): unknown => JSON.parse(x);
    for (const k of [0, 2, 3])
      expect(norm(JSON.stringify(replay(cfg, cmds.slice(0, k))))).toEqual(norm(snaps[k]!));
  });
});
