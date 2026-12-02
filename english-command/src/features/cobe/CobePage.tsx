import { useMemo, useState } from 'react';
import type { CobePrompt, CobeTopicId, PersonalAnswer } from '../../types';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { COBE_PROMPT_BY_ID, COBE_PROMPTS, COBE_TEMPLATES, PHRASE_GROUPS } from '../../content/cobe';
import { finalize } from '../../engine/actions';
import { uid } from '../../lib/id';
import { formatDateHe } from '../../lib/dates';
import { CobeDrill } from './CobeDrill';
import { EnBlock, Modal, Notice, PageHead } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';

type Tab = 'practice' | 'personal' | 'phrases' | 'history';
const TABS: { id: Tab; label: string }[] = [
  { id: 'practice', label: 'אימון דיבור' },
  { id: 'personal', label: 'תשובות אישיות' },
  { id: 'phrases', label: 'בנק ביטויים' },
  { id: 'history', label: 'היסטוריה' },
];

export function CobePage({ tab: tabParam }: { tab?: string }) {
  const tab: Tab = (TABS.find((t) => t.id === tabParam)?.id ?? 'practice') as Tab;
  return (
    <div>
      <PageHead kicker="COBE TRAINER" title="מאמן COBE" desc="אימון דיבור: הכנה, 90 שניות דיבור, הקלטה, השמעה והערכה עצמית שקופה." />
      <div className="segmented" role="tablist" style={{ marginBottom: 16 }}>
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} aria-pressed={tab === t.id} onClick={() => navigate(`/cobe?tab=${t.id}`)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'practice' && <Practice />}
      {tab === 'personal' && <PersonalAnswers />}
      {tab === 'phrases' && <Phrases />}
      {tab === 'history' && <History />}
    </div>
  );
}

function Practice() {
  const { data } = useApp();
  const [kind, setKind] = useState<'all' | 'personal' | 'scenario'>('all');
  const [active, setActive] = useState<{ prompt: CobePrompt; n: number } | null>(null);
  const lastUse = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of data.cobeSessions) m.set(c.promptId, c.at);
    return m;
  }, [data.cobeSessions]);
  const list = COBE_PROMPTS.filter((p) => kind === 'all' || p.kind === kind);
  const suggested = [...list].sort((a, b) => (lastUse.get(a.id) ?? '').localeCompare(lastUse.get(b.id) ?? ''))[0];

  if (active) {
    return (
      <div className="stack" style={{ maxWidth: 720 }}>
        <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setActive(null)}>
          <Icon name="arrowNext" /> חזרה לרשימת השאלות
        </button>
        <CobeDrill key={`${active.prompt.id}-${active.n}`} prompt={active.prompt} onFinished={() => setActive(null)} />
      </div>
    );
  }

  return (
    <div className="stack">
      <Notice icon="info">השאלות הן שאלות תרגול מקוריות. בשאלות התרחיש, תיאור כתוב מחליף את קטע הווידאו של הבחינה. כתבו קודם תשובות אישיות כדי להיעזר בהן בשלב ההכנה.</Notice>
      <div className="row between">
        <div className="segmented">
          {(['all', 'personal', 'scenario'] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'all' ? 'הכול' : k === 'personal' ? 'שאלות אישיות' : 'תיאור סרטון'}
            </button>
          ))}
        </div>
        {suggested && (
          <button className="btn primary" onClick={() => setActive({ prompt: suggested, n: Date.now() })}>
            <Icon name="mic" /> שאלה מומלצת
          </button>
        )}
      </div>
      <div className="card list">
        {list.map((p) => (
          <button key={p.id} className="list-item clickable" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--border)', textAlign: 'start', width: '100%' }} onClick={() => setActive({ prompt: p, n: Date.now() })}>
            <div className="grow">
              <EnBlock>{p.question}</EnBlock>
              <div className="tiny faint">
                {p.kind === 'scenario' ? 'תיאור סרטון' : COBE_TEMPLATES.find((t) => t.id === p.topic)?.titleHe} · רמה {p.difficulty}
                {lastUse.get(p.id) ? ` · תורגל ${formatDateHe(lastUse.get(p.id)!)}` : ''}
              </div>
            </div>
            <Icon name="arrow" size={18} className="faint" />
          </button>
        ))}
      </div>
    </div>
  );
}

