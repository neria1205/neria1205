import type { VocabItem } from '../types';
import { GENERAL_DICTIONARY } from '../content/dictionaryData';
import { MECHANISM_TERMS } from '../content/mechanisms';
import { placeAnswer, shuffle, type Rng } from '../lib/random';
import type { McqItem } from './mechanismQuestions';

const key = (s: string) => s.replace(/[\s,;()-]/g, '');

/** English → Hebrew multiple choice for a vocabulary-bank word. */
export function buildVocabReviewItem(item: VocabItem, bank: VocabItem[], rng: Rng, avoid: number[] = []): McqItem {
  const pool = [
    ...bank.filter((v) => v.id !== item.id).map((v) => v.hebrew),
    ...shuffle(MECHANISM_TERMS, rng).slice(0, 30).map((t) => t.hebrew),
    ...shuffle(Object.values(GENERAL_DICTIONARY), rng).slice(0, 30),
  ];
  const seen = new Set([key(item.hebrew)]);
  const distractors: string[] = [];
  for (const h of shuffle(pool, rng)) {
    if (!h || seen.has(key(h))) continue;
    seen.add(key(h));
    distractors.push(h);
    if (distractors.length === 3) break;
  }
  const { options, answer } = placeAnswer(item.hebrew, distractors, rng, avoid);
  const difficulty = item.level >= 4 ? 3 : item.level >= 2 ? 2 : 1;
  return {
    itemId: `vocab:${item.term.toLowerCase()}`,
    domain: 'vocabulary',
    difficulty,
    format: 'meaning',
    instruction: 'מה פירוש המילה מבנק המילים שלך?',
    stem: item.term,
    stemDir: 'ltr',
    options,
    optionsDir: 'rtl',
    answer,
    explanation: `"${item.term}" = ${item.hebrew}.${item.example ? ` דוגמה: ${item.example}` : ''}`,
    skill: 'vocab-review',
  };
}
