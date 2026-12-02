import { useMemo, useState } from 'react';
import type { AppData, SprintState, SprintTask } from '../../types';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { TERM_BY_ID } from '../../content/mechanisms';
import { PASSAGE_BY_ID } from '../../content/passages';
import { COBE_PROMPT_BY_ID } from '../../content/cobe';
import { buildMechanismItem } from '../../engine/mechanismQuestions';
import { buildVocabReviewItem } from '../../engine/vocabQuestions';
import { advanceSprint, generateSprint, pauseSprint, resumeSprint, sprintElapsed, sprintShape } from '../../engine/sprint';
import { completeSprint, recordAnswer, recordMechanismAnswer, recordVocabReview, type Outcome } from '../../engine/actions';
import { getDaily, XP_RULES } from '../../engine/xp';
import { createRng, hashString } from '../../lib/random';
import { dayKey, formatDuration } from '../../lib/dates';
import { McqView } from '../../ui/McqView';
import { Modal, Notice, PageHead, TimerBadge } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { useNow } from '../../ui/hooks';
import { PassageView } from '../unseen/PassageView';
import { ReadingQuestion } from '../unseen/ReadingQuestion';
import { CobeDrill } from '../cobe/CobeDrill';

const TASK_LABEL: Record<SprintTask['type'], string> = {
  mechanism: 'מנגנונים',
  'vocab-review': 'חזרת מילים',
  reading: 'קריאה',
  cobe: 'דיבור COBE',
};

/** Wraps an outcome so the sprint records the task result in the same atomic update. */
function withAdvance(out: Outcome, taskIndex: number, result: { correct: boolean; score: number }): Outcome {
  const s = out.data.activeSprint;
  if (!s) return out;
  return { ...out, data: { ...out.data, activeSprint: advanceSprint(s, taskIndex, result, out.xp) } };
}

export function SprintPage() {
  const { data, apply, sound } = useApp();
  const sprint = data.activeSprint;
  const [summary, setSummary] = useState<null | { correct: number; total: number; ms: number; xp: number; bonus: number }>(null);

  if (summary) return <SprintSummary {...summary} onAgain={() => setSummary(null)} />;
  if (!sprint) return <SprintIntro />;

  const finish = () => {
    const out = apply((d, now) => completeSprint(d, now));
    const sess = out.data.sessions[out.data.sessions.length - 1];
    sound('complete');
    if (sess?.kind === 'sprint') setSummary({ correct: sess.correct, total: sess.total, ms: sess.durationMs, xp: sess.xp, bonus: out.xp });
  };

  return <ActiveSprint key={sprint.id} sprint={sprint} apply={apply} onFinish={finish} />;
}

function SprintIntro() {
  const { data, apply } = useApp();
  const today = dayKey(new Date());
  const doneToday = getDaily(data, today).sprints;
  const shape = sprintShape(data.profile.dailyTargetMinutes);
  return (
    <div>
      <PageHead kicker="DAILY SPRINT" title="ספרינט יומי" desc={`אימון ממוקד של כ-${data.profile.dailyTargetMinutes} דקות, שנבנה אוטומטית לפי החולשות שלכם ולוח החזרות.`} />
      <div className="grid-2">
        <div className="card stack">
          <div className="card-title">מבנה הספרינט</div>
          <div className="list">
            <div className="list-item">
              <span className="ach-icon"><Icon name="target" /></span>
              <div className="grow">
                <div>{shape.mechanismCount} שאלות מנגנונים ואוצר מילים</div>
                <div className="tiny faint">מילים שהגיע מועד החזרה שלהן קודם, ואז פריטים חלשים</div>
              </div>
            </div>
            <div className="list-item">
              <span className="ach-icon"><Icon name="book" /></span>
              <div className="grow">
                <div>משימת קריאה — {shape.readingQuestions} שאלות</div>
                <div className="tiny faint">קטע שלא קראתם לאחרונה, ברמת קושי מותאמת</div>
              </div>
            </div>
            <div className="list-item">
              <span className="ach-icon"><Icon name="mic" /></span>
              <div className="grow">
                <div>משימת דיבור COBE קצרה</div>
                <div className="tiny faint">30 שניות הכנה, עד 90 שניות דיבור והערכה עצמית</div>
              </div>
            </div>
          </div>
        </div>
        <div className="card stack">
          <div className="card-title">היום</div>
          <p className="small muted">
            ספרינטים שהושלמו היום: <span className="num">{doneToday}</span>. בונוס השלמה ({XP_RULES.sprintComplete} XP) ניתן עד {XP_RULES.sprintBonusPerDay} פעמים ביום.
          </p>
          <p className="small muted">ההתקדמות נשמרת אחרי כל תשובה. אפשר לעצור, לסגור את האפליקציה ולחזור מאותה נקודה.</p>
          <button className="btn primary lg" onClick={() => apply((d, now) => ({ ...d, activeSprint: generateSprint(d, now) }))}>
            <Icon name="bolt" /> התחלת ספרינט
          </button>
        </div>
      </div>
    </div>
  );
}