function PersonalAnswers() {
  const { data, apply, toast } = useApp();
  const [editing, setEditing] = useState<{ topic: CobeTopicId; id: string | null; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<PersonalAnswer | null>(null);

  const save = () => {
    if (!editing) return;
    const text = editing.text.trim();
    if (!text) return;
    apply((d, now) => {
      const existing = editing.id ? d.cobeAnswers.find((a) => a.id === editing.id) : null;
      const cobeAnswers = existing
        ? d.cobeAnswers.map((a) => (a.id === existing.id ? { ...a, text, updatedAt: now.toISOString() } : a))
        : [...d.cobeAnswers, { id: uid('pa'), topic: editing.topic, text, updatedAt: now.toISOString() }];
      return finalize({ ...d, cobeAnswers }, now);
    });
    setEditing(null);
    toast('התשובה נשמרה במכשיר', 'success');
  };

  return (
    <div className="stack">
      <Notice icon="shield">כתבו רק עובדות אמיתיות עליכם. האפליקציה אינה ממציאה פרטים אישיים. התשובות נשמרות במכשיר בלבד, וניתן לערוך או למחוק אותן בכל עת.</Notice>
      {COBE_TEMPLATES.map((t) => {
        const answers = data.cobeAnswers.filter((a) => a.topic === t.id);
        return (
          <div key={t.id} className="card stack" style={{ gap: 10 }}>
            <div className="row between">
              <div>
                <div style={{ fontWeight: 650 }}>{t.titleHe}</div>
                <EnBlock className="small muted">{t.question}</EnBlock>
              </div>
              <button className="btn sm" onClick={() => setEditing({ topic: t.id, id: null, text: '' })}>
                <Icon name="plus" /> {answers.length ? 'תשובה נוספת' : 'כתיבת תשובה'}
              </button>
            </div>
            <p className="tiny faint">{t.guidanceHe}</p>
            {answers.map((a) => (
              <div key={a.id} className="card" style={{ background: 'var(--surface-2)' }}>
                <EnBlock as="p">{a.text}</EnBlock>
                <div className="row between" style={{ marginTop: 8 }}>
                  <span className="tiny faint">עודכן {formatDateHe(a.updatedAt)}</span>
                  <div className="row" style={{ gap: 6 }}>
                    <button className="icon-btn" aria-label="עריכה" onClick={() => setEditing({ topic: a.topic, id: a.id, text: a.text })}>
                      <Icon name="edit" />
                    </button>
                    <button className="icon-btn" aria-label="מחיקה" onClick={() => setConfirmDel(a)}>
                      <Icon name="trash" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        );
      })}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing ? COBE_TEMPLATES.find((t) => t.id === editing.topic)!.titleHe : ''}>
        {editing && (
          <div className="stack">
            <div>
              <div className="label" style={{ marginBottom: 6 }}>מבנה מוצע — השלימו בפרטים אמיתיים שלכם:</div>
              <ul className="en-block small" dir="ltr" style={{ margin: 0, paddingInlineStart: 18 }}>
                {COBE_TEMPLATES.find((t) => t.id === editing.topic)!.frames.map((f) => (
                  <li key={f}>
                    <button className="btn ghost sm" style={{ padding: '0 4px', minHeight: 30 }} onClick={() => setEditing({ ...editing, text: (editing.text ? editing.text + ' ' : '') + f })}>
                      {f}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="tiny faint">לחיצה על משפט מוסיפה אותו לטקסט. החליפו את ___ במידע שלכם.</p>
            </div>
            <textarea className="textarea en-block" dir="ltr" lang="en" style={{ minHeight: 160 }} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} aria-label="התשובה באנגלית" />
            {editing.text.includes('___') && <Notice kind="warn">עדיין יש בטקסט מקומות ריקים (___).</Notice>}
            <button className="btn primary" onClick={save} disabled={!editing.text.trim()}>
              שמירה
            </button>
          </div>
        )}
      </Modal>

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)} title="מחיקת תשובה">
        <div className="stack">
          <p>למחוק את התשובה לצמיתות מהמכשיר?</p>
          <div className="row">
            <button
              className="btn danger"
              onClick={() => {
                const id = confirmDel?.id;
                apply((d) => ({ ...d, cobeAnswers: d.cobeAnswers.filter((a) => a.id !== id) }));
                setConfirmDel(null);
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

function Phrases() {
  return (
    <div className="grid-2">
      {PHRASE_GROUPS.map((g) => (
        <div key={g.id} className="card">
          <div className="card-title">{g.titleHe}</div>
          <div className="list">
            {g.phrases.map((p) => (
              <div key={p.en} className="list-item" style={{ minHeight: 48 }}>
                <span className="grow en-block" dir="ltr" lang="en" style={{ fontWeight: 500 }}>
                  {p.en}
                </span>
                <span className="small muted">{p.he}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function History() {
  const { data } = useApp();
  const list = [...data.cobeSessions].reverse();
  if (!list.length) return <div className="card empty">עדיין אין אימוני דיבור. התחילו בלשונית "אימון דיבור".</div>;
  const avg = Math.round(list.reduce((s, c) => s + c.score, 0) / list.length);
  return (
    <div className="stack">
      <div className="grid-4">
        <div className="card stat">
          <span className="stat-label">אימונים</span>
          <span className="stat-value">{list.length}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">ממוצע הערכה עצמית</span>
          <span className="stat-value">{avg}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">שיא</span>
          <span className="stat-value">{data.records.bestCobeScore}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">עם הקלטה</span>
          <span className="stat-value">{list.filter((c) => c.recorded).length}</span>
        </div>
      </div>
      <div className="card list">
        {list.map((c) => (
          <div key={c.id} className="list-item">
            <div className="grow">
              <EnBlock className="small">{COBE_PROMPT_BY_ID[c.promptId]?.question ?? c.promptId}</EnBlock>
              <div className="tiny faint">
                {formatDateHe(c.at)} · <span className="num">{Math.round(c.speakingMs / 1000)}</span> שניות{c.transcriptWords ? ` · ${c.transcriptWords} מילים בתמלול` : ''}
              </div>
            </div>
            <span className={`badge ${c.score >= 67 ? 'success' : ''}`}>
              <span className="num">{c.score}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
