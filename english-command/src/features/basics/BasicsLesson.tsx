import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { BASICS_BY_ID, BASICS_LESSONS, type BasicsLesson as Lesson } from '../../content/basics';
import { BASICS_PASS, buildBasicsQuiz, completeBasicsLesson, type BasicsQuestion } from '../../engine/basics';
import { canSpeak, speak } from '../../lib/speech';
import { McqView } from '../../ui/McqView';
import { SpeakButton } from '../../ui/SpeakButton';
import { Notice } from '../../ui/primitives';
import { MixedText } from '../../ui/MixedText';
import { Icon } from '../../ui/Icon';

type Phase = 'learn' | 'quiz' | 'result';

export function BasicsLessonPage({ id }: { id: string }) {
  const lesson = BASICS_BY_ID[id];
  const [phase, setPhase] = useState<Phase>('learn');
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<{ correct: number; total: number; xp: number; passed: boolean; wordsAdded: number } | null>(null);
  if (!lesson) {
    return (
      <div className="card empty">
        <p>השיעור לא נמצא.</p>
        <button className="btn" onClick={() => navigate('/basics')}>
          חזרה למסלול
        </button>
      </div>
    );
  }
  const idx = BASICS_LESSONS.findIndex((l) => l.id === id);
  return (
    <div className="stack" style={{ gap: 14, maxWidth: 760, margin: '0 auto' }}>
      <div className="row" style={{ gap: 10 }}>
        <button className="icon-btn" onClick={() => navigate('/basics')} aria-label="חזרה למסלול">
          <Icon name="arrowNext" />
        </button>
        <div className="grow">
          <div className="tiny faint">
            מסלול מאפס · שיעור <span className="num">{idx + 1}</span> מתוך <span className="num">{BASICS_LESSONS.length}</span>
          </div>
          <h1 style={{ fontSize: '1.3rem', margin: 0 }}>{lesson.title}</h1>
        </div>
      </div>
      <div className="segmented" aria-label="שלבי השיעור">
        <button aria-pressed={phase === 'learn'} onClick={() => setPhase('learn')}>
          1. לומדים
        </button>
        <button aria-pressed={phase === 'quiz'} onClick={() => { setRound((r) => r + 1); setPhase('quiz'); }}>
          2. מתרגלים
        </button>
        <button aria-pressed={phase === 'result'} disabled={!result}>
          3. תוצאה
        </button>
      </div>
      {phase === 'learn' && <Learn lesson={lesson} onDone={() => { setRound((r) => r + 1); setPhase('quiz'); }} />}
      {phase === 'quiz' && (
        <Quiz
          key={round}
          lesson={lesson}
          seed={String(round)}
          onFinish={(r) => {
            setResult(r);
            setPhase('result');
          }}
        />
      )}
      {phase === 'result' && result && (
        <Result
          lesson={lesson}
          {...result}
          onRetry={() => {
            setRound((r) => r + 1);
            setPhase('quiz');
          }}
          onReview={() => setPhase('learn')}
        />
      )}
    </div>
  );
}

