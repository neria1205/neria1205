import { useMemo, useRef, useState } from 'react';
import type { Passage, PassageQuestion, UnseenMode } from '../../types';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { applyAnswer, completeUnseen, finalize, recordAnswer } from '../../engine/actions';
import { createRng, hashString, placeAnswer } from '../../lib/random';
import { uid } from '../../lib/id';
import { formatDuration } from '../../lib/dates';
import { McqView } from '../../ui/McqView';
import { Highlight, Modal, Notice, TimerBadge } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { useCountdown } from '../../ui/hooks';
import { PassageView } from './PassageView';
import { ReadingQuestion } from './ReadingQuestion';
import { keywordCheck, MODE_INFO, usePassage } from './shared';

type Step = { type: 'preview' } | { type: 'brief'; para: number } | { type: 'q'; q: PassageQuestion };

interface StepResult {
  kind: 'brief' | 'q';
  score: number;
}


/** Main-idea briefing with shuffled (but stable) option order. */
export function Briefing({ passage, para, onAnswer, onContinue }: { passage: Passage; para: number; onAnswer: (correct: boolean, ms: number) => void; onContinue: () => void }) {
  const p = passage.paragraphs[para];
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const { options, answer } = useMemo(() => {
    const rng = createRng(hashString(p.id) ^ seed);
    const correct = p.mainIdeaOptions[p.mainIdeaAnswer];
    return placeAnswer(correct, p.mainIdeaOptions.filter((_, i) => i !== p.mainIdeaAnswer), rng);
  }, [p, seed]);
  return (
    <div className="card">
      <div className="row between" style={{ marginBottom: 8 }}>
        <span className="badge gold">תדריך פסקה {para + 1}</span>
        <span className="tiny faint">לפני השאלות: מה הרעיון המרכזי?</span>
      </div>
      <McqView
        q={{ key: p.id, instruction: `בחרו את הרעיון המרכזי של פסקה ${para + 1}`, stem: `What is the main idea of paragraph ${para + 1}?`, stemDir: 'ltr', options, optionsDir: 'ltr', answer, explanation: p.mainIdeaExplanation }}
        onAnswer={(r) => onAnswer(r.correct, r.responseMs)}
        onContinue={onContinue}
      />
    </div>
  );
}

export function UnseenSession({ passageId, query }: { passageId: string; query: URLSearchParams }) {
  const passage = usePassage(passageId);
  const modeParam = query.get('mode');
  const mode: UnseenMode = modeParam === 'independent' || modeParam === 'exam' ? modeParam : 'guided';
  const qf = query.get('qf') === '1';
  if (!passage) {
    return (
      <div className="empty">
        <p>הקטע לא נמצא (ייתכן שנמחק).</p>
        <button className="btn" onClick={() => navigate('/unseen')}>
          חזרה למעבדה
        </button>
      </div>
    );
  }
  return mode === 'exam' ? <ExamSession passage={passage} qf={qf} /> : <PracticeSession passage={passage} mode={mode} qf={qf} />;
}

function SessionHeader({ passage, mode, right }: { passage: Passage; mode: UnseenMode; right?: React.ReactNode }) {
  return (
    <div className="row between" style={{ marginBottom: 12 }}>
      <div className="row" style={{ gap: 8 }}>
        <button className="icon-btn" onClick={() => navigate('/unseen')} aria-label="יציאה למעבדה">
          <Icon name="arrowNext" />
        </button>
        <div>
          <div className="tiny faint">{MODE_INFO[mode].title}</div>
          <div className="en" style={{ fontWeight: 600 }}>
            {passage.title}
          </div>
        </div>
      </div>
      {right}
    </div>
  );
}

