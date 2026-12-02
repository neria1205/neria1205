import type { AppData, Domain, MechanismFormat, Passage, SprintState, SprintTask } from '../types';
import { MECHANISM_TERMS, TERM_BY_ID } from '../content/mechanisms';
import { PASSAGES } from '../content/passages';
import { COBE_PROMPTS } from '../content/cobe';
import { createRng, hashString, shuffle, type Rng } from '../lib/random';
import { dayKey, DAY_MS } from '../lib/dates';
import { uid } from '../lib/id';
import { computeDomainStats, scoreCandidates, targetDifficulty, type DomainStats } from './adaptive';
import { availableFormats, domainForTerm } from './mechanismQuestions';
import { dueQueue } from './srs';
import { DOMAINS } from '../types';

/**
 * Daily Sprint planner: vocabulary/mechanism block → reading task → COBE task.
 * Selection is driven by the adaptive engine and the SRS queue, and each task
 * carries a Hebrew explanation of why it was chosen.
 */

export function sprintShape(targetMinutes: number) {
  const t = Math.max(10, Math.min(30, targetMinutes));
  return {
    mechanismCount: Math.max(4, Math.min(10, Math.round(t * 0.4))),
    readingQuestions: t >= 18 ? 4 : 3,
  };
}

export function allDomainStats(data: AppData, now: Date): Record<Domain, DomainStats> {
  return Object.fromEntries(DOMAINS.map((d) => [d, computeDomainStats(data.attempts, d, now)])) as Record<Domain, DomainStats>;
}

export function chooseFormat(termId: string, logicStats: DomainStats, rng: Rng): MechanismFormat {
  const t = TERM_BY_ID[termId];
  const formats = availableFormats(t);
  // Weak question-logic: prefer contextual formats; strong: mix evenly.
  if (domainForTerm(t) === 'logic' && logicStats.mastery < 0.7) {
    const ctx = formats.filter((f) => f === 'completion' || f === 'context');
    if (ctx.length && rng() < 0.7) return ctx[Math.floor(rng() * ctx.length)];
  }
  return formats[Math.floor(rng() * formats.length)];
}

