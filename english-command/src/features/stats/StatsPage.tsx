import { useMemo, useState } from 'react';
import type { Domain } from '../../types';
import { DOMAINS } from '../../types';
import { useApp } from '../../state/context';
import { computeReadiness, EVIDENCE_TARGET, READINESS_WEIGHTS } from '../../engine/readiness';
import { CONFIDENCE_LABELS, DOMAIN_HE } from '../../engine/adaptive';
import { dailySeries, sessionsByKind, skillBreakdown } from '../../engine/stats';
import { displayStreak } from '../../engine/xp';
import { CATEGORY_LABELS } from '../../content/mechanisms';
import { SKILL_LABELS } from '../../content/questionTypes';
import { dayKey, formatDuration } from '../../lib/dates';
import { BarChart } from '../../ui/BarChart';
import { Bar, PageHead, Pct, Notice } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';

const DOMAIN_EN: Record<Domain, string> = { vocabulary: 'Vocabulary', reading: 'Reading Comprehension', logic: 'Question Logic', cobe: 'COBE' };

function skillLabel(skill: string): string {
  if (skill in SKILL_LABELS) return SKILL_LABELS[skill as keyof typeof SKILL_LABELS].he;
  if (skill in CATEGORY_LABELS) return CATEGORY_LABELS[skill as keyof typeof CATEGORY_LABELS].he;
  if (skill.startsWith('qtype:')) return `זיהוי שאלת ${SKILL_LABELS[skill.slice(6) as keyof typeof SKILL_LABELS]?.he ?? ''}`;
  if (skill === 'vocab-review') return 'חזרת מילים';
  if (skill === 'speaking') return 'דיבור';
  return skill;
}

