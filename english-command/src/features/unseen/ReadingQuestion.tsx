import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PassageQuestion } from '../../types';
import { McqView } from '../../ui/McqView';
import { Highlight } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { useQuestionTimer } from '../../ui/hooks';
import { SKILL_LABELS } from '../../content/questionTypes';
import { keywordCheck } from './shared';

export interface ReadingResult {
  correct: boolean;
  score: number;
  responseMs: number;
  hintUsed: boolean;
}

interface Props {
  q: PassageQuestion;
  number: number;
  total: number;
  highlightKeywords: boolean;
  /** Hint identifies the paragraph without revealing the answer. */
  allowHint: boolean;
  onHint?: (paragraphIndex: number) => void;
  onAnswer: (r: ReadingResult) => void;
  onContinue: () => void;
  continueLabel?: string;
}


function ShortAnswer({ q, hintText, onHint, onAnswer, onContinue, continueLabel }: { q: Extract<PassageQuestion, { kind: 'short' }>; hintText?: ReactNode; onHint?: () => void; onAnswer: (r: ReadingResult) => void; onContinue: () => void; continueLabel: string }) {
  const [text, setText] = useState('');
  const [checked, setChecked] = useState(false);
  const [graded, setGraded] = useState<number | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const elapsed = useQuestionTimer(q.id);
  const kc = keywordCheck(text, q.answerKeywords);

  const grade = (score: number) => {
    setGraded(score);
    onAnswer({ correct: score >= 1, score, responseMs: elapsed(), hintUsed });
  };

  return (
    <div className="stack fade-in">
      <textarea className="textarea en-block" dir="ltr" lang="en" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your answer in English…" disabled={checked} aria-label="תשובה פתוחה באנגלית" />
      {hintText && !checked && (
        <HintButton
          text={hintText}
          onReveal={() => {
            setHintUsed(true);
            onHint?.();
          }}
        />
      )}
      {!checked ? (
        <button className="btn primary" onClick={() => setChecked(true)} disabled={text.trim().length < 3}>
          בדיקה מול תשובה לדוגמה
        </button>
      ) : (
        <div className="feedback">
          <div className="feedback-title">תשובה לדוגמה</div>
          <p className="en-block" dir="ltr" lang="en">
            {q.modelAnswer}
          </p>
          <hr className="divider" />
          <p className="small">
            בדיקת מילות מפתח (בדיקה טכנית בלבד, לא הערכת תוכן): נמצאו <span className="num">{kc.found.length}/{q.answerKeywords.length}</span>
            {kc.missing.length > 0 && (
              <>
                {' '}· חסרות: <span className="en">{kc.missing.join(', ')}</span>
              </>
            )}
          </p>
          <p className="small muted" style={{ marginTop: 6 }}>{q.explanation}</p>
          {graded === null ? (
            <div className="stack" style={{ marginTop: 10, gap: 8 }}>
              <span className="small">השוו את התשובה שלכם לתשובה לדוגמה ודרגו בכנות:</span>
              <div className="row">
                <button className="btn sm" onClick={() => grade(1)}>
                  <Icon name="check" /> נכונה ומלאה
                </button>
                <button className="btn sm" onClick={() => grade(0.5)}>
                  חלקית
                </button>
                <button className="btn sm" onClick={() => grade(0)}>
                  <Icon name="x" /> לא נכונה
                </button>
              </div>
            </div>
          ) : (
            <p className="small gold-text" style={{ marginTop: 8 }}>
              הדירוג נשמר: {graded === 1 ? 'נכונה' : graded === 0.5 ? 'חלקית' : 'לא נכונה'}
            </p>
          )}
        </div>
      )}
      {graded !== null && (
        <div className="sticky-actions">
          <button className="btn primary block lg" onClick={onContinue} autoFocus>
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function ReadingQuestion({ q, number, total, highlightKeywords, allowHint, onHint, onAnswer, onContinue, continueLabel = 'המשך' }: Props) {
  const prompt = highlightKeywords ? <Highlight text={q.prompt} keywords={q.keywords} /> : q.prompt;
  const hintText = (
    <span>
      חפשו את התשובה בפסקה <span className="num">{q.paragraphIndex + 1}</span>.
      {highlightKeywords && q.keywords.length > 0 && <> מילות המפתח המודגשות בשאלה יעזרו לאתר את המשפט.</>}
    </span>
  );
  const header = (
    <div className="row between" style={{ marginBottom: 8 }}>
      <span className="small muted">
        שאלה <span className="num">{number}/{total}</span>
      </span>
      <span className="badge">{SKILL_LABELS[q.skill].he}</span>
    </div>
  );

  if (q.kind === 'short') {
    return (
      <div className="card">
        {header}
        <div className="q-stem en-block" dir="ltr" lang="en">
          {prompt}
        </div>
        <ShortAnswer
          q={q}
          onAnswer={onAnswer}
          onContinue={onContinue}
          continueLabel={continueLabel}
          hintText={allowHint ? hintText : undefined}
          onHint={() => onHint?.(q.paragraphIndex)}
        />
      </div>
    );
  }

  return (
    <div className="card">
      {header}
      <McqView
        q={{ key: q.id, stem: prompt, stemDir: 'ltr', options: q.options, optionsDir: 'ltr', answer: q.answer, explanation: q.explanation }}
        hint={allowHint ? <HintOnReveal text={hintText} onReveal={() => onHint?.(q.paragraphIndex)} /> : undefined}
        onAnswer={(r) => onAnswer({ correct: r.correct, score: r.correct ? 1 : 0, responseMs: r.responseMs, hintUsed: r.hintUsed })}
        onContinue={onContinue}
        continueLabel={continueLabel}
      />
    </div>
  );
}

/** Rendered by McqView once the hint is revealed; notifies the parent to highlight the paragraph. */
function HintOnReveal({ text, onReveal }: { text: ReactNode; onReveal: () => void }) {
  const cb = useRef(onReveal);
  useEffect(() => {
    cb.current();
  }, []);
  return <>{text}</>;
}

function HintButton({ text, onReveal }: { text: ReactNode; onReveal: () => void }) {
  const [shown, setShown] = useState(false);
  return shown ? (
    <div className="notice">
      <Icon name="bulb" />
      <div>{text}</div>
    </div>
  ) : (
    <button
      className="btn ghost sm"
      onClick={() => {
        setShown(true);
        onReveal();
      }}
    >
      <Icon name="bulb" /> רמז
    </button>
  );
}
