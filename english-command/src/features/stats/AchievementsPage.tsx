import { useApp } from '../../state/context';
import { ACHIEVEMENTS } from '../../engine/achievements';
import { RANKS, rankFor, XP_RULES } from '../../engine/xp';
import { formatDateHe } from '../../lib/dates';
import { Bar, PageHead } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';

export function AchievementsPage() {
  const { data } = useApp();
  const rank = rankFor(data.xp.total);
  const unlocked = ACHIEVEMENTS.filter((a) => data.achievements[a.id]).length;
  return (
    <div className="stack" style={{ gap: 16 }}>
      <PageHead kicker="ACHIEVEMENTS" title="הישגים ודרגות" desc={`${unlocked} מתוך ${ACHIEVEMENTS.length} הישגים נפתחו.`} />
      <div className="card">
        <div className="card-title">סולם הדרגות</div>
        <div className="grid-3">
          {RANKS.map((r, i) => (
            <div key={r.en} className={`ach ${i <= rank.index ? 'unlocked' : ''}`}>
              <span className="ach-icon">
                <Icon name="star" />
              </span>
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{r.he}</div>
                <div className="tiny faint">
                  <span className="en">{r.en}</span> · <span className="num">{r.min.toLocaleString('en-US')}</span> XP
                </div>
                {i === rank.index + 1 && <Bar value={rank.progress} className="thin" label="התקדמות לדרגה" />}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid-2">
        {ACHIEVEMENTS.map((a) => {
          const at = data.achievements[a.id];
          const p = a.progress(data);
          return (
            <div key={a.id} className={`ach ${at ? 'unlocked' : ''}`}>
              <span className="ach-icon">
                <Icon name="trophy" />
              </span>
              <div className="grow stack" style={{ gap: 4 }}>
                <div className="row between">
                  <span style={{ fontWeight: 600 }}>{a.title}</span>
                  <span className="tiny faint en">{a.titleEn}</span>
                </div>
                <span className="small muted">{a.description}</span>
                {at ? <span className="tiny gold-text">נפתח {formatDateHe(at)}</span> : <Bar value={p} className="thin" label={`התקדמות: ${a.title}`} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="card small muted">
        <div className="card-title">כללי XP</div>
        <ul style={{ margin: 0, paddingInlineStart: 20 }}>
          <li>תשובה נכונה: {XP_RULES.answerByDifficulty[1]}/{XP_RULES.answerByDifficulty[2]}/{XP_RULES.answerByDifficulty[3]} XP לפי רמת קושי; חצי עם רמז.</li>
          <li>אותו פריט מזכה ב-XP פעם אחת ביום; תשובה מהירה מ-{XP_RULES.minResponseMs / 1000} שניות נחשבת ניחוש ואינה מזכה.</li>
          <li>תקרה יומית של {XP_RULES.dailyAnswerCap} XP מתשובות בודדות.</li>
          <li>השלמת ספרינט: {XP_RULES.sprintComplete} XP, עד {XP_RULES.sprintBonusPerDay} פעמים ביום.</li>
          <li>קטע קריאה: {XP_RULES.unseenFirstCompletion} XP בהשלמה הראשונה בכל מצב, ועוד XP על שיפור בציון השיא.</li>
          <li>אימון COBE: {XP_RULES.cobeSession} XP לאימון של {XP_RULES.cobeMinSpeakingMs / 1000} שניות דיבור ומעלה, עד {XP_RULES.cobeSessionsPerDay} ביום.</li>
        </ul>
      </div>
    </div>
  );
}
