import { useRef, useState } from 'react';
import type { CobePrompt, CobeSelfCheck } from '../../types';
import { useApp } from '../../state/context';
import { completeCobe } from '../../engine/actions';
import { analyzeTranscript, emptySelfCheck, SELF_CHECK_ITEMS, selfCheckFeedback, selfCheckScore } from '../../engine/cobe';
import { COBE_TEMPLATES, PHRASE_GROUPS } from '../../content/cobe';
import { XP_RULES } from '../../engine/xp';
import { useCountdown } from '../../ui/hooks';
import { EnBlock, Notice, TimerBadge, En } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { RECORDER_ERRORS, recorderSupported, transcriptionSupported, useRecorder, useTranscriber } from './useRecorder';
import { uid } from '../../lib/id';

const PREP_MS = 30_000;
const SPEAK_MS = 90_000;

type Stage = 'intro' | 'prep' | 'speak' | 'review' | 'result';

export interface DrillResult {
  score: number;
  xp: number;
}

export function CobeDrill({ prompt, onFinished, compact }: { prompt: CobePrompt; onFinished?: (r: DrillResult) => void; compact?: boolean }) {
  const { data, apply, sound } = useApp();
  const [stage, setStage] = useState<Stage>('intro');
  const [useMic, setUseMic] = useState(recorderSupported());
  const [useTranscript, setUseTranscript] = useState(data.settings.transcription && transcriptionSupported());
  const [check, setCheck] = useState<CobeSelfCheck>(emptySelfCheck());
  const [result, setResult] = useState<{ score: number; xp: number; eligible: boolean } | null>(null);
  const speakStart = useRef(0);
  const [speakingMs, setSpeakingMs] = useState(0);
  const sessionId = useRef(uid('c')).current;
  const recorder = useRecorder();
  const tr = useTranscriber();

  const personal = prompt.kind === 'personal' ? data.cobeAnswers.find((a) => a.topic === prompt.topic) : undefined;
  const template = prompt.kind === 'personal' ? COBE_TEMPLATES.find((t) => t.id === prompt.topic) : undefined;
  const phraseHint = PHRASE_GROUPS.filter((g) => (prompt.kind === 'scenario' ? ['video', 'opinion', 'concluding'] : ['opinion', 'examples', 'concluding']).includes(g.id)).flatMap((g) => g.phrases.slice(0, 2));

  const endSpeaking = () => {
    if (stage !== 'speak') return;
    setSpeakingMs(Math.min(SPEAK_MS, Date.now() - speakStart.current));
    recorder.stop();
    if (useTranscript) tr.stop();
    sound('complete');
    setStage('review');
  };

  const prep = useCountdown(PREP_MS, stage === 'prep', () => beginSpeaking());
  const speak = useCountdown(SPEAK_MS, stage === 'speak', endSpeaking);

  async function beginSpeaking() {
    if (stage === 'speak') return;
    let ok = false;
    if (useMic) ok = await recorder.start();
    if (useTranscript) tr.start();
    speakStart.current = Date.now();
    if (useMic && !ok) setUseMic(false);
    sound('tick');
    setStage('speak');
  }

  const submit = () => {
    const info = useTranscript && tr.text ? analyzeTranscript(tr.text, speakingMs) : null;
    const out = apply((d, now) =>
      completeCobe(d, { sessionId, promptId: prompt.id, difficulty: prompt.difficulty, speakingMs, recorded: !!recorder.audioUrl, selfCheck: check, transcriptWords: info?.words, linkingDetected: info?.linking.length }, now),
    );
    const r = out as typeof out & { score: number; xpEligible: boolean };
    setResult({ score: r.score, xp: out.xp, eligible: r.xpEligible });
    setStage('result');
  };

  const promptBlock = (
    <div className="stack" style={{ gap: 10 }}>
      {prompt.scenario && (
        <div className="notice">
          <Icon name="play" />
          <div>
            <div className="tiny faint" style={{ marginBottom: 4 }}>
              תיאור כתוב של הקטע (מחליף את הסרטון בבחינה האמיתית)
            </div>
            <EnBlock as="p">{prompt.scenario}</EnBlock>
          </div>
        </div>
      )}
      <EnBlock className="q-stem" as="p">
        {prompt.question}
      </EnBlock>
    </div>
  );

  if (stage === 'intro') {
    return (
      <div className="card stack">
        {promptBlock}
        <p className="small muted">{prompt.tipsHe}</p>
        {!compact && (
          <Notice icon="mic">
            <div>
              <b>הקלטה:</b> הדפדפן יבקש הרשאה למיקרופון. ההקלטה נשמרת בזיכרון הדפדפן בלבד לצורך השמעה חוזרת, לא נשלחת לשום מקום ולא נשמרת אחרי סגירת המסך.
            </div>
          </Notice>
        )}
        {!recorderSupported() && <Notice kind="warn">{RECORDER_ERRORS.unsupported}</Notice>}
        <label className="toggle">
          <span>הקלטת התשובה לשמיעה חוזרת</span>
          <input type="checkbox" checked={useMic} disabled={!recorderSupported()} onChange={(e) => setUseMic(e.target.checked)} />
        </label>
        <label className="toggle">
          <span>
            <div>תמלול אוטומטי (ניסיוני)</div>
            <div className="tiny faint">{transcriptionSupported() ? 'מזהה הדיבור של הדפדפן. הדיוק משתנה, ובחלק מהדפדפנים השמע נשלח לשירות מקוון של יצרן הדפדפן.' : 'הדפדפן הזה אינו תומך בזיהוי דיבור.'}</div>
          </span>
          <input type="checkbox" checked={useTranscript} disabled={!transcriptionSupported()} onChange={(e) => setUseTranscript(e.target.checked)} />
        </label>
        <div className="row">
          <button className="btn primary lg" onClick={() => setStage('prep')}>
            התחלת הכנה (30 שניות)
          </button>
          <button className="btn ghost" onClick={() => void beginSpeaking()}>
            דילוג ישר לדיבור
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'prep') {
    return (
      <div className="card stack">
        <div className="row between">
          <span className="badge gold">שלב הכנה</span>
          <TimerBadge ms={prep.remaining} big label="זמן הכנה" />
        </div>
        {promptBlock}
        <div className="grid-2">
          <div>
            <div className="label" style={{ marginBottom: 6 }}>ביטויים מומלצים</div>
            <ul className="en-block small" dir="ltr" style={{ margin: 0, paddingInlineStart: 18 }}>
              {phraseHint.map((p) => (
                <li key={p.en}>{p.en}</li>
              ))}
            </ul>
          </div>
          {template && (
            <div>
              <div className="label" style={{ marginBottom: 6 }}>{personal ? 'התשובה האישית ששמרתם' : 'מבנה מוצע'}</div>
              {personal ? (
                <EnBlock as="p" className="small">
                  {personal.text}
                </EnBlock>
              ) : (
                <ul className="en-block small" dir="ltr" style={{ margin: 0, paddingInlineStart: 18 }}>
                  {template.frames.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <button className="btn primary" onClick={() => void beginSpeaking()}>
          אני מוכן/ה — התחלת דיבור
        </button>
      </div>
    );
  }

  if (stage === 'speak') {
    return (
      <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <div className="row" style={{ justifyContent: 'center' }}>
          {recorder.recording ? (
            <span className="badge danger">
              <span className="rec-dot" /> מקליט
            </span>
          ) : (
            <span className="badge">ללא הקלטה — טיימר בלבד</span>
          )}
        </div>
        <TimerBadge ms={speak.remaining} big warnBelow={15_000} label="זמן דיבור שנותר" />
        <div style={{ width: '100%' }}>{promptBlock}</div>
        {recorder.error && <Notice kind="warn">{RECORDER_ERRORS[recorder.error]}</Notice>}
        {useTranscript && (
          <div className="card en-block" dir="ltr" style={{ width: '100%', minHeight: 60, background: 'var(--bg)' }} aria-live="polite">
            {tr.text} <span className="faint">{tr.interim}</span>
            {tr.error && <div className="rtl small danger-text">{tr.error}</div>}
          </div>
        )}
        <p className="small muted">דברו ברצף עד סוף הזמן. אפשר לסיים מוקדם.</p>
        <button className="btn" onClick={endSpeaking}>
          <Icon name="stop" /> סיום דיבור
        </button>
      </div>
    );
  }

  if (stage === 'review') {
    const info = useTranscript && tr.text ? analyzeTranscript(tr.text, speakingMs) : null;
    return (
      <div className="card stack">
        <div className="row between">
          <span className="badge gold">הערכה עצמית</span>
          <span className="small muted">
            זמן דיבור: <span className="num">{Math.round(speakingMs / 1000)}</span> שניות
          </span>
        </div>
        {recorder.audioUrl ? (
          <div className="stack" style={{ gap: 6 }}>
            <span className="label">האזינו להקלטה לפני הסימון:</span>
            <audio controls src={recorder.audioUrl} style={{ width: '100%' }} />
          </div>
        ) : (
          <p className="small muted">לא בוצעה הקלטה. סמנו לפי מה שזכור לכם.</p>
        )}
        {useTranscript && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="label">תמלול (הדיוק משתנה — ניתן לתקן):</span>
            <textarea className="textarea en-block" dir="ltr" value={tr.text} onChange={(e) => tr.setText(e.target.value)} aria-label="תמלול" />
            {info && (
              <p className="tiny faint">
                ספירה טכנית: <span className="num">{info.words}</span> מילים{info.wordsPerMinute !== null && <> · <span className="num">{info.wordsPerMinute}</span> מילים לדקה</>} · ביטויי קישור שזוהו: {info.linking.length ? <En>{info.linking.join(', ')}</En> : 'אין'}. הספירה אינה מודדת הגייה, דקדוק או שטף.
              </p>
            )}
          </div>
        )}
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 4 }}>
          <legend className="label" style={{ marginBottom: 6 }}>סמנו בכנות את מה שעשיתם:</legend>
          {SELF_CHECK_ITEMS.map((i) => (
            <label key={i.key} className="toggle" style={{ minHeight: 46 }}>
              <span className="small">{i.label}</span>
              <input type="checkbox" checked={check[i.key]} onChange={(e) => setCheck((c) => ({ ...c, [i.key]: e.target.checked }))} />
            </label>
          ))}
        </fieldset>
        <p className="tiny faint">
          הציון הוא אחוז הסעיפים שסימנתם (<span className="num">{selfCheckScore(check)}</span>). זו הערכה עצמית שקופה — האפליקציה אינה מודדת הגייה, שטף, דקדוק או ציון COBE רשמי.
        </p>
        <button className="btn primary lg" onClick={submit}>
          שמירת ההערכה
        </button>
      </div>
    );
  }

  // result
  const feedback = selfCheckFeedback(check);
  return (
    <div className="card stack fade-in">
      <div className="row between">
        <span className="badge gold">סיכום אימון</span>
        <span className="badge gold">+{result?.xp ?? 0} XP</span>
      </div>
      <div className="hero-number" style={{ textAlign: 'center' }}>
        {result?.score ?? 0}
      </div>
      <p className="small muted" style={{ textAlign: 'center' }}>
        ציון הערכה עצמית (0–100)
      </p>
      {result && !result.eligible && (
        <p className="tiny faint">
          XP ניתן לאימון של {XP_RULES.cobeMinSpeakingMs / 1000} שניות דיבור ומעלה, עד {XP_RULES.cobeSessionsPerDay} אימונים ביום.
        </p>
      )}
      {feedback.length ? (
        <div className="stack" style={{ gap: 6 }}>
          <span className="label">לשיפור בפעם הבאה:</span>
          <ul className="small" style={{ margin: 0, paddingInlineStart: 20 }}>
            {feedback.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="small success-text">סימנתם את כל הסעיפים. כדי להמשיך להתקדם, נסו שאלה ברמת קושי גבוהה יותר.</p>
      )}
      {onFinished && result && (
        <button className="btn primary lg" onClick={() => onFinished({ score: result.score, xp: result.xp })}>
          המשך
        </button>
      )}
    </div>
  );
}
