import type {
  AppData,
  Attempt,
  CobeSelfCheck,
  CobeSessionRecord,
  Difficulty,
  Domain,
  SessionRecord,
  SprintState,
  UnseenMode,
  VocabItem,
} from '../types';
import { dayKey } from '../lib/dates';
import { uid } from '../lib/id';
import { MAX_ATTEMPTS, MAX_COBE_SESSIONS, MAX_SESSIONS } from '../storage/schema';
import { updateItemStat } from './adaptive';
import { ACHIEVEMENTS, newlyUnlocked, type Achievement } from './achievements';
import { reviewVocab, upsertVocab, type NewVocabInput } from './srs';
import { awardAnswerXp, awardXp, getDaily, pruneXpKeys, touchStreak, XP_RULES } from './xp';
import { selfCheckScore } from './cobe';

/**
 * Pure state transitions. Every user action that changes progress goes
 * through one of these functions; the store persists the result immediately.
 */

export interface Outcome {
  data: AppData;
  xp: number;
  unlocked: Achievement[];
}

/** Common post-processing: achievements, records, housekeeping. */
export function finalize(data: AppData, now: Date, xpSoFar = 0): Outcome {
  let d: AppData = { ...data, updatedAt: now.toISOString() };
  let xp = xpSoFar;
  const unlocked: Achievement[] = [];
  // Unlocking can cascade (achievement XP may complete an XP achievement).
  for (let guard = 0; guard < 5; guard++) {
    const fresh = newlyUnlocked(d);
    if (!fresh.length) break;
    for (const a of fresh) {
      d = { ...d, achievements: { ...d.achievements, [a.id]: now.toISOString() } };
      const res = awardXp(d, `ach:${a.id}`, XP_RULES.achievement, `הישג: ${a.title}`, now);
      d = res.data;
      xp += res.awarded;
      unlocked.push(a);
    }
  }
  if (d.streak.best > d.records.longestDailyStreak) d = { ...d, records: { ...d.records, longestDailyStreak: d.streak.best } };
  if (Object.keys(d.xp.keys).length > 1500) d = { ...d, xp: { ...d.xp, keys: pruneXpKeys(d.xp.keys, dayKey(now)) } };
  return { data: d, xp, unlocked };
}

export interface AnswerInput {
  domain: Domain;
  itemId: string;
  correct: boolean;
  /** 0..1, defaults to 1/0 from `correct`. */
  score?: number;
  responseMs: number;
  hintUsed: boolean;
  difficulty: Difficulty;
  sessionId: string;
  skill?: string;
}

/** Records one answer: attempt log, item stats, streak, XP. No achievement pass. */
export function applyAnswer(
  data: AppData,
  input: AnswerInput,
  now: Date,
  opts: { awardXp?: boolean } = {},
): { data: AppData; xp: number; attempt: Attempt } {
  const attempt: Attempt = {
    id: uid('a'),
    at: now.toISOString(),
    domain: input.domain,
    itemId: input.itemId,
    correct: input.correct,
    score: Math.max(0, Math.min(1, input.score ?? (input.correct ? 1 : 0))),
    responseMs: Math.max(0, Math.round(input.responseMs)),
    hintUsed: input.hintUsed,
    difficulty: input.difficulty,
    sessionId: input.sessionId,
    skill: input.skill,
  };
  const day = dayKey(now);
  const attempts = [...data.attempts, attempt];
  if (attempts.length > MAX_ATTEMPTS) attempts.splice(0, attempts.length - MAX_ATTEMPTS);
  const daily = { ...getDaily(data, day) };
  daily.answers += 1;
  let d: AppData = {
    ...data,
    attempts,
    itemStats: { ...data.itemStats, [input.itemId]: updateItemStat(data.itemStats[input.itemId], input.correct, input.hintUsed, now) },
    daily: { ...data.daily, [day]: daily },
    streak: touchStreak(data.streak, day),
  };
  if (opts.awardXp === false) return { data: d, xp: 0, attempt };
  const res = awardAnswerXp(d, { ...input }, now);
  d = res.data;
  return { data: d, xp: res.awarded, attempt };
}

