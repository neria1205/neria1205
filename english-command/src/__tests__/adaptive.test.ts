import { describe, expect, it } from 'vitest';
import type { Attempt } from '../types';
import { computeDomainStats, itemState, scoreCandidates, targetDifficulty, updateItemStat } from '../engine/adaptive';
import { computeReadiness } from '../engine/readiness';

const now = new Date('2026-05-01T12:00:00');
let n = 0;
function att(correct: boolean, extra: Partial<Attempt> = {}): Attempt {
  n++;
  return { id: `a${n}`, at: new Date(now.getTime() - (100 - n) * 60000).toISOString(), domain: 'logic', itemId: `i${n % 7}`, correct, score: correct ? 1 : 0, responseMs: 3000, hintUsed: false, difficulty: 2, sessionId: 's', ...extra };
}

describe('domain statistics', () => {
  it('one lucky correct answer is not mastery (prior smoothing)', () => {
    const s = computeDomainStats([att(true)], 'logic', now);
    expect(s.mastery).toBeLessThan(0.65);
    expect(s.confidence).toBe('none');
    expect(targetDifficulty(s)).toBe(1);
  });
  it('raises difficulty with consistent success and lowers it after failures', () => {
    const good = Array.from({ length: 30 }, () => att(true));
    const sGood = computeDomainStats(good, 'logic', now);
    expect(sGood.mastery).toBeGreaterThan(0.8);
    expect(targetDifficulty(sGood)).toBe(3);
    const mixed = [...good, ...Array.from({ length: 12 }, () => att(false))];
    const sMixed = computeDomainStats(mixed, 'logic', now);
    expect(sMixed.mastery).toBeLessThan(sGood.mastery);
    expect(targetDifficulty(sMixed)).toBeLessThan(3);
  });
  it('weights recent performance more heavily', () => {
    const oldBad = [...Array.from({ length: 15 }, () => att(false)), ...Array.from({ length: 15 }, () => att(true))];
    const oldGood = [...Array.from({ length: 15 }, () => att(true)), ...Array.from({ length: 15 }, () => att(false))];
    expect(computeDomainStats(oldBad, 'logic', now).mastery).toBeGreaterThan(computeDomainStats(oldGood, 'logic', now).mastery);
  });
  it('tracks hint usage and repeated mistakes', () => {
    const list = [att(false, { itemId: 'x' }), att(false, { itemId: 'x' }), att(true, { hintUsed: true, itemId: 'y' })];
    const s = computeDomainStats(list, 'logic', now);
    expect(s.repeatedMistakes).toBe(1);
    expect(s.hintRate).toBeCloseTo(1 / 3);
  });
});

describe('item state', () => {
  it('distinguishes tentative from consistent mastery', () => {
    const d1 = new Date('2026-05-01T10:00:00');
    const d2 = new Date('2026-05-03T10:00:00');
    let st = updateItemStat(undefined, true, false, d1);
    expect(itemState(st)).toBe('tentative');
    st = updateItemStat(st, true, false, d1);
    st = updateItemStat(st, true, false, d1);
    expect(itemState(st)).toBe('tentative'); // 3 in a row but all on one day
    st = updateItemStat(st, true, false, d2);
    expect(itemState(st)).toBe('consistent');
    st = updateItemStat(st, false, false, d2);
    expect(itemState(st)).toBe('struggling');
  });
});

describe('candidate scoring', () => {
  it('prioritises recent mistakes and explains why', () => {
    const stats = { 'm-a': updateItemStat(undefined, false, false, new Date(now.getTime() - 5 * 86400000)), 'm-b': updateItemStat(undefined, true, false, new Date(now.getTime() - 5 * 86400000)) };
    const ranked = scoreCandidates(
      [{ id: 'm-b', domain: 'logic', difficulty: 1 }, { id: 'm-a', domain: 'logic', difficulty: 1 }],
      { itemStats: stats, domainStats: {}, now },
    );
    expect(ranked[0].item.id).toBe('m-a');
    expect(ranked[0].reasons.join(' ')).toContain('טעית');
  });
  it('penalises items seen in the last day (no unnecessary repetition)', () => {
    const stats = { 'm-a': updateItemStat(undefined, false, false, now) };
    const ranked = scoreCandidates(
      [{ id: 'm-a', domain: 'logic', difficulty: 1 }, { id: 'm-new', domain: 'logic', difficulty: 1 }],
      { itemStats: stats, domainStats: {}, now },
    );
    expect(ranked[0].item.id).toBe('m-new');
  });
});

describe('readiness', () => {
  it('is zero without evidence and never exceeds 100', () => {
    expect(computeReadiness([], now).value).toBe(0);
    const lots: Attempt[] = [];
    for (const domain of ['vocabulary', 'reading', 'logic', 'cobe'] as const) for (let i = 0; i < 80; i++) lots.push(att(true, { domain }));
    const r = computeReadiness(lots, now);
    expect(r.value).toBeGreaterThan(80);
    expect(r.value).toBeLessThanOrEqual(100);
    expect(r.confidence).toBe('high');
  });
  it('grows with coverage even at equal accuracy', () => {
    const few = Array.from({ length: 6 }, () => att(true, { domain: 'reading' }));
    const many = Array.from({ length: 40 }, () => att(true, { domain: 'reading' }));
    expect(computeReadiness(many, now).value).toBeGreaterThan(computeReadiness(few, now).value);
  });
});