export function StatsPage() {
  const { data } = useApp();
  const now = useMemo(() => new Date(), []);
  const [domain, setDomain] = useState<Domain | 'all'>('all');
  const readiness = useMemo(() => computeReadiness(data.attempts, now), [data.attempts, now]);
  const series = dailySeries(data.attempts, domain, 14, now);
  const weak = skillBreakdown(data.attempts, domain === 'all' ? undefined : domain).slice(0, 6);
  const sessions = sessionsByKind(data.sessions);
  const totalMs = Object.values(data.daily).reduce((s, d) => s + d.activeMs, 0);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <PageHead kicker="STATISTICS" title="סטטיסטיקה" desc="כל המדדים מחושבים מהתרגול שלכם במכשיר הזה בלבד." />

      {data.attempts.length === 0 && <Notice>עדיין אין נתוני תרגול. הנתונים יופיעו כאן אחרי התשובות הראשונות.</Notice>}

      <div className="grid-2">
        {readiness.domains.map((d) => (
          <div key={d.domain} className="card stack" style={{ gap: 8 }}>
            <div className="card-title" style={{ margin: 0 }}>
              <span>
                {DOMAIN_HE[d.domain]} <span className="en tiny faint">· {DOMAIN_EN[d.domain]}</span>
              </span>
              <span className={`badge ${d.stats.confidence === 'none' ? '' : 'gold'}`}>{CONFIDENCE_LABELS[d.stats.confidence]}</span>
            </div>
            <div className="row" style={{ gap: 24 }}>
              <div className="stat">
                <span className="stat-label">דיוק אחרון</span>
                <span className="stat-value">
                  <Pct v={d.stats.accuracy} />
                </span>
              </div>
              <div className="stat">
                <span className="stat-label">ניסיונות</span>
                <span className="stat-value">{d.stats.attempts}</span>
              </div>
              <div className="stat">
                <span className="stat-label">זמן תגובה חציוני</span>
                <span className="stat-value">{d.stats.medianResponseMs === null ? '—' : `${(d.stats.medianResponseMs / 1000).toFixed(1)}s`}</span>
              </div>
            </div>
            <div className="small muted">
              מגמה:{' '}
              {d.stats.trend === null ? (
                'נדרשים 20 ניסיונות'
              ) : (
                <span className={d.stats.trend > 0.02 ? 'success-text' : d.stats.trend < -0.02 ? 'danger-text' : ''}>
                  {d.stats.trend > 0.02 ? 'שיפור' : d.stats.trend < -0.02 ? 'ירידה' : 'יציבה'} (<span className="num">{d.stats.trend > 0 ? '+' : ''}{Math.round(d.stats.trend * 100)}%</span> בעשר האחרונות)
                </span>
              )}
              {' · '}שימוש ברמזים: <Pct v={d.stats.hintRate} />
              {d.stats.repeatedMistakes > 0 && <> · <span className="danger-text">{d.stats.repeatedMistakes} פריטים עם טעויות חוזרות</span></>}
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="row between" style={{ marginBottom: 10 }}>
          <div className="card-title" style={{ margin: 0 }}>מגמת דיוק — 14 ימים</div>
          <div className="chips">
            <button className="chip" aria-pressed={domain === 'all'} onClick={() => setDomain('all')}>
              הכול
            </button>
            {DOMAINS.map((d) => (
              <button key={d} className="chip" aria-pressed={domain === d} onClick={() => setDomain(d)}>
                {DOMAIN_HE[d]}
              </button>
            ))}
          </div>
        </div>
        <BarChart
          title={`דיוק יומי · ${domain === 'all' ? 'כל התחומים' : DOMAIN_HE[domain]}`}
          data={series.map((p) => ({ key: p.day, label: p.day.slice(5).split('-').reverse().join('/'), value: p.accuracy, detail: p.total ? `${Math.round((p.accuracy ?? 0) * 100)}% דיוק · ${p.total} תשובות` : 'אין תרגול' }))}
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">תחומי חולשה</div>
          {weak.length === 0 ? (
            <p className="small muted">נדרשים לפחות 3 ניסיונות בכל מיומנות כדי לזהות חולשות.</p>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {weak.map((w) => (
                <div key={w.skill}>
                  <div className="row between small" style={{ marginBottom: 4 }}>
                    <span>{skillLabel(w.skill)}</span>
                    <span className="muted">
                      <Pct v={w.accuracy} /> · <span className="num">{w.total}</span> ניסיונות
                    </span>
                  </div>
                  <Bar value={w.accuracy} className="thin" label={skillLabel(w.skill)} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-title">פעילות ושיאים</div>
          <table className="table">
            <tbody>
              <tr><td>ספרינטים שהושלמו</td><td className="num">{sessions.sprint}</td></tr>
              <tr><td>סבבי זירה</td><td className="num">{sessions.arena}</td></tr>
              <tr><td>קטעי קריאה שהושלמו</td><td className="num">{sessions.unseen}</td></tr>
              <tr><td>אימוני COBE</td><td className="num">{sessions.cobe}</td></tr>
              <tr><td>סשנים של חזרת מילים</td><td className="num">{sessions['vocab-review']}</td></tr>
              <tr><td>זמן אימון מצטבר</td><td className="num">{formatDuration(totalMs)}</td></tr>
              <tr><td>רצף נוכחי / שיא</td><td className="num">{displayStreak(data.streak, dayKey(now))} / {data.streak.best}</td></tr>
              <tr><td>רצף שיא בזירה</td><td className="num">{data.records.bestArenaStreak}</td></tr>
              <tr><td>ציון שיא בקטע קריאה</td><td className="num">{data.records.bestUnseenScore}%</td></tr>
              <tr><td>ספרינט מהיר ביותר</td><td className="num">{data.records.fastestSprintMs ? formatDuration(data.records.fastestSprintMs) : '—'}</td></tr>
              <tr><td>שיא XP ביום</td><td className="num">{data.records.bestDayXp}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span>איך מחושבת המוכנות המשוערת ({readiness.value}/100)</span>
          <a href="#/achievements" className="tiny">
            <Icon name="trophy" size={12} /> הישגים
          </a>
        </div>
        <p className="small muted" style={{ marginBottom: 10 }}>
          לכל תחום: שליטה משוערת (דיוק משוקלל לפי עדכניות, עם החלקה סטטיסטית כך שתשובה אחת אינה נחשבת שליטה) × כיסוי (כמות הראיות ביחס ליעד). המוכנות היא סכום משוקלל. זו הערכה פנימית — לא ציון רשמי ולא תחזית לציון הבגרות.
        </p>
        <table className="table">
          <thead>
            <tr>
              <th>תחום</th>
              <th>משקל</th>
              <th>שליטה</th>
              <th>כיסוי</th>
              <th>תרומה</th>
            </tr>
          </thead>
          <tbody>
            {readiness.domains.map((d) => (
              <tr key={d.domain}>
                <td>{DOMAIN_HE[d.domain]}</td>
                <td className="num">{Math.round(READINESS_WEIGHTS[d.domain] * 100)}%</td>
                <td className="num">{d.stats.attempts ? `${Math.round(d.stats.mastery * 100)}%` : '—'}</td>
                <td className="num">
                  {d.stats.attempts}/{EVIDENCE_TARGET[d.domain]}
                </td>
                <td className="num">{(d.weight * d.score * 100).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
