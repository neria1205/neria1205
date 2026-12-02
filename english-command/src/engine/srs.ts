import type { VocabItem, VocabSource, VocabStatus } from '../types';
import { DAY_MS } from '../lib/dates';
import { uid } from '../lib/id';

/**
 * Spaced repetition (deterministic, Leitner-style ladder).
 *
 * - Each successful recall moves the item one rung up; the next review is
 *   scheduled after the rung's interval.
 * - A recall only counts once per session: repeating the same word in the same
 *   session does not advance it (prevents "cramming" mastery).
 * - A failure drops the item two rungs and makes it due immediately.
 * - Mastery requires MASTERY_RECALLS successful recalls in separate sessions
 *   AND reaching the MASTERY_LEVEL rung (≥ 30-day interval).
 */
export const SRS_INTERVALS_DAYS = [0, 1, 3, 7, 14, 30, 60, 120];
export const MAX_LEVEL = SRS_INTERVALS_DAYS.length - 1;
export const LEARNED_RECALLS = 3;
export const MASTERY_RECALLS = 5;
export const MASTERY_LEVEL = 5;
/** Items overdue by more than this many days are shown as "Needs Review". */
export const OVERDUE_GRACE_DAYS = 3;
const MAX_ERROR_HISTORY = 25;

export const STATUS_LABELS: Record<VocabStatus, { he: string; en: string }> = {
  new: { he: 'חדש', en: 'New' },
  learning: { he: 'בלמידה', en: 'Learning' },
  needs_review: { he: 'דורש חזרה', en: 'Needs Review' },
  learned: { he: 'נלמד', en: 'Learned' },
  mastered: { he: 'נשלט', en: 'Mastered' },
};

export function normalizeTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+/g, ' ');
}

export interface NewVocabInput {
  term: string;
  hebrew: string;
  example?: string;
  source: VocabSource;
  sourceRef?: string;
}

export function createVocabItem(input: NewVocabInput, now: Date): VocabItem {
  const iso = now.toISOString();
  return {
    id: uid('v'),
    term: input.term.trim(),
    hebrew: input.hebrew.trim(),
    example: (input.example ?? '').trim(),
    source: input.source,
    sourceRef: input.sourceRef,
    createdAt: iso,
    updatedAt: iso,
    status: 'new',
    level: 0,
    nextReview: iso,
    successfulRecalls: 0,
    errorHistory: [],
  };
}

export function statusAfterSuccess(recalls: number, level: number): VocabStatus {
  if (recalls >= MASTERY_RECALLS && level >= MASTERY_LEVEL) return 'mastered';
  if (recalls >= LEARNED_RECALLS) return 'learned';
  return 'learning';
}

export interface ReviewInput {
  correct: boolean;
  sessionId: string;
  context?: string;
}

/** Pure: returns an updated copy of the item after one review. */
export function reviewVocab(item: VocabItem, input: ReviewInput, now: Date): VocabItem {
  const iso = now.toISOString();
  const next: VocabItem = { ...item, errorHistory: [...item.errorHistory], lastReviewed: iso, updatedAt: iso };
  if (input.correct) {
    const counts = item.lastRecallSession !== input.sessionId;
    if (counts) {
      next.successfulRecalls = item.successfulRecalls + 1;
      next.level = Math.min(MAX_LEVEL, Math.max(1, item.level + 1));
      next.lastRecallSession = input.sessionId;
      next.nextReview = new Date(now.getTime() + SRS_INTERVALS_DAYS[next.level] * DAY_MS).toISOString();
    }
    next.status = statusAfterSuccess(next.successfulRecalls, next.level);
  } else {
    next.level = Math.max(0, item.level - 2);
    next.nextReview = iso;
    next.status = 'needs_review';
    next.errorHistory.push({ at: iso, context: input.context ?? '' });
    if (next.errorHistory.length > MAX_ERROR_HISTORY) next.errorHistory.splice(0, next.errorHistory.length - MAX_ERROR_HISTORY);
  }
  return next;
}

export function isDue(item: VocabItem, now: Date): boolean {
  return new Date(item.nextReview).getTime() <= now.getTime();
}

/** Status for display: long-overdue items are surfaced as "Needs Review". */
export function effectiveStatus(item: VocabItem, now: Date): VocabStatus {
  if ((item.status === 'learning' || item.status === 'learned') && item.lastReviewed) {
    const overdueDays = (now.getTime() - new Date(item.nextReview).getTime()) / DAY_MS;
    if (overdueDays > OVERDUE_GRACE_DAYS) return 'needs_review';
  }
  return item.status;
}

/** Due items ordered by urgency: errors first, then most overdue. */
export function dueQueue(vocab: Record<string, VocabItem>, now: Date): VocabItem[] {
  return Object.values(vocab)
    .filter((v) => isDue(v, now))
    .sort((a, b) => {
      const pa = a.status === 'needs_review' ? 0 : a.status === 'new' ? 2 : 1;
      const pb = b.status === 'needs_review' ? 0 : b.status === 'new' ? 2 : 1;
      if (pa !== pb) return pa - pb;
      return new Date(a.nextReview).getTime() - new Date(b.nextReview).getTime();
    });
}

export function findByTerm(vocab: Record<string, VocabItem>, term: string): VocabItem | undefined {
  const n = normalizeTerm(term);
  return Object.values(vocab).find((v) => normalizeTerm(v.term) === n);
}

/**
 * Adds a word if it is not already in the bank (matched by normalized term).
 * Existing entries are kept; an empty example is filled in if one is provided.
 */
export function upsertVocab(
  vocab: Record<string, VocabItem>,
  input: NewVocabInput,
  now: Date,
): { vocab: Record<string, VocabItem>; item: VocabItem; added: boolean } {
  const existing = findByTerm(vocab, input.term);
  if (existing) {
    if (!existing.example && input.example) {
      const item = { ...existing, example: input.example, updatedAt: now.toISOString() };
      return { vocab: { ...vocab, [item.id]: item }, item, added: false };
    }
    return { vocab, item: existing, added: false };
  }
  const item = createVocabItem(input, now);
  return { vocab: { ...vocab, [item.id]: item }, item, added: true };
}
