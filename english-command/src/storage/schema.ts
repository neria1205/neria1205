import type { AppData, Records, Settings, Profile } from '../types';

/** Bump when the persisted shape changes, and add a migration in migrations.ts. */
export const CURRENT_SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'english-command:data';
export const PRE_RESTORE_KEY = 'english-command:pre-restore';
export const CORRUPT_PREFIX = 'english-command:corrupt:';

export const MAX_ATTEMPTS = 5000;
export const MAX_SESSIONS = 500;
export const MAX_COBE_SESSIONS = 300;

export function defaultSettings(): Settings {
  return { sound: true, fontScale: 'md', motion: 'system', questionFirst: false, transcription: false };
}

export function defaultProfile(): Profile {
  return { level: null, displayName: '', examDate: null, dailyTargetMinutes: 20 };
}

export function defaultRecords(): Records {
  return {
    bestArenaStreak: 0,
    bestUnseenScore: 0,
    bestCobeScore: 0,
    fastestSprintMs: null,
    longestDailyStreak: 0,
    bestDayXp: 0,
  };
}

export function createDefaultData(now: Date = new Date()): AppData {
  const iso = now.toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: iso,
    updatedAt: iso,
    profile: defaultProfile(),
    settings: defaultSettings(),
    vocab: {},
    attempts: [],
    itemStats: {},
    xp: { total: 0, events: [], keys: {} },
    streak: { current: 0, best: 0, lastActiveDate: null },
    daily: {},
    sessions: [],
    activeSprint: null,
    achievements: {},
    records: defaultRecords(),
    cobeAnswers: [],
    cobeSessions: [],
    unseen: {},
    customTexts: [],
    basics: {},
  };
}
