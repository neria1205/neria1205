import { describe, expect, it } from 'vitest';
import { MECHANISM_TERMS } from '../content/mechanisms';
import { PASSAGES } from '../content/passages';
import { COBE_PROMPTS, COBE_TEMPLATES, PHRASE_GROUPS } from '../content/cobe';
import { QUESTION_STEMS } from '../content/questionTypes';
import { lookupWord, tokenize } from '../content/dictionary';
import { countWords } from '../engine/textExercise';

describe('mechanism database', () => {
  it('has at least 150 unique, complete entries', () => {
    expect(MECHANISM_TERMS.length).toBeGreaterThanOrEqual(150);
    const ids = new Set(MECHANISM_TERMS.map((t) => t.id));
    expect(ids.size).toBe(MECHANISM_TERMS.length);
    for (const t of MECHANISM_TERMS) {
      expect(t.term.trim()).not.toBe('');
      expect(t.hebrew).toMatch(/[֐-׿]/);
      expect(t.example).toMatch(/^[A-Z"']/);
      expect(t.examUsage).toMatch(/[֐-׿]/);
      expect([1, 2, 3]).toContain(t.difficulty);
    }
  });
  it('includes the required core expressions', () => {
    const terms = new Set(MECHANISM_TERMS.map((t) => t.term.toLowerCase()));
    for (const req of ['according to', 'however', 'therefore', 'although', 'despite', 'because of', 'as a result', 'main purpose', 'cause', 'effect', 'suggest', 'refer to', 'infer', 'compare', 'identify', 'explain']) {
      expect(terms.has(req), req).toBe(true);
    }
  });
});

describe('reading passages', () => {
  it('has at least 10 original passages of 150–250 words', () => {
    expect(PASSAGES.length).toBeGreaterThanOrEqual(10);
    expect(new Set(PASSAGES.map((p) => p.id)).size).toBe(PASSAGES.length);
    for (const p of PASSAGES) {
      expect(p.source).toBe('original-practice');
      const words = countWords(p.paragraphs.map((x) => x.text).join(' '));
      expect(words, `${p.id}: ${words}`).toBeGreaterThanOrEqual(150);
      expect(words, `${p.id}: ${words}`).toBeLessThanOrEqual(250);
    }
  });
  it('covers all required topics', () => {
    const topics = new Set(PASSAGES.map((p) => p.topic));
    for (const t of ['history', 'geopolitics', 'sports', 'maritime', 'technology', 'science', 'leadership', 'mystery']) expect(topics.has(t as never), t).toBe(true);
  });
  it('has valid paragraphs, answer keys and explanations', () => {
    for (const p of PASSAGES) {
      expect(p.paragraphs.length).toBeGreaterThanOrEqual(3);
      for (const para of p.paragraphs) {
        expect(new Set(para.mainIdeaOptions).size).toBe(3);
        expect([0, 1, 2]).toContain(para.mainIdeaAnswer);
        expect(para.mainIdeaExplanation).toMatch(/[֐-׿]/);
      }
      expect(p.questions.length).toBeGreaterThanOrEqual(5);
      for (const q of p.questions) {
        expect(q.paragraphIndex).toBeGreaterThanOrEqual(0);
        expect(q.paragraphIndex).toBeLessThan(p.paragraphs.length);
        expect(q.explanation).toMatch(/[֐-׿]/);
        if (q.kind === 'mcq') {
          expect(q.options.length).toBe(4);
          expect(new Set(q.options).size).toBe(4);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(q.answer).toBeLessThan(4);
        } else {
          expect(q.modelAnswer.length).toBeGreaterThan(10);
          expect(q.answerKeywords.length).toBeGreaterThan(0);
          // every expected keyword must actually appear in the model answer
          for (const k of q.answerKeywords) expect(q.modelAnswer.toLowerCase()).toContain(k.toLowerCase());
        }
      }
    }
  });
  it('does not always put the correct answer in the same position', () => {
    const positions = PASSAGES.flatMap((p) => p.questions.flatMap((q) => (q.kind === 'mcq' ? [q.answer] : [])));
    for (const i of [0, 1, 2, 3]) expect(positions.filter((x) => x === i).length).toBeGreaterThan(4);
  });
  it('every passage word has an offline dictionary entry', () => {
    for (const p of PASSAGES)
      for (const para of p.paragraphs)
        for (const tok of tokenize(para.text)) if (tok.word) expect(lookupWord(tok.t, p.glossary), `${p.id}: ${tok.t}`).not.toBeNull();
  });
});

describe('COBE and question-type content', () => {
  it('has templates for all required personal topics and phrase groups', () => {
    expect(COBE_TEMPLATES.map((t) => t.id).sort()).toEqual(['background', 'education', 'experience', 'future', 'hobbies', 'interests', 'leadership']);
    expect(PHRASE_GROUPS.map((g) => g.id).sort()).toEqual(['comparing', 'concluding', 'examples', 'explaining', 'opening', 'opinion', 'video']);
    const phrases = PHRASE_GROUPS.flatMap((g) => g.phrases.map((p) => p.en));
    for (const req of ['In my opinion,…', 'The main point is…', 'For example,…', 'On the other hand,…', 'I believe that…', 'To sum up,…']) expect(phrases).toContain(req);
    expect(new Set(COBE_PROMPTS.map((p) => p.id)).size).toBe(COBE_PROMPTS.length);
  });
  it('question stems are unique', () => {
    expect(new Set(QUESTION_STEMS.map((s) => s.id)).size).toBe(QUESTION_STEMS.length);
  });
});

describe('dictionary lemmatizer', () => {
  it('resolves inflections and irregular forms', () => {
    expect(lookupWord('Satellites')?.headword).toBe('satellite');
    expect(lookupWord('sank')?.headword).toBe('sink');
    expect(lookupWord('travelling')?.headword).toBe('travel');
    expect(lookupWord('planned')?.headword).toBe('plan');
    expect(lookupWord('however,')?.source).toBe('mechanism');
    expect(lookupWord('zzzqqq')).toBeNull();
  });
  it('prefers the passage glossary', () => {
    expect(lookupWord('course', { course: 'מסלול (מקומי)' })?.hebrew).toBe('מסלול (מקומי)');
  });
});