function Learn({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  const go = (
    <button className="btn primary lg block" onClick={onDone}>
      <Icon name="target" /> הבנתי, לתרגול
    </button>
  );
  if (lesson.kind === 'letters') {
    return (
      <Cards
        items={lesson.letters.map((l) => ({
          key: l.upper,
          big: `${l.upper} ${l.lower}`,
          speakText: l.upper,
          says: `שם האות: ${l.name}`,
          he: `הצליל: ${l.sound}`,
          extra: (
            <div className="row" style={{ justifyContent: 'center', gap: 8 }}>
              <span className="en" style={{ fontSize: '1.3rem', fontWeight: 600 }}>
                <b style={{ color: 'var(--gold-bright)' }}>{l.word.slice(0, 1)}</b>
                {l.word.slice(1)}
              </span>
              <SpeakButton text={l.word} />
              <span className="muted">
                ({l.wordSays}) = {l.wordHe}
              </span>
            </div>
          ),
        }))}
        done={go}
      />
    );
  }
  if (lesson.kind === 'words') {
    return (
      <Cards
        items={lesson.unit.words.map(([en, says, he]) => ({ key: en, big: en, speakText: en, says, he }))}
        done={go}
        listAll={
          <div className="word-grid">
            {lesson.unit.words.map(([en, says, he]) => (
              <div key={en} className="word-tile">
                <SpeakButton text={en} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="en">{en}</div>
                  <div className="tiny muted">
                    {says} · {he}
                  </div>
                </div>
              </div>
            ))}
          </div>
        }
      />
    );
  }
  if (lesson.kind === 'phonics') {
    return (
      <div className="stack">
        <div className="card">
          <p style={{ margin: 0 }}>
            <MixedText text={lesson.set.intro} />
          </p>
        </div>
        {lesson.set.patterns.map((p) => (
          <div key={p.pattern} className="card stack" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 12 }}>
              <span className="en" style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--gold-bright)' }}>
                {p.pattern}
              </span>
              <div>
                <div style={{ fontWeight: 600 }}>נשמע: {p.sound}</div>
                <div className="small muted">
                  <MixedText text={p.tip} />
                </div>
              </div>
            </div>
            <div className="word-grid">
              {p.examples.map(([w, says, he]) => (
                <div key={w} className="word-tile">
                  <SpeakButton text={w} />
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="en">{w}</div>
                    <div className="tiny muted">
                      {says} · {he}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {go}
      </div>
    );
  }
  if (lesson.kind === 'grammar') {
    const g = lesson.lesson;
    return (
      <div className="stack">
        <div className="card stack" style={{ gap: 8 }}>
          <div className="tiny faint en">{g.titleEn}</div>
          {g.explain.map((t) => (
            <p key={t} style={{ margin: 0, lineHeight: 1.7 }}>
              <MixedText text={t} />
            </p>
          ))}
        </div>
        {g.table && (
          <div className="card">
            <div className="card-title">טבלה</div>
            <div className="scroll">
              <table className="g-table">
                <tbody>
                  {g.table.map(([en, he]) => (
                    <tr key={en}>
                      <td>{en}</td>
                      <td>
                        <MixedText text={he} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="card">
          <div className="card-title">דוגמאות</div>
          {g.examples.map(([en, he]) => (
            <div key={en} className="sent">
              <SpeakButton text={en} />
              <div className="grow">
                <div className="sent-en">{en}</div>
                <div className="sent-he">
                  <MixedText text={he} />
                </div>
              </div>
            </div>
          ))}
        </div>
        {go}
      </div>
    );
  }
  return <ReaderLearn lesson={lesson} done={go} />;
}

function ReaderLearn({ lesson, done }: { lesson: Extract<Lesson, { kind: 'reader' }>; done: React.ReactNode }) {
  const [showHe, setShowHe] = useState(true);
  const r = lesson.reader;
  return (
    <div className="stack">
      <div className="card">
        <div className="row between" style={{ marginBottom: 6 }}>
          <div>
            <div className="en" style={{ fontSize: '1.3rem', fontWeight: 700 }}>
              {r.title}
            </div>
            <div className="small muted">{r.titleHe}</div>
          </div>
          <SpeakButton text={r.sentences.map((s) => s[0]).join(' ')} size="lg" label="השמעת כל הקטע" />
        </div>
        <label className="toggle" style={{ minHeight: 40 }}>
          <span className="small">הצגת תרגום לעברית</span>
          <input type="checkbox" checked={showHe} onChange={(e) => setShowHe(e.target.checked)} />
        </label>
        {r.sentences.map(([en, he]) => (
          <div key={en} className="sent">
            <SpeakButton text={en} />
            <div className="grow">
              <div className="sent-en">{en}</div>
              {showHe && <div className="sent-he">{he}</div>}
            </div>
          </div>
        ))}
      </div>
      <Notice icon="bulb">טיפ: קראו קודם בלי תרגום, ורק אחר כך הדליקו אותו כדי לבדוק את עצמכם.</Notice>
      {done}
    </div>
  );
}

interface CardItem {
  key: string;
  big: string;
  speakText: string;
  says: string;
  he: string;
  extra?: React.ReactNode;
}

/** One-at-a-time flashcards with previous/next, plus an optional "show all" list. */
function Cards({ items, done, listAll }: { items: CardItem[]; done: React.ReactNode; listAll?: React.ReactNode }) {
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const it = items[i];
  useEffect(() => {
    if (!all) speak(it.speakText);
  }, [it.speakText, all]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (all) return;
      if (e.key === 'ArrowLeft') setI((x) => Math.min(items.length - 1, x + 1));
      if (e.key === 'ArrowRight') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [all, items.length]);
  return (
    <div className="stack">
      {listAll && (
        <div className="segmented" style={{ alignSelf: 'flex-start' }}>
          <button aria-pressed={!all} onClick={() => setAll(false)}>
            כרטיס אחר כרטיס
          </button>
          <button aria-pressed={all} onClick={() => setAll(true)}>
            כל המילים
          </button>
        </div>
      )}
      {all && listAll ? (
        <div className="card">{listAll}</div>
      ) : (
        <div className="card learn-card" aria-live="polite">
          <div className="tiny faint">
            <span className="num">{i + 1}</span> / <span className="num">{items.length}</span>
          </div>
          <div className="learn-big" lang="en">
            {it.big}
          </div>
          <SpeakButton text={it.speakText} size="lg" />
          <div className="learn-says">{it.says}</div>
          <div className="learn-he">
            <MixedText text={it.he} />
          </div>
          {it.extra}
          <div className="row" style={{ gap: 10, marginTop: 8 }}>
            <button className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>
              <Icon name="arrowNext" /> הקודם
            </button>
            <button className="btn" disabled={i === items.length - 1} onClick={() => setI(i + 1)}>
              הבא <Icon name="arrow" />
            </button>
          </div>
        </div>
      )}
      {(all || i === items.length - 1) && done}
      {!all && i < items.length - 1 && (
        <button className="btn ghost sm" style={{ alignSelf: 'center' }} onClick={() => setI(items.length - 1)}>
          דילוג לסוף
        </button>
      )}
    </div>
  );
}

function Quiz({ lesson, seed, onFinish }: { lesson: Lesson; seed: string; onFinish: (r: { correct: number; total: number; xp: number; passed: boolean; wordsAdded: number }) => void }) {
  const { apply, sound } = useApp();
  const qs = useMemo<BasicsQuestion[]>(() => buildBasicsQuiz(lesson, seed, canSpeak()), [lesson, seed]);
  const [i, setI] = useState(0);
  const [correct, setCorrect] = useState(0);
  const q = qs[i];
  useEffect(() => {
    if (q?.audio) speak(q.audio);
  }, [q]);
  if (!q) return null;
  const finish = (finalCorrect: number) => {
    const out = apply((d, now) => completeBasicsLesson(d, { lessonId: lesson.id, correct: finalCorrect, total: qs.length }, now));
    const o = out as typeof out & { passed: boolean; wordsAdded: number };
    sound(o.passed ? 'complete' : 'wrong');
    onFinish({ correct: finalCorrect, total: qs.length, xp: out.xp, passed: o.passed, wordsAdded: o.wordsAdded });
  };
  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div className="steps" aria-hidden>
        {qs.map((x, j) => (
          <span key={x.key} className={j < i ? 'done' : j === i ? 'now' : ''} />
        ))}
      </div>
      <div className="row between">
        <span className="tiny faint">
          שאלה <span className="num">{i + 1}</span> מתוך <span className="num">{qs.length}</span>
        </span>
        {q.audio && <SpeakButton text={q.audio} size="lg" label="השמעה חוזרת" />}
      </div>
      <McqView
        key={q.key + i}
        q={q}
        onAnswer={(r) => {
          sound(r.correct ? 'correct' : 'wrong');
          if (r.correct) setCorrect((c) => c + 1);
        }}
        continueLabel={i + 1 < qs.length ? 'המשך' : 'סיום'}
        onContinue={() => {
          if (i + 1 < qs.length) setI(i + 1);
          else finish(correct);
        }}
      />
    </div>
  );
}

function Result({ lesson, correct, total, xp, passed, wordsAdded, onRetry, onReview }: { lesson: Lesson; correct: number; total: number; xp: number; passed: boolean; wordsAdded: number; onRetry: () => void; onReview: () => void }) {
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const idx = BASICS_LESSONS.findIndex((l) => l.id === lesson.id);
  const next = BASICS_LESSONS[idx + 1];
  return (
    <div className="card gold stack" style={{ alignItems: 'center', textAlign: 'center', gap: 12 }}>
      <div className="hero-number">{pct}%</div>
      <div className="small">
        <span className="num">
          {correct}/{total}
        </span>{' '}
        תשובות נכונות
      </div>
      {passed ? (
        <div className="success-text" style={{ fontWeight: 600 }}>
          <Icon name="check" /> עברת את השיעור!
        </div>
      ) : (
        <div className="muted">כדי לעבור צריך {Math.round(BASICS_PASS * 100)}%. כדאי לחזור על החומר ולנסות שוב, זה חלק מהלמידה.</div>
      )}
      {xp > 0 && <span className="badge gold">+{xp} XP</span>}
      {wordsAdded > 0 && <div className="small muted">{wordsAdded} מילים נוספו לבנק המילים לחזרה.</div>}
      <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
        {passed && next && (
          <button className="btn primary lg" onClick={() => navigate(`/basics/${next.id}`)}>
            לשיעור הבא <Icon name="arrow" />
          </button>
        )}
        <button className={`btn ${passed ? '' : 'primary'}`} onClick={onRetry}>
          <Icon name="refresh" /> תרגול נוסף
        </button>
        <button className="btn ghost" onClick={onReview}>
          חזרה על החומר
        </button>
        <button className="btn ghost" onClick={() => navigate('/basics')}>
          למסלול
        </button>
      </div>
    </div>
  );
}
