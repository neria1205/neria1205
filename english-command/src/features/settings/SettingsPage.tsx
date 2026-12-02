import { useEffect, useRef, useState } from 'react';
import type { AppData, FontScale, MotionPref, Profile, Settings } from '../../types';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { backupFileName, createBackup, mergeAppData, parseBackup, type BackupPreview } from '../../storage/backup';
import { createDefaultData, CURRENT_SCHEMA_VERSION } from '../../storage/schema';
import { finalize } from '../../engine/actions';
import { isValidDayKey, formatDateHe } from '../../lib/dates';
import { canInstall, getPwaStatus, isStandalone, onInstallAvailability, onPwaStatus, promptInstall, type PwaStatus } from '../../lib/pwa';
import { recorderSupported, transcriptionSupported } from '../cobe/useRecorder';
import { Modal, Notice, PageHead } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { EMBEDDED } from '../../lib/env';

const APP_VERSION = '1.0.0';
const RESET_WORD = 'מחק';

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportData(data: AppData, prefix = '') {
  if (EMBEDDED) return;
  const now = new Date();
  download(prefix + backupFileName(now), JSON.stringify(createBackup(data, now), null, 2));
}

export function SettingsPage() {
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 820 }}>
      <PageHead kicker="SETTINGS" title="הגדרות" desc="פרופיל, תצוגה, גיבוי ופרטיות." />
      <ProfileCard />
      <DisplayCard />
      <BackupCard />
      <PersonalDataCard />
      <AppInfoCard />
    </div>
  );
}

function ProfileCard() {
  const { data, apply, toast } = useApp();
  const [form, setForm] = useState<Profile>(data.profile);
  const dirty = JSON.stringify(form) !== JSON.stringify(data.profile);
  const examValid = form.examDate === null || isValidDayKey(form.examDate);
  const save = () => {
    const target = Math.min(90, Math.max(5, Math.round(form.dailyTargetMinutes) || 20));
    const profile: Profile = { level: form.level, displayName: form.displayName.trim().slice(0, 40), examDate: form.examDate || null, dailyTargetMinutes: target };
    apply((d, now) => finalize({ ...d, profile }, now));
    setForm(profile);
    toast('הפרופיל נשמר', 'success');
  };
  return (
    <section className="card stack" aria-labelledby="profile-h">
      <div className="card-title" id="profile-h">
        פרופיל ויעדים
      </div>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="pf-name">שם תצוגה (לא חובה)</label>
          <input id="pf-name" className="input" maxLength={40} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pf-exam">תאריך הבחינה</label>
          <input id="pf-exam" type="date" className="input" value={form.examDate ?? ''} onChange={(e) => setForm({ ...form, examDate: e.target.value || null })} />
        </div>
        <div className="field">
          <label htmlFor="pf-level">הרמה שלי</label>
          <select id="pf-level" className="select" value={form.level ?? ''} onChange={(e) => setForm({ ...form, level: (e.target.value || null) as Profile['level'] })}>
            <option value="">לא נבחרה</option>
            <option value="beginner">מתחיל מאפס</option>
            <option value="basic">יודע קצת</option>
            <option value="exam">מוכן לחומר בגרות</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-target">יעד יומי (דקות, 5–90)</label>
          <input id="pf-target" type="number" inputMode="numeric" min={5} max={90} className="input" value={form.dailyTargetMinutes} onChange={(e) => setForm({ ...form, dailyTargetMinutes: Number(e.target.value) })} />
        </div>
      </div>
      {!examValid && <Notice kind="warn">תאריך הבחינה אינו תקין.</Notice>}
      <div className="row">
        <button className="btn primary" disabled={!dirty || !examValid} onClick={save}>
          שמירה
        </button>
        {form.examDate && (
          <button className="btn ghost sm" onClick={() => setForm({ ...form, examDate: null })}>
            הסרת תאריך
          </button>
        )}
      </div>
    </section>
  );
}

