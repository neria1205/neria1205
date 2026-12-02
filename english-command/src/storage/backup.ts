import type { AppData, VocabItem } from '../types';
import { uid } from '../lib/id';
import { normalizeTerm } from '../engine/srs';
import { migrate, MigrationError } from './migrations';
import { MAX_ATTEMPTS, MAX_COBE_SESSIONS, MAX_SESSIONS } from './schema';
import { sanitizeAppData } from './validate';

export const BACKUP_FORMAT = 'english-command-backup';
export const BACKUP_VERSION = 1;
/** Hard limit to avoid freezing the UI on absurd files. */
export const MAX_BACKUP_BYTES = 15 * 1024 * 1024;

export interface BackupEnvelope {
  format: typeof BACKUP_FORMAT;
  backupVersion: number;
  exportedAt: string;
  app: 'ENGLISH COMMAND';
  schemaVersion: number;
  data: AppData;
}

export function createBackup(data: AppData, now: Date = new Date()): BackupEnvelope {
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    app: 'ENGLISH COMMAND',
    schemaVersion: data.schemaVersion,
    data,
  };
}

export function backupFileName(now: Date = new Date()): string {
  const d = now.toISOString().slice(0, 16).replace(/[:T]/g, '-');
  return `english-command-backup-${d}.json`;
}

export interface BackupPreview {
  exportedAt: string | null;
  schemaVersion: number;
  counts: {
    vocab: number;
    attempts: number;
    sessions: number;
    cobeAnswers: number;
    cobeSessions: number;
    customTexts: number;
    achievements: number;
  };
  xpTotal: number;
  /** Vocabulary terms that already exist in the current data. */
  duplicateVocab: number;
  /** Records whose id exists in current data with different content. */
  conflictingIds: number;
  /** Records with identical ids and content (would be skipped on merge). */
  identicalRecords: number;
}

export type ParseResult =
  | { ok: false; errors: string[] }
  | { ok: true; data: AppData; preview: BackupPreview; warnings: string[] };

/**
 * Parses and validates a backup file. Never throws. On failure, returns
 * Hebrew error messages and the current data is untouched.
 */
export function parseBackup(text: string, current: AppData, now: Date = new Date()): ParseResult {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, errors: ['הקובץ גדול מדי (מעל 15MB) ואינו נראה כגיבוי של האפליקציה.'] };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['הקובץ אינו קובץ JSON תקין. ייתכן שהוא פגום או שנבחר קובץ אחר.'] };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: ['מבנה הקובץ אינו מוכר.'] };
  }
  const env = raw as Record<string, unknown>;
  if (env.format !== BACKUP_FORMAT) {
    return { ok: false, errors: ['הקובץ אינו גיבוי של ENGLISH COMMAND (חסר סימון פורמט מתאים).'] };
  }
  if (typeof env.backupVersion !== 'number' || env.backupVersion > BACKUP_VERSION) {
    return { ok: false, errors: ['גרסת הגיבוי חדשה יותר מגרסת האפליקציה. עדכנו את האפליקציה ונסו שוב.'] };
  }
  if (typeof env.data !== 'object' || env.data === null || Array.isArray(env.data)) {
    return { ok: false, errors: ['בקובץ הגיבוי חסרים נתוני המשתמש.'] };
  }
  // Check the file's own content: migrations add default sections.
  const known = ['vocab', 'attempts', 'xp', 'profile', 'settings'];
  if (!known.some((k) => k in (env.data as Record<string, unknown>))) {
    return { ok: false, errors: ['בקובץ לא נמצאו מקטעי נתונים מוכרים.'] };
  }
  let migrated: Record<string, unknown>;
  try {
    migrated = migrate(env.data as Record<string, unknown>).data;
  } catch (e) {
    return { ok: false, errors: [e instanceof MigrationError ? e.message : 'שדרוג נתוני הגיבוי נכשל.'] };
  }
  const { data, issues } = sanitizeAppData(migrated, now);
  const preview = buildPreview(data, current, typeof env.exportedAt === 'string' ? env.exportedAt : null);
  return { ok: true, data, preview, warnings: issues };
}

