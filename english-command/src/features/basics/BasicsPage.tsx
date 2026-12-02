import { useApp } from '../../state/context';
import { navigate } from '../../state/router';
import { BASICS_KIND_LABEL, BASICS_STAGES } from '../../content/basics';
import { basicsProgress, lessonPassed, nextBasicsLesson } from '../../engine/basics';
import { canSpeak } from '../../lib/speech';
import { Bar, Notice, PageHead } from '../../ui/primitives';
import { Icon } from '../../ui/Icon';

export function BasicsPage() {
  const { data } = useApp();
  const next = nextBasicsLesson(data);
  const { passed, total } = basicsProgress(data);
  return (
    <div className="stack" style={{ gap: 16, maxWidth: 860 }}>
      <PageHead kicker="FROM ZERO" title="מסלול מאפס" desc="מאותיות ועד קטע קריאה ראשון בסגנון בחינה. כל שיעור: לומדים, מקשיבים, ואז תרגול קצר." />
      <div className="card gold stack" style={{ gap: 12 }}>
        <div className="row between">
          <div>
            <div className="small muted">ההתקדמות שלך</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>
              <span className="num">{passed}</span> / <span className="num">{total}</span> שיעורים
            </div>
          </div>
          {next ? (
            <button className="btn primary lg" onClick={() => navigate(`/basics/${next.id}`)}>
              <Icon name="play" /> {passed === 0 ? 'מתחילים' : 'לשיעור הבא'}
            </button>
          ) : (
            <button className="btn primary lg" onClick={() => navigate('/sprint')}>
              <Icon name="bolt" /> סיימת! לספרינט היומי
            </button>
          )}
        </div>
        <Bar value={total ? passed / total : 0} label="התקדמות במסלול" />
        {next && (
          <div className="small">
            הבא בתור: <strong>{next.title}</strong>
          </div>
        )}
      </div>
      {!canSpeak() && <Notice kind="warn">בדפדפן הזה אין השמעת קול, כך שלא תשמעו את ההגייה. ההגייה כתובה גם באותיות עבריות ליד כל מילה.</Notice>}
      <Notice icon="info">עוברים שיעור עם 70% ומעלה. אפשר לחזור על כל שיעור כמה שרוצים. המילים משיעורי המילים נכנסות לבנק המילים לחזרה מרווחת.</Notice>
      {BASICS_STAGES.map((stage) => {
        const done = stage.lessons.filter((l) => lessonPassed(data, l.id)).length;
        return (
          <section key={stage.id} className="card stack" style={{ gap: 10 }} aria-labelledby={`st-${stage.id}`}>
            <div className="row between">
              <div>
                <h2 id={`st-${stage.id}`} style={{ fontSize: '1.1rem', margin: 0 }}>
                  {stage.title}
                </h2>
                <div className="small muted">{stage.goal}</div>
              </div>
              <span className={`badge ${done === stage.lessons.length ? 'success' : ''}`}>
                <span className="num">
                  {done}/{stage.lessons.length}
                </span>
              </span>
            </div>
            <div className="path">
              {stage.lessons.map((l) => {
                const ok = lessonPassed(data, l.id);
                const isNext = next?.id === l.id;
                const best = data.basics[l.id]?.bestScore;
                return (
                  <button key={l.id} className={`path-item ${ok ? 'done' : ''} ${isNext ? 'next' : ''}`} onClick={() => navigate(`/basics/${l.id}`)}>
                    <span className="path-dot" aria-hidden>
                      {ok ? <Icon name="check" size={16} /> : isNext ? <Icon name="play" size={14} /> : '·'}
                    </span>
                    <span className="grow">
                      <span style={{ display: 'block', fontWeight: 600 }}>{l.title}</span>
                      <span className="tiny faint">
                        {BASICS_KIND_LABEL[l.kind]}
                        {best !== undefined ? ` · שיא ${best}%` : ''}
                        {isNext ? ' · הבא בתור' : ''}
                      </span>
                    </span>
                    <Icon name="arrow" size={16} className="faint" />
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
