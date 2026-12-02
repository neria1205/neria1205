import { useMemo, useRef, useState } from 'react';
import type { VocabItem, VocabSource, VocabStatus } from '../../types';
import { useApp } from '../../state/context';
import { useRoute, navigate } from '../../state/router';
import { addVocabWord, completeSession, deleteVocabWord, recordVocabReview, updateVocabWord } from '../../engine/actions';
import { dueQueue, effectiveStatus, STATUS_LABELS, MASTERY_RECALLS } from '../../engine/srs';
import { lookupWord } from '../../content/dictionary';
import { uid } from '../../lib/id';
import { formatDateHe } from '../../lib/dates';
import { Modal, Notice, PageHead, EnBlock } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';
import { useQuestionTimer } from '../../ui/hooks';

const SOURCE_LABELS: Record<VocabSource, string> = { mechanism: 'זירת מנגנונים', unseen: 'קטע קריאה', manual: 'הוספה ידנית', sprint: 'ספרינט', basics: 'מסלול מאפס' };
const STATUS_ORDER: VocabStatus[] = ['needs_review', 'new', 'learning', 'learned', 'mastered'];
type Sort = 'due' | 'alpha' | 'errors' | 'recent';

function statusBadge(s: VocabStatus) {
  const cls = s === 'mastered' ? 'success' : s === 'needs_review' ? 'danger' : s === 'learned' ? 'gold' : '';
  return <span className={`badge ${cls}`}>{STATUS_LABELS[s].he}</span>;
}

function relDays(iso: string, now: Date) {
  const d = Math.round((Date.parse(iso) - now.getTime()) / 86_400_000);
  if (d <= 0) return 'עכשיו';
  if (d === 1) return 'מחר';
  return `בעוד ${d} ימים`;
}

