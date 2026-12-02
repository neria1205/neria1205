import type { AppData, BasicsProgress } from '../types';
import { ALPHABET, BASICS_BY_ID, BASICS_LESSONS, type BasicsLesson } from '../content/basics';
import { createRng, hashString, pickN, placeAnswer, shuffle, type Rng } from '../lib/random';
import { awardXp } from './xp';
import { finalize, type Outcome } from './actions';
import { upsertVocab } from './srs';

export const BASICS_PASS = 0.7;
export const BASICS_XP = 20;

export interface BasicsQuestion {
  key: string;
  instruction: string;
  stem: string;
  stemDir: 'ltr' | 'rtl';
  options: string[];
  optionsDir: 'ltr' | 'rtl';
  answer: number;
  explanation: string;
  /** English text to speak when the question is shown (listening questions). */
  audio?: string;
}

function mcq(rng: Rng, base: Omit<BasicsQuestion, 'options' | 'answer'>, correct: string, pool: string[], n = 3): BasicsQuestion {
  const distract = pickN(
    [...new Set(pool.filter((p) => p !== correct))],
    n,
    rng,
  );
  const { options, answer } = placeAnswer(correct, distract, rng);
  return { ...base, options, answer };
}

/** Builds a practice quiz for a lesson. `listen` enables audio questions. */
export function buildBasicsQuiz(lesson: BasicsLesson, seed: string, listen: boolean): BasicsQuestion[] {
  const rng = createRng(hashString(`${lesson.id}:${seed}`));
  const qs: BasicsQuestion[] = [];
  if (lesson.kind === 'letters') {
    const all = ALPHABET;
    lesson.letters.forEach((l, i) => {
      const kinds = shuffle(['lower', 'upper', 'first', 'name', ...(listen ? ['listen'] : [])], rng).slice(0, 2);
      for (const k of kinds) {
        const key = `${lesson.id}-${l.upper}-${k}`;
        if (k === 'lower') qs.push(mcq(rng, { key, instruction: 'מצאו את האות הקטנה המתאימה', stem: l.upper, stemDir: 'ltr', optionsDir: 'ltr', explanation: `${l.upper} גדולה = ${l.lower} קטנה. שם האות: ${l.name}.` }, l.lower, all.map((x) => x.lower)));
        else if (k === 'upper') qs.push(mcq(rng, { key, instruction: 'מצאו את האות הגדולה המתאימה', stem: l.lower, stemDir: 'ltr', optionsDir: 'ltr', explanation: `${l.lower} קטנה = ${l.upper} גדולה.` }, l.upper, all.map((x) => x.upper)));
        else if (k === 'first') qs.push(mcq(rng, { key, instruction: `באיזו אות מתחילה המילה ${l.word} (${l.wordHe})?`, stem: l.word, stemDir: 'ltr', optionsDir: 'ltr', explanation: `${l.word} (${l.wordSays}) מתחילה ב-${l.upper}, שנשמעת ${l.sound}.` }, l.upper, all.map((x) => x.upper)));
        else if (k === 'name') qs.push(mcq(rng, { key, instruction: 'איך קוראים לאות הזו?', stem: `${l.upper} ${l.lower}`, stemDir: 'ltr', optionsDir: 'rtl', explanation: `האות ${l.upper} נקראת "${l.name}".` }, l.name, all.map((x) => x.name)));
        else qs.push(mcq(rng, { key, instruction: 'הקשיבו: איזו אות שמעתם?', stem: 'הקשיבו ובחרו', stemDir: 'rtl', optionsDir: 'ltr', explanation: `שמעתם את האות ${l.upper} ("${l.name}").`, audio: l.upper }, l.upper, all.map((x) => x.upper)));
      }
      void i;
    });
    return shuffle(qs, rng);
  }
  if (lesson.kind === 'phonics') {
    const pats = lesson.set.patterns;
    const examples = pats.flatMap((p) => p.examples.map((e) => ({ p, e })));
    for (const { p, e } of pickN(examples, Math.min(8, examples.length), rng)) {
      qs.push(mcq(rng, { key: `${lesson.id}-${e[0]}`, instruction: 'איך קוראים את המילה?', stem: e[0], stemDir: 'ltr', optionsDir: 'rtl', explanation: `${e[0]} נקרא "${e[1]}" ופירושו ${e[2]}. הצירוף ${p.pattern} נשמע ${p.sound}.`, audio: listen ? e[0] : undefined }, e[1], examples.map((x) => x.e[1])));
    }
    for (const p of pickN(pats, Math.min(3, pats.length), rng)) {
      qs.push(mcq(rng, { key: `${lesson.id}-snd-${p.pattern}`, instruction: 'איזה צליל עושה הצירוף הזה?', stem: p.pattern, stemDir: 'ltr', optionsDir: 'rtl', explanation: `${p.pattern} נשמע ${p.sound}. ${p.tip}.` }, p.sound, pats.map((x) => x.sound), Math.min(3, pats.length - 1)));
    }
    return shuffle(qs, rng);
  }
  if (lesson.kind === 'words') {
    const ws = lesson.unit.words;
    const chosen = pickN(ws, Math.min(12, ws.length), rng);
    chosen.forEach(([en, says, he], i) => {
      const mode = listen && i % 4 === 3 ? 'listen' : i % 2 === 0 ? 'en-he' : 'he-en';
      const key = `${lesson.id}-${en}-${mode}`;
      const expl = `${en} (${says}) = ${he}`;
      if (mode === 'en-he') qs.push(mcq(rng, { key, instruction: 'מה הפירוש?', stem: en, stemDir: 'ltr', optionsDir: 'rtl', explanation: expl, audio: listen ? en : undefined }, he, ws.map((w) => w[2])));
      else if (mode === 'he-en') qs.push(mcq(rng, { key, instruction: `איך אומרים באנגלית "${he}"?`, stem: he, stemDir: 'rtl', optionsDir: 'ltr', explanation: expl }, en, ws.map((w) => w[0])));
      else qs.push(mcq(rng, { key, instruction: 'הקשיבו: איזו מילה שמעתם?', stem: 'הקשיבו ובחרו', stemDir: 'rtl', optionsDir: 'ltr', explanation: expl, audio: en }, en, ws.map((w) => w[0])));
    });
    return qs;
  }
  if (lesson.kind === 'grammar') {
    lesson.lesson.exercises.forEach((e, i) => {
      const correct = e.o[e.a];
      const { options, answer } = placeAnswer(correct, e.o.filter((_, j) => j !== e.a), rng);
      qs.push({ key: `${lesson.id}-${i}`, instruction: `השלימו את המשפט · ${e.he}`, stem: e.s.replace('___', '_____'), stemDir: 'ltr', options, optionsDir: 'ltr', answer, explanation: e.why });
    });
    return shuffle(qs, rng);
  }
  lesson.reader.questions.forEach((q, i) => {
    const correct = q.o[q.a];
    const { options, answer } = placeAnswer(correct, q.o.filter((_, j) => j !== q.a), rng);
    qs.push({ key: `${lesson.id}-${i}`, instruction: q.qHe, stem: q.q, stemDir: 'ltr', options, optionsDir: 'ltr', answer, explanation: q.why });
  });
  return qs;
}

