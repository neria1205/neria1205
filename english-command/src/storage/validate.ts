import type {
  BasicsProgress,
  AppData,
  Attempt,
  CobeSessionRecord,
  CustomTextRecord,
  DailyLog,
  Domain,
  ItemStat,
  PersonalAnswer,
  SessionRecord,
  UnseenProgress,
  VocabItem,
  XpEvent,
} from '../types';
import { DOMAINS } from '../types';
import { isValidDayKey } from '../lib/dates';
import { createDefaultData, defaultProfile, defaultRecords, defaultSettings, MAX_ATTEMPTS, MAX_COBE_SESSIONS, MAX_SESSIONS } from './schema';

/**
 * Sanitizes untrusted data (localStorage or an imported backup) into a valid
 * AppData object. Invalid records are dropped and reported; nothing invalid
 * is ever let through to the app.
 */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isIso = (v: unknown): v is string => isStr(v) && !Number.isNaN(Date.parse(v));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const VOCAB_STATUSES = ['new', 'learning', 'needs_review', 'learned', 'mastered'];
const VOCAB_SOURCES = ['mechanism', 'unseen', 'manual', 'sprint', 'basics'];
const SESSION_KINDS = ['sprint', 'arena', 'unseen', 'cobe', 'vocab-review'];
const COBE_TOPICS = ['background', 'education', 'leadership', 'interests', 'hobbies', 'experience', 'future'];
const UNSEEN_MODES = ['guided', 'independent', 'exam'];

export function isVocabItem(v: unknown): v is VocabItem {
  if (!isObj(v)) return false;
  return (
    isStr(v.id) && v.id.length > 0 &&
    isStr(v.term) && v.term.trim().length > 0 && v.term.length <= 120 &&
    isStr(v.hebrew) && v.hebrew.length <= 300 &&
    isStr(v.example) &&
    isStr(v.source) && VOCAB_SOURCES.includes(v.source) &&
    isIso(v.createdAt) && isIso(v.updatedAt) &&
    isStr(v.status) && VOCAB_STATUSES.includes(v.status) &&
    isNum(v.level) && v.level >= 0 && v.level <= 20 &&
    isIso(v.nextReview) &&
    isNum(v.successfulRecalls) && v.successfulRecalls >= 0 &&
    Array.isArray(v.errorHistory) &&
    v.errorHistory.every((e) => isObj(e) && isIso(e.at) && isStr(e.context))
  );
}

export function isAttempt(a: unknown): a is Attempt {
  if (!isObj(a)) return false;
  return (
    isStr(a.id) && isIso(a.at) &&
    isStr(a.domain) && (DOMAINS as string[]).includes(a.domain) &&
    isStr(a.itemId) && isBool(a.correct) &&
    isNum(a.score) && a.score >= 0 && a.score <= 1 &&
    isNum(a.responseMs) && a.responseMs >= 0 &&
    isBool(a.hintUsed) &&
    (a.difficulty === 1 || a.difficulty === 2 || a.difficulty === 3) &&
    isStr(a.sessionId)
  );
}

function isItemStat(s: unknown): s is ItemStat {
  return (
    isObj(s) && isNum(s.attempts) && isNum(s.correct) && isNum(s.streak) && isIso(s.lastSeen) &&
    isBool(s.lastCorrect) && Array.isArray(s.correctDays) && s.correctDays.every(isStr) && isNum(s.hints)
  );
}

function isXpEvent(e: unknown): e is XpEvent {
  return isObj(e) && isStr(e.key) && isIso(e.at) && isNum(e.amount) && e.amount > 0 && e.amount <= 1000 && isStr(e.reason);
}

function isDaily(d: unknown): d is DailyLog {
  return isObj(d) && ['xp', 'activeMs', 'answers', 'sprints', 'cobeXpSessions', 'answerXp'].every((k) => isNum(d[k]) && (d[k] as number) >= 0);
}

function isSession(s: unknown): s is SessionRecord {
  return (
    isObj(s) && isStr(s.id) && isStr(s.kind) && SESSION_KINDS.includes(s.kind) && isIso(s.startedAt) && isIso(s.endedAt) &&
    isNum(s.durationMs) && isNum(s.correct) && isNum(s.total) && isNum(s.xp)
  );
}

function isPersonalAnswer(p: unknown): p is PersonalAnswer {
  return isObj(p) && isStr(p.id) && isStr(p.topic) && COBE_TOPICS.includes(p.topic) && isStr(p.text) && p.text.length <= 5000 && isIso(p.updatedAt);
}