function DisplayCard() {
  const { data, apply } = useApp();
  const s = data.settings;
  const set = (patch: Partial<Settings>) => apply((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const fonts: { id: FontScale; label: string }[] = [
    { id: 'sm', label: 'קטן' },
    { id: 'md', label: 'רגיל' },
    { id: 'lg', label: 'גדול' },
    { id: 'xl', label: 'גדול מאוד' },
  ];
  const motions: { id: MotionPref; label: string }[] = [
    { id: 'system', label: 'לפי המערכת' },
    { id: 'reduce', label: 'מופחתת' },
    { id: 'full', label: 'מלאה' },
  ];
  const sr = transcriptionSupported();
  return (
    <section className="card stack" aria-labelledby="display-h" style={{ gap: 4 }}>
      <div className="card-title" id="display-h">
        תצוגה ותרגול
      </div>
      <div className="field" style={{ marginBottom: 8 }}>
        <span className="label">גודל גופן</span>
        <div className="segmented">
          {fonts.map((f) => (
            <button key={f.id} aria-pressed={s.fontScale === f.id} onClick={() => set({ fontScale: f.id })}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <div className="field" style={{ marginBottom: 8 }}>
        <span className="label">אנימציה</span>
        <div className="segmented">
          {motions.map((m) => (
            <button key={m.id} aria-pressed={s.motion === m.id} onClick={() => set({ motion: m.id })}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <label className="toggle">
        <span>
          צלילי משוב
          <span className="tiny faint" style={{ display: 'block' }}>צלילים קצרים לתשובה נכונה/שגויה.</span>
        </span>
        <input type="checkbox" checked={s.sound} onChange={(e) => set({ sound: e.target.checked })} />
      </label>
      <label className="toggle">
        <span>
          "שאלות קודם" כברירת מחדל
          <span className="tiny faint" style={{ display: 'block' }}>בקטעי קריאה: לקרוא את השאלות לפני הטקסט.</span>
        </span>
        <input type="checkbox" checked={s.questionFirst} onChange={(e) => set({ questionFirst: e.target.checked })} />
      </label>
      <label className="toggle">
        <span>
          תמלול דיבור (ניסיוני)
          <span className="tiny faint" style={{ display: 'block' }}>
            {sr
              ? 'משתמש בזיהוי הדיבור של הדפדפן. הדיוק משתנה, ובחלק מהדפדפנים השמע נשלח לשירות מקוון של יצרן הדפדפן.'
              : 'הדפדפן הזה אינו תומך בזיהוי דיבור. ההקלטה וההערכה העצמית עובדות גם בלעדיו.'}
          </span>
        </span>
        <input type="checkbox" checked={s.transcription} disabled={!sr} onChange={(e) => set({ transcription: e.target.checked })} />
      </label>
    </section>
  );
}

type Pending = { data: AppData; preview: BackupPreview; warnings: string[]; fileName: string };

function BackupCard() {
  const { data, replaceData, storage, toast, readOnly } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetText, setResetText] = useState('');
  const hasPreRestore = !EMBEDDED && !!storage.readPreRestore();
  const [backupText, setBackupText] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setErrors(null);
    try {
      const text = await file.text();
      const res = parseBackup(text, data);
      if (!res.ok) setErrors(res.errors);
      else {
        setPending({ data: res.data, preview: res.preview, warnings: res.warnings, fileName: file.name });
        setMode('merge');
      }
    } catch {
      setErrors(['לא ניתן לקרוא את הקובץ.']);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const restore = () => {
    if (!pending) return;
    const now = new Date();
    storage.savePreRestore(data, now);
    exportData(data, 'before-restore-');
    if (mode === 'replace') {
      replaceData(finalize(pending.data, now).data);
      toast('הנתונים שוחזרו מהגיבוי', 'success');
    } else {
      const { data: merged, report } = mergeAppData(data, pending.data);
      replaceData(finalize(merged, now).data);
      const added = Object.values(report.added).reduce((a, b) => a + b, 0);
      toast(`המיזוג הושלם: ${added} רשומות נוספו, ${report.duplicatesSkipped} כפילויות דולגו`, 'success');
    }
    setPending(null);
  };

  const reset = () => {
    const now = new Date();
    storage.savePreRestore(data, now);
    exportData(data, 'before-reset-');
    replaceData(createDefaultData(now));
    setResetOpen(false);
    setResetText('');
    toast(EMBEDDED ? 'כל הנתונים נמחקו.' : 'כל הנתונים נמחקו. עותק גיבוי הורד למכשיר.', 'info');
  };

  const p = pending?.preview;
  return (
    <section className="card stack" aria-labelledby="backup-h">
      <div className="card-title" id="backup-h">
        גיבוי ושחזור
      </div>
      <p className="small muted">כל הנתונים נשמרים רק בדפדפן הזה. ניקוי נתוני הדפדפן או החלפת מכשיר ימחקו אותם — ייצאו גיבוי באופן קבוע.</p>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button
          className="btn primary"
          onClick={() => {
            if (EMBEDDED) {
              setBackupText(JSON.stringify(createBackup(data, new Date())));
              return;
            }
            exportData(data);
            toast('קובץ הגיבוי הורד', 'success');
          }}
        >
          <Icon name="download" /> ייצוא גיבוי (JSON)
        </button>
        <button className="btn" disabled={readOnly} onClick={() => fileRef.current?.click()}>
          <Icon name="upload" /> ייבוא גיבוי
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} aria-label="בחירת קובץ גיבוי" />
        {hasPreRestore && (
          <button
            className="btn ghost sm"
            onClick={() => {
              const t = storage.readPreRestore();
              if (t) download('english-command-pre-restore.json', t);
            }}
          >
            <Icon name="file" /> הורדת העותק שלפני השחזור האחרון
          </button>
        )}
      </div>
      {errors && (
        <Notice kind="danger" icon="alert">
          <strong>הקובץ לא יובא. הנתונים הנוכחיים לא שונו.</strong>
          <ul style={{ margin: '4px 0 0', paddingInlineStart: 18 }}>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Notice>
      )}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
        <button className="btn danger sm" disabled={readOnly} onClick={() => setResetOpen(true)}>
          <Icon name="trash" /> מחיקת כל הנתונים
        </button>
      </div>

      <Modal open={backupText !== null} onClose={() => setBackupText(null)} title="גיבוי כטקסט">
        <div className="stack">
          <p className="small muted">בגרסת הדפדפן הזו אי אפשר להוריד קבצים. העתיקו את הטקסט ושמרו אותו (למשל בהודעה לעצמכם או בקובץ ‎.json). לשחזור: שמרו אותו כקובץ ‎.json ובחרו "ייבוא גיבוי".</p>
          <textarea className="textarea en-block" dir="ltr" readOnly value={backupText ?? ''} style={{ minHeight: 140, fontSize: 12 }} onFocus={(e) => e.currentTarget.select()} aria-label="טקסט הגיבוי" />
          <button
            className="btn primary"
            onClick={() => {
              navigator.clipboard
                ?.writeText(backupText ?? '')
                .then(() => toast('הגיבוי הועתק', 'success'))
                .catch(() => toast('ההעתקה נכשלה. סמנו את הטקסט והעתיקו ידנית.', 'error'));
            }}
          >
            <Icon name="file" /> העתקה
          </button>
        </div>
      </Modal>

      <Modal open={!!pending} onClose={() => setPending(null)} title="תצוגה מקדימה של הגיבוי">
        {pending && p && (
          <div className="stack">
            <div className="small muted">
              קובץ: <span className="en">{pending.fileName}</span>
              {p.exportedAt && <> · נוצר {formatDateHe(p.exportedAt)}</>} · גרסת מבנה <span className="num">{p.schemaVersion}</span>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>סוג</th>
                  <th>בגיבוי</th>
                  <th>כרגע</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>מילים</td><td className="num">{p.counts.vocab}</td><td className="num">{Object.keys(data.vocab).length}</td></tr>
                <tr><td>תשובות</td><td className="num">{p.counts.attempts}</td><td className="num">{data.attempts.length}</td></tr>
                <tr><td>סשנים</td><td className="num">{p.counts.sessions}</td><td className="num">{data.sessions.length}</td></tr>
                <tr><td>תשובות COBE אישיות</td><td className="num">{p.counts.cobeAnswers}</td><td className="num">{data.cobeAnswers.length}</td></tr>
                <tr><td>אימוני COBE</td><td className="num">{p.counts.cobeSessions}</td><td className="num">{data.cobeSessions.length}</td></tr>
                <tr><td>טקסטים אישיים</td><td className="num">{p.counts.customTexts}</td><td className="num">{data.customTexts.length}</td></tr>
                <tr><td>XP</td><td className="num">{p.xpTotal}</td><td className="num">{data.xp.total}</td></tr>
              </tbody>
            </table>
            <div className="small muted">
              מילים שכבר קיימות: <span className="num">{p.duplicateVocab}</span> · רשומות זהות: <span className="num">{p.identicalRecords}</span> · מזהים מתנגשים: <span className="num">{p.conflictingIds}</span>
            </div>
            {pending.warnings.length > 0 && (
              <Notice kind="warn" icon="alert">
                {pending.warnings.map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </Notice>
            )}
            <div className="segmented" role="radiogroup" aria-label="אופן השחזור">
              <button role="radio" aria-checked={mode === 'merge'} aria-pressed={mode === 'merge'} onClick={() => setMode('merge')}>
                מיזוג (מומלץ)
              </button>
              <button role="radio" aria-checked={mode === 'replace'} aria-pressed={mode === 'replace'} onClick={() => setMode('replace')}>
                החלפה מלאה
              </button>
            </div>
            <p className="small muted">
              {mode === 'merge'
                ? 'הנתונים הנוכחיים נשמרים; רשומות חדשות מהגיבוי מתווספות. מילים כפולות מאוחדות לפי ההתקדמות הטובה יותר, ו-XP אינו נספר פעמיים.'
                : 'כל הנתונים הנוכחיים יוחלפו בתוכן הגיבוי.'}{' '}
              {EMBEDDED ? 'לפני השחזור נשמר עותק של המצב הנוכחי בדפדפן.' : 'לפני השחזור יורד אוטומטית קובץ גיבוי של המצב הנוכחי, ועותק נשמר גם בדפדפן.'}
            </p>
            <div className="row">
              <button className={`btn ${mode === 'replace' ? 'danger' : 'primary'}`} onClick={restore}>
                {mode === 'merge' ? 'מיזוג הגיבוי' : 'החלפת כל הנתונים'}
              </button>
              <button className="btn ghost" onClick={() => setPending(null)}>
                ביטול
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={resetOpen}
        onClose={() => {
          setResetOpen(false);
          setResetText('');
        }}
        title="מחיקת כל הנתונים"
      >
        <div className="stack">
          <Notice kind="danger" icon="alert">
            הפעולה מוחקת את כל ההתקדמות, המילים, התשובות האישיות וההיסטוריה מהמכשיר. {EMBEDDED ? 'מומלץ להעתיק גיבוי כטקסט לפני כן.' : 'לפני המחיקה יורד קובץ גיבוי אוטומטית.'}
          </Notice>
          <div className="field">
            <label htmlFor="reset-confirm">
              כדי לאשר, הקלידו <strong>{RESET_WORD}</strong>
            </label>
            <input id="reset-confirm" className="input" value={resetText} onChange={(e) => setResetText(e.target.value)} autoComplete="off" />
          </div>
          <div className="row">
            <button className="btn danger" disabled={resetText.trim() !== RESET_WORD} onClick={reset}>
              מחיקה לצמיתות
            </button>
            <button
              className="btn ghost"
              onClick={() => {
                setResetOpen(false);
                setResetText('');
              }}
            >
              ביטול
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function PersonalDataCard() {
  const { data, apply, toast } = useApp();
  const [confirm, setConfirm] = useState<'answers' | 'texts' | null>(null);
  return (
    <section className="card stack" aria-labelledby="privacy-h">
      <div className="card-title" id="privacy-h">
        פרטיות ומידע אישי
      </div>
      <ul className="small muted" style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.8 }}>
        <li>כל הנתונים (התקדמות, מילים, תשובות אישיות וטקסטים) נשמרים בדפדפן במכשיר הזה בלבד. אין שרת, אין חשבון ואין מעקב.</li>
        <li>הקלטות קול נשמרות בזיכרון בלבד לצורך השמעה, ונמחקות בסגירת האימון. הן לעולם אינן נשמרות או נשלחות.</li>
        <li>תמלול דיבור (אם הופעל) משתמש במנגנון של הדפדפן; בחלק מהדפדפנים השמע מעובד בשרת של יצרן הדפדפן.</li>
        <li>תשובות COBE אישיות נכתבות רק על ידכם. האפליקציה אינה ממציאה פרטים עליכם.</li>
        <li>קובץ גיבוי מכיל את כל הנתונים, כולל התשובות האישיות — שמרו אותו במקום בטוח.</li>
      </ul>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => navigate('/cobe?tab=personal')}>
          <Icon name="edit" /> ניהול תשובות אישיות ({data.cobeAnswers.length})
        </button>
        <button className="btn ghost sm" disabled={!data.cobeAnswers.length} onClick={() => setConfirm('answers')}>
          <Icon name="trash" /> מחיקת כל התשובות האישיות
        </button>
        <button className="btn ghost sm" disabled={!data.customTexts.length} onClick={() => setConfirm('texts')}>
          <Icon name="trash" /> מחיקת הטקסטים שהוספתי ({data.customTexts.length})
        </button>
      </div>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm === 'answers' ? 'מחיקת תשובות אישיות' : 'מחיקת טקסטים אישיים'}>
        <div className="stack">
          <p>{confirm === 'answers' ? `למחוק ${data.cobeAnswers.length} תשובות אישיות לצמיתות?` : `למחוק ${data.customTexts.length} טקסטים לצמיתות?`}</p>
          <div className="row">
            <button
              className="btn danger"
              onClick={() => {
                const which = confirm;
                apply((d) => (which === 'answers' ? { ...d, cobeAnswers: [] } : { ...d, customTexts: [] }));
                setConfirm(null);
                toast('נמחק', 'info');
              }}
            >
              מחיקה
            </button>
            <button className="btn ghost" onClick={() => setConfirm(null)}>
              ביטול
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function AppInfoCard() {
  const [installable, setInstallable] = useState(canInstall());
  const [status, setStatus] = useState<PwaStatus>(getPwaStatus());
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const off1 = onInstallAvailability(setInstallable);
    const off2 = onPwaStatus(setStatus);
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      off1();
      off2();
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  const standalone = isStandalone();
  const statusText: Record<PwaStatus, string> = {
    unsupported: 'הדפדפן אינו תומך בעבודה לא מקוונת (Service Worker).',
    registering: 'מכין עבודה לא מקוונת…',
    'offline-ready': 'האפליקציה זמינה גם ללא חיבור לאינטרנט.',
    error: 'הכנת העבודה הלא מקוונת נכשלה. האפליקציה תעבוד כשיש חיבור.',
  };
  return (
    <section className="card stack" aria-labelledby="app-h">
      <div className="card-title" id="app-h">
        התקנה ועבודה לא מקוונת
      </div>
      <div className="small">
        <div>
          <Icon name={status === 'offline-ready' ? 'check' : 'info'} size={14} /> {statusText[status]}
        </div>
        <div className="muted">מצב רשת כרגע: {online ? 'מחובר' : 'לא מחובר'}</div>
      </div>
      {EMBEDDED ? (
        <p className="small muted">זו גרסת דפדפן שמוצגת דרך claude.ai: אין בה התקנה כאפליקציה, עבודה בלי אינטרנט, הקלטה או הורדת קבצים. ההתקדמות נשמרת בדפדפן של המכשיר הזה.</p>
      ) : standalone ? (
        <div className="small success-text">האפליקציה מותקנת ופועלת כאפליקציה עצמאית.</div>
      ) : installable ? (
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => promptInstall()}>
          <Icon name="download" /> התקנת האפליקציה
        </button>
      ) : (
        <p className="small muted">
          להתקנה: באנדרואיד/Chrome — תפריט ⋮ ← "התקנת אפליקציה" / "הוספה למסך הבית". באייפון/Safari — כפתור השיתוף ← "הוספה למסך הבית".
        </p>
      )}
      <div className="card-title" style={{ marginTop: 8 }}>
        מה עובד בלי אינטרנט
      </div>
      <ul className="small muted" style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.8 }}>
        <li>הכול בליבת האפליקציה: ספרינט, זירה, קטעי קריאה, מילון לחיצה מובנה, בנק מילים, COBE עם טיימר והקלטה, סטטיסטיקה וגיבוי.</li>
        <li>אין ספק בינה מלאכותית מחובר. הסברים, משוב ותרגילים נוצרים מתוכן מובנה וחוקים שקופים — לא ממודל שפה.</li>
        <li>המילון המובנה מכסה את מילות הקטעים ומונחי המנגנון. מילה שאינה במילון — אפשר להוסיף לה תרגום ידני.</li>
        <li>הקלטה: {recorderSupported() ? 'נתמכת בדפדפן זה' : 'אינה נתמכת בדפדפן זה'}. תמלול: {transcriptionSupported() ? 'זמין (ייתכן שדורש אינטרנט)' : 'לא זמין בדפדפן זה'}.</li>
      </ul>
      <div className="tiny faint">
        <span className="en">ENGLISH COMMAND v{APP_VERSION}</span> · מבנה נתונים <span className="num">{CURRENT_SCHEMA_VERSION}</span> · תוכן התרגול מקורי ואינו מועתק מבחינות רשמיות.
      </div>
    </section>
  );
}
