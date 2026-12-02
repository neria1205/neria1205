import type {
  Difficulty,
  Passage,
  PassageQuestion,
  PassageTopic,
  QuestionSkill,
} from '../../types';

type ParaRow = [text: string, options: [string, string, string], answer: 0 | 1 | 2, explanationHe: string];

interface McqRow {
  q: string;
  options: string[];
  answer: number;
  para: number;
  skill: QuestionSkill;
  keywords: string[];
  he: string;
}

interface ShortRow {
  q: string;
  model: string;
  expect: string[];
  para: number;
  skill: QuestionSkill;
  keywords: string[];
  he: string;
}

export function mcq(row: McqRow): McqRow & { kind: 'mcq' } {
  return { ...row, kind: 'mcq' };
}
export function short(row: ShortRow): ShortRow & { kind: 'short' } {
  return { ...row, kind: 'short' };
}

/** Builds a Passage object from compact rows. Ids are derived deterministically. */
export function passage(
  id: string,
  title: string,
  topic: PassageTopic,
  difficulty: Difficulty,
  paras: ParaRow[],
  questions: ((McqRow & { kind: 'mcq' }) | (ShortRow & { kind: 'short' }))[],
  glossary: Record<string, string>,
): Passage {
  return {
    id,
    title,
    topic,
    difficulty,
    source: 'original-practice',
    paragraphs: paras.map(([text, mainIdeaOptions, mainIdeaAnswer, mainIdeaExplanation], i) => ({
      id: `${id}-p${i + 1}`,
      text,
      mainIdeaOptions,
      mainIdeaAnswer,
      mainIdeaExplanation,
    })),
    questions: questions.map((r, i): PassageQuestion => {
      const base = {
        id: `${id}-q${i + 1}`,
        prompt: r.q,
        paragraphIndex: r.para,
        keywords: r.keywords,
        explanation: r.he,
        skill: r.skill,
      };
      return r.kind === 'mcq'
        ? { ...base, kind: 'mcq', options: r.options, answer: r.answer }
        : { ...base, kind: 'short', modelAnswer: r.model, answerKeywords: r.expect };
    }),
    glossary,
  };
}
