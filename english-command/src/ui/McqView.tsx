import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from './Icon';
import { useQuestionTimer } from './hooks';
import { MixedText } from './MixedText';

export interface McqData {
  key: string;
  instruction?: ReactNode;
  stem: ReactNode;
  stemDir: 'ltr' | 'rtl';
  options: string[];
  optionsDir: 'ltr' | 'rtl';
  answer: number;
  explanation: ReactNode;
}

interface Props {
  q: McqData;
  /** Called once when the learner commits an answer. */
  onAnswer: (r: { index: number; correct: boolean; responseMs: number; hintUsed: boolean }) => void;
  /** Called when the learner presses Continue after feedback. */
  onContinue?: () => void;
  continueLabel?: string;
  hint?: ReactNode;
  /** Shown above the options; e.g. "added to review bank". */
  extraFeedback?: ReactNode;
  disabled?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5'];

export function McqView({ q, onAnswer, onContinue, continueLabel = 'המשך', hint, extraFeedback, disabled }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const elapsed = useQuestionTimer(q.key);

  // Reset state when the question changes (keyed parent is preferred; this is a safety net).
  const [lastKey, setLastKey] = useState(q.key);
  if (lastKey !== q.key) {
    setLastKey(q.key);
    setPicked(null);
    setHintShown(false);
  }

  const choose = (i: number) => {
    if (picked !== null || disabled) return;
    setPicked(i);
    onAnswer({ index: i, correct: i === q.answer, responseMs: elapsed(), hintUsed: hintShown });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = KEYS.indexOf(e.key);
      if (idx >= 0 && idx < q.options.length && picked === null) {
        e.preventDefault();
        choose(idx);
      } else if (e.key === 'Enter' && picked !== null && onContinue && (e.target as HTMLElement)?.tagName !== 'BUTTON') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const answered = picked !== null;
  const correct = picked === q.answer;

  return (
    <div className="fade-in">
      {q.instruction && <p className="q-instruction"><MixedText text={q.instruction} /></p>}
      <div className={`q-stem ${q.stemDir === 'ltr' ? 'en-block' : ''}`} dir={q.stemDir} lang={q.stemDir === 'ltr' ? 'en' : 'he'}>
        {q.stem}
      </div>
      <div className="options" role="group" aria-label="אפשרויות תשובה">
        {q.options.map((o, i) => {
          let cls = 'option';
          if (q.optionsDir === 'ltr') cls += ' en-opt';
          if (answered) {
            if (i === q.answer) cls += ' correct';
            else if (i === picked) cls += ' wrong';
          }
          return (
            <button key={i} className={cls} onClick={() => choose(i)} disabled={answered || disabled} dir={q.optionsDir} lang={q.optionsDir === 'ltr' ? 'en' : 'he'} aria-label={`${i + 1}. ${o}`}>
              <span className="key" aria-hidden>
                {i + 1}
              </span>
              <span>{o}</span>
              {answered && i === q.answer && <Icon name="check" size={18} className="success-text" />}
            </button>
          );
        })}
      </div>
      {hint && !answered && (
        <div style={{ marginTop: 12 }}>
          {hintShown ? (
            <div className="notice">
              <Icon name="bulb" />
              <div>{hint}</div>
            </div>
          ) : (
            <button className="btn ghost sm" onClick={() => setHintShown(true)}>
              <Icon name="bulb" /> רמז
            </button>
          )}
        </div>
      )}
      {answered && (
        <div className={`feedback ${correct ? 'ok' : 'bad'}`} role="status" aria-live="polite">
          <div className={`feedback-title ${correct ? 'success-text' : 'danger-text'}`}>
            <Icon name={correct ? 'check' : 'x'} /> {correct ? 'תשובה נכונה' : 'תשובה שגויה'}
          </div>
          <div className="small"><MixedText text={q.explanation} /></div>
          {extraFeedback && <div className="small gold-text" style={{ marginTop: 6 }}>{extraFeedback}</div>}
        </div>
      )}
      {answered && onContinue && (
        <div className="sticky-actions">
          <button className="btn primary block lg" onClick={onContinue} autoFocus>
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}