export function recordAnswer(data: AppData, input: AnswerInput, now: Date): Outcome {
  const r = applyAnswer(data, input, now);
  return finalize(r.data, now, r.xp);
}

/**
 * Mechanism Arena / sprint mechanism answer. Wrong answers add the term to
 * the vocabulary bank (or register an error on it); correct answers count as
 * a recall for terms already in the bank.
 */
export function recordMechanismAnswer(
  data: AppData,
  input: AnswerInput & { term: { id: string; term: string; hebrew: string; example: string } },
  now: Date,
): Outcome & { addedToBank: boolean } {
  const r = applyAnswer(data, input, now);
  let d = r.data;
  let addedToBank = false;
  const existing = Object.values(d.vocab).find((v) => v.term.toLowerCase() === input.term.term.toLowerCase());
  if (!input.correct) {
    const up = upsertVocab(d.vocab, { term: input.term.term, hebrew: input.term.hebrew, example: input.term.example, source: 'mechanism', sourceRef: input.term.id }, now);
    addedToBank = up.added;
    const reviewed = reviewVocab(up.item, { correct: false, sessionId: input.sessionId, context: 'זירת המנגנונים' }, now);
    d = { ...d, vocab: { ...up.vocab, [reviewed.id]: reviewed } };
  } else if (existing && !input.hintUsed) {
    const reviewed = reviewVocab(existing, { correct: true, sessionId: input.sessionId }, now);
    d = { ...d, vocab: { ...d.vocab, [reviewed.id]: reviewed } };
  }
  return { ...finalize(d, now, r.xp), addedToBank };
}

export function addVocabWord(data: AppData, input: NewVocabInput, now: Date): Outcome & { item: VocabItem; added: boolean } {
  const up = upsertVocab(data.vocab, input, now);
  const out = finalize({ ...data, vocab: up.vocab }, now);
  return { ...out, item: up.item, added: up.added };
}

export function updateVocabWord(data: AppData, id: string, patch: Partial<Pick<VocabItem, 'term' | 'hebrew' | 'example'>>, now: Date): AppData {
  const item = data.vocab[id];
  if (!item) return data;
  return { ...data, updatedAt: now.toISOString(), vocab: { ...data.vocab, [id]: { ...item, ...patch, updatedAt: now.toISOString() } } };
}

export function deleteVocabWord(data: AppData, id: string, now: Date): AppData {
  if (!data.vocab[id]) return data;
  const vocab = { ...data.vocab };
  delete vocab[id];
  return { ...data, vocab, updatedAt: now.toISOString() };
}

/** Vocabulary review (flashcard or MCQ). Counts as a vocabulary-domain attempt. */
export function recordVocabReview(
  data: AppData,
  p: { vocabId: string; correct: boolean; responseMs: number; sessionId: string; context?: string },
  now: Date,
): Outcome {
  const item = data.vocab[p.vocabId];
  if (!item) return { data, xp: 0, unlocked: [] };
  const reviewed = reviewVocab(item, { correct: p.correct, sessionId: p.sessionId, context: p.context ?? 'חזרה' }, now);
  const difficulty: Difficulty = item.level >= 4 ? 3 : item.level >= 2 ? 2 : 1;
  const r = applyAnswer(
    { ...data, vocab: { ...data.vocab, [reviewed.id]: reviewed } },
    { domain: 'vocabulary', itemId: `vocab:${item.term.toLowerCase()}`, correct: p.correct, responseMs: p.responseMs, hintUsed: false, difficulty, sessionId: p.sessionId, skill: 'vocab-review' },
    now,
  );
  return finalize(r.data, now, r.xp);
}

function pushSession(data: AppData, s: SessionRecord): AppData {
  const sessions = [...data.sessions, s];
  if (sessions.length > MAX_SESSIONS) sessions.splice(0, sessions.length - MAX_SESSIONS);
  return { ...data, sessions };
}

