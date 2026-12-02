import type { Attempt, Difficulty, Domain, ItemStat } from '../types';
import { DAY_MS, dayKey } from '../lib/dates';

/**
 * Deterministic adaptive learning engine.
 *
 * Per-domain evidence is summarised from attempts with recency weighting and a
 * Bayesian prior, so a single lucky answer cannot look like mastery. Items are
 * prioritised by weakness, recent mistakes and novelty, and every selection
 * carries human-readable (Hebrew) reasons.
 */

export const RECENT_WINDOW = 40;
export const RECENCY_DECAY = 0.93;
/** Strength of the 50% prior, in "virtual attempts". */
export const PRIOR_WEIGHT = 4;

export type Confidence = 'none' | 'low' | 'medium' | 'high';

export interface DomainStats {
  domain: Domain;
  attempts: number;
  recentAttempts: number;
  /** Plain accuracy over the recent window (0..1), null if no data. */
  accuracy: number | null;
  /** Recency-weighted, prior-smoothed mastery estimate (0..1). */
  mastery: number;
  confidence: Confidence;
  medianResponseMs: number | null;
  hintRate: number;
  /** Items answered wrong ≥2 times in the last 14 days. */
  repeatedMistakes: number;
  /** Accuracy change: last 10 vs previous 10 (null if not enough data). */
  trend: number | null;
}

export function confidenceFor(n: number): Confidence {
  if (n < 5) return 'none';
  if (n < 15) return 'low';
  if (n < 40) return 'medium';
  return 'high';
}

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  none: 'אין מספיק נתונים',
  low: 'ביטחון נמוך',
  medium: 'ביטחון בינוני',
  high: 'ביטחון גבוה',
};

function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function computeDomainStats(attempts: Attempt[], domain: Domain, now: Date): DomainStats {
  const all = attempts.filter((a) => a.domain === domain);
  const recent = all.slice(-RECENT_WINDOW).reverse(); // newest first
  let wSum = 0;
  let wScore = 0;
  recent.forEach((a, i) => {
    const w = Math.pow(RECENCY_DECAY, i);
    wSum += w;
    wScore += w * a.score;
  });
  const mastery = (wScore + 0.5 * PRIOR_WEIGHT) / (wSum + PRIOR_WEIGHT);
  const accuracy = recent.length ? recent.reduce((s, a) => s + a.score, 0) / recent.length : null;

  const since = now.getTime() - 14 * DAY_MS;
  const wrongCounts = new Map<string, number>();
  for (const a of all) {
    if (!a.correct && new Date(a.at).getTime() >= since) wrongCounts.set(a.itemId, (wrongCounts.get(a.itemId) ?? 0) + 1);
  }
  const repeatedMistakes = [...wrongCounts.values()].filter((c) => c >= 2).length;

  let trend: number | null = null;
  if (all.length >= 20) {
    const last = all.slice(-10);
    const prev = all.slice(-20, -10);
    const avg = (xs: Attempt[]) => xs.reduce((s, a) => s + a.score, 0) / xs.length;
    trend = avg(last) - avg(prev);
  }

  return {
    domain,
    attempts: all.length,
    recentAttempts: recent.length,
    accuracy,
    mastery: recent.length ? mastery : 0.5,
    confidence: confidenceFor(all.length),
    medianResponseMs: median(recent.map((a) => a.responseMs).filter((ms) => ms > 0)),
    hintRate: recent.length ? recent.filter((a) => a.hintUsed).length / recent.length : 0,
    repeatedMistakes,
    trend,
  };
}

/** Target difficulty for new exercises in a domain. */
export function targetDifficulty(stats: Pick<DomainStats, 'mastery' | 'confidence' | 'recentAttempts'>): Difficulty {
  if (stats.confidence === 'none') return 1;
  if (stats.mastery < 0.6) return 1;
  if (stats.mastery < 0.8) return 2;
  return 3;
}

export type ItemState = 'unseen' | 'struggling' | 'tentative' | 'consistent';

/**
 * Distinguishes a lucky correct answer from consistent mastery:
 * "consistent" requires ≥3 correct in a row on ≥2 different days.
 */
export function itemState(stat: ItemStat | undefined): ItemState {
  if (!stat || stat.attempts === 0) return 'unseen';
  if (!stat.lastCorrect) return 'struggling';
  if (stat.streak >= 3 && stat.correctDays.length >= 2) return 'consistent';
  return 'tentative';
}

