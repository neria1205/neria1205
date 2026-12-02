import type { Attempt, Domain, SessionRecord } from '../types';
import { addDays, dayKey } from '../lib/dates';

export interface DayPoint {
  day: string;
  total: number;
  correct: number;
  accuracy: number | null;
}

export function dailySeries(attempts: Attempt[], domain: Domain | 'all', days: number, now: Date): DayPoint[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) keys.push(dayKey(addDays(now, -i)));
  const map = new Map(keys.map((k) => [k, { total: 0, correct: 0 }]));
  for (const a of attempts) {
    if (domain !== 'all' && a.domain !== domain) continue;
    const k = dayKey(a.at);
    const e = map.get(k);
    if (e) {
      e.total++;
      e.correct += a.score;
    }
  }
  return keys.map((day) => {
    const e = map.get(day)!;
    return { day, total: e.total, correct: Math.round(e.correct * 10) / 10, accuracy: e.total ? e.correct / e.total : null };
  });
}

export interface SkillRow {
  skill: string;
  total: number;
  accuracy: number;
}

/** Accuracy per sub-skill, weakest first (min 3 attempts). */
export function skillBreakdown(attempts: Attempt[], domain?: Domain, minAttempts = 3): SkillRow[] {
  const map = new Map<string, { total: number; score: number }>();
  for (const a of attempts.slice(-800)) {
    if (!a.skill || (domain && a.domain !== domain)) continue;
    const e = map.get(a.skill) ?? { total: 0, score: 0 };
    e.total++;
    e.score += a.score;
    map.set(a.skill, e);
  }
  return [...map.entries()]
    .filter(([, e]) => e.total >= minAttempts)
    .map(([skill, e]) => ({ skill, total: e.total, accuracy: e.score / e.total }))
    .sort((a, b) => a.accuracy - b.accuracy);
}

export function sessionsByKind(sessions: SessionRecord[]): Record<SessionRecord['kind'], number> {
  const out = { sprint: 0, arena: 0, unseen: 0, cobe: 0, 'vocab-review': 0 } as Record<SessionRecord['kind'], number>;
  for (const s of sessions) out[s.kind]++;
  return out;
}