function ActiveSprint({ sprint, apply, onFinish }: { sprint: SprintState; apply: (fn: (d: AppData, now: Date) => AppData | Outcome) => Outcome; onFinish: () => void }) {
  const { data, sound } = useApp();
  const [view, setView] = useState(sprint.index);
  const [quit, setQuit] = useState(false);
  const now = useNow(!sprint.paused, 1000);
  const elapsed = sprintElapsed(sprint, now);
  const targetMs = sprint.targetMinutes * 60_000;

  const task = sprint.tasks[view];
  const answered = sprint.index > view;

  /** Moves to the next unanswered task. `target` is passed when the sprint was just advanced in this handler. */
  const next = (target?: number) => {
    const idx = target ?? sprint.index;
    if (idx >= sprint.tasks.length) onFinish();
    else setView(idx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const header = (
    <div className="stack" style={{ gap: 10, marginBottom: 14 }}>
      <div className="row between">
        <div className="row" style={{ gap: 8 }}>
          <span className="badge gold">{task ? TASK_LABEL[task.type] : 'סיום'}</span>
          <span className="small muted">
            משימה <span className="num">{Math.min(view + 1, sprint.tasks.length)}/{sprint.tasks.length}</span>
          </span>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <TimerBadge ms={elapsed} label="זמן אימון" />
          <span className="tiny faint">/ {formatDuration(targetMs)}</span>
          <button className="icon-btn" onClick={() => apply((d, n) => (d.activeSprint ? { ...d, activeSprint: sprint.paused ? resumeSprint(d.activeSprint, n) : pauseSprint(d.activeSprint, n) } : d))} aria-label={sprint.paused ? 'המשך' : 'השהיה'}>
            <Icon name={sprint.paused ? 'play' : 'pause'} />
          </button>
          <button className="icon-btn" onClick={() => setQuit(true)} aria-label="יציאה מהספרינט">
            <Icon name="x" />
          </button>
        </div>
      </div>
      <div className="steps" aria-hidden>
        {sprint.tasks.map((_, i) => (
          <span key={i} className={i < sprint.results.length ? (sprint.results[i].correct ? 'done' : 'bad') : i === view ? 'now' : ''} />
        ))}
      </div>
      {task && (
        <p className="tiny faint">
          <Icon name="info" size={12} /> למה המשימה הזו: {task.reason}
        </p>
      )}
    </div>
  );

  let body: React.ReactNode;
  if (sprint.paused) {
    body = (
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center', padding: 40 }}>
        <Icon name="pause" size={36} className="gold-text" />
        <h2>הספרינט מושהה</h2>
        <p className="muted small">הטיימר עצר. התוכן מוסתר עד להמשך.</p>
        <button className="btn primary lg" onClick={() => apply((d, n) => (d.activeSprint ? { ...d, activeSprint: resumeSprint(d.activeSprint, n) } : d))}>
          <Icon name="play" /> המשך
        </button>
      </div>
    );
  } else if (!task) {
    body = (
      <div className="card stack" style={{ alignItems: 'center' }}>
        <p>כל המשימות הושלמו.</p>
        <button className="btn primary lg" onClick={onFinish}>
          סיכום הספרינט
        </button>
      </div>
    );
  } else if (task.type === 'mechanism' || task.type === 'vocab-review') {
    body = <McqTask key={view} sprint={sprint} index={view} task={task} answered={answered} onContinue={next} apply={apply} sound={sound} data={data} />;
  } else if (task.type === 'reading') {
    body = <ReadingTask key={view} sprint={sprint} index={view} task={task} apply={apply} onDone={(advanced) => next(advanced ? view + 1 : undefined)} />;
  } else {
    const prompt = COBE_PROMPT_BY_ID[task.promptId];
    body = answered ? (
      <div className="card stack">
        <p>משימת הדיבור הושלמה.</p>
        <button className="btn primary" onClick={() => next()}>
          המשך
        </button>
      </div>
    ) : (
      <CobeDrill
        key={view}
        compact
        prompt={prompt}
        onFinished={(r) => {
          apply((d) => (d.activeSprint ? { ...d, activeSprint: advanceSprint(d.activeSprint, view, { correct: r.score >= 67, score: r.score / 100 }, r.xp) } : d));
          next(view + 1);
        }}
      />
    );
  }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      {header}
      {body}
      <Modal open={quit} onClose={() => setQuit(false)} title="יציאה מהספרינט">
        <div className="stack">
          <p className="small">התשובות שכבר נתתם נשמרו בסטטיסטיקה. אפשר לצאת עכשיו ולהמשיך מאוחר יותר, או לבטל את הספרינט לגמרי.</p>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                apply((d, n) => (d.activeSprint ? { ...d, activeSprint: pauseSprint(d.activeSprint, n) } : d));
                navigate('/');
              }}
            >
              השהיה ויציאה
            </button>
            <button
              className="btn danger"
              onClick={() => {
                apply((d) => ({ ...d, activeSprint: null }));
                setQuit(false);
              }}
            >
              ביטול הספרינט
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function McqTask({ sprint, index, task, answered, onContinue, apply, sound, data }: { sprint: SprintState; index: number; task: Extract<SprintTask, { type: 'mechanism' | 'vocab-review' }>; answered: boolean; onContinue: (target?: number) => void; apply: (fn: (d: AppData, now: Date) => AppData | Outcome) => Outcome; sound: (k: 'correct' | 'wrong') => void; data: AppData }) {
  const item = useMemo(() => {
    const rng = createRng(hashString(`${sprint.id}:${index}`));
    if (task.type === 'mechanism') return buildMechanismItem(TERM_BY_ID[task.termId], task.format, rng, []);
    const v = data.vocab[task.vocabId];
    return v ? buildVocabReviewItem(v, Object.values(data.vocab), rng) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sprint.id, index]);
  const [added, setAdded] = useState(false);
  const [answeredAtMount] = useState(answered);

  if (!item) {
    return (
      <div className="card stack">
        <p>המילה הזו נמחקה מהבנק.</p>
        <button
          className="btn"
          onClick={() => {
            apply((d) => (d.activeSprint ? { ...d, activeSprint: advanceSprint(d.activeSprint, index, { correct: true, score: 1 }, 0) } : d));
            onContinue(index + 1);
          }}
        >
          דילוג
        </button>
      </div>
    );
  }
  if (answeredAtMount) {
    // Reloaded after answering: offer to continue.
    return (
      <div className="card stack">
        <p className="small muted">המשימה הזו כבר נענתה.</p>
        <button className="btn primary" onClick={() => onContinue()}>
          המשך
        </button>
      </div>
    );
  }
  return (
    <div className="card">
      <McqView
        q={{ key: `${sprint.id}-${index}`, instruction: item.instruction, stem: item.stem, stemDir: item.stemDir, options: item.options, optionsDir: item.optionsDir, answer: item.answer, explanation: item.explanation }}
        onAnswer={(r) => {
          sound(r.correct ? 'correct' : 'wrong');
          if (task.type === 'mechanism' && item.term && !r.correct) setAdded(true);
          apply((d, now) => {
            let out: Outcome;
            if (task.type === 'mechanism' && item.term) {
              const res = recordMechanismAnswer(d, { domain: item.domain, itemId: item.itemId, correct: r.correct, responseMs: r.responseMs, hintUsed: r.hintUsed, difficulty: item.difficulty, sessionId: sprint.id, skill: item.skill, term: item.term }, now);
              out = res;
            } else if (task.type === 'vocab-review') {
              out = recordVocabReview(d, { vocabId: task.vocabId, correct: r.correct, responseMs: r.responseMs, sessionId: sprint.id, context: 'ספרינט יומי' }, now);
            } else {
              out = recordAnswer(d, { domain: item.domain, itemId: item.itemId, correct: r.correct, responseMs: r.responseMs, hintUsed: r.hintUsed, difficulty: item.difficulty, sessionId: sprint.id, skill: item.skill }, now);
            }
            return withAdvance(out, index, { correct: r.correct, score: r.correct ? 1 : 0 });
          });
        }}
        extraFeedback={added ? 'הביטוי נוסף/עודכן בבנק החזרה.' : undefined}
        onContinue={() => onContinue(index + 1)}
      />
    </div>
  );
}

function ReadingTask({ sprint, index, task, apply, onDone }: { sprint: SprintState; index: number; task: Extract<SprintTask, { type: 'reading' }>; apply: (fn: (d: AppData, now: Date) => AppData | Outcome) => Outcome; onDone: (advanced: boolean) => void }) {
  const passage = PASSAGE_BY_ID[task.passageId];
  const questions = task.questionIds.map((id) => passage.questions.find((q) => q.id === id)).filter((q): q is NonNullable<typeof q> => !!q);
  const [qi, setQi] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const answered = sprint.index > index;

  if (answered) {
    return (
      <div className="card stack">
        <p className="small muted">משימת הקריאה הושלמה.</p>
        <button className="btn primary" onClick={() => onDone(false)}>
          המשך
        </button>
      </div>
    );
  }

  const q = questions[qi];
  return (
    <div className="stack" style={{ gap: 14 }}>
      <PassageView passage={passage} lookup highlight={highlight} />
      {q && (
        <ReadingQuestion
          key={q.id}
          q={q}
          number={qi + 1}
          total={questions.length}
          highlightKeywords
          allowHint
          onHint={(p) => {
            setHighlight(p);
            document.getElementById(`para-${p}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
          onAnswer={(r) => {
            setScores((s) => [...s, r.score]);
            apply((d, now) => recordAnswer(d, { domain: 'reading', itemId: q.id, correct: r.correct, score: r.score, responseMs: r.responseMs, hintUsed: r.hintUsed, difficulty: passage.difficulty, sessionId: sprint.id, skill: q.skill }, now));
          }}
          onContinue={() => {
            setHighlight(null);
            if (qi + 1 < questions.length) {
              setQi(qi + 1);
              return;
            }
            const avg = scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length);
            apply((d) => (d.activeSprint ? { ...d, activeSprint: advanceSprint(d.activeSprint, index, { correct: avg >= 0.5, score: avg }, 0) } : d));
            onDone(true);
          }}
          continueLabel={qi + 1 < questions.length ? 'השאלה הבאה' : 'סיום משימת הקריאה'}
        />
      )}
      <Notice icon="shield">קטע תרגול מקורי — אינו חומר בחינה רשמי.</Notice>
    </div>
  );
}

function SprintSummary({ correct, total, ms, xp, bonus, onAgain }: { correct: number; total: number; ms: number; xp: number; bonus: number; onAgain: () => void }) {
  return (
    <div className="stack fade-in" style={{ maxWidth: 620, margin: '0 auto' }}>
      <div className="card gold stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <span className="page-kicker">SPRINT COMPLETE</span>
        <div className="hero-number">
          {correct}/{total}
        </div>
        <p className="muted">משימות שהושלמו בהצלחה</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <span className="badge">זמן: {formatDuration(ms)}</span>
          <span className="badge gold">+{xp} XP</span>
          {bonus === 0 && <span className="badge">בונוס ההשלמה היומי כבר נוצל</span>}
        </div>
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => navigate('/')}>
          לדשבורד
        </button>
        <button className="btn" onClick={() => navigate('/stats')}>
          סטטיסטיקה
        </button>
        <button className="btn ghost" onClick={onAgain}>
          ספרינט נוסף
        </button>
      </div>
    </div>
  );
}
