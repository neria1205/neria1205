import { describe, expect, it } from 'vitest';
import { ALPHABET, BASICS_LESSONS, GRAMMAR, READERS, WORD_UNITS, PHONICS } from '../content/basics';
import { BASICS_XP, basicsProgress, buildBasicsQuiz, completeBasicsLesson, nextBasicsLesson } from '../engine/basics';
import { createDefaultData, CURRENT_SCHEMA_VERSION } from '../storage/schema';
import { migrate } from '../storage/migrations';
import { sanitizeAppData } from '../storage/validate';

const now = new Date('2026-05-01T10:00:00Z');

describe('basics content', () => {
  it('has the full alphabet and unique lesson ids', () => {
    expect(ALPHABET).toHaveLength(26);
    const ids = BASICS_LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(BASICS_LESSONS.length).toBeGreaterThanOrEqual(40);
  });
  it('word units have unique English words and Hebrew meanings within a unit', () => {
    for (const u of WORD_UNITS) {
      expect(new Set(u.words.map((w) => w[0])).size, u.id).toBe(u.words.length);
      expect(new Set(u.words.map((w) => w[2])).size, u.id).toBe(u.words.length);
      for (const w of u.words) expect(w[1]).toMatch(/[֐-׿]/);
    }
    expect(WORD_UNITS.reduce((s, u) => s + u.words.length, 0)).toBeGreaterThanOrEqual(300);
  });
  it('grammar exercises have one blank, a valid answer and distinct options', () => {
    for (const g of GRAMMAR) {
      expect(g.exercises.length, g.id).toBeGreaterThanOrEqual(6);
      for (const e of g.exercises) {
        expect(e.s.split('___').length - 1, e.s).toBe(1);
        expect(e.a).toBeGreaterThanOrEqual(0);
        expect(e.a).toBeLessThan(e.o.length);
        expect(new Set(e.o).size, e.s).toBe(e.o.length);
      }
    }
  });
  it('readers and phonics are well formed', () => {
    for (const r of READERS) for (const q of r.questions) expect(q.a).toBeLessThan(q.o.length);
    for (const p of PHONICS) expect(p.patterns.length).toBeGreaterThanOrEqual(4);
  });
});

describe('basics quiz builder', () => {
  it('builds valid, deterministic quizzes for every lesson', () => {
    for (const l of BASICS_LESSONS) {
      const a = buildBasicsQuiz(l, '1', true);
      const b = buildBasicsQuiz(l, '1', true);
      expect(a.length, l.id).toBeGreaterThanOrEqual(3);
      expect(a.map((q) => q.key)).toEqual(b.map((q) => q.key));
      for (const q of a) {
        expect(new Set(q.options).size, `${l.id} ${q.key}`).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.answer).toBeLessThan(q.options.length);
      }
    }
  });
  it('omits listening questions when speech is unavailable', () => {
    for (const l of BASICS_LESSONS.filter((x) => x.kind === 'letters' || x.kind === 'words')) {
      expect(buildBasicsQuiz(l, '2', false).some((q) => q.instruction.startsWith('הקשיבו'))).toBe(false);
    }
  });
});

describe('basics progress and XP', () => {
  it('awards XP once on first pass and adds unit words to the bank', () => {
    const d0 = createDefaultData(now);
    const unit = BASICS_LESSONS.find((l) => l.kind === 'words')!;
    const fail = completeBasicsLesson(d0, { lessonId: unit.id, correct: 3, total: 12 }, now);
    expect(fail.passed).toBe(false);
    expect(fail.xp).toBe(0);
    expect(Object.keys(fail.data.vocab)).toHaveLength(0);
    const pass = completeBasicsLesson(fail.data, { lessonId: unit.id, correct: 10, total: 12 }, now);
    expect(pass.passed).toBe(true);
    expect(pass.xp).toBeGreaterThanOrEqual(BASICS_XP);
    expect(pass.wordsAdded).toBeGreaterThan(10);
    const again = completeBasicsLesson(pass.data, { lessonId: unit.id, correct: 12, total: 12 }, now);
    expect(again.data.xp.total).toBe(pass.data.xp.total);
    expect(again.wordsAdded).toBe(0);
    expect(again.data.basics[unit.id]).toMatchObject({ bestScore: 100, completions: 3 });
  });
  it('next lesson follows the path order', () => {
    let d = createDefaultData(now);
    expect(nextBasicsLesson(d)?.id).toBe(BASICS_LESSONS[0].id);
    d = completeBasicsLesson(d, { lessonId: BASICS_LESSONS[0].id, correct: 10, total: 10 }, now).data;
    expect(nextBasicsLesson(d)?.id).toBe(BASICS_LESSONS[1].id);
    expect(basicsProgress(d).passed).toBe(1);
  });
});

describe('migration 1 → 2', () => {
  it('adds basics and leaves the level unset so the user is asked', () => {
    const v1 = { ...createDefaultData(now), schemaVersion: 1, attempts: [{}] } as Record<string, unknown>;
    delete v1.basics;
    delete (v1.profile as Record<string, unknown>).level;
    const { data, applied } = migrate(v1);
    expect(applied).toEqual([1, 2]);
    expect(data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(data.basics).toEqual({});
    expect((data.profile as Record<string, unknown>).level).toBeNull();
  });
  it('2 → 3 re-asks a guessed "exam" level but keeps real choices', () => {
    const base = createDefaultData(now) as unknown as Record<string, unknown>;
    const guessed = { ...base, schemaVersion: 2, profile: { ...(base.profile as object), level: 'exam' }, basics: {} };
    expect((migrate(guessed).data.profile as Record<string, unknown>).level).toBeNull();
    const used = { ...guessed, basics: { 'l-ag': { bestScore: 90, completions: 1, lastAt: now.toISOString() } } };
    expect((migrate(used).data.profile as Record<string, unknown>).level).toBe('exam');
    const beginner = { ...guessed, profile: { ...(base.profile as object), level: 'beginner' } };
    expect((migrate(beginner).data.profile as Record<string, unknown>).level).toBe('beginner');
  });
  it('leaves level unset for users with no practice, and the sanitizer drops bad progress', () => {
    const v1 = { ...createDefaultData(now), schemaVersion: 1 } as Record<string, unknown>;
    delete (v1.profile as Record<string, unknown>).level;
    const m = migrate(v1).data;
    expect((m.profile as Record<string, unknown>).level).toBeNull();
    const s = sanitizeAppData({ ...m, basics: { ok: { bestScore: 80, completions: 1, lastAt: now.toISOString() }, bad: { bestScore: 500 } } }, now);
    expect(Object.keys(s.data.basics)).toEqual(['ok']);
  });
});