export function VocabPage() {
  const { data, apply, toast } = useApp();
  const route = useRoute();
  const now = useMemo(() => new Date(), []);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<VocabStatus | 'all' | 'due'>('all');
  const [source, setSource] = useState<VocabSource | 'all'>('all');
  const [sort, setSort] = useState<Sort>('due');
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<null | { id: string | null; term: string; hebrew: string; example: string }>(null);
  const [confirmDel, setConfirmDel] = useState<VocabItem | null>(null);
  const reviewing = route.query.get('review') === '1';

  const all = Object.values(data.vocab);
  const due = dueQueue(data.vocab, now);
  const counts = STATUS_ORDER.reduce((m, s) => ({ ...m, [s]: all.filter((v) => effectiveStatus(v, now) === s).length }), {} as Record<VocabStatus, number>);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const dueIds = new Set(due.map((d) => d.id));
    let l = all.filter((v) => {
      if (needle && !v.term.toLowerCase().includes(needle) && !v.hebrew.includes(q.trim()) && !v.example.toLowerCase().includes(needle)) return false;
      if (status === 'due' && !dueIds.has(v.id)) return false;
      if (status !== 'all' && status !== 'due' && effectiveStatus(v, now) !== status) return false;
      if (source !== 'all' && v.source !== source) return false;
      return true;
    });
    l = l.sort((a, b) => {
      if (sort === 'alpha') return a.term.localeCompare(b.term);
      if (sort === 'errors') return b.errorHistory.length - a.errorHistory.length;
      if (sort === 'recent') return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return Date.parse(a.nextReview) - Date.parse(b.nextReview);
    });
    return l;
  }, [all, q, status, source, sort, now, due]);

  const saveForm = () => {
    if (!form) return;
    const term = form.term.trim();
    const hebrew = form.hebrew.trim();
    if (!term || !hebrew) return;
    if (form.id) {
      apply((d, n) => updateVocabWord(d, form.id!, { term, hebrew, example: form.example.trim() }, n));
      toast('המילה עודכנה', 'success');
    } else {
      let added = false;
      apply((d, n) => {
        const r = addVocabWord(d, { term, hebrew, example: form.example, source: 'manual' }, n);
        added = r.added;
        return r;
      });
      toast(added ? 'המילה נוספה לבנק' : 'המילה כבר קיימת בבנק', added ? 'success' : 'info');
    }
    setForm(null);
  };

  if (reviewing) return <Review onExit={() => navigate('/vocab')} />;

  return (
    <div>
      <PageHead
        kicker="VOCABULARY BANK"
        title="בנק המילים"
        desc="מילים שהוספתם, מילים שלחצתם עליהן בקטעים וביטויים שטעיתם בהם — עם חזרה מרווחת."
        actions={
          <>
            <button className="btn" onClick={() => setForm({ id: null, term: '', hebrew: '', example: '' })}>
              <Icon name="plus" /> הוספה
            </button>
            <button className="btn primary" onClick={() => navigate('/vocab?review=1')} disabled={all.length === 0}>
              חזרה ({due.length})
            </button>
          </>
        }
      />
      <div className="chips" style={{ marginBottom: 12 }}>
        <button className="chip" aria-pressed={status === 'all'} onClick={() => setStatus('all')}>
          הכול <span className="num">{all.length}</span>
        </button>
        <button className="chip" aria-pressed={status === 'due'} onClick={() => setStatus('due')}>
          לחזרה עכשיו <span className="num">{due.length}</span>
        </button>
        {STATUS_ORDER.map((s) => (
          <button key={s} className="chip" aria-pressed={status === s} onClick={() => setStatus(s)}>
            {STATUS_LABELS[s].he} <span className="num">{counts[s]}</span>
          </button>
        ))}
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <input className="input" type="search" placeholder="חיפוש באנגלית או בעברית" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש מילה" />
        </div>
        <select className="select" style={{ width: 'auto' }} value={source} onChange={(e) => setSource(e.target.value as VocabSource | 'all')} aria-label="סינון לפי מקור">
          <option value="all">כל המקורות</option>
          {(Object.keys(SOURCE_LABELS) as VocabSource[]).map((s) => (
            <option key={s} value={s}>
              {SOURCE_LABELS[s]}
            </option>
          ))}
        </select>
        <select className="select" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="מיון">
          <option value="due">מיון: מועד חזרה</option>
          <option value="alpha">מיון: א״ב</option>
          <option value="errors">מיון: הכי הרבה טעויות</option>
          <option value="recent">מיון: נוספו לאחרונה</option>
        </select>
      </div>

      {all.length === 0 ? (
        <div className="card empty">
          <p>הבנק ריק. מילים נוספות אוטומטית כשלוחצים על מילה בקטע קריאה או טועים בזירת המנגנונים.</p>
        </div>
      ) : list.length === 0 ? (
        <div className="card empty small">אין מילים שתואמות לסינון.</div>
      ) : (
        <div className="card list" style={{ padding: '4px 16px' }}>
          {list.map((v) => {
            const st = effectiveStatus(v, now);
            const isOpen = open === v.id;
            return (
              <div key={v.id} style={{ borderBottom: '1px solid var(--border)' }}>
                <button className="list-item clickable" style={{ width: '100%', background: 'none', border: 0, textAlign: 'start' }} onClick={() => setOpen(isOpen ? null : v.id)} aria-expanded={isOpen}>
                  <div className="grow">
                    <div className="row" style={{ gap: 8 }}>
                      <span className="en" style={{ fontWeight: 600 }}>
                        {v.term}
                      </span>
                      {statusBadge(st)}
                    </div>
                    <div className="small muted">{v.hebrew}</div>
                  </div>
                  <span className="tiny faint">{relDays(v.nextReview, now)}</span>
                </button>
                {isOpen && (
                  <div className="stack fade-in" style={{ padding: '0 2px 14px', gap: 8 }}>
                    {v.example && <EnBlock as="p" className="small">“{v.example}”</EnBlock>}
                    <div className="row small muted" style={{ gap: 14 }}>
                      <span>מקור: {SOURCE_LABELS[v.source]}</span>
                      <span>
                        היזכרויות מוצלחות: <span className="num">{v.successfulRecalls}/{MASTERY_RECALLS}</span>
                      </span>
                      <span>
                        טעויות: <span className="num">{v.errorHistory.length}</span>
                      </span>
                      <span>חזרה הבאה: {formatDateHe(v.nextReview)}</span>
                    </div>
                    {v.errorHistory.length > 0 && (
                      <details className="disclosure">
                        <summary>היסטוריית טעויות</summary>
                        <ul className="small muted" style={{ margin: 0, paddingInlineStart: 20 }}>
                          {v.errorHistory.slice(-8).reverse().map((e) => (
                            <li key={e.at}>
                              {formatDateHe(e.at)} — {e.context || 'חזרה'}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <div className="row">
                      <button className="btn sm" onClick={() => setForm({ id: v.id, term: v.term, hebrew: v.hebrew, example: v.example })}>
                        <Icon name="edit" /> עריכה
                      </button>
                      <button className="btn sm danger" onClick={() => setConfirmDel(v)}>
                        <Icon name="trash" /> מחיקה
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'עריכת מילה' : 'הוספת מילה'}>
        {form && (
          <div className="stack">
            <div className="field">
              <label htmlFor="vf-term">מילה או ביטוי באנגלית</label>
              <input
                id="vf-term"
                className="input en-block"
                dir="ltr"
                value={form.term}
                onChange={(e) => setForm({ ...form, term: e.target.value })}
                onBlur={() => {
                  if (!form.hebrew && form.term.trim()) {
                    const hit = lookupWord(form.term.trim());
                    if (hit) setForm((f) => (f ? { ...f, hebrew: hit.hebrew } : f));
                  }
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="vf-he">תרגום לעברית</label>
              <input id="vf-he" className="input" value={form.hebrew} onChange={(e) => setForm({ ...form, hebrew: e.target.value })} />
              <span className="tiny faint">אם המילה קיימת במילון המקומי, התרגום יוצע אוטומטית.</span>
            </div>
            <div className="field">
              <label htmlFor="vf-ex">משפט לדוגמה (אופציונלי)</label>
              <textarea id="vf-ex" className="textarea en-block" dir="ltr" style={{ minHeight: 80 }} value={form.example} onChange={(e) => setForm({ ...form, example: e.target.value })} />
            </div>
            <button className="btn primary" onClick={saveForm} disabled={!form.term.trim() || !form.hebrew.trim()}>
              שמירה
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="מחיקת מילה">
        <div className="stack">
          <p>
            למחוק את <span className="en">{confirmDel?.term}</span> מהבנק? היסטוריית החזרות שלה תימחק.
          </p>
          <div className="row">
            <button
              className="btn danger"
              onClick={() => {
                const id = confirmDel!.id;
                apply((d, n) => deleteVocabWord(d, id, n));
                setConfirmDel(null);
                setOpen(null);
              }}
            >
              מחיקה
            </button>
            <button className="btn ghost" onClick={() => setConfirmDel(null)}>
              ביטול
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/** Flashcard review: recall first, then reveal and self-grade. */
function Review({ onExit }: { onExit: () => void }) {
  const { data, apply, sound } = useApp();
  const session = useRef({ id: uid('vr'), startedAt: new Date().toISOString() }).current;
  const queue = useMemo(() => {
    const now = new Date();
    const due = dueQueue(data.vocab, now);
    if (due.length) return due.slice(0, 20).map((v) => v.id);
    // Nothing due: practise the weakest words (most errors, lowest level).
    return Object.values(data.vocab)
      .sort((a, b) => b.errorHistory.length - a.errorHistory.length || a.level - b.level)
      .slice(0, 10)
      .map((v) => v.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const nothingDue = useMemo(() => dueQueue(data.vocab, new Date()).length === 0, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const elapsed = useQuestionTimer(i);
  const done = i >= queue.length;

  const grade = (ok: boolean) => {
    const id = queue[i];
    sound(ok ? 'correct' : 'wrong');
    apply((d, now) => recordVocabReview(d, { vocabId: id, correct: ok, responseMs: elapsed(), sessionId: session.id, context: 'חזרה בבנק המילים' }, now));
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), bad: s.bad + (ok ? 0 : 1) }));
    setRevealed(false);
    if (i + 1 >= queue.length) {
      apply((d, now) => completeSession(d, { id: session.id, kind: 'vocab-review', startedAt: session.startedAt, durationMs: now.getTime() - Date.parse(session.startedAt), correct: score.ok + (ok ? 1 : 0), total: queue.length }, now));
    }
    setI(i + 1);
  };

  if (!queue.length) {
    return (
      <div className="card empty">
        <p>אין מילים בבנק עדיין.</p>
        <button className="btn" onClick={onExit}>
          חזרה
        </button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="card gold stack fade-in" style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center', alignItems: 'center' }}>
        <span className="page-kicker">REVIEW COMPLETE</span>
        <div className="hero-number">
          {score.ok}/{queue.length}
        </div>
        <p className="muted small">כל מילה שזכרתם עלתה שלב בסולם החזרות. מילים ששכחתם יחזרו בקרוב.</p>
        <button className="btn primary" onClick={onExit}>
          חזרה לבנק המילים
        </button>
      </div>
    );
  }

  const v = data.vocab[queue[i]];
  if (!v) {
    return (
      <div className="card empty">
        <p>המילה הזו נמחקה מהבנק.</p>
        <button className="btn" onClick={() => setI(i + 1)}>
          הבאה
        </button>
      </div>
    );
  }
  return (
    <div style={{ maxWidth: 620, margin: '0 auto' }} className="stack">
      <div className="row between">
        <button className="btn ghost sm" onClick={onExit}>
          <Icon name="x" /> יציאה
        </button>
        <span className="badge">
          <span className="num">{i + 1}/{queue.length}</span>
        </span>
      </div>
      {nothingDue && i === 0 && <Notice>אין מילים שהגיע מועד החזרה שלהן. זו חזרת תרגול על המילים החלשות ביותר.</Notice>}
      <div className="card stack" style={{ textAlign: 'center', alignItems: 'center', minHeight: 260, justifyContent: 'center' }}>
        <span className="tiny faint">נסו להיזכר בפירוש לפני החשיפה</span>
        <div className="en" style={{ fontSize: '2rem', fontWeight: 650 }}>
          {v.term}
        </div>
        {v.example && (
          <EnBlock as="p" className="small muted">
            “{v.example}”
          </EnBlock>
        )}
        {revealed ? (
          <div className="fade-in" style={{ fontSize: '1.4rem', marginTop: 8 }}>
            {v.hebrew}
          </div>
        ) : (
          <button className="btn primary lg" onClick={() => setRevealed(true)} autoFocus>
            חשיפת הפירוש
          </button>
        )}
      </div>
      {revealed && (
        <div className="grid-2 fade-in">
          <button className="btn lg" onClick={() => grade(false)}>
            <Icon name="x" /> לא זכרתי
          </button>
          <button className="btn primary lg" onClick={() => grade(true)}>
            <Icon name="check" /> זכרתי
          </button>
        </div>
      )}
    </div>
  );
}
