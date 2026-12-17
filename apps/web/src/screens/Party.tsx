import { BALANCE, forecastPlayer } from '@ipg/engine';
import { t, fmt } from '../i18n';
import { useStore } from '../store';
import { player, playerParty } from '../selectors';

export function Party() {
  const s = useStore((x) => x.state)!;
  const { selectChar, setTab, preset } = useStore();
  const party = playerParty(s);
  const p = player(s);
  if (!party)
    return (
      <section className="stack">
        <h2>{t('party.title')}</h2>
        <p>{t('party.joinFirst')}</p>
        <button className="btn primary" onClick={() => preset('join_party')}>
          {t('actions.title')}
        </button>
      </section>
    );
  const leader = s.characters[party.leaderId];
  const camps = party.campIds.map((id) => s.camps[id]).filter(Boolean);
  const f = forecastPlayer(s);
  const mine = s.candidacies.filter((c) => c.characterId === p.id);
  const pw = s.clock.primariesWeek[party.id];
  const poll = s.polls[s.polls.length - 1];
  return (
    <section className="stack">
      <h2>
        <i className="dot" style={{ background: party.color }} /> {party.name}
      </h2>
      <div className="card">
        <dl className="grid">
          <dt>{t('party.leader')}</dt>
          <dd>
            {leader && (
              <button
                className="link"
                onClick={() => {
                  selectChar(leader.id);
                  setTab('people');
                }}
              >
                {leader.name}
              </button>
            )}
          </dd>
          <dt>{t('party.members')}</dt>
          <dd>{fmt(party.members)}</dd>
          <dt>{t('party.cohesion')}</dt>
          <dd>{fmt(party.cohesion)}</dd>
          <dt>{t('party.brand')}</dt>
          <dd>{fmt(party.brand)}</dd>
          <dt>{t('ui.partyStrength')}</dt>
          <dd>{poll ? t('ui.seatLine', { n: poll.seats[party.id] ?? 0 }) : t('ui.noPoll')}</dd>
          <dt>{t('ui.seatTarget')}</dt>
          <dd>{party.seatTarget}</dd>
        </dl>
        <p className="muted">{t(`party.types.${party.type}`)}</p>
      </div>
      <div className="card">
        <h3>{t('party.camps')}</h3>
        <ul className="list">
          {camps.map(
            (c) =>
              c && (
                <li key={c.id} className="row">
                  <span>{c.name}</span>
                  <span className="muted">
                    {t('party.strength')} {fmt(c.strength)}
                  </span>
                </li>
              ),
          )}
        </ul>
        <p className="muted">{t('party.campNote')}</p>
      </div>
      <div className="card">
        <h3>{t('party.schedule')}</h3>
        <ul className="list">
          <li>
            {t('party.central')}: {t('common.week')} {BALANCE.centralCommitteeWeek}
          </li>
          <li>
            {t('party.chair')}: {t('common.week')} {BALANCE.branchChairWeek}
          </li>
          {pw !== undefined && (
            <li>
              {t('party.primaries')}: {t('common.week')} {pw}
            </li>
          )}
          <li>
            {t('ui.electionWeek')}: {t('common.week')} {s.clock.electionWeek}
          </li>
        </ul>
      </div>
      <div className="card">
        <h3>{t('party.yourCandidacies')}</h3>
        {mine.length === 0 ? (
          <p className="muted">{t('party.noCandidacies')}</p>
        ) : (
          <ul className="list">
            {mine.map((c, i) => (
              <li key={i}>{t(`ui.kinds.${c.kind}`)}</li>
            ))}
          </ul>
        )}
        <button className="btn" onClick={() => preset('run_for_office')}>
          {t('party.register')}
        </button>
      </div>
      {f && (
        <div className="card">
          <h3>{t('party.forecast')}</h3>
          <p>{t('party.forecastText', { n: f.slot, lo: f.lo, hi: f.hi })}</p>
        </div>
      )}
    </section>
  );
}