export function lessonPassed(data: AppData, id: string): boolean {
  return (data.basics[id]?.bestScore ?? 0) >= BASICS_PASS * 100;
}

/** First lesson in path order that is not yet passed. */
export function nextBasicsLesson(data: AppData): BasicsLesson | null {
  return BASICS_LESSONS.find((l) => !lessonPassed(data, l.id)) ?? null;
}

export function basicsProgress(data: AppData): { passed: number; total: number } {
  return { passed: BASICS_LESSONS.filter((l) => lessonPassed(data, l.id)).length, total: BASICS_LESSONS.length };
}

/**
 * Records a finished lesson quiz. XP is awarded once, the first time the lesson
 * is passed. Words from a passed word lesson are added to the review bank.
 */
export function completeBasicsLesson(data: AppData, p: { lessonId: string; correct: number; total: number }, now: Date): Outcome & { passed: boolean; wordsAdded: number } {
  const lesson = BASICS_BY_ID[p.lessonId];
  const score = p.total ? Math.round((p.correct / p.total) * 100) : 0;
  const passed = score >= BASICS_PASS * 100;
  const prev = data.basics[p.lessonId];
  const progress: BasicsProgress = {
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    completions: (prev?.completions ?? 0) + 1,
    lastAt: now.toISOString(),
  };
  let d: AppData = { ...data, basics: { ...data.basics, [p.lessonId]: progress } };
  let xp = 0;
  let wordsAdded = 0;
  if (passed) {
    const r = awardXp(d, `basics:${p.lessonId}`, BASICS_XP, `סיום שיעור: ${lesson?.title ?? p.lessonId}`, now);
    d = r.data;
    xp += r.awarded;
    if (lesson?.kind === 'words') {
      let vocab = d.vocab;
      for (const [en, , he] of lesson.unit.words) {
        const up = upsertVocab(vocab, { term: en, hebrew: he, example: '', source: 'basics', sourceRef: lesson.id }, now);
        if (up.added) wordsAdded++;
        vocab = up.vocab;
      }
      d = { ...d, vocab };
    }
  }
  const out = finalize(d, now, xp);
  return { ...out, passed, wordsAdded };
}
