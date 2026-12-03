import { describe, expect, it } from 'vitest';
import {
  createGame,
  defaultConfig,
  loadSave,
  makeSave,
  replay,
  step,
  SaveError,
  type Command,
} from '../src';

describe('save', () => {
  const cfg = defaultConfig(7);
  const cmds: Command[] = Array.from({ length: 6 }, () => ({ type: 'END_WEEK' }) as Command);
  const play = () => {
    let s = createGame(cfg);
    for (const c of cmds) s = step(s, c).state;
    return s;
  };
  it('round-trips and matches replay', () => {
    const state = play();
    const file = makeSave({ state, config: cfg, commands: cmds }, '2026-01-01T00:00:00Z');
    const back = loadSave(JSON.parse(JSON.stringify(file)));
    const norm = (x: unknown): unknown => JSON.parse(JSON.stringify(x)); // JSON turns -0 into 0
    expect(norm(back.state)).toEqual(norm(state));
    expect(norm(replay(cfg, cmds))).toEqual(norm(state));
  });
  it('rejects a tampered file with a Hebrew reason', () => {
    const file = makeSave({ state: play(), config: cfg, commands: cmds }, '2026-01-01T00:00:00Z');
    const bad = { ...file, payload: file.payload.replace('"week":6', '"week":7') };
    try {
      loadSave(bad);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(SaveError);
      expect((e as SaveError).reasonHe.length).toBeGreaterThan(3);
    }
  });
});
