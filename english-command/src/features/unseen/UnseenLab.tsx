import { useState } from 'react';
import type { Passage, UnseenMode } from '../../types';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { PASSAGES, TOPIC_LABELS } from '../../content/passages';
import { generateExercise, GENERATOR_NOTE, validateUserText, countWords } from '../../engine/textExercise';
import { finalize } from '../../engine/actions';
import { uid } from '../../lib/id';
import { Icon } from '../../ui/Icon';
import { Modal, Notice, PageHead } from '../../ui/primitives';
import { MODE_INFO } from './shared';


const DIFF_LABEL = ['', 'בסיסי', 'בינוני', 'מאתגר'];

export function UnseenLab() {
  const { data, apply, toast } = useApp();
  const [start, setStart] = useState<Passage | null>(null);
  const [mode, setMode] = useState<UnseenMode>('guided');
  const [qf, setQf] = useState(data.settings.questionFirst);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const open = (p: Passage) => {
    setStart(p);
    setQf(data.settings.questionFirst);
  };
  const go = () => {
    if (!start) return;
    navigate(`/unseen/${encodeURIComponent(start.id)}?mode=${mode}${qf ? '&qf=1' : ''}`);
  };

  const create = () => {
    const v = validateUserText(text);
    if (!v.ok) {
      setErrors(v.errors);
      return;
    }
    const passage = generateExercise(title, text);
    if (passage.questions.length < 2) {
      setErrors(['המחולל לא מצא בטקסט מספיק נקודות עיגון לשאלות (מילות קישור, מספרים, משפטים ארוכים). נסו טקסט ארוך או מגוון יותר.']);
      return;
    }
    apply((d, now) => finalize({ ...d, customTexts: [...d.customTexts, { id: uid('ct'), createdAt: now.toISOString(), passage }] }, now));
    setCreateOpen(false);
    setTitle('');
    setText('');
    setErrors([]);
    toast(`נוצר תרגיל עם ${passage.questions.length} שאלות`, 'success');
    open(passage);
  };

  const card = (p: Passage, custom?: string) => {
    const prog = data.unseen[p.id];
    const words = countWords(p.paragraphs.map((x) => x.text).join(' '));
    return (
      <div key={p.id} className="card stack" style={{ gap: 8 }}>
        <div className="row between">
          <span className="badge">{TOPIC_LABELS[p.topic]}</span>
          <span className="tiny faint">
            {DIFF_LABEL[p.difficulty]} · <span className="num">{words}</span> מילים
          </span>
        </div>
        <h3 className="en-block" dir="ltr" lang="en" style={{ fontSize: '1.08rem' }}>
          {p.title}
        </h3>
        <div className="tiny faint">
          {p.source === 'original-practice' ? 'חומר תרגול מקורי' : 'תרגיל מטקסט אישי · מחולל תבניות מקומי'} · {p.questions.length} שאלות
        </div>
        <div className="row between" style={{ marginTop: 'auto' }}>
          <span className="small muted">{prog ? <>שיא: <span className="num">{prog.bestScore}%</span> · {prog.completions} השלמות</> : 'טרם תורגל'}</span>
          <div className="row" style={{ gap: 6 }}>
            {custom && (
              <button className="icon-btn" onClick={() => setConfirmDelete(custom)} aria-label="מחיקת התרגיל">
                <Icon name="trash" />
              </button>
            )}
            <button className="btn sm primary" onClick={() => open(p)}>
              התחלה
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <PageHead kicker="UNSEEN LAB" title="מעבדת אנסין" desc="הבנת הנקרא בשלושה מצבי אימון, עם תדריך פסקה ומצב שאלות-קודם." />
      <Notice icon="shield">
        כל הקטעים והשאלות כאן הם <b>חומר תרגול מקורי</b> שנכתב עבור האפליקציה ברמת 3 יחידות. הם אינם שאלות בחינה רשמיות ואינם לקוחים מבחינות עבר.
      </Notice>
      <div className="spacer" />
      <div className="grid-2">{PASSAGES.map((p) => card(p))}</div>

      <div className="spacer" />
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: '1.15rem' }}>תרגילים מטקסט אישי</h2>
        <button className="btn" onClick={() => setCreateOpen(true)}>
          <Icon name="plus" /> יצירה מטקסט
        </button>
      </div>
      {data.customTexts.length === 0 ? (
        <div className="card empty small">הדביקו טקסט באנגלית (מאמר, כתבה, קטע מספר לימוד) וקבלו תרגיל אוטומטי.</div>
      ) : (
        <div className="grid-2">{data.customTexts.map((c) => card(c.passage, c.id))}</div>
      )}

      <Modal open={!!start} onClose={() => setStart(null)} title="הגדרת אימון">
        {start && (
          <div className="stack">
            <div className="en-block" dir="ltr" lang="en" style={{ fontWeight: 600 }}>
              {start.title}
            </div>
            <div className="stack" style={{ gap: 8 }} role="radiogroup" aria-label="מצב אימון">
              {(Object.keys(MODE_INFO) as UnseenMode[]).map((m) => (
                <button key={m} className={`option ${mode === m ? 'selected' : ''}`} role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{MODE_INFO[m].title}</div>
                    <div className="small muted">{MODE_INFO[m].desc}</div>
                  </div>
                </button>
              ))}
            </div>
            <label className="toggle">
              <span>
                <div>מצב שאלות-קודם</div>
                <div className="tiny faint">הצגת השאלות לפני הקטע, עם הדגשת מילות מפתח</div>
              </span>
              <input type="checkbox" checked={qf} onChange={(e) => setQf(e.target.checked)} />
            </label>
            {start.generatorNote && <Notice kind="warn">{start.generatorNote}</Notice>}
            <button className="btn primary lg" onClick={go}>
              התחלת אימון
            </button>
          </div>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="תרגיל מטקסט משלכם">
        <div className="stack">
          <Notice kind="warn">{GENERATOR_NOTE}</Notice>
          <div className="field">
            <label htmlFor="ct-title">כותרת (אופציונלי)</label>
            <input id="ct-title" className="input en-block" dir="ltr" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" />
          </div>
          <div className="field">
            <label htmlFor="ct-text">טקסט באנגלית (60–1,200 מילים). הפרידו פסקאות בשורה ריקה.</label>
            <textarea id="ct-text" className="textarea en-block" dir="ltr" lang="en" style={{ minHeight: 200 }} value={text} onChange={(e) => setText(e.target.value)} />
            <span className="tiny faint">
              <span className="num">{countWords(text)}</span> מילים
            </span>
          </div>
          {errors.length > 0 && (
            <Notice kind="danger" icon="alert">
              {errors.map((e) => (
                <div key={e}>{e}</div>
              ))}
            </Notice>
          )}
          <button className="btn primary" onClick={create} disabled={!text.trim()}>
            יצירת תרגיל
          </button>
        </div>
      </Modal>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="מחיקת תרגיל">
        <div className="stack">
          <p>למחוק את התרגיל ואת הטקסט? התקדמות שכבר נרשמה בסטטיסטיקה תישמר.</p>
          <div className="row">
            <button
              className="btn danger"
              onClick={() => {
                const id = confirmDelete;
                apply((d) => ({ ...d, customTexts: d.customTexts.filter((c) => c.id !== id) }));
                setConfirmDelete(null);
              }}
            >
              מחיקה
            </button>
            <button className="btn ghost" onClick={() => setConfirmDelete(null)}>
              ביטול
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
