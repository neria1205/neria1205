import { z } from 'zod';
import { SCHEMA_VERSION, createGame, type PlayerConfig } from '../world/generate';
import { step, type Command } from '../core/step';
import type { GameState } from '../core/types';
import { sha256Hex } from './sha256';

export interface SaveFile {
  format: 'ipg-save';
  schemaVersion: number;
  savedAt: string;
  checksum: string;
  payload: string; // JSON of { state, config, commands }
}
export interface SavePayload {
  state: GameState;
  config: PlayerConfig;
  commands: Command[];
}

export class SaveError extends Error {
  constructor(public readonly reasonHe: string) {
    super(reasonHe);
  }
}

/** Ordered migrations: migrations[n] upgrades payload of schemaVersion n+1 to n+2. */
export const migrations: Array<(p: SavePayload) => SavePayload> = [
  // v1 -> v2: scenario packs (D-029). Existing saves are the fictional pack.
  (p) => ({
    ...p,
    state: { ...p.state, schemaVersion: 2, meta: { ...p.state.meta, scenarioId: 'fictional' } },
  }),
  // v2 -> v3: Knesset count stages are optional and absent in older saves; only the version changes.
  (p) => ({ ...p, state: { ...p.state, schemaVersion: 3 } }),
];

const obj = z.record(z.string(), z.unknown());
const stateSchema = z.object({
  schemaVersion: z.number(),
  meta: obj,
  rng: z.object({ seed: z.number(), cursors: z.record(z.string(), z.number()) }),
  clock: z.object({
    week: z.number(),
    dateISO: z.string(),
    electionWeek: z.number(),
    primariesWeek: z.record(z.string(), z.number()),
  }),
  playerId: z.string(),
  characters: z.record(
    z.string(),
    z.object({
      id: z.string(),
      name: z.string(),
      resources: obj,
      publicImage: obj,
      skills: obj,
      ideology: obj,
    }),
  ),
  parties: z.record(
    z.string(),
    z.object({ id: z.string(), name: z.string(), leaderId: z.string(), listRules: obj }),
  ),
  segments: z.record(
    z.string(),
    z.object({ id: z.string(), share: z.number(), partyLoyalty: z.record(z.string(), z.number()) }),
  ),
  camps: obj,
  relations: obj,
  memories: obj,
  favors: obj,
  promises: obj,
  quotes: obj,
  elections: obj,
  pendingDecisions: obj,
  flags: obj,
  lightMks: obj,
  eventCooldowns: obj,
  polls: z.array(z.unknown()),
  news: z.array(z.unknown()),
  log: z.array(z.unknown()),
  candidacies: z.array(z.unknown()),
  done: z.boolean(),
});
const payloadSchema = z.object({
  state: stateSchema,
  config: obj,
  commands: z.array(z.object({ type: z.string() }).passthrough()),
});
const fileSchema = z.object({
  format: z.literal('ipg-save'),
  schemaVersion: z.number(),
  savedAt: z.string(),
  checksum: z.string(),
  payload: z.string(),
});

export function makeSave(p: SavePayload, savedAt: string): SaveFile {
  const payload = JSON.stringify(p);
  return {
    format: 'ipg-save',
    schemaVersion: SCHEMA_VERSION,
    savedAt,
    checksum: sha256Hex(payload),
    payload,
  };
}

/** checksum -> migrations in order -> Zod. Never returns a partial state: throws SaveError with a Hebrew message. */
export function loadSave(raw: unknown): SavePayload {
  const f = fileSchema.safeParse(raw);
  if (!f.success) throw new SaveError('הקובץ אינו שמירה תקינה של המשחק');
  if (sha256Hex(f.data.payload) !== f.data.checksum)
    throw new SaveError('הקובץ פגום: סכום הביקורת לא תואם');
  if (f.data.schemaVersion > SCHEMA_VERSION)
    throw new SaveError('השמירה נוצרה בגרסה חדשה יותר של המשחק');
  let parsed: unknown;
  try {
    parsed = JSON.parse(f.data.payload);
  } catch {
    throw new SaveError('הקובץ פגום: תוכן לא קריא');
  }
  let p = parsed as SavePayload;
  for (let v = f.data.schemaVersion; v < SCHEMA_VERSION; v++) {
    const m = migrations[v - 1];
    if (!m) throw new SaveError(`חסרה מיגרציה מגרסה ${v}`);
    p = m(p);
  }
  const ok = payloadSchema.safeParse(p);
  if (!ok.success) throw new SaveError('נתוני השמירה אינם עומדים באימות');
  return p;
}

/** Re-run seed + commands from the start (bit-exact determinism check and bug reports). */
export function replay(config: PlayerConfig, commands: Command[]): GameState {
  let s = createGame(config);
  for (const c of commands) s = step(s, c).state;
  return s;
}