function isCobeSession(c: unknown): c is CobeSessionRecord {
  if (!isObj(c) || !isObj(c.selfCheck)) return false;
  const sc = c.selfCheck;
  return (
    isStr(c.id) && isIso(c.at) && isStr(c.promptId) && isNum(c.speakingMs) && isBool(c.recorded) &&
    isNum(c.score) && c.score >= 0 && c.score <= 100 &&
    ['answeredQuestion', 'usedLinking', 'gaveExamples', 'spokeContinuously', 'stayedOnTopic', 'usedFullTime'].every((k) => isBool(sc[k]))
  );
}

function isUnseenProgress(u: unknown): u is UnseenProgress {
  return isObj(u) && isNum(u.bestScore) && isNum(u.completions) && isStr(u.lastMode) && UNSEEN_MODES.includes(u.lastMode) && isIso(u.lastAt);
}

function isBasicsProgress(u: unknown): u is BasicsProgress {
  return isObj(u) && isNum(u.bestScore) && u.bestScore >= 0 && u.bestScore <= 100 && isNum(u.completions) && u.completions >= 0 && isIso(u.lastAt);
}

function isCustomText(c: unknown): c is CustomTextRecord {
  if (!isObj(c) || !isStr(c.id) || !isIso(c.createdAt) || !isObj(c.passage)) return false;
  const p = c.passage;
  return (
    isStr(p.id) && isStr(p.title) && Array.isArray(p.paragraphs) && p.paragraphs.length > 0 &&
    p.paragraphs.every((x) => isObj(x) && isStr(x.text) && Array.isArray(x.mainIdeaOptions)) &&
    Array.isArray(p.questions) && isObj(p.glossary)
  );
}

export interface SanitizeResult {
  data: AppData;
  /** Hebrew descriptions of dropped or repaired records. */
  issues: string[];
  /** Count of records dropped. */
  dropped: number;
}

function filterArr<T>(raw: unknown, guard: (v: unknown) => v is T, label: string, issues: string[], counter: { n: number }): T[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    issues.push(`המקטע "${label}" אינו רשימה תקינה ולכן לא נטען.`);
    return [];
  }
  const ok = raw.filter(guard);
  const bad = raw.length - ok.length;
  if (bad > 0) {
    counter.n += bad;
    issues.push(`${bad} רשומות לא תקינות הוסרו מהמקטע "${label}".`);
  }
  return ok;
}

function filterRecord<T>(raw: unknown, guard: (v: unknown) => v is T, label: string, issues: string[], counter: { n: number }, keyOk: (k: string) => boolean = () => true): Record<string, T> {
  if (raw === undefined) return {};
  if (!isObj(raw)) {
    issues.push(`המקטע "${label}" אינו תקין ולכן לא נטען.`);
    return {};
  }
  const out: Record<string, T> = {};
  let bad = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (keyOk(k) && guard(v)) out[k] = v;
    else bad++;
  }
  if (bad > 0) {
    counter.n += bad;
    issues.push(`${bad} רשומות לא תקינות הוסרו מהמקטע "${label}".`);
  }
  return out;
}

