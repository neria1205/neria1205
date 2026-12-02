import { describe, expect, it } from 'vitest';
import { MECHANISM_TERMS } from '../content/mechanisms';
import { availableFormats, buildMechanismItem, buildQuestionTypeItem, QUESTION_STEMS } from '../engine/mechanismQuestions';
import { createRng, placeAnswer } from '../lib/random';
import { generateExercise, validateUserText } from '../engine/textExercise';
import { generateSprint, sprintElapsed, pauseSprint, resumeSprint, advanceSprint } from '../engine/sprint';
import { createDefaultData } from '../storage/schema';
import { addVocabWord } from '../engine/actions';
import { selfCheckScore, analyzeTranscript, emptySelfCheck } from '../engine/cobe';

describe('mechanism question generator', () => {
  it('produces valid items for every term and format', () => {
    const rng = createRng(42);
    for (const t of MECHANISM_TERMS) {
      for (const f of availableFormats(t)) {
        const item = buildMechanismItem(t, f, rng);
        expect(item.options.length, `${t.term} ${f}`).toBe(4);
        expect(new Set(item.options).size, `${t.term} ${f}: ${item.options}`).toBe(4);
        if (f === 'meaning') expect(item.options[item.answer]).toBe(t.hebrew);
        if (f === 'reverse' || f === 'completion') expect(item.options[item.answer]).toBe(t.term);
        if (f === 'completion') expect(item.stem).toContain('_____');
      }
    }
  });
  it('varies the correct answer position', () => {
    const rng = createRng(7);
    const positions = MECHANISM_TERMS.slice(0, 80).map((t) => buildMechanismItem(t, 'meaning', rng).answer);
    for (const i of [0, 1, 2, 3]) expect(positions.filter((p) => p === i).length).toBeGreaterThan(8);
  });
  it('placeAnswer avoids the previous position', () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) expect(placeAnswer('x', ['a', 'b', 'c'], rng, [2]).answer).not.toBe(2);
  });
  it('builds question-type items', () => {
    const rng = createRng(1);
    for (const s of QUESTION_STEMS) {
      const item = buildQuestionTypeItem(s, rng);
      expect(new Set(item.options).size).toBe(4);
    }
  });
});

const SAMPLE = `The city of Haifa has one of the busiest ports in Israel. Every year, more than 2,000 ships arrive there from around the world. However, the port faces a serious challenge.

Modern container ships are much larger than the ships of the past. Because of this, the old port needed deeper water and longer piers. The government decided to build a new port in the north of the bay.

The new port opened in 2021. It can handle the largest ships in the world. As a result, goods reach Israeli shops faster than before. In addition, the old port is now used by smaller vessels and tourist boats.`;

describe('user text exercise generator', () => {
  it('validates language and length', () => {
    expect(validateUserText('שלום עולם').ok).toBe(false);
    expect(validateUserText('Too short. Really.').ok).toBe(false);
    expect(validateUserText(SAMPLE).ok).toBe(true);
  });
  it('creates verifiable template questions and labels its limits', () => {
    const p = generateExercise('Haifa Port', SAMPLE, new Date('2026-01-01'));
    expect(p.source).toBe('user-text');
    expect(p.generatorNote).toMatch(/ללא בינה מלאכותית/);
    expect(p.paragraphs).toHaveLength(3);
    expect(p.questions.length).toBeGreaterThanOrEqual(4);
    const full = p.paragraphs.map((x) => x.text).join(' ');
    for (const q of p.questions) {
      if (q.kind !== 'mcq') continue;
      expect(new Set(q.options).size).toBe(q.options.length);
      if (q.prompt.startsWith('Complete the sentence')) {
        // filling the blank with the correct option reproduces the original text
        const stem = q.prompt.replace(/^Complete the sentence from paragraph \d+: /, '');
        const restored = stem.replace('_____', q.options[q.answer]);
        expect(full.toLowerCase()).toContain(restored.replace(/…$/, '').toLowerCase());
      }
      if (q.prompt.startsWith('In which paragraph')) {
        const quote = q.prompt.match(/"(.*)"/)![1].replace(/…$/, '');
        expect(p.paragraphs[q.paragraphIndex].text).toContain(quote);
        expect(q.options[q.answer]).toBe(`Paragraph ${q.paragraphIndex + 1}`);
      }
    }
    for (const para of p.paragraphs) expect(para.text.startsWith(para.mainIdeaOptions[para.mainIdeaAnswer].replace(/…$/, ''))).toBe(true);
  });
});

describe('sprint planner', () => {
  const now = new Date('2026-04-01T08:00:00');
  it('combines mechanism practice, a reading task and a COBE task', () => {
    const s = generateSprint(createDefaultData(now), now, 5);
    const types = s.tasks.map((t) => t.type);
    expect(types.filter((t) => t === 'mechanism' || t === 'vocab-review').length).toBeGreaterThanOrEqual(4);
    expect(types).toContain('reading');
    expect(types[types.length - 1]).toBe('cobe');
    for (const t of s.tasks) expect(t.reason).toMatch(/[֐-׿]/);
    const termIds = s.tasks.flatMap((t) => (t.type === 'mechanism' ? [t.termId] : []));
    expect(new Set(termIds).size).toBe(termIds.length);
  });
  it('puts due vocabulary first', () => {
    const d = addVocabWord(createDefaultData(now), { term: 'lighthouse', hebrew: 'מגדלור', source: 'manual' }, now).data;
    const s = generateSprint(d, now, 9);
    expect(s.tasks[0].type).toBe('vocab-review');
  });
  it('pause/resume excludes paused time and results are recorded once', () => {
    let s = generateSprint(createDefaultData(now), now, 1);
    s = pauseSprint(s, new Date(now.getTime() + 10_000));
    expect(sprintElapsed(s, new Date(now.getTime() + 99_000))).toBe(10_000);
    s = resumeSprint(s, new Date(now.getTime() + 100_000));
    expect(sprintElapsed(s, new Date(now.getTime() + 105_000))).toBe(15_000);
    s = advanceSprint(s, 0, { correct: true, score: 1 }, 5);
    s = advanceSprint(s, 0, { correct: true, score: 1 }, 5);
    expect(s.results).toHaveLength(1);
    expect(s.index).toBe(1);
  });
});

describe('COBE self-assessment', () => {
  it('scores transparently from the checklist', () => {
    expect(selfCheckScore(emptySelfCheck())).toBe(0);
    expect(selfCheckScore({ ...emptySelfCheck(), answeredQuestion: true, usedLinking: true, gaveExamples: true })).toBe(50);
  });
  it('counts words and linking phrases in a transcript', () => {
    const info = analyzeTranscript('In my opinion sport is important because it builds teamwork. For example, my team.', 30_000);
    expect(info.words).toBe(14);
    expect(info.linking).toEqual(expect.arrayContaining(['in my opinion', 'because', 'for example']));
    expect(info.wordsPerMinute).toBe(28);
  });
});