export interface SessionInput {
  id: string;
  kind: SessionRecord['kind'];
  startedAt: string;
  durationMs: number;
  correct: number;
  total: number;
  meta?: SessionRecord['meta'];
}

/** Generic session completion (arena / vocab review). */
export function completeSession(data: AppData, s: SessionInput, now: Date, extra?: { arenaBestStreak?: number }): Outcome {
  let d = data;
  if (d.sessions.some((x) => x.id === s.id)) return { data, xp: 0, unlocked: [] };
  if (extra?.arenaBestStreak && extra.arenaBestStreak > d.records.bestArenaStreak) {
    d = { ...d, records: { ...d.records, bestArenaStreak: extra.arenaBestStreak } };
  }
  d = pushSession(d, { ...s, endedAt: now.toISOString(), xp: 0 });
  return finalize(d, now);
}

function readingPassageId(s: SprintState): string {
  for (const t of s.tasks) if (t.type === 'reading') return t.passageId;
  return '';
}

/** Sprint completion: bonus XP at most twice per day, once per sprint id. */
export function completeSprint(data: AppData, now: Date): Outcome {
  const sprint = data.activeSprint;
  if (!sprint) return { data, xp: 0, unlocked: [] };
  const day = dayKey(now);
  let d: AppData = { ...data, activeSprint: null };
  const daily = { ...getDaily(d, day) };
  let xp = 0;
  if (daily.sprints < XP_RULES.sprintBonusPerDay) {
    const res = awardXp(d, `sprint:${sprint.id}`, XP_RULES.sprintComplete, 'השלמת ספרינט יומי', now);
    d = res.data;
    xp += res.awarded;
  }
  const daily2 = { ...getDaily(d, day) };
  daily2.sprints += 1;
  d = { ...d, daily: { ...d.daily, [day]: daily2 } };
  const correct = sprint.results.filter((r) => r.correct).length;
  const elapsed = sprint.elapsedMs + (sprint.runningSince ? now.getTime() - Date.parse(sprint.runningSince) : 0);
  const record = d.records.fastestSprintMs;
  if (sprint.results.length === sprint.tasks.length && (record === null || elapsed < record)) {
    d = { ...d, records: { ...d.records, fastestSprintMs: elapsed } };
  }
  d = pushSession(d, {
    id: sprint.id,
    kind: 'sprint',
    startedAt: sprint.createdAt,
    endedAt: now.toISOString(),
    durationMs: elapsed,
    correct,
    total: sprint.results.length,
    xp: sprint.xpEarned + xp,
    meta: { passageId: readingPassageId(sprint) },
  });
  return finalize(d, now, xp);
}

/** Unseen passage completion: first-completion XP per mode + improvement XP. */
export function completeUnseen(
  data: AppData,
  p: { sessionId: string; passageId: string; mode: UnseenMode; correct: number; total: number; startedAt: string; durationMs: number; builtIn: boolean },
  now: Date,
): Outcome & { improvedBy: number } {
  if (data.sessions.some((s) => s.id === p.sessionId)) return { data, xp: 0, unlocked: [], improvedBy: 0 };
  const scorePct = p.total ? Math.round((p.correct / p.total) * 100) : 0;
  const prev = data.unseen[p.passageId];
  let d = data;
  let xp = 0;
  const first = awardXp(d, `unseen:${p.passageId}:${p.mode}`, XP_RULES.unseenFirstCompletion, 'השלמת קטע קריאה', now);
  d = first.data;
  xp += first.awarded;
  let improvedBy = 0;
  if (prev && scorePct > prev.bestScore) {
    improvedBy = scorePct - prev.bestScore;
    const amount = Math.min(XP_RULES.unseenImprovementCap, improvedBy * XP_RULES.unseenImprovementPerPoint);
    const res = awardXp(d, `unseen-imp:${p.passageId}:${scorePct}`, amount, 'שיפור בציון קטע', now);
    d = res.data;
    xp += res.awarded;
  }
  d = {
    ...d,
    unseen: {
      ...d.unseen,
      [p.passageId]: {
        bestScore: Math.max(prev?.bestScore ?? 0, scorePct),
        completions: (prev?.completions ?? 0) + 1,
        lastMode: p.mode,
        lastAt: now.toISOString(),
      },
    },
    records: { ...d.records, bestUnseenScore: p.builtIn ? Math.max(d.records.bestUnseenScore, scorePct) : d.records.bestUnseenScore },
  };
  d = pushSession(d, {
    id: p.sessionId,
    kind: 'unseen',
    startedAt: p.startedAt,
    endedAt: now.toISOString(),
    durationMs: p.durationMs,
    correct: p.correct,
    total: p.total,
    xp,
    meta: { passageId: p.passageId, mode: p.mode, score: scorePct },
  });
  return { ...finalize(d, now, xp), improvedBy };
}

