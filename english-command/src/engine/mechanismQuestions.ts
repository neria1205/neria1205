import type { Difficulty, Domain, MechanismFormat, MechanismTerm, TermCategory } from '../types';
import { CATEGORY_LABELS, LOGIC_CATEGORIES, MECHANISM_TERMS } from '../content/mechanisms';
import { QUESTION_STEMS, SKILL_LABELS, type QuestionStem } from '../content/questionTypes';
import { placeAnswer, shuffle, type Rng } from '../lib/random';

/** A rendered multiple-choice item, ready for the UI. */
export interface McqItem {
  /** Stable id used for statistics (term id or stem id). */
  itemId: string;
  domain: Domain;
  difficulty: Difficulty;
  format: MechanismFormat;
  /** Hebrew instruction line. */
  instruction: string;
  /** English (LTR) stem, may contain "_____". */
  stem: string;
  /** Stem language direction. */
  stemDir: 'ltr' | 'rtl';
  options: string[];
  optionsDir: 'ltr' | 'rtl';
  answer: number;
  /** Hebrew explanation shown after answering. */
  explanation: string;
  skill: string;
  term?: MechanismTerm;
}

export function domainForTerm(t: MechanismTerm): Domain {
  return LOGIC_CATEGORIES.includes(t.category) ? 'logic' : 'vocabulary';
}

/** Categories whose terms could plausibly fill each other's blanks; never used as distractors. */
const CONFUSABLE: Partial<Record<TermCategory, TermCategory[]>> = {
  contrast: ['comparison'],
  comparison: ['contrast', 'example'],
  'cause-effect': ['sequence', 'condition', 'conclusion'],
  sequence: ['condition', 'cause-effect', 'addition', 'conclusion'],
  condition: ['sequence', 'cause-effect'],
  addition: ['example', 'sequence', 'conclusion'],
  example: ['addition', 'comparison'],
  conclusion: ['sequence', 'cause-effect', 'addition'],
};

const COMPLETION_CATEGORIES: TermCategory[] = [
  'contrast', 'cause-effect', 'addition', 'example', 'sequence', 'conclusion', 'comparison', 'condition',
];

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Returns the example with the term blanked, or null if the term is not literally present. */
export function blankExample(t: MechanismTerm): string | null {
  if (t.term.includes('…')) return null;
  const re = new RegExp(`(^|[^A-Za-z])(${escapeRe(t.term)})(?=[^A-Za-z]|$)`, 'i');
  if (!re.test(t.example)) return null;
  return t.example.replace(re, (_m, pre) => `${pre}_____`);
}

/** Short, multi-purpose words whose blanks could accept a distractor; completion is skipped for them. */
const NO_COMPLETION = new Set(['during', 'until', 'still', 'yet', 'while', 'since', 'like', 'so', 'then', 'but']);

export function availableFormats(t: MechanismTerm): MechanismFormat[] {
  const f: MechanismFormat[] = ['meaning', 'reverse'];
  if (COMPLETION_CATEGORIES.includes(t.category) && !NO_COMPLETION.has(t.term) && blankExample(t)) f.push('completion');
  if (COMPLETION_CATEGORIES.includes(t.category)) f.push('context');
  return f;
}