function sameJson(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function buildPreview(incoming: AppData, current: AppData, exportedAt: string | null): BackupPreview {
  const curTerms = new Set(Object.values(current.vocab).map((v) => normalizeTerm(v.term)));
  const duplicateVocab = Object.values(incoming.vocab).filter((v) => curTerms.has(normalizeTerm(v.term))).length;
  let conflictingIds = 0;
  let identical = 0;
  const check = <T extends { id: string }>(inc: T[], cur: T[]) => {
    const map = new Map(cur.map((c) => [c.id, c]));
    for (const r of inc) {
      const c = map.get(r.id);
      if (!c) continue;
      if (sameJson(c, r)) identical++;
      else conflictingIds++;
    }
  };
  check(Object.values(incoming.vocab), Object.values(current.vocab));
  check(incoming.attempts, current.attempts);
  check(incoming.sessions, current.sessions);
  check(incoming.cobeAnswers, current.cobeAnswers);
  check(incoming.cobeSessions, current.cobeSessions);
  check(incoming.customTexts, current.customTexts);
  return {
    exportedAt,
    schemaVersion: incoming.schemaVersion,
    counts: {
      vocab: Object.keys(incoming.vocab).length,
      attempts: incoming.attempts.length,
      sessions: incoming.sessions.length,
      cobeAnswers: incoming.cobeAnswers.length,
      cobeSessions: incoming.cobeSessions.length,
      customTexts: incoming.customTexts.length,
      achievements: Object.keys(incoming.achievements).length,
    },
    xpTotal: incoming.xp.total,
    duplicateVocab,
    conflictingIds,
    identicalRecords: identical,
  };
}

export interface MergeReport {
  added: { vocab: number; attempts: number; sessions: number; cobeAnswers: number; cobeSessions: number; customTexts: number };
  duplicatesSkipped: number;
  conflictsResolved: number;
  xpAdded: number;
}

function pickBetterVocab(a: VocabItem, b: VocabItem): VocabItem {
  const winner =
    a.successfulRecalls !== b.successfulRecalls
      ? a.successfulRecalls > b.successfulRecalls ? a : b
      : Date.parse(a.updatedAt) >= Date.parse(b.updatedAt) ? a : b;
  const errs = [...a.errorHistory, ...b.errorHistory];
  const seen = new Set<string>();
  const errorHistory = errs
    .filter((e) => (seen.has(e.at) ? false : (seen.add(e.at), true)))
    .sort((x, y) => Date.parse(x.at) - Date.parse(y.at))
    .slice(-25);
  return { ...winner, errorHistory };
}

function unionById<T extends { id: string }>(cur: T[], inc: T[], report: MergeReport, key: keyof MergeReport['added']): T[] {
  const map = new Map(cur.map((c) => [c.id, c]));
  const out = [...cur];
  for (const r of inc) {
    const c = map.get(r.id);
    if (!c) {
      out.push(r);
      map.set(r.id, r);
      report.added[key]++;
    } else if (sameJson(c, r)) {
      report.duplicatesSkipped++;
    } else {
      // Conflicting id: keep both by giving the incoming record a new id.
      const copy = { ...r, id: uid(String(key).slice(0, 2)) };
      out.push(copy);
      report.conflictsResolved++;
      report.added[key]++;
    }
  }
  return out;
}

/** Safe merge: current data is the base; incoming records are added, never silently overwritten. */
export function mergeAppData(current: AppData, incoming: AppData): { data: AppData; report: MergeReport } {
  const report: MergeReport = {
    added: { vocab: 0, attempts: 0, sessions: 0, cobeAnswers: 0, cobeSessions: 0, customTexts: 0 },
    duplicatesSkipped: 0,
    conflictsResolved: 0,
    xpAdded: 0,
  };

  // Vocabulary: matched by normalized term.
  const vocab: Record<string, VocabItem> = { ...current.vocab };
  const byTerm = new Map(Object.values(vocab).map((v) => [normalizeTerm(v.term), v]));
  for (const inc of Object.values(incoming.vocab)) {
    const existing = byTerm.get(normalizeTerm(inc.term));
    if (existing) {
      const merged = pickBetterVocab(existing, inc);
      const kept = { ...merged, id: existing.id };
      if (sameJson(existing, kept)) report.duplicatesSkipped++;
      else report.conflictsResolved++;
      vocab[existing.id] = kept;
      byTerm.set(normalizeTerm(inc.term), kept);
    } else {
      let item = inc;
      if (vocab[item.id]) {
        item = { ...item, id: uid('v') };
        report.conflictsResolved++;
      }
      vocab[item.id] = item;
      byTerm.set(normalizeTerm(item.term), item);
      report.added.vocab++;
    }
  }

  // Attempts: union by id (identical ids are the same attempt).
  const attIds = new Set(current.attempts.map((a) => a.id));
  const newAttempts = incoming.attempts.filter((a) => {
    if (attIds.has(a.id)) {
      report.duplicatesSkipped++;
      return false;
    }
    return true;
  });
  report.added.attempts = newAttempts.length;
  const attempts = [...current.attempts, ...newAttempts].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-MAX_ATTEMPTS);

  const itemStats = { ...current.itemStats };
  for (const [k, s] of Object.entries(incoming.itemStats)) {
    if (!itemStats[k] || s.attempts > itemStats[k].attempts) itemStats[k] = s;
  }

  // XP: only events whose keys are new are added (prevents double counting).
  const newEvents = incoming.xp.events.filter((e) => !current.xp.keys[e.key]);
  report.xpAdded = newEvents.reduce((s, e) => s + e.amount, 0);
  const events = [...current.xp.events, ...newEvents].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-600);
  const keys = { ...incoming.xp.keys, ...current.xp.keys };
  const total = current.xp.total + report.xpAdded;

  const daily = { ...current.daily };
  for (const [day, d] of Object.entries(incoming.daily)) {
    const c = daily[day];
    daily[day] = c
      ? {
          xp: Math.max(c.xp, d.xp),
          activeMs: Math.max(c.activeMs, d.activeMs),
          answers: Math.max(c.answers, d.answers),
          sprints: Math.max(c.sprints, d.sprints),
          cobeXpSessions: Math.max(c.cobeXpSessions, d.cobeXpSessions),
          answerXp: Math.max(c.answerXp, d.answerXp),
        }
      : d;
  }

  const later = (incoming.streak.lastActiveDate ?? '') > (current.streak.lastActiveDate ?? '') ? incoming.streak : current.streak;
  const streak = { ...later, best: Math.max(current.streak.best, incoming.streak.best) };

  const achievements = { ...current.achievements };
  for (const [k, v] of Object.entries(incoming.achievements)) {
    if (!achievements[k] || Date.parse(v) < Date.parse(achievements[k])) achievements[k] = v;
  }

  const r = current.records;
  const ir = incoming.records;
  const records = {
    bestArenaStreak: Math.max(r.bestArenaStreak, ir.bestArenaStreak),
    bestUnseenScore: Math.max(r.bestUnseenScore, ir.bestUnseenScore),
    bestCobeScore: Math.max(r.bestCobeScore, ir.bestCobeScore),
    fastestSprintMs:
      r.fastestSprintMs === null ? ir.fastestSprintMs : ir.fastestSprintMs === null ? r.fastestSprintMs : Math.min(r.fastestSprintMs, ir.fastestSprintMs),
    longestDailyStreak: Math.max(r.longestDailyStreak, ir.longestDailyStreak),
    bestDayXp: Math.max(r.bestDayXp, ir.bestDayXp),
  };

  // Personal answers: skip exact duplicates by topic+text.
  const answerSig = new Set(current.cobeAnswers.map((a) => `${a.topic}|${a.text.trim()}`));
  const incomingAnswers = incoming.cobeAnswers.filter((a) => {
    if (answerSig.has(`${a.topic}|${a.text.trim()}`)) {
      report.duplicatesSkipped++;
      return false;
    }
    return true;
  });

  const unseen = { ...current.unseen };
  for (const [k, u] of Object.entries(incoming.unseen)) {
    const c = unseen[k];
    unseen[k] = c
      ? { bestScore: Math.max(c.bestScore, u.bestScore), completions: Math.max(c.completions, u.completions), lastMode: Date.parse(u.lastAt) > Date.parse(c.lastAt) ? u.lastMode : c.lastMode, lastAt: Date.parse(u.lastAt) > Date.parse(c.lastAt) ? u.lastAt : c.lastAt }
      : u;
  }

  const basics = { ...current.basics };
  for (const [k, b] of Object.entries(incoming.basics)) {
    const c = basics[k];
    basics[k] = c ? { bestScore: Math.max(c.bestScore, b.bestScore), completions: Math.max(c.completions, b.completions), lastAt: Date.parse(b.lastAt) > Date.parse(c.lastAt) ? b.lastAt : c.lastAt } : b;
  }

  const data: AppData = {
    ...current,
    basics,
    vocab,
    attempts,
    itemStats,
    xp: { total, events, keys },
    daily,
    streak,
    achievements,
    records,
    sessions: unionById(current.sessions, incoming.sessions, report, 'sessions').slice(-MAX_SESSIONS),
    cobeAnswers: unionById(current.cobeAnswers, incomingAnswers, report, 'cobeAnswers'),
    cobeSessions: unionById(current.cobeSessions, incoming.cobeSessions, report, 'cobeSessions').slice(-MAX_COBE_SESSIONS),
    customTexts: unionById(current.customTexts, incoming.customTexts, report, 'customTexts'),
    unseen,
  };
  return { data, report };
}
