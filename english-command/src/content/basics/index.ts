import { ALPHABET, type LetterInfo } from './alphabet';
import { PHONICS, type PhonicsSet } from './phonics';
import { WORD_UNITS, type WordUnit } from './words';
import { GRAMMAR, type GrammarLesson } from './grammar';
import { READERS, type Reader } from './readers';

export type BasicsLesson =
  | { id: string; kind: 'letters'; title: string; letters: LetterInfo[] }
  | { id: string; kind: 'phonics'; title: string; set: PhonicsSet }
  | { id: string; kind: 'words'; title: string; unit: WordUnit }
  | { id: string; kind: 'grammar'; title: string; lesson: GrammarLesson }
  | { id: string; kind: 'reader'; title: string; reader: Reader };

export interface BasicsStage {
  id: string;
  title: string;
  goal: string;
  lessons: BasicsLesson[];
}

const W = Object.fromEntries(WORD_UNITS.map((u) => [u.id, u]));
const G = Object.fromEntries(GRAMMAR.map((g) => [g.id, g]));
const R = Object.fromEntries(READERS.map((r) => [r.id, r]));
const P = Object.fromEntries(PHONICS.map((p) => [p.id, p]));

const words = (id: string): BasicsLesson => ({ id, kind: 'words', title: W[id].title, unit: W[id] });
const grammar = (id: string): BasicsLesson => ({ id, kind: 'grammar', title: G[id].title, lesson: G[id] });
const reader = (id: string): BasicsLesson => ({ id, kind: 'reader', title: `קריאה: ${R[id].titleHe}`, reader: R[id] });
const phonics = (id: string): BasicsLesson => ({ id: `p-${id}`, kind: 'phonics', title: P[id].title, set: P[id] });
const letters = (from: string, to: string): BasicsLesson => {
  const i = ALPHABET.findIndex((l) => l.upper === from);
  const j = ALPHABET.findIndex((l) => l.upper === to);
  return { id: `l-${from.toLowerCase()}${to.toLowerCase()}`, kind: 'letters', title: `האותיות ${from}–${to}`, letters: ALPHABET.slice(i, j + 1) };
};

export const BASICS_STAGES: BasicsStage[] = [
  {
    id: 's1',
    title: 'שלב 1: אותיות וצלילים',
    goal: 'לזהות את כל האותיות ולקרוא מילים קצרות.',
    lessons: [letters('A', 'G'), letters('H', 'N'), letters('O', 'U'), letters('V', 'Z'), phonics('short-vowels'), phonics('letter-pairs'), phonics('long-vowels'), phonics('magic-e')],
  },
  {
    id: 's2',
    title: 'שלב 2: מילים ראשונות ומשפט ראשון',
    goal: 'להציג את עצמך ולהבין משפטים פשוטים.',
    lessons: [words('w-hello'), grammar('g-pronouns'), words('w-people'), grammar('g-be'), words('w-numbers'), grammar('g-articles'), words('w-colors'), grammar('g-this'), words('w-body'), grammar('g-have'), reader('r-noa')],
  },
  {
    id: 's3',
    title: 'שלב 3: חיי היום-יום (הווה)',
    goal: 'לתאר שגרה ולשאול שאלות בהווה.',
    lessons: [words('w-home'), grammar('g-present'), words('w-school'), grammar('g-present-neg'), words('w-food'), words('w-time'), grammar('g-ing'), words('w-when'), reader('r-day')],
  },
  {
    id: 's4',
    title: 'שלב 4: עבר ועתיד',
    goal: 'להבין סיפור על מה שקרה ועל מה שיקרה.',
    lessons: [words('w-verbs1'), grammar('g-past'), words('w-verbs2'), grammar('g-past-irregular'), words('w-describe'), grammar('g-future'), reader('r-trip')],
  },
  {
    id: 's5',
    title: 'שלב 5: מוכנים לטקסטים של בחינה',
    goal: 'מילות קישור, מילות שאלה וקטע ראשון בסגנון בחינה.',
    lessons: [words('w-places'), grammar('g-modals'), words('w-small'), grammar('g-there'), words('w-questions'), grammar('g-prepositions'), words('w-feelings'), grammar('g-compare'), grammar('g-wh'), reader('r-phones')],
  },
];

export const BASICS_LESSONS: BasicsLesson[] = BASICS_STAGES.flatMap((s) => s.lessons);
export const BASICS_BY_ID: Record<string, BasicsLesson> = Object.fromEntries(BASICS_LESSONS.map((l) => [l.id, l]));
export const BASICS_KIND_LABEL: Record<BasicsLesson['kind'], string> = {
  letters: 'אותיות',
  phonics: 'צלילים',
  words: 'מילים',
  grammar: 'דקדוק',
  reader: 'קריאה',
};

export { ALPHABET, PHONICS, WORD_UNITS, GRAMMAR, READERS };
export type { LetterInfo, PhonicsSet, WordUnit, GrammarLesson, Reader };