function PracticeSession({ passage, mode, qf }: { passage: Passage; mode: 'guided' | 'independent'; qf: boolean }) {
  const { apply } = useApp();
  const sessionId = useRef(uid('u')).current;
  const startedAt = useRef(new Date()).current;
  const steps = useMemo<Step[]>(() => {
    const s: Step[] = qf ? [{ type: 'preview' }] : [];
    passage.paragraphs.forEach((_, i) => {
      s.push({ type: 'brief', para: i });
      passage.questions.filter((q) => q.paragraphIndex === i).forEach((q) => s.push({ type: 'q', q }));
    });
    return s;
  }, [passage, qf]);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<Record<number, StepResult>>({});
  const [highlight, setHighlight] = useState<number | null>(null);
  const [summary, setSummary] = useState<null | { correct: number; total: number; brief: number; briefTotal: number; xp: number; improvedBy: number }>(null);

  const step = steps[idx];
  const qSteps = steps.filter((s) => s.type === 'q');
  const guided = mode === 'guided';

  const record = (kind: 'brief' | 'q', score: number) => setResults((r) => ({ ...r, [idx]: { kind, score } }));

  const next = () => {
    setHighlight(null);
    if (idx + 1 < steps.length) {
      setIdx(idx + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const all = Object.values(results);
    const qs = all.filter((r) => r.kind === 'q');
    const bs = all.filter((r) => r.kind === 'brief');
    const correct = qs.reduce((s, r) => s + r.score, 0);
    const out = apply((d, now) =>
      completeUnseen(d, { sessionId, passageId: passage.id, mode, correct, total: qSteps.length, startedAt: startedAt.toISOString(), durationMs: now.getTime() - startedAt.getTime(), builtIn: passage.source === 'original-practice' }, now),
    );
    setSummary({ correct, total: qSteps.length, brief: bs.reduce((s, r) => s + r.score, 0), briefTotal: bs.length, xp: out.xp, improvedBy: (out as { improvedBy?: number }).improvedBy ?? 0 });
  };

  if (summary) return <Summary passage={passage} mode={mode} {...summary} />;

  const currentPara = step.type === 'brief' ? step.para : step.type === 'q' ? step.q.paragraphIndex : 0;
  const visible = guided ? passage.paragraphs.map((_, i) => i).filter((i) => i <= currentPara) : undefined;
  const qNumber = step.type === 'q' ? qSteps.indexOf(step) + 1 : 0;

  const passageEl = <PassageView passage={passage} lookup={guided} visible={visible} highlight={highlight ?? (guided && step.type === 'brief' ? step.para : null)} />;

  let body: React.ReactNode;
  if (step.type === 'preview') {
    body = (
      <div className="card stack">
        <div className="card-title">
          <span>שאלות-קודם: קראו את השאלות לפני הקטע</span>
        </div>
        <ol className="stack en-block" dir="ltr" lang="en" style={{ paddingInlineStart: 20, margin: 0, gap: 8 }}>
          {passage.questions.map((q) => (
            <li key={q.id}>
              <Highlight text={q.prompt} keywords={q.keywords} />
            </li>
          ))}
        </ol>
        <p className="small muted">המילים המודגשות הן מילות המפתח. חפשו אותן בזמן הקריאה.</p>
        <button className="btn primary" onClick={next}>
          התחלת קריאה
        </button>
      </div>
    );
  } else if (step.type === 'brief') {
    body = (
      <Briefing
        key={idx}
        passage={passage}
        para={step.para}
        onAnswer={(correct, ms) => {
          record('brief', correct ? 1 : 0);
          apply((d, now) => recordAnswer(d, { domain: 'reading', itemId: passage.paragraphs[step.para].id, correct, responseMs: ms, hintUsed: false, difficulty: passage.difficulty, sessionId, skill: 'main-idea' }, now));
        }}
        onContinue={next}
      />
    );
  } else {
    const q = step.q;
    body = (
      <ReadingQuestion
        key={q.id}
        q={q}
        number={qNumber}
        total={qSteps.length}
        highlightKeywords={qf}
        allowHint={guided}
        onHint={(p) => {
          setHighlight(p);
          document.getElementById(`para-${p}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onAnswer={(r) => {
          record('q', r.score);
          apply((d, now) => recordAnswer(d, { domain: 'reading', itemId: q.id, correct: r.correct, score: r.score, responseMs: r.responseMs, hintUsed: r.hintUsed, difficulty: passage.difficulty, sessionId, skill: q.skill }, now));
        }}
        onContinue={next}
        continueLabel={idx + 1 < steps.length ? 'המשך' : 'סיום וסיכום'}
      />
    );
  }

  const questionOnTop = qf && step.type === 'q';
  return (
    <div>
      <SessionHeader passage={passage} mode={mode} />
      <div className="steps" style={{ marginBottom: 14 }} aria-label={`שלב ${idx + 1} מתוך ${steps.length}`}>
        {steps.map((_, i) => (
          <span key={i} className={i < idx ? (results[i] && results[i].score < 1 ? 'bad' : 'done') : i === idx ? 'now' : ''} />
        ))}
      </div>
      {passage.generatorNote && (
        <div style={{ marginBottom: 12 }}>
          <Notice kind="warn">{passage.generatorNote}</Notice>
        </div>
      )}
      <div className="stack" style={{ gap: 14 }}>
        {questionOnTop ? (
          <>
            {body}
            {passageEl}
          </>
        ) : (
          <>
            {step.type !== 'preview' && passageEl}
            {body}
          </>
        )}
      </div>
    </div>
  );
}

function Summary({ passage, mode, correct, total, brief, briefTotal, xp, improvedBy }: { passage: Passage; mode: UnseenMode; correct: number; total: number; brief: number; briefTotal: number; xp: number; improvedBy: number }) {
  const pct = total ? Math.round((correct / total) * 100) : 0;
  return (
    <div className="stack fade-in" style={{ maxWidth: 620, margin: '0 auto' }}>
      <div className="card gold stack" style={{ textAlign: 'center', alignItems: 'center' }}>
        <span className="page-kicker">SESSION COMPLETE</span>
        <div className="hero-number">{pct}%</div>
        <div className="muted">
          {MODE_INFO[mode].title} · <span className="en">{passage.title}</span>
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <span className="badge">
            שאלות: <span className="num">{correct}/{total}</span>
          </span>
          {briefTotal > 0 && (
            <span className="badge">
              תדריכי פסקה: <span className="num">{brief}/{briefTotal}</span>
            </span>
          )}
          <span className="badge gold">+{xp} XP</span>
          {improvedBy > 0 && <span className="badge success">שיפור של {improvedBy} נקודות בשיא</span>}
        </div>
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => navigate('/unseen')}>
          חזרה למעבדה
        </button>
        <button className="btn" onClick={() => window.location.reload()}>
          <Icon name="refresh" /> תרגול חוזר
        </button>
      </div>
    </div>
  );
}

function ExamSession({ passage, qf }: { passage: Passage; qf: boolean }) {
  const { apply } = useApp();
  const sessionId = useRef(uid('u')).current;
  const startedAt = useRef(new Date()).current;
  const limitMs = (8 + passage.questions.length * 2) * 60_000;
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [grades, setGrades] = useState<Record<string, number>>({});
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<null | { xp: number; correct: number }>(null);
  const [usedMs, setUsedMs] = useState(0);
  const { remaining } = useCountdown(limitMs, !submitted, () => {
    setTimeUp(true);
    doSubmit();
  });

  function doSubmit() {
    setUsedMs(Date.now() - startedAt.getTime());
    setSubmitted(true);
    setConfirm(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const shortQs = passage.questions.filter((q) => q.kind === 'short');
  const allGraded = shortQs.every((q) => grades[q.id] !== undefined);
  const unanswered = passage.questions.filter((q) => answers[q.id] === undefined || answers[q.id] === '').length;

  const scoreOf = (q: PassageQuestion) => (q.kind === 'mcq' ? (answers[q.id] === q.answer ? 1 : 0) : grades[q.id] ?? 0);

  const finish = () => {
    const per = Math.round(usedMs / passage.questions.length);
    const correct = passage.questions.reduce((s, q) => s + scoreOf(q), 0);
    const out = apply((d, now) => {
      let x = d;
      for (const q of passage.questions) {
        const sc = scoreOf(q);
        x = applyAnswer(x, { domain: 'reading', itemId: q.id, correct: sc >= 1, score: sc, responseMs: per, hintUsed: false, difficulty: passage.difficulty, sessionId, skill: q.skill }, now).data;
      }
      const res = completeUnseen(x, { sessionId, passageId: passage.id, mode: 'exam', correct, total: passage.questions.length, startedAt: startedAt.toISOString(), durationMs: usedMs, builtIn: passage.source === 'original-practice' }, now);
      const answerXp = res.data.xp.total - d.xp.total - res.xp;
      const f = finalize(res.data, now, res.xp + Math.max(0, answerXp));
      return { ...f, unlocked: [...res.unlocked, ...f.unlocked] };
    });
    setDone({ xp: out.xp, correct });
  };

  if (done) return <Summary passage={passage} mode="exam" correct={done.correct} total={passage.questions.length} brief={0} briefTotal={0} xp={done.xp} improvedBy={0} />;

  const questionsEl = (
    <div className="stack" style={{ gap: 14 }}>
      {passage.questions.map((q, n) => {
        const ans = answers[q.id];
        return (
          <div key={q.id} className="card">
            <div className="row between" style={{ marginBottom: 8 }}>
              <span className="small muted">
                שאלה <span className="num">{n + 1}</span>
              </span>
              {submitted && <span className={`badge ${scoreOf(q) >= 1 ? 'success' : q.kind === 'short' && grades[q.id] === undefined ? '' : 'danger'}`}>{q.kind === 'short' && grades[q.id] === undefined ? 'ממתין לדירוג' : scoreOf(q) >= 1 ? 'נכון' : scoreOf(q) > 0 ? 'חלקי' : 'שגוי'}</span>}
            </div>
            <div className="q-stem en-block" dir="ltr" lang="en">
              {qf ? <Highlight text={q.prompt} keywords={q.keywords} /> : q.prompt}
            </div>
            {q.kind === 'mcq' ? (
              <div className="options" role="radiogroup" aria-label={`תשובות לשאלה ${n + 1}`}>
                {q.options.map((o, i) => {
                  let cls = 'option en-opt';
                  if (!submitted && ans === i) cls += ' selected';
                  if (submitted) {
                    if (i === q.answer) cls += ' correct';
                    else if (ans === i) cls += ' wrong';
                  }
                  return (
                    <button key={i} className={cls} role="radio" aria-checked={ans === i} disabled={submitted} onClick={() => setAnswers((a) => ({ ...a, [q.id]: i }))} dir="ltr">
                      <span className="key">{String.fromCharCode(97 + i)}</span>
                      <span>{o}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea className="textarea en-block" dir="ltr" lang="en" disabled={submitted} value={(ans as string) ?? ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} placeholder="Write your answer in English…" aria-label={`תשובה לשאלה ${n + 1}`} />
            )}
            {submitted && (
              <div className="feedback">
                {q.kind === 'short' && (
                  <>
                    <div className="feedback-title">תשובה לדוגמה</div>
                    <p className="en-block" dir="ltr">
                      {q.modelAnswer}
                    </p>
                    <p className="tiny faint" style={{ margin: '6px 0' }}>
                      מילות מפתח שנמצאו (בדיקה טכנית בלבד): <span className="num">{keywordCheck(String(ans ?? ''), q.answerKeywords).found.length}/{q.answerKeywords.length}</span>
                    </p>
                    <div className="row" style={{ marginBottom: 8 }}>
                      {[
                        [1, 'נכונה'],
                        [0.5, 'חלקית'],
                        [0, 'לא נכונה'],
                      ].map(([v, l]) => (
                        <button key={l} className={`chip ${grades[q.id] === v ? 'on' : ''}`} onClick={() => setGrades((g) => ({ ...g, [q.id]: v as number }))}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div className="small">{q.explanation}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div>
      <SessionHeader passage={passage} mode="exam" right={!submitted ? <TimerBadge ms={remaining} warnBelow={120_000} label="זמן שנותר" /> : <span className="badge">זמן: {formatDuration(usedMs)}</span>} />
      {submitted ? (
        <div style={{ marginBottom: 12 }}>
          <Notice kind={timeUp ? 'warn' : 'info'}>
            {timeUp ? 'הזמן הסתיים והמבחן הוגש אוטומטית. ' : 'המבחן הוגש. '}
            {shortQs.length > 0 && !allGraded ? 'דרגו את התשובות הפתוחות מול התשובה לדוגמה, ואז שמרו את התוצאה.' : 'עברו על ההסברים ושמרו את התוצאה.'}
          </Notice>
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          <Notice>סימולציה: ללא תרגומים, רמזים או משוב עד ההגשה. זמן מוקצב: {Math.round(limitMs / 60000)} דקות.</Notice>
        </div>
      )}
      <div className="stack" style={{ gap: 14 }}>
        {qf ? (
          <>
            {questionsEl}
            <PassageView passage={passage} lookup={false} />
          </>
        ) : (
          <>
            <PassageView passage={passage} lookup={false} />
            {questionsEl}
          </>
        )}
      </div>
      <div className="sticky-actions">
        {!submitted ? (
          <button className="btn primary block lg" onClick={() => (unanswered > 0 ? setConfirm(true) : doSubmit())}>
            הגשה
          </button>
        ) : (
          <button className="btn primary block lg" onClick={finish} disabled={!allGraded}>
            שמירת התוצאה
          </button>
        )}
      </div>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="הגשת המבחן">
        <div className="stack">
          <p>
            נותרו <span className="num">{unanswered}</span> שאלות ללא תשובה. להגיש בכל זאת?
          </p>
          <div className="row">
            <button className="btn primary" onClick={doSubmit}>
              הגשה
            </button>
            <button className="btn ghost" onClick={() => setConfirm(false)}>
              המשך לענות
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
