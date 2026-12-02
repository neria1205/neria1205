import type { MechanismTerm, Passage, PassageMcq } from '../types';
import { MECHANISM_TERMS } from '../content/mechanisms';
import { lookupWord, tokenize } from '../content/dictionary';
import { GENERAL_DICTIONARY } from '../content/dictionaryData';
import { createRng, hashString, placeAnswer, shuffle, type Rng } from '../lib/random';
import { uid } from '../lib/id';
import { availableFormats, buildMechanismItem } from './mechanismQuestions';

/**
 * Offline exercise generator for user-pasted English text.
 *
 * It uses deterministic templates only — no semantic understanding:
 *  1. Linking-word cloze (the original word is the verified answer).
 *  2. "Which paragraph says…?" locator questions.
 *  3. Number / detail cloze.
 *  4. Dictionary-based vocabulary questions.
 * The paragraph briefing asks which opening sentence belongs to each paragraph.
 */

export const TEXT_LIMITS = { minWords: 60, maxWords: 1200, minSentences: 4 } as const;

export const GENERATOR_NOTE =
  'התרגיל נוצר במחולל מקומי מבוסס תבניות, ללא בינה מלאכותית: שאלות השלמת מילות קישור, איתור פסקה, השלמת פרט מספרי ומשמעות מילים לפי המילון המקומי. ' +
  'המחולל אינו "מבין" את תוכן הטקסט, ולכן אינו יוצר שאלות הסקה או רעיון מרכזי. פירושי המילים לקוחים מהמילון ואולי לא יתאימו בדיוק להקשר.';

export function countWords(text: string): number {
  return (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).length;
}

export function splitSentences(paragraph: string): string[] {
  return paragraph
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=["'“]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function splitParagraphs(text: string): string[] {
  const paras = text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => countWords(p) > 0);
  if (paras.length === 1) {
    const sentences = splitSentences(paras[0]);
    if (sentences.length >= 6) {
      const groups = Math.min(5, Math.ceil(sentences.length / 4));
      const size = Math.ceil(sentences.length / groups);
      const out: string[] = [];
      for (let i = 0; i < sentences.length; i += size) out.push(sentences.slice(i, i + size).join(' '));
      return out;
    }
  }
  return paras;
}

