import { describe, expect, it } from 'vitest';
import { createVocabItem, dueQueue, effectiveStatus, MASTERY_RECALLS, reviewVocab, SRS_INTERVALS_DAYS, upsertVocab } from '../engine/srs';
import { DAY_MS } from '../lib/dates';

const t0 = new Date('2026-01-01T10:00:00Z');
const at = (days: number) => new Date(t0.getTime() + days * DAY_MS);

describe('spaced repetition', () => {
  it('schedules increasing intervals after successful recalls', () => {
    let v = createVocabItem({ term: 'however', hebrew: 'אולם', source: 'manual' }, t0);
    expect(v.status).toBe('new');
    let now = t0;
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) {
      v = reviewVocab(v, { correct: true, sessionId: `s${i}` }, now);
      const next = new Date(v.nextReview);
      gaps.push(Math.round((next.getTime() - now.getTime()) / DAY_MS));
      now = next;
    }
    expect(gaps).toEqual(SRS_INTERVALS_DAYS.slice(1, 6));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
  });

  it('counts only one recall per session (no cramming to mastery)', () => {
    let v = createVocabItem({ term: 'despite', hebrew: 'למרות', source: 'manual' }, t0);
    for (let i = 0; i < 10; i++) v = reviewVocab(v, { correct: true, sessionId: 'same' }, t0);
    expect(v.successfulRecalls).toBe(1);
    expect(v.status).toBe('learning');
  });

  it('requires recalls across separate sessions for learned and mastered', () => {
    let v = createVocabItem({ term: 'thus', hebrew: 'לכן', source: 'manual' }, t0);
    const statuses: string[] = [];
    for (let i = 0; i < MASTERY_RECALLS; i++) {
      v = reviewVocab(v, { correct: true, sessionId: `s${i}` }, at(i * 40));
      statuses.push(v.status);
    }
    expect(statuses).toEqual(['learning', 'learning', 'learned', 'learned', 'mastered']);
  });

  it('a mistake drops the level, records the error and makes the item due', () => {
    let v = createVocabItem({ term: 'hence', hebrew: 'לפיכך', source: 'manual' }, t0);
    for (let i = 0; i < 4; i++) v = reviewVocab(v, { correct: true, sessionId: `s${i}` }, at(i * 20));
    const before = v.level;
    v = reviewVocab(v, { correct: false, sessionId: 'x', context: 'test' }, at(100));
    expect(v.level).toBe(before - 2);
    expect(v.status).toBe('needs_review');
    expect(v.errorHistory).toHaveLength(1);
    expect(dueQueue({ [v.id]: v }, at(100))).toHaveLength(1);
  });

  it('long-overdue learned items surface as needs review', () => {
    let v = createVocabItem({ term: 'yet', hebrew: 'אך', source: 'manual' }, t0);
    v = reviewVocab(v, { correct: true, sessionId: 'a' }, t0);
    expect(effectiveStatus(v, at(1))).toBe('learning');
    expect(effectiveStatus(v, at(10))).toBe('needs_review');
  });

  it('upsert does not duplicate words (case/space insensitive)', () => {
    const a = upsertVocab({}, { term: 'Ocean', hebrew: 'אוקיינוס', source: 'unseen' }, t0);
    const b = upsertVocab(a.vocab, { term: '  ocean ', hebrew: 'x', source: 'unseen', example: 'The ocean is huge.' }, t0);
    expect(b.added).toBe(false);
    expect(Object.keys(b.vocab)).toHaveLength(1);
    expect(b.item.example).toBe('The ocean is huge.');
  });
});
