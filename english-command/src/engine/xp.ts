import type { AppData, DailyLog, Difficulty, XpEvent } from '../types';
import { dayKey, daysBetween } from '../lib/dates';

/**
 * XP rules and anti-exploit protections.
 *
 * Every award has a unique key. A key can be awarded only once, ever, so the
 * same correct answer, sprint or passage cannot be farmed. Keys that end with
 * "@YYYY-MM-DD" are daily keys (re-earnable the next day) and are pruned
 * after a week to keep storage small.
 */
export const XP_RULES = {
  answerByDifficulty: { 1: 5, 2: 8, 3: 12 } as Record<Difficulty, number>,
  /** Answers faster than this are treated as guesses and earn no XP. */
  minResponseMs: 1200,
  hintFactor: 0.5,
  /** Max XP per day from individual answers. */
  dailyAnswerCap: 400,
  vocabReview: 3,
  sprintComplete: 50,
  sprintBonusPerDay: 2,
  unseenFirstCompletion: 30,
  unseenImprovementPerPoint: 1,
  unseenImprovementCap: 40,
  cobeSession: 25,
  cobeMinSpeakingMs: 30_000,
  cobeSessionsPerDay: 3,
  achievement: 20,
} as const;

export const RANKS = [
  { min: 0, en: 'Recruit', he: 'טירון' },
  { min: 300, en: 'Trainee', he: 'חניך' },
  { min: 900, en: 'Advanced', he: 'מתקדם' },
  { min: 2000, en: 'Skilled', he: 'מיומן' },
  { min: 4000, en: 'Expert', he: 'מומחה' },
  { min: 7000, en: 'Examination Master', he: 'מאסטר בחינות' },
] as const;

export function rankFor(totalXp: number) {
  let idx = 0;
  RANKS.forEach((r, i) => {
    if (totalXp >= r.min) idx = i;
  });
  const current = RANKS[idx];
  const next = RANKS[idx + 1] ?? null;
  const progress = next ? (totalXp - current.min) / (next.min - current.min) : 1;
  return { index: idx, current, next, progress: Math.max(0, Math.min(1, progress)) };
}

export function emptyDaily(): DailyLog {
  return { xp: 0, activeMs: 0, answers: 0, sprints: 0, cobeXpSessions: 0, answerXp: 0 };
}

export function getDaily(data: AppData, day: string): DailyLog {
  return data.daily[day] ?? emptyDaily();
}

/** XP for one answer, before daily-cap and duplicate checks. */
export function answerXpAmount(p: { correct: boolean; difficulty: Difficulty; responseMs: number; hintUsed: boolean }): number {
  if (!p.correct) return 0;
  if (p.responseMs < XP_RULES.minResponseMs) return 0;
  const base = XP_RULES.answerByDifficulty[p.difficulty];
  return Math.round(p.hintUsed ? base * XP_RULES.hintFactor : base);
}

export function dailyKey(base: string, day: string): string {
  return `${base}@${day}`;
}

export interface AwardResult {
  data: AppData;
  awarded: number;
}

/**
 * Pure: awards XP under `key` once. Returns unchanged data and 0 if the key
 * was already used or the amount is not positive.
 */
export function awardXp(data: AppData, key: string, amount: number, reason: string, now: Date): AwardResult {
  const amt = Math.floor(amount);
  if (amt <= 0 || data.xp.keys[key]) return { data, awarded: 0 };
  const day = dayKey(now);
  const event: XpEvent = { key, at: now.toISOString(), amount: amt, reason };
  const daily = { ...getDaily(data, day) };
  daily.xp += amt;
  const events = [...data.xp.events, event];
  if (events.length > 600) events.splice(0, events.length - 600);
  const next: AppData = {
    ...data,
    xp: { total: data.xp.total + amt, events, keys: { ...data.xp.keys, [key]: true } },
    daily: { ...data.daily, [day]: daily },
  };
  next.records = { ...next.records, bestDayXp: Math.max(next.records.bestDayXp, daily.xp) };
  return { data: next, awarded: amt };
}

/** Awards answer XP respecting the per-item-per-day rule and the daily cap. */
export function awardAnswerXp(
  data: AppData,
  p: { itemId: string; correct: boolean; difficulty: Difficulty; responseMs: number; hintUsed: boolean },
  now: Date,
): AwardResult {
  const raw = answerXpAmount(p);
  if (raw <= 0) return { data, awarded: 0 };
  const day = dayKey(now);
  const daily = getDaily(data, day);
  const room = XP_RULES.dailyAnswerCap - daily.answerXp;
  const amount = Math.min(raw, Math.max(0, room));
  const res = awardXp(data, dailyKey(`ans:${p.itemId}`, day), amount, 'תשובה נכונה', now);
  if (res.awarded > 0) {
    const d2 = { ...getDaily(res.data, day) };
    d2.answerXp += res.awarded;
    res.data = { ...res.data, daily: { ...res.data.daily, [day]: d2 } };
  }
  return res;
}

/** Removes daily keys older than `keepDays` (they can no longer be re-earned anyway). */
export function pruneXpKeys(keys: Record<string, true>, today: string, keepDays = 7): Record<string, true> {
  const out: Record<string, true> = {};
  for (const k of Object.keys(keys)) {
    const at = k.lastIndexOf('@');
    if (at === -1) {
      out[k] = true;
      continue;
    }
    const day = k.slice(at + 1);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && daysBetween(day, today) > keepDays) continue;
    out[k] = true;
  }
  return out;
}

/** Updates the daily streak for activity on `day`. */
export function touchStreak(streak: AppData['streak'], day: string): AppData['streak'] {
  if (streak.lastActiveDate === day) return streak;
  let current = 1;
  if (streak.lastActiveDate) {
    const gap = daysBetween(streak.lastActiveDate, day);
    if (gap === 1) current = streak.current + 1;
    else if (gap <= 0) return streak; // clock moved backwards: ignore
  }
  return { current, best: Math.max(streak.best, current), lastActiveDate: day };
}

/** Streak value to display: 0 if the last activity was before yesterday. */
export function displayStreak(streak: AppData['streak'], today: string): number {
  if (!streak.lastActiveDate) return 0;
  const gap = daysBetween(streak.lastActiveDate, today);
  return gap <= 1 ? streak.current : 0;
}