export const ITEM_STATE_LABELS: Record<ItemState, string> = {
  unseen: 'טרם תורגל',
  struggling: 'טעות אחרונה',
  tentative: 'נכון, אך עדיין לא יציב',
  consistent: 'שליטה עקבית',
};

/** Pure update of an item's stats after an attempt. */
export function updateItemStat(stat: ItemStat | undefined, correct: boolean, hintUsed: boolean, now: Date): ItemStat {
  const day = dayKey(now);
  const prev: ItemStat = stat ?? { attempts: 0, correct: 0, streak: 0, lastSeen: now.toISOString(), lastCorrect: false, correctDays: [], hints: 0 };
  const correctDays = correct && !prev.correctDays.includes(day) ? [...prev.correctDays, day].slice(-10) : prev.correctDays;
  return {
    attempts: prev.attempts + 1,
    correct: prev.correct + (correct ? 1 : 0),
    streak: correct ? prev.streak + 1 : 0,
    lastSeen: now.toISOString(),
    lastCorrect: correct,
    correctDays,
    hints: prev.hints + (hintUsed ? 1 : 0),
  };
}

export interface Candidate {
  id: string;
  domain: Domain;
  difficulty: Difficulty;
}

export interface Scored<T extends Candidate> {
  item: T;
  score: number;
  reasons: string[];
}

const DOMAIN_HE: Record<Domain, string> = {
  vocabulary: 'אוצר מילים',
  reading: 'הבנת הנקרא',
  logic: 'לוגיקת שאלות',
  cobe: 'COBE',
};
export { DOMAIN_HE };

/**
 * Scores candidates for selection. Higher = more useful now.
 * `jitter` (0..1 per item, deterministic from caller) breaks ties.
 */
export function scoreCandidates<T extends Candidate>(
  candidates: T[],
  ctx: {
    itemStats: Record<string, ItemStat>;
    domainStats: Partial<Record<Domain, DomainStats>>;
    now: Date;
    jitter?: (id: string) => number;
    exclude?: Set<string>;
  },
): Scored<T>[] {
  const out: Scored<T>[] = [];
  for (const item of candidates) {
    if (ctx.exclude?.has(item.id)) continue;
    const reasons: string[] = [];
    let score = 0;
    const ds = ctx.domainStats[item.domain];
    const mastery = ds ? ds.mastery : 0.5;
    const target = ds ? targetDifficulty(ds) : 1;
    score += (1 - mastery) * 2;
    if (ds && ds.confidence !== 'none' && mastery < 0.65) {
      reasons.push(`תחום חלש: ${DOMAIN_HE[item.domain]} (${Math.round((ds.accuracy ?? 0) * 100)}% דיוק לאחרונה)`);
    }
    const stat = ctx.itemStats[item.id];
    const state = itemState(stat);
    if (state === 'struggling') {
      score += 3;
      reasons.push('טעית בפריט הזה בפעם האחרונה');
    } else if (state === 'tentative') {
      score += 1;
      reasons.push('ענית נכון, אבל עדיין אין הוכחה לשליטה עקבית');
    } else if (state === 'unseen') {
      score += 1.2;
      reasons.push('פריט חדש שטרם תרגלת');
    } else {
      score -= 2;
    }
    if (stat) {
      const ageDays = (ctx.now.getTime() - new Date(stat.lastSeen).getTime()) / DAY_MS;
      if (ageDays < 1) score -= 4;
      else if (ageDays < 3) score -= 1.5;
      else if (state === 'consistent' && ageDays > 10) {
        score += 1.5;
        reasons.push('בדיקת שימור: לא תורגל זמן רב');
      }
    }
    const diffGap = Math.abs(item.difficulty - target);
    if (diffGap === 0) {
      score += 1;
      reasons.push(`רמת קושי ${item.difficulty} מותאמת לביצועים שלך`);
    } else {
      score -= 0.8 * diffGap;
    }
    score += (ctx.jitter ? ctx.jitter(item.id) : 0) * 0.5;
    out.push({ item, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function pickTop<T extends Candidate>(scored: Scored<T>[], n: number): Scored<T>[] {
  return scored.slice(0, n);
}