export function pickPassage(data: AppData, stats: DomainStats, now: Date, rng: Rng): { passage: Passage; reason: string } {
  const target = targetDifficulty(stats);
  const scored = PASSAGES.map((p) => {
    const prog = data.unseen[p.id];
    const recentSprintUse = data.sessions.slice(-6).some((s) => s.kind === 'sprint' && s.meta?.passageId === p.id);
    let score = -Math.abs(p.difficulty - target) * 1.5 + rng() * 0.5;
    if (!prog) score += 2;
    else score += Math.min(3, (now.getTime() - Date.parse(prog.lastAt)) / DAY_MS / 5) - prog.bestScore / 100;
    if (recentSprintUse) score -= 3;
    return { p, score, prog };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0];
  const reason = !best.prog
    ? `קטע שטרם קראת, ברמת קושי ${best.p.difficulty} שמתאימה לביצועים שלך בהבנת הנקרא`
    : `לא חזרת לקטע הזה זמן מה (ציון שיא ${best.prog.bestScore}%) — חזרה מחזקת שימור`;
  return { passage: best.p, reason };
}

export function pickReadingQuestions(data: AppData, passage: Passage, count: number, rng: Rng): string[] {
  const mcqs = passage.questions.filter((q) => q.kind === 'mcq');
  const ranked = shuffle(mcqs, rng).sort((a, b) => {
    const sa = data.itemStats[a.id];
    const sb = data.itemStats[b.id];
    const va = !sa ? 1 : sa.lastCorrect ? 0 : 2;
    const vb = !sb ? 1 : sb.lastCorrect ? 0 : 2;
    return vb - va;
  });
  return ranked
    .slice(0, count)
    .sort((a, b) => passage.questions.indexOf(a) - passage.questions.indexOf(b))
    .map((q) => q.id);
}

export function generateSprint(data: AppData, now: Date, seed?: number): SprintState {
  const id = uid('s');
  const rng = createRng(seed ?? hashString(id + now.toISOString()));
  const stats = allDomainStats(data, now);
  const shape = sprintShape(data.profile.dailyTargetMinutes);
  const tasks: SprintTask[] = [];
  const usedTerms = new Set<string>();

  // 1. Overdue vocabulary first (SRS).
  const due = dueQueue(data.vocab, now).slice(0, Math.ceil(shape.mechanismCount / 2));
  for (const v of due) {
    if (v.source === 'mechanism' && v.sourceRef && TERM_BY_ID[v.sourceRef]) {
      usedTerms.add(v.sourceRef);
      tasks.push({ type: 'mechanism', termId: v.sourceRef, format: chooseFormat(v.sourceRef, stats.logic, rng), reason: v.status === 'needs_review' ? 'מילה מבנק החזרה שטעית בה — מועד החזרה הגיע' : 'מועד החזרה המתוזמן הגיע (חזרה מרווחת)' });
    } else {
      tasks.push({ type: 'vocab-review', vocabId: v.id, reason: v.status === 'needs_review' ? 'מילה שטעית בה — חוזרת לחיזוק' : v.status === 'new' ? 'מילה חדשה שהוספת לבנק' : 'מועד החזרה המתוזמן הגיע (חזרה מרווחת)' });
    }
  }

  // 2. Fill with adaptively selected mechanism terms.
  const remaining = shape.mechanismCount - tasks.length;
  if (remaining > 0) {
    const cands = MECHANISM_TERMS.map((t) => ({ id: t.id, domain: domainForTerm(t), difficulty: t.difficulty }));
    const scored = scoreCandidates(cands, { itemStats: data.itemStats, domainStats: stats, now, jitter: () => rng(), exclude: usedTerms });
    for (const s of scored.slice(0, remaining)) {
      tasks.push({ type: 'mechanism', termId: s.item.id, format: chooseFormat(s.item.id, stats.logic, rng), reason: s.reasons[0] ?? 'תרגול שוטף לשמירה על רמה' });
    }
  }

  // 3. Reading task.
  const { passage, reason } = pickPassage(data, stats.reading, now, rng);
  tasks.push({ type: 'reading', passageId: passage.id, questionIds: pickReadingQuestions(data, passage, shape.readingQuestions, rng), reason });

  // 4. COBE speaking task: least recently practised prompt near target difficulty.
  const cobeTarget = targetDifficulty(stats.cobe);
  const lastUse = new Map<string, number>();
  for (const c of data.cobeSessions) lastUse.set(c.promptId, Date.parse(c.at));
  const prompt = shuffle(COBE_PROMPTS, rng).sort((a, b) => {
    const la = lastUse.get(a.id) ?? 0;
    const lb = lastUse.get(b.id) ?? 0;
    if (la !== lb) return la - lb;
    return Math.abs(a.difficulty - cobeTarget) - Math.abs(b.difficulty - cobeTarget);
  })[0];
  tasks.push({ type: 'cobe', promptId: prompt.id, reason: lastUse.has(prompt.id) ? 'השאלה שתרגלת לפני הכי הרבה זמן' : 'שאלת דיבור שטרם תרגלת' });

  return {
    id,
    date: dayKey(now),
    createdAt: now.toISOString(),
    tasks,
    index: 0,
    results: [],
    elapsedMs: 0,
    paused: false,
    runningSince: now.toISOString(),
    xpEarned: 0,
    targetMinutes: data.profile.dailyTargetMinutes,
  };
}

/** Elapsed active time of a sprint at `now`. */
export function sprintElapsed(s: SprintState, now: Date): number {
  return s.elapsedMs + (s.runningSince && !s.paused ? Math.max(0, now.getTime() - Date.parse(s.runningSince)) : 0);
}

export function pauseSprint(s: SprintState, now: Date): SprintState {
  if (s.paused) return s;
  return { ...s, paused: true, elapsedMs: sprintElapsed(s, now), runningSince: null };
}

export function resumeSprint(s: SprintState, now: Date): SprintState {
  if (!s.paused) return s;
  return { ...s, paused: false, runningSince: now.toISOString() };
}

/** Records the result of task `taskIndex`; ignored if that task was already completed. */
export function advanceSprint(s: SprintState, taskIndex: number, result: { correct: boolean; score: number }, xp: number): SprintState {
  if (taskIndex !== s.index || s.results.length !== s.index) return s;
  return { ...s, results: [...s.results, result], index: s.index + 1, xpEarned: s.xpEarned + xp };
}
