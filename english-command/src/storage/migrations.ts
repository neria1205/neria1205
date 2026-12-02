import { CURRENT_SCHEMA_VERSION } from './schema';

/**
 * Schema migrations. Each entry upgrades data FROM the key version to key+1.
 * Migrations operate on untyped objects; the result is then sanitized against
 * the current schema (see validate.ts), which fills any missing fields.
 */
export type RawData = Record<string, unknown>;
export type Migration = (data: RawData) => RawData;

export const MIGRATIONS: Record<number, Migration> = {
  /** 0 → 1: data without a schemaVersion (pre-release builds) becomes v1. */
  0: (d) => ({ ...d, schemaVersion: 1 }),
  /** 1 → 2: adds the from-zero track (basics) and the self-reported level. */
  1: (d) => {
    const profile = typeof d.profile === 'object' && d.profile !== null ? { ...(d.profile as Record<string, unknown>) } : {};
    // Existing users already practised exam material, so they are not beginners by default.
    if (!('level' in profile)) profile.level = Array.isArray(d.attempts) && d.attempts.length > 0 ? 'exam' : null;
    return { ...d, profile, basics: typeof d.basics === 'object' && d.basics !== null ? d.basics : {} };
  },
};

export class MigrationError extends Error {
  readonly code: 'future-version' | 'missing-step' | 'invalid';
  constructor(code: MigrationError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

export function readVersion(raw: RawData): number {
  const v = raw.schemaVersion;
  if (v === undefined) return 0;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
    throw new MigrationError('invalid', 'מספר גרסת הנתונים אינו תקין.');
  }
  return v;
}

export function migrate(
  raw: RawData,
  registry: Record<number, Migration> = MIGRATIONS,
  target: number = CURRENT_SCHEMA_VERSION,
): { data: RawData; from: number; applied: number[] } {
  const from = readVersion(raw);
  if (from > target) {
    throw new MigrationError(
      'future-version',
      `הנתונים נוצרו בגרסה חדשה יותר של האפליקציה (גרסה ${from}). עדכנו את האפליקציה ונסו שוב.`,
    );
  }
  let data = { ...raw };
  const applied: number[] = [];
  for (let v = from; v < target; v++) {
    const step = registry[v];
    if (!step) throw new MigrationError('missing-step', `חסר שלב שדרוג מגרסה ${v}.`);
    data = step(data);
    data.schemaVersion = v + 1;
    applied.push(v);
  }
  return { data, from, applied };
}
