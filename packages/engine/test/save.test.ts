import { describe, expect, it } from 'vitest';
import {
  createGame,
  defaultConfig,
  loadSave,
  makeSave,
  replay,
  sha256Hex,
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

describe('migration v1 -> v2', () => {
  it('adds scenarioId=fictional to a v1 payload and loads', () => {
    const cfg2 = defaultConfig(11);
    const state = createGame(cfg2);
    const v1 = JSON.parse(JSON.stringify({ state, config: cfg2, commands: [] }));
    v1.state.schemaVersion = 1;
    delete v1.state.meta.scenarioId;
    const payload = JSON.stringify(v1);
    const file = {
      format: 'ipg-save',
      schemaVersion: 1,
      savedAt: '2026-01-01T00:00:00Z',
      checksum: sha256Hex(payload),
      payload,
    };
    const back = loadSave(file);
    expect(back.state.meta.scenarioId).toBe('fictional');
    expect(back.state.schemaVersion).toBe(3); // migrated through the whole chain
  });
});

describe('migration v2 -> v3', () => {
  it('loads a v2 payload (no countStages) and bumps the version', () => {
    const c = defaultConfig(12);
    const v2 = JSON.parse(JSON.stringify({ state: createGame(c), config: c, commands: [] }));
    v2.state.schemaVersion = 2;
    const payload = JSON.stringify(v2);
    const back = loadSave({
      format: 'ipg-save',
      schemaVersion: 2,
      savedAt: '2026-01-01T00:00:00Z',
      checksum: sha256Hex(payload),
      payload,
    });
    expect(back.state.schemaVersion).toBe(3);
    expect(back.state.meta.scenarioId).toBe('fictional');
  });
});