/** COBE session: self-assessed, recorded as a cobe-domain attempt. */
export function completeCobe(
  data: AppData,
  p: { sessionId: string; promptId: string; difficulty: Difficulty; speakingMs: number; recorded: boolean; selfCheck: CobeSelfCheck; transcriptWords?: number; linkingDetected?: number },
  now: Date,
): Outcome & { score: number; xpEligible: boolean } {
  if (data.cobeSessions.some((c) => c.id === p.sessionId)) return { data, xp: 0, unlocked: [], score: 0, xpEligible: false };
  const score = selfCheckScore(p.selfCheck);
  const r = applyAnswer(
    data,
    { domain: 'cobe', itemId: p.promptId, correct: score >= 67, score: score / 100, responseMs: p.speakingMs, hintUsed: false, difficulty: p.difficulty, sessionId: p.sessionId, skill: 'speaking' },
    now,
    { awardXp: false }, // self-assessed: only the session XP below applies
  );
  let d = r.data;
  const day = dayKey(now);
  const daily = getDaily(d, day);
  const xpEligible = p.speakingMs >= XP_RULES.cobeMinSpeakingMs && daily.cobeXpSessions < XP_RULES.cobeSessionsPerDay;
  let xp = 0;
  if (xpEligible) {
    const res = awardXp(d, `cobe:${p.sessionId}`, XP_RULES.cobeSession, 'אימון דיבור COBE', now);
    d = res.data;
    xp = res.awarded;
    const d2 = { ...getDaily(d, day) };
    d2.cobeXpSessions += 1;
    d = { ...d, daily: { ...d.daily, [day]: d2 } };
  }
  const rec: CobeSessionRecord = {
    id: p.sessionId,
    at: now.toISOString(),
    promptId: p.promptId,
    speakingMs: p.speakingMs,
    recorded: p.recorded,
    selfCheck: p.selfCheck,
    score,
    transcriptWords: p.transcriptWords,
    linkingDetected: p.linkingDetected,
  };
  const cobeSessions = [...d.cobeSessions, rec];
  if (cobeSessions.length > MAX_COBE_SESSIONS) cobeSessions.splice(0, cobeSessions.length - MAX_COBE_SESSIONS);
  d = { ...d, cobeSessions, records: { ...d.records, bestCobeScore: Math.max(d.records.bestCobeScore, score) } };
  d = pushSession(d, { id: p.sessionId, kind: 'cobe', startedAt: now.toISOString(), endedAt: now.toISOString(), durationMs: p.speakingMs, correct: score >= 67 ? 1 : 0, total: 1, xp, meta: { promptId: p.promptId, score } });
  return { ...finalize(d, now, xp), score, xpEligible };
}

/** Adds foreground practice time (capped per call to resist timer abuse). */
export function addActiveTime(data: AppData, ms: number, now: Date): AppData {
  const add = Math.max(0, Math.min(60_000, Math.round(ms)));
  if (!add) return data;
  const day = dayKey(now);
  const daily = { ...getDaily(data, day) };
  daily.activeMs += add;
  return { ...data, daily: { ...data.daily, [day]: daily } };
}

export { ACHIEVEMENTS };
