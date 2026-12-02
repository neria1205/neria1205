import { useMemo, useState } from 'react';
import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { Icon } from '../../ui/Icon';
import { Bar, Modal, Ring, Pct } from '../../ui/primitives';
import { BarChart } from '../../ui/BarChart';
import { computeReadiness } from '../../engine/readiness';
import { CONFIDENCE_LABELS, DOMAIN_HE } from '../../engine/adaptive';
import { displayStreak, getDaily, rankFor } from '../../engine/xp';
import { dueQueue } from '../../engine/srs';
import { recommend } from '../../engine/recommend';
import { dailySeries } from '../../engine/stats';
import { ACHIEVEMENTS } from '../../engine/achievements';
import { basicsProgress, nextBasicsLesson } from '../../engine/basics';
import type { Level } from '../../types';
import { dayKey, daysBetween, isValidDayKey, parseDay } from '../../lib/dates';

export function Dashboard() {
  const { data, apply } = useApp();
  const now = useMemo(() => new Date(), []);
  const today = dayKey(now);
  const readiness = useMemo(() => computeReadiness(data.attempts, now), [data.attempts, now]);
  const rank = rankFor(data.xp.total);
  const streak = displayStreak(data.streak, today);
  const daily = getDaily(data, today);
  const due = dueQueue(data.vocab, now).length;
  const recs = recommend(data, now);
  const series = dailySeries(data.attempts, 'all', 7, now);
  const [dateOpen, setDateOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState(data.profile.examDate ?? '');

  const daysLeft = data.profile.examDate ? daysBetween(today, data.profile.examDate) : null;
  const minutes = Math.floor(daily.activeMs / 60000);
  const target = data.profile.dailyTargetMinutes;
  const missionDone = daily.sprints > 0;
  const recentAch = ACHIEVEMENTS.filter((a) => data.achievements[a.id])
    .sort((a, b) => Date.parse(data.achievements[b.id]) - Date.parse(data.achievements[a.id]))
    .slice(0, 3);

  const saveDate = () => {
    const v = dateDraft && isValidDayKey(dateDraft) ? dateDraft : null;
    apply((d) => ({ ...d, profile: { ...d.profile, examDate: v } }));
    setDateOpen(false);
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <header className="page-head" style={{ marginBottom: 4 }}>
        <div>
          <span className="page-kicker">COMMAND CENTER</span>
          <h1 className="page-title">{data.profile.displayName ? `שלום, ${data.profile.displayName}` : 'מרכז הפיקוד'}</h1>
          <p className="page-desc en" style={{ letterSpacing: '0.2em', fontSize: '0.72rem' }}>
            TRAIN. ANALYZE. MASTER.
          </p>
        </div>
      </header>

      <StartCard />

      <section className="card gold">
        <div className="row" style={{ gap: 20, alignItems: 'center' }}>
          <Ring value={readiness.value / 100} label={`מוכנות משוערת ${readiness.value} אחוז`}>
            <div>
              <div className="hero-number" style={{ fontSize: '2.4rem' }}>{readiness.value}</div>
              <div className="tiny faint">מתוך 100</div>
            </div>
          </Ring>
          <div className="stack" style={{ flex: 1, minWidth: 200, gap: 8 }}>
            <div className="card-title" style={{ margin: 0 }}>
              <span>מוכנות משוערת</span>
              <span className={`badge ${readiness.confidence === 'none' ? '' : 'gold'}`}>{CONFIDENCE_LABELS[readiness.confidence]}</span>
            </div>
            <p className="small muted">
              הערכה פנימית המבוססת על {readiness.totalAttempts} תשובות שתרגלתם באפליקציה. זו אינה תחזית רשמית של ציון הבגרות.
            </p>
            {readiness.totalAttempts === 0 && <p className="small">התחילו לתרגל כדי שהמערכת תוכל להעריך את המוכנות שלכם.</p>}
            <button className="btn primary lg" onClick={() => navigate('/sprint')}>
              <Icon name="bolt" /> {data.activeSprint ? 'המשך אימון' : 'התחל אימון'}
            </button>
          </div>
        </div>
      </section>

      <section className="grid-4">
        <div className="card stat">
          <span className="stat-label">דרגה</span>
          <span style={{ fontWeight: 650, fontSize: '1.05rem' }}>{rank.current.he}</span>
          <span className="tiny faint en">{rank.current.en}</span>
          <Bar value={rank.progress} className="thin" label="התקדמות לדרגה הבאה" />
          <span className="tiny faint">{rank.next ? <>עוד <span className="num">{rank.next.min - data.xp.total}</span> XP ל{rank.next.he}</> : 'הדרגה הגבוהה ביותר'}</span>
        </div>
        <div className="card stat">
          <span className="stat-label">XP</span>
          <span className="stat-value">{data.xp.total.toLocaleString('en-US')}</span>
          <span className="tiny faint">היום: <span className="num">{daily.xp}</span></span>
        </div>
        <div className="card stat">
          <span className="stat-label">רצף ימים</span>
          <span className="stat-value">
            <Icon name="flame" size={22} className="gold-text" /> {streak}
          </span>
          <span className="tiny faint">שיא: <span className="num">{data.streak.best}</span></span>
        </div>
        <button className="card stat clickable" style={{ textAlign: 'start', color: 'inherit' }} onClick={() => setDateOpen(true)} aria-label="הגדרת תאריך בחינה">
          <span className="stat-label">ספירה לאחור לבחינה</span>
          {daysLeft === null ? (
            <span className="small gold-text" style={{ marginTop: 6 }}>הגדירו תאריך בחינה</span>
          ) : daysLeft >= 0 ? (
            <>
              <span className="stat-value">{daysLeft}</span>
              <span className="tiny faint">ימים · {parseDay(data.profile.examDate!).toLocaleDateString('he-IL')}</span>
            </>
          ) : (
            <span className="small muted">תאריך הבחינה עבר — עדכנו</span>
          )}
        </button>
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-title">
            <span>המשימה היומית</span>
            {missionDone ? <span className="badge success">הושלמה</span> : <span className="badge">פתוחה</span>}
          </div>
          <div className="stack" style={{ gap: 10 }}>
            <div className="row between small">
              <span>זמן אימון היום</span>
              <span className="num">
                {minutes}/{target} דק׳
              </span>
            </div>
            <Bar value={minutes / target} label="זמן אימון מול יעד" />
            <div className="list">
              <div className="list-item">
                <Icon name={missionDone ? 'check' : 'bolt'} size={18} className={missionDone ? 'success-text' : 'gold-text'} />
                <span className="grow small">השלמת ספרינט יומי</span>
              </div>
              <div className="list-item">
                <Icon name={due === 0 ? 'check' : 'layers'} size={18} className={due === 0 ? 'success-text' : 'gold-text'} />
                <span className="grow small">{due === 0 ? 'אין מילים שממתינות לחזרה' : `${due} מילים ממתינות לחזרה`}</span>
              </div>
              <div className="list-item">
                <Icon name="target" size={18} className="gold-text" />
                <span className="grow small">
                  תשובות היום: <span className="num">{daily.answers}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>חולשות לפי תחום</span>
            <a href="#/stats" className="tiny">פירוט</a>
          </div>
          <div className="stack" style={{ gap: 12 }}>
            {readiness.domains.map((d) => (
              <div key={d.domain}>
                <div className="row between small" style={{ marginBottom: 4 }}>
                  <span>
                    {DOMAIN_HE[d.domain]} {readiness.weakest === d.domain && <span className="badge danger">החלש ביותר</span>}
                  </span>
                  <span className="muted">
                    {d.stats.attempts < 5 ? <span className="tiny">אין מספיק נתונים ({d.stats.attempts})</span> : <Pct v={d.stats.accuracy} />}
                  </span>
                </div>
                <Bar value={d.stats.attempts < 5 ? 0 : d.stats.accuracy ?? 0} className="thin" label={`דיוק ב${DOMAIN_HE[d.domain]}`} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-title">
          <span>המלצות אימון</span>
          <span className="tiny faint">מבוסס על הנתונים שלכם</span>
        </div>
        <div className="list">
          {recs.map((r) => (
            <a key={r.id} href={`#${r.route}`} className="list-item clickable" style={{ color: 'inherit', textDecoration: 'none' }}>
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{r.title}</div>
                <div className="small muted">למה: {r.reason}</div>
              </div>
              <Icon name="arrow" size={18} className="faint" />
            </a>
          ))}
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-title">
            <span>ביצועים אחרונים</span>
          </div>
          {data.attempts.length === 0 ? (
            <p className="empty small">עדיין אין נתוני תרגול.</p>
          ) : (
            <BarChart
              title="דיוק יומי — 7 הימים האחרונים"
              data={series.map((p) => ({
                key: p.day,
                label: p.day.slice(5).split('-').reverse().join('/'),
                value: p.accuracy,
                detail: p.total ? `${Math.round((p.accuracy ?? 0) * 100)}% דיוק · ${p.total} תשובות` : 'אין תרגול',
              }))}
            />
          )}
        </div>
        <div className="card">
          <div className="card-title">
            <span>הישגים אחרונים</span>
            <a href="#/achievements" className="tiny">כל ההישגים</a>
          </div>
          {recentAch.length === 0 ? (
            <p className="empty small">ההישג הראשון מחכה לתשובה הראשונה שלכם.</p>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {recentAch.map((a) => (
                <div key={a.id} className="ach unlocked">
                  <span className="ach-icon">
                    <Icon name="trophy" />
                  </span>
                  <div>
                    <div style={{ fontWeight: 600 }}>{a.title}</div>
                    <div className="tiny faint">{a.description}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <Modal open={dateOpen} onClose={() => setDateOpen(false)} title="תאריך הבחינה">
        <div className="stack">
          <div className="field">
            <label htmlFor="exam-date">התאריך משמש לספירה לאחור ולהמלצות בלבד</label>
            <input id="exam-date" type="date" className="input" value={dateDraft} min={today} onChange={(e) => setDateDraft(e.target.value)} />
          </div>
          <div className="row">
            <button className="btn primary" onClick={saveDate}>
              שמירה
            </button>
            {data.profile.examDate && (
              <button
                className="btn ghost"
                onClick={() => {
                  setDateDraft('');
                  apply((d) => ({ ...d, profile: { ...d.profile, examDate: null } }));
                  setDateOpen(false);
                }}
              >
                הסרת תאריך
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

const LEVELS: { id: Level; title: string; desc: string }[] = [
  { id: 'beginner', title: 'מתחיל מאפס', desc: 'קשה לי לקרוא באנגלית. רוצה להתחיל מהאותיות.' },
  { id: 'basic', title: 'יודע קצת', desc: 'מכיר אותיות ומילים בסיסיות, אבל חסר לי הרבה.' },
  { id: 'exam', title: 'מוכן לחומר בגרות', desc: 'קורא משפטים פשוטים ורוצה לתרגל לבחינה.' },
];

/** First-run level choice, then the from-zero track card for beginners. */
function StartCard() {
  const { data, apply } = useApp();
  const level = data.profile.level;
  if (!level) {
    return (
      <section className="card gold stack" aria-labelledby="lvl-h">
        <h2 id="lvl-h" style={{ fontSize: '1.2rem', margin: 0 }}>
          מאיפה מתחילים?
        </h2>
        <p className="small muted" style={{ margin: 0 }}>
          בחרו את הרמה שלכם עכשיו. אפשר לשנות אותה בכל רגע בהגדרות.
        </p>
        <div className="level-choice">
          {LEVELS.map((l) => (
            <button
              key={l.id}
              className="option"
              onClick={() => {
                apply((d) => ({ ...d, profile: { ...d.profile, level: l.id } }));
                if (l.id !== 'exam') navigate('/basics');
              }}
            >
              <span className="grow">
                <span style={{ display: 'block', fontWeight: 650 }}>{l.title}</span>
                <span className="small muted">{l.desc}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    );
  }
  if (level === 'exam') {
    return (
      <section className="card row between" style={{ gap: 12 }}>
        <span className="small">רוצה לחזק את הבסיס? יש מסלול מאפס: אותיות, מילים ודקדוק.</span>
        <button className="btn sm" onClick={() => navigate('/basics')}>
          <Icon name="star" /> למסלול מאפס
        </button>
      </section>
    );
  }
  const next = nextBasicsLesson(data);
  const { passed, total } = basicsProgress(data);
  if (!next) return null;
  return (
    <section className="card gold stack" style={{ gap: 10 }} aria-labelledby="track-h">
      <div className="row between">
        <div>
          <h2 id="track-h" style={{ fontSize: '1.15rem', margin: 0 }}>
            המסלול שלך: מאפס לבגרות
          </h2>
          <div className="small muted">
            <span className="num">{passed}</span> מתוך <span className="num">{total}</span> שיעורים · הבא: {next.title}
          </div>
        </div>
        <button className="btn primary lg" onClick={() => navigate(`/basics/${next.id}`)}>
          <Icon name="play" /> {passed === 0 ? 'מתחילים' : 'לשיעור הבא'}
        </button>
      </div>
      <Bar value={passed / total} label="התקדמות במסלול מאפס" />
      <p className="tiny faint" style={{ margin: 0 }}>
        מומלץ לסיים את המסלול לפני הספרינט והזירה, כי הם בנויים על חומר ברמת בגרות.
      </p>
    </section>
  );
}