export function sanitizeAppData(raw: unknown, now: Date = new Date()): SanitizeResult {
  const issues: string[] = [];
  const counter = { n: 0 };
  const base = createDefaultData(now);
  if (!isObj(raw)) return { data: base, issues: ['הנתונים אינם אובייקט תקין.'], dropped: 0 };

  const profileRaw = isObj(raw.profile) ? raw.profile : {};
  const profile = defaultProfile();
  if (profileRaw.level === 'beginner' || profileRaw.level === 'basic' || profileRaw.level === 'exam') profile.level = profileRaw.level;
  if (isStr(profileRaw.displayName)) profile.displayName = profileRaw.displayName.slice(0, 60);
  if (profileRaw.examDate === null || isValidDayKey(profileRaw.examDate)) profile.examDate = (profileRaw.examDate as string | null) ?? null;
  if (isNum(profileRaw.dailyTargetMinutes)) profile.dailyTargetMinutes = clamp(Math.round(profileRaw.dailyTargetMinutes), 5, 90);

  const settingsRaw = isObj(raw.settings) ? raw.settings : {};
  const settings = defaultSettings();
  if (isBool(settingsRaw.sound)) settings.sound = settingsRaw.sound;
  if (settingsRaw.fontScale === 'sm' || settingsRaw.fontScale === 'md' || settingsRaw.fontScale === 'lg' || settingsRaw.fontScale === 'xl') settings.fontScale = settingsRaw.fontScale;
  if (settingsRaw.motion === 'system' || settingsRaw.motion === 'reduce' || settingsRaw.motion === 'full') settings.motion = settingsRaw.motion;
  if (isBool(settingsRaw.questionFirst)) settings.questionFirst = settingsRaw.questionFirst;
  if (isBool(settingsRaw.transcription)) settings.transcription = settingsRaw.transcription;

  const vocab = filterRecord(raw.vocab, isVocabItem, 'אוצר מילים', issues, counter);
  // keys must match ids
  for (const [k, v] of Object.entries(vocab)) {
    if (k !== v.id) {
      delete vocab[k];
      vocab[v.id] = v;
    }
  }

  const attempts = filterArr(raw.attempts, isAttempt, 'ניסיונות', issues, counter).slice(-MAX_ATTEMPTS);
  const itemStats = filterRecord(raw.itemStats, isItemStat, 'סטטיסטיקת פריטים', issues, counter);

  const xpRaw = isObj(raw.xp) ? raw.xp : {};
  const events = filterArr(xpRaw.events, isXpEvent, 'אירועי XP', issues, counter);
  const keys: Record<string, true> = {};
  if (isObj(xpRaw.keys)) for (const k of Object.keys(xpRaw.keys)) if (xpRaw.keys[k] === true) keys[k] = true;
  for (const e of events) keys[e.key] = true;
  const eventsSum = events.reduce((s, e) => s + e.amount, 0);
  let total = isNum(xpRaw.total) && xpRaw.total >= 0 ? Math.floor(xpRaw.total) : eventsSum;
  if (total < eventsSum) {
    issues.push('סך ה-XP היה נמוך מסכום האירועים ותוקן.');
    total = eventsSum;
  }

  const streakRaw = isObj(raw.streak) ? raw.streak : {};
  const streak = {
    current: isNum(streakRaw.current) && streakRaw.current >= 0 ? Math.floor(streakRaw.current) : 0,
    best: isNum(streakRaw.best) && streakRaw.best >= 0 ? Math.floor(streakRaw.best) : 0,
    lastActiveDate: isValidDayKey(streakRaw.lastActiveDate) ? (streakRaw.lastActiveDate as string) : null,
  };
  streak.best = Math.max(streak.best, streak.current);

  const daily = filterRecord(raw.daily, isDaily, 'יומן יומי', issues, counter, isValidDayKey);
  const sessions = filterArr(raw.sessions, isSession, 'סשנים', issues, counter).slice(-MAX_SESSIONS);

  const achievements: Record<string, string> = {};
  if (isObj(raw.achievements)) for (const [k, v] of Object.entries(raw.achievements)) if (isIso(v)) achievements[k] = v;

  const recordsRaw = isObj(raw.records) ? raw.records : {};
  const records = defaultRecords();
  for (const k of ['bestArenaStreak', 'bestUnseenScore', 'bestCobeScore', 'longestDailyStreak', 'bestDayXp'] as const) {
    const v = recordsRaw[k];
    if (isNum(v) && v >= 0) records[k] = v;
  }
  if (isNum(recordsRaw.fastestSprintMs) && recordsRaw.fastestSprintMs > 0) records.fastestSprintMs = recordsRaw.fastestSprintMs;

  const cobeAnswers = filterArr(raw.cobeAnswers, isPersonalAnswer, 'תשובות אישיות', issues, counter);
  const cobeSessions = filterArr(raw.cobeSessions, isCobeSession, 'אימוני COBE', issues, counter).slice(-MAX_COBE_SESSIONS);
  const unseen = filterRecord(raw.unseen, isUnseenProgress, 'התקדמות בקטעי קריאה', issues, counter);
  const customTexts = filterArr(raw.customTexts, isCustomText, 'טקסטים אישיים', issues, counter);
  const basics = filterRecord(raw.basics, isBasicsProgress, 'התקדמות במסלול מאפס', issues, counter);

  // activeSprint is transient; keep only if structurally sound.
  let activeSprint: AppData['activeSprint'] = null;
  const as = raw.activeSprint;
  if (isObj(as) && isStr(as.id) && Array.isArray(as.tasks) && isNum(as.index) && Array.isArray(as.results) && isNum(as.elapsedMs)) {
    activeSprint = as as unknown as AppData['activeSprint'];
  }

  const data: AppData = {
    schemaVersion: base.schemaVersion,
    createdAt: isIso(raw.createdAt) ? raw.createdAt : base.createdAt,
    updatedAt: isIso(raw.updatedAt) ? raw.updatedAt : base.updatedAt,
    profile,
    settings,
    vocab,
    attempts,
    itemStats,
    xp: { total, events, keys },
    streak,
    daily,
    sessions,
    activeSprint,
    achievements,
    records,
    cobeAnswers,
    cobeSessions,
    unseen,
    customTexts,
    basics,
  };
  return { data, issues, dropped: counter.n };
}

export function domainLabel(d: Domain): string {
  return { vocabulary: 'אוצר מילים', reading: 'הבנת הנקרא', logic: 'לוגיקת שאלות', cobe: 'COBE' }[d];
}
