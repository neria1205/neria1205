import { t } from '../i18n';
import { useStore } from '../store';
import { player } from '../selectors';
import { partiesFromGame } from '@ipg/engine';

export function Summary() {
  const s = useStore((x) => x.state)!;
  const { go, doExport } = useStore();
  const p = player(s);
  const kn = Object.values(s.elections).find((e) => e.kind === 'knesset');
  const elected = kn?.elected?.includes(p.id);
  const moments = s.log
    .filter(
      (e) =>
        e.visibility !== 'hidden' &&
        e.actors.includes(p.id) &&
        ['broke_promise', 'primaries_result', 'election_result', 'event_resolved'].includes(e.type),
    )
    .slice(-8);
  const mems = Object.values(s.memories);
  const helped = mems.filter(
    (m) =>
      m.aboutId === p.id &&
      (m.kind === 'helped' || m.kind === 'kept_promise' || m.kind === 'saved_in_crisis'),
  ).length;
  const betrayed = mems.filter(
    (m) => m.aboutId === p.id && (m.kind === 'broke_promise' || m.kind === 'betrayed'),
  ).length;
  return (
    <main className="page narrow stack">
      <h1>{t('summary.title')}</h1>
      <div className="card">
        <strong>{elected ? t('summary.outcomeIn') : t('summary.outcomeOut')}</strong>
      </div>
      <div className="card">
        <h2>{t('summary.career')}</h2>
        <ul className="list">
          {p.positions.map((x, i) => (
            <li key={i}>
              {t(`summary.pos.${x.kind}`)} · {t('common.week')} {x.fromWeek}
              {x.toWeek !== undefined ? `–${x.toWeek}` : ''}
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        <h2>{t('summary.moments')}</h2>
        {moments.length === 0 ? (
          <p className="muted">{t('summary.none')}</p>
        ) : (
          <ul className="list">
            {moments.map((e) => (
              <li key={e.id}>
                {String(s.news.find((n) => n.eventId === e.id)?.headline ?? t(`ui.evt.${e.type}`))}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="card">
        <p>
          {t('summary.helped')}: {helped}
        </p>
        <p>
          {t('summary.betrayed')}: {betrayed}
        </p>
      </div>
      <div className="row">
        <button className="btn primary" onClick={() => go('start')}>
          {t('summary.newGame')}
        </button>
        <button className="btn" onClick={doExport}>
          {t('summary.export')}
        </button>
        {partiesFromGame(s) && (
          <button
            className="btn primary"
            onClick={() => useStore.getState().openCoalition(partiesFromGame(s)!)}
          >
            {t('coal.open')}: {t('coal.fromGame')}
          </button>
        )}
      </div>
    </main>
  );
}