export function validateUserText(text: string): { ok: boolean; errors: string[]; words: number } {
  const errors: string[] = [];
  const words = countWords(text);
  const hebrew = (text.match(/[֐-׿]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (hebrew > latin * 0.05) errors.push('הטקסט צריך להיות באנגלית. נמצאו בו אותיות בעברית.');
  if (words < TEXT_LIMITS.minWords) errors.push(`הטקסט קצר מדי: ${words} מילים. נדרשות לפחות ${TEXT_LIMITS.minWords}.`);
  if (words > TEXT_LIMITS.maxWords) errors.push(`הטקסט ארוך מדי: ${words} מילים. המקסימום הוא ${TEXT_LIMITS.maxWords}.`);
  const sentences = splitParagraphs(text).flatMap(splitSentences);
  if (sentences.length < TEXT_LIMITS.minSentences) errors.push(`נדרשים לפחות ${TEXT_LIMITS.minSentences} משפטים מלאים.`);
  return { ok: errors.length === 0, errors, words };
}

const shorten = (s: string, max = 150) => (s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s);

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Connector terms usable for cloze questions, longest first so "as a result of" wins over "as a result". */
const CONNECTORS: MechanismTerm[] = MECHANISM_TERMS.filter((t) => availableFormats(t).includes('completion')).sort(
  (a, b) => b.term.length - a.term.length,
);

function connectorQuestions(paras: string[][], rng: Rng, max: number, avoid: number[]): PassageMcq[] {
  const out: PassageMcq[] = [];
  const usedTerms = new Set<string>();
  for (let pi = 0; pi < paras.length && out.length < max; pi++) {
    for (const sentence of paras[pi]) {
      if (out.length >= max) break;
      const t = CONNECTORS.find((c) => !usedTerms.has(c.id) && new RegExp(`(^|[^A-Za-z])${escapeRe(c.term)}(?=[^A-Za-z]|$)`, 'i').test(sentence));
      if (!t) continue;
      usedTerms.add(t.id);
      const item = buildMechanismItem({ ...t, example: sentence }, 'completion', rng, avoid.slice(-1));
      avoid.push(item.answer);
      out.push({
        id: '',
        kind: 'mcq',
        prompt: `Complete the sentence from paragraph ${pi + 1}: ${shorten(item.stem, 220)}`,
        options: item.options,
        answer: item.answer,
        paragraphIndex: pi,
        keywords: [`paragraph ${pi + 1}`],
        explanation: `בטקסט המקורי מופיע "${t.term}" (${t.hebrew}). ${t.examUsage}`,
        skill: t.category === 'contrast' ? 'contrast' : t.category === 'cause-effect' ? 'cause-effect' : 'vocabulary-in-context',
      });
      break; // at most one per paragraph
    }
  }
  return out;
}

function locatorQuestions(paras: string[][], rng: Rng, max: number, avoid: number[]): PassageMcq[] {
  if (paras.length < 2) return [];
  const out: PassageMcq[] = [];
  const order = shuffle(paras.map((_, i) => i), rng);
  for (const pi of order) {
    if (out.length >= max) break;
    const sentences = paras[pi];
    const candidates = sentences.filter((s, i) => i > 0 && s.split(' ').length >= 6);
    const s = candidates.length ? candidates[Math.floor(rng() * candidates.length)] : sentences.length > 1 ? sentences[sentences.length - 1] : null;
    if (!s) continue;
    const others = shuffle(paras.map((_, i) => i).filter((i) => i !== pi), rng).slice(0, 3);
    const { options, answer } = placeAnswer(pi, others, rng, avoid.slice(-1));
    const ordered = options.map((o) => `Paragraph ${o + 1}`);
    avoid.push(answer);
    out.push({
      id: '',
      kind: 'mcq',
      prompt: `In which paragraph does the writer say: "${shorten(s, 180)}"?`,
      options: ordered,
      answer,
      paragraphIndex: pi,
      keywords: ['which paragraph'],
      explanation: `המשפט מופיע בפסקה ${pi + 1}. שאלות איתור מאמנות סריקה מהירה של הטקסט לפי מילות מפתח.`,
      skill: 'detail',
    });
  }
  return out;
}

function numberQuestion(paras: string[][], rng: Rng, avoid: number[]): PassageMcq[] {
  const all = paras.flatMap((p, pi) => p.map((s) => ({ s, pi })));
  const numRe = /\b\d{1,3}(?:,\d{3})*(?:\.\d+)?\b|\b\d+\b/g;
  const allNums = [...new Set(all.flatMap(({ s }) => s.match(numRe) ?? []))];
  for (const { s, pi } of shuffle(all, rng)) {
    const nums = s.match(numRe);
    if (!nums) continue;
    const target = nums[0];
    let distractors = allNums.filter((n) => n !== target);
    if (distractors.length < 3) {
      const v = parseFloat(target.replace(/,/g, ''));
      if (!Number.isFinite(v)) continue;
      const variants = [v * 2, Math.round(v / 2), v + 10, v - 1, v + 100]
        .filter((x) => x > 0 && x !== v)
        .map((x) => (Number.isInteger(x) ? x.toLocaleString('en-US') : String(x)));
      distractors = [...new Set([...distractors, ...variants])].filter((x) => x !== target);
    }
    if (distractors.length < 3) continue;
    const { options, answer } = placeAnswer(target, shuffle(distractors, rng).slice(0, 3), rng, avoid.slice(-1));
    avoid.push(answer);
    return [
      {
        id: '',
        kind: 'mcq',
        prompt: `According to paragraph ${pi + 1}, complete: ${shorten(s.replace(target, '_____'), 220)}`,
        options,
        answer,
        paragraphIndex: pi,
        keywords: [`paragraph ${pi + 1}`, 'number'],
        explanation: `בפסקה ${pi + 1} כתוב "${target}". בשאלות עם מספרים חשוב להעתיק את הנתון במדויק מהטקסט.`,
        skill: 'detail',
      },
    ];
  }
  return [];
}

function vocabQuestions(paras: string[][], rng: Rng, max: number, avoid: number[]): PassageMcq[] {
  const out: PassageMcq[] = [];
  const used = new Set<string>();
  const hebrewPool = Object.values(GENERAL_DICTIONARY);
  for (const pi of shuffle(paras.map((_, i) => i), rng)) {
    if (out.length >= max) break;
    const words = tokenize(paras[pi].join(' '))
      .filter((t) => t.word && t.t.length >= 6)
      .map((t) => ({ raw: t.t, hit: lookupWord(t.t) }))
      .filter((w) => w.hit && !used.has(w.hit.headword));
    if (!words.length) continue;
    const w = words[Math.floor(rng() * words.length)];
    const hit = w.hit!;
    used.add(hit.headword);
    const distractors: string[] = [];
    for (const h of shuffle(hebrewPool, rng)) {
      if (h !== hit.hebrew && !distractors.includes(h)) distractors.push(h);
      if (distractors.length === 3) break;
    }
    const { options, answer } = placeAnswer(hit.hebrew, distractors, rng, avoid.slice(-1));
    avoid.push(answer);
    out.push({
      id: '',
      kind: 'mcq',
      prompt: `In paragraph ${pi + 1}, what does the word "${w.raw}" mean?`,
      options,
      answer,
      paragraphIndex: pi,
      keywords: [w.raw],
      explanation: `לפי המילון המקומי: "${hit.headword}" = ${hit.hebrew}. בדקו שהפירוש מתאים להקשר במשפט — למילים רבות יש כמה משמעויות.`,
      skill: 'vocabulary-in-context',
    });
  }
  return out;
}

export function generateExercise(title: string, text: string, now: Date = new Date()): Passage {
  const id = `custom-${uid()}`;
  const rng = createRng(hashString(text) ^ now.getTime());
  const paragraphs = splitParagraphs(text);
  const sentences = paragraphs.map(splitSentences);
  const allSentences = sentences.flat();

  const paraObjs = paragraphs.map((p, i) => {
    const own = sentences[i][0];
    const otherOpeners = sentences.filter((_, j) => j !== i).map((s) => s[0]);
    const fallback = allSentences.filter((s) => !sentences[i].includes(s));
    const pool = [...new Set([...shuffle(otherOpeners, rng), ...shuffle(fallback, rng)])].filter((s) => s !== own);
    const distractors = pool.slice(0, 2).map((s) => shorten(s));
    while (distractors.length < 2) distractors.push(distractors.length ? 'None of the sentences in this text.' : 'This paragraph has no opening sentence.');
    const { options, answer } = placeAnswer(shorten(own), distractors, rng);
    return {
      id: `${id}-p${i + 1}`,
      text: p,
      mainIdeaOptions: options as [string, string, string],
      mainIdeaAnswer: answer as 0 | 1 | 2,
      mainIdeaExplanation:
        'זהו המשפט הפותח של הפסקה. בטקסטים רבים המשפט הראשון מציג את נושא הפסקה — אבל לא תמיד, ולכן קראו גם את ההמשך.',
    };
  });

  const avoid: number[] = [];
  const questions: PassageMcq[] = [
    ...connectorQuestions(sentences, rng, 2, avoid),
    ...numberQuestion(sentences, rng, avoid),
    ...locatorQuestions(sentences, rng, 2, avoid),
    ...vocabQuestions(sentences, rng, 2, avoid),
  ]
    .slice(0, 7)
    .sort((a, b) => a.paragraphIndex - b.paragraphIndex)
    .map((q, i) => ({ ...q, id: `${id}-q${i + 1}` }));

  return {
    id,
    title: title.trim() || 'My Text',
    topic: 'custom',
    difficulty: 2,
    source: 'user-text',
    paragraphs: paraObjs,
    questions,
    glossary: {},
    generatorNote: GENERATOR_NOTE,
  };
}
