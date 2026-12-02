import { describe, expect, it } from 'vitest';
import { createDefaultData } from '../storage/schema';
import { answerXpAmount, awardXp, displayStreak, pruneXpKeys, rankFor, RANKS, touchStreak, XP_RULES } from '../engine/xp';
import { completeCobe, completeSprint, completeUnseen, recordAnswer } from '../engine/actions';
import { emptySelfCheck } from '../engine/cobe';
import { generateSprint } from '../engine/sprint';

const now = new Date('2026-03-10T12:00:00');
const ans = (itemId: string, extra: Partial<Parameters<typeof recordAnswer>[1]> = {}) => ({
  domain: 'logic' as const, itemId, correct: true, responseMs: 4000, hintUsed: false, difficulty: 2 as const, sessionId: 's1', ...extra,
});

describe('answer scoring', () => {
  it('scales by difficulty, halves with hint, zero when wrong', () => {
    expect(answerXpAmount({ correct: true, difficulty: 1, responseMs: 3000, hintUsed: false })).toBe(5);
    expect(answerXpAmount({ correct: true, difficulty: 3, responseMs: 3000, hintUsed: false })).toBe(12);
    expect(answerXpAmount({ correct: true, difficulty: 2, responseMs: 3000, hintUsed: true })).toBe(4);
    expect(answerXpAmount({ correct: false, difficulty: 3, responseMs: 3000, hintUsed: false })).toBe(0);
  });
  it('gives no XP to instant guesses', () => {
    expect(answerXpAmount({ correct: true, difficulty: 3, responseMs: XP_RULES.minResponseMs - 1, hintUsed: false })).toBe(0);
  });
});

describe('XP anti-exploit', () => {
  it('awards each key only once', () => {
    let d = createDefaultData(now);
    const a = awardXp(d, 'k', 10, 'r', now);
    d = a.data;
    const b = awardXp(d, 'k', 10, 'r', now);
    expect(a.awarded).toBe(10);
    expect(b.awarded).toBe(0);
    expect(b.data.xp.total).toBe(10);
  });
  it('the same item answered correctly twice on one day earns XP once', () => {
    let d = createDefaultData(now);
    const r1 = recordAnswer(d, ans('m-however'), now);
    d = r1.data;
    const r2 = recordAnswer(d, ans('m-however'), new Date(now.getTime() + 60_000));
    expect(r1.xp).toBeGreaterThan(0);
    expect(r2.xp).toBe(0);
    // but the next day it can be earned again (genuine spaced practice)
    const r3 = recordAnswer(r2.data, ans('m-however'), new Date(now.getTime() + 86_400_000));
    expect(r3.xp).toBe(8);
  });
  it('enforces the daily answer XP cap', () => {
    let d = createDefaultData(now);
    let total = 0;
    for (let i = 0; i < 100; i++) {
      const r = recordAnswer(d, ans(`item-${i}`, { difficulty: 3 }), new Date(now.getTime() + i * 1000));
      d = r.data;
      total += r.xp - r.unlocked.length * XP_RULES.achievement;
    }
    expect(total).toBe(XP_RULES.dailyAnswerCap);
  });
  it('sprint completion bonus is limited per day and per sprint', () => {
    let d = createDefaultData(now);
    const xps: number[] = [];
    for (let i = 0; i < 3; i++) {
      d = { ...d, activeSprint: generateSprint(d, now, i + 1) };
      const r = completeSprint(d, now);
      d = r.data;
      xps.push(r.xp - r.unlocked.reduce((s) => s + XP_RULES.achievement, 0));
    }
    expect(xps).toEqual([XP_RULES.sprintComplete, XP_RULES.sprintComplete, 0]);
    // completing with no active sprint does nothing
    expect(completeSprint(d, now).xp).toBe(0);
  });
  it('unseen: first completion once per mode, improvement only when the best score rises', () => {
    let d = createDefaultData(now);
    const base = { passageId: 'gps', mode: 'independent' as const, total: 5, startedAt: now.toISOString(), durationMs: 60000, builtIn: true };
    const r1 = completeUnseen(d, { ...base, sessionId: 'u1', correct: 3 }, now);
    d = r1.data;
    const r2 = completeUnseen(d, { ...base, sessionId: 'u2', correct: 3 }, now);
    d = r2.data;
    const r3 = completeUnseen(d, { ...base, sessionId: 'u3', correct: 5 }, now);
    const ach = (r: { unlocked: unknown[] }) => r.unlocked.length * XP_RULES.achievement;
    expect(r1.xp - ach(r1)).toBe(XP_RULES.unseenFirstCompletion);
    expect(r2.xp - ach(r2)).toBe(0);
    expect(r3.xp - ach(r3)).toBe(40); // 60% -> 100%: +40, capped at 40
    // replaying the same session id is ignored
    expect(completeUnseen(r3.data, { ...base, sessionId: 'u3', correct: 5 }, now).xp).toBe(0);
  });
  it('COBE XP requires real speaking time and is capped per day', () => {
    let d = createDefaultData(now);
    const sc = { ...emptySelfCheck(), answeredQuestion: true };
    const short = completeCobe(d, { sessionId: 'c0', promptId: 'cp-1', difficulty: 1, speakingMs: 5000, recorded: true, selfCheck: sc }, now);
    expect(short.xpEligible).toBe(false);
    d = short.data;
    const eligible: boolean[] = [];
    for (let i = 1; i <= 4; i++) {
      const r = completeCobe(d, { sessionId: `c${i}`, promptId: 'cp-2', difficulty: 1, speakingMs: 60_000, recorded: true, selfCheck: sc }, now);
      d = r.data;
      eligible.push(r.xpEligible);
    }
    expect(eligible).toEqual([true, true, true, false]);
  });
  it('prunes old daily keys but keeps permanent keys', () => {
    const keys = { 'ans:x@2026-01-01': true, 'ans:y@2026-03-09': true, 'unseen:gps:exam': true } as Record<string, true>;
    expect(Object.keys(pruneXpKeys(keys, '2026-03-10')).sort()).toEqual(['ans:y@2026-03-09', 'unseen:gps:exam']);
  });
});

describe('ranks and streaks', () => {
  it('has six ranks in ascending order', () => {
    expect(RANKS.map((r) => r.en)).toEqual(['Recruit', 'Trainee', 'Advanced', 'Skilled', 'Expert', 'Examination Master']);
    expect(rankFor(0).current.en).toBe('Recruit');
    expect(rankFor(950).current.en).toBe('Advanced');
    expect(rankFor(99999).next).toBeNull();
  });
  it('increments on consecutive days and resets after a gap', () => {
    let s = { current: 0, best: 0, lastActiveDate: null as string | null };
    s = touchStreak(s, '2026-03-01');
    s = touchStreak(s, '2026-03-01');
    s = touchStreak(s, '2026-03-02');
    expect(s.current).toBe(2);
    s = touchStreak(s, '2026-03-05');
    expect(s.current).toBe(1);
    expect(s.best).toBe(2);
    expect(displayStreak(s, '2026-03-06')).toBe(1);
    expect(displayStreak(s, '2026-03-08')).toBe(0);
  });
});