function distinctBy<T>(items: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const k = key(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function hebrewKey(s: string) {
  return s.replace(/[\s,;()-]/g, '');
}

export function buildMechanismItem(
  t: MechanismTerm,
  format: MechanismFormat,
  rng: Rng,
  avoid: number[] = [],
  pool: MechanismTerm[] = MECHANISM_TERMS,
): McqItem {
  const domain = domainForTerm(t);
  const base = { itemId: t.id, domain, difficulty: t.difficulty, format, skill: t.category, term: t };
  const others = pool.filter((o) => o.id !== t.id);

  if (format === 'completion') {
    const banned = new Set([t.category, ...(CONFUSABLE[t.category] ?? [])]);
    const cands = distinctBy(
      shuffle(others.filter((o) => COMPLETION_CATEGORIES.includes(o.category) && !banned.has(o.category) && !o.term.includes('…')), rng),
      (o) => o.category,
    ).slice(0, 3);
    const { options, answer } = placeAnswer(t.term, cands.map((c) => c.term), rng, avoid);
    return {
      ...base,
      instruction: 'בחרו את הביטוי שמשלים את המשפט בצורה הגיונית',
      stem: blankExample(t) ?? t.example,
      stemDir: 'ltr',
      options,
      optionsDir: 'ltr',
      answer,
      explanation: `"${t.term}" = ${t.hebrew}. ${t.examUsage}`,
    };
  }

  if (format === 'context') {
    const banned = new Set([t.category, ...(CONFUSABLE[t.category] ?? [])]);
    const cats = shuffle(COMPLETION_CATEGORIES.filter((c) => !banned.has(c)), rng).slice(0, 3);
    const { options, answer } = placeAnswer(
      CATEGORY_LABELS[t.category].he,
      cats.map((c) => CATEGORY_LABELS[c].he),
      rng,
      avoid,
    );
    return {
      ...base,
      instruction: `איזה תפקיד ממלא הביטוי "${t.term}" במשפט?`,
      stem: t.example,
      stemDir: 'ltr',
      options,
      optionsDir: 'rtl',
      answer,
      explanation: `במשפט הזה "${t.term}" (${t.hebrew}) מסמן ${CATEGORY_LABELS[t.category].he}. ${t.examUsage}`,
    };
  }

  // meaning / reverse: distractors prefer the same category (meaningful), distinct Hebrew.
  const same = shuffle(others.filter((o) => o.category === t.category), rng);
  const diff = shuffle(others.filter((o) => o.category !== t.category), rng);
  const cands = distinctBy([...same, ...diff], (o) => (format === 'meaning' ? hebrewKey(o.hebrew) : o.term.toLowerCase()))
    .filter((o) => hebrewKey(o.hebrew) !== hebrewKey(t.hebrew))
    .slice(0, 3);

  if (format === 'reverse') {
    const { options, answer } = placeAnswer(t.term, cands.map((c) => c.term), rng, avoid);
    return {
      ...base,
      instruction: 'בחרו את הביטוי באנגלית שמתאים לפירוש',
      stem: t.hebrew,
      stemDir: 'rtl',
      options,
      optionsDir: 'ltr',
      answer,
      explanation: `${t.hebrew} = "${t.term}". דוגמה: ${t.example}`,
    };
  }

  const { options, answer } = placeAnswer(t.hebrew, cands.map((c) => c.hebrew), rng, avoid);
  return {
    ...base,
    format: 'meaning',
    instruction: 'מה פירוש הביטוי?',
    stem: t.term,
    stemDir: 'ltr',
    options,
    optionsDir: 'rtl',
    answer,
    explanation: `"${t.term}" = ${t.hebrew}. ${t.examUsage}`,
  };
}

export function buildQuestionTypeItem(stem: QuestionStem, rng: Rng, avoid: number[] = []): McqItem {
  const wrong = shuffle(
    (Object.keys(SKILL_LABELS) as (keyof typeof SKILL_LABELS)[]).filter((k) => k !== stem.type),
    rng,
  ).slice(0, 3);
  const { options, answer } = placeAnswer(SKILL_LABELS[stem.type].he, wrong.map((w) => SKILL_LABELS[w].he), rng, avoid);
  return {
    itemId: stem.id,
    domain: 'logic',
    difficulty: 2,
    format: 'question-type',
    instruction: 'זהו את סוג השאלה',
    stem: stem.stem,
    stemDir: 'ltr',
    options,
    optionsDir: 'rtl',
    answer,
    explanation: stem.he,
    skill: `qtype:${stem.type}`,
  };
}

export { QUESTION_STEMS };
