import { t, fmt, fmtPct } from '../i18n';
import { LineChart } from '../components/Charts';
import { useCountUp } from '../components/useCountUp';
import { useStore } from '../store';
import {
  dateText,
  goalKey,
  lastPoll,
  money,
  player,
  playerParty,
  weeksToElection,
} from '../selectors';

function Kpi({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: number;
  sub?: string | undefined;
  color?: string | undefined;
}) {
  const v = useCountUp(value);
  return (
    <div className="kpi" style={color ? { borderInlineStartColor: color } : undefined}>
      <span className="muted">{label}</span>
      <strong>{fmt(v)}</strong>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
}

export function Dashboard() {
  const s = useStore((x) => x.state)!;
  const { endWeek, skip, setTab, skipNote, errorText } = useStore();
  const p = player(s);
  const r = p.resources;
  const party = playerParty(s);
  const pend = Object.keys(s.pendingDecisions).length;
  const poll = lastPoll(s);
  const rec = Object.values(p.publicImage.recognition);
  const heads = s.news.slice(-4).reverse();
  const weeks = [...new Set(s.polls.map((x) => x.week))].sort((a, b) => a - b).slice(-24);
  const avgSeats = (id: string, w: number): number => {
    const ps = s.polls.filter((x) => x.week === w);
    return ps.reduce((a, x) => a + (x.seats[id] ?? 0), 0) / Math.max(1, ps.length);
  };
  const topIds = poll
    ? Object.entries(poll.seats)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([id]) => id)
    : [];
  const series = topIds.map((id) => ({
    key: id,
    name: s.parties[id]?.shortName ?? '',
    color: s.parties[id]?.color ?? '#888',
    points: weeks.map((w) => avgSeats(id, w)),
  }));
  const mySeats = party && poll ? (poll.seats[party.id] ?? 0) : 0;
  const myPct = party && poll ? (poll.results[party.id] ?? 0) * 100 : 0;
  const prevPoll = s.polls.length > 1 ? s.polls[s.polls.length - 2] : undefined;
  const trend =
    party && poll && prevPoll ? (poll.seats[party.id] ?? 0) - (prevPoll.seats[party.id] ?? 0) : 0;
  return (
    <section className="stack">
      <div className="kpis">
        <Kpi
          label={t('cc.kpiSeats')}
          value={mySeats}
          sub={`${t('cc.trend')}: ${trend > 0 ? t('cc.up') : trend < 0 ? t('cc.down') : t('cc.flat')}`}
          color={party?.color}
        />
        <Kpi label={t('cc.kpiSupport')} value={myPct} sub="%" />
        <Kpi label={t('cc.kpiWeeks')} value={weeksToElection(s)} />
        <Kpi label={t('cc.kpiEvents')} value={pend} />
      </div>
      <div className="card chart-card">
        <h2>{t('cc.seatsChart')}</h2>
        {weeks.length >= 2 ? (
          <>
            <LineChart series={series} labels={weeks} />
            <ul className="legend">
              {series.map((x) => (
                <li key={x.key}>
                  <i className="dot" style={{ background: x.color }} />
                  {x.name}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="muted">{t('cc.noHistory')}</p>
        )}
      </div>
      <div className="card">
        <div className="row">
          <strong>{p.name}</strong>
          <span className="muted">{dateText(s.clock.dateISO)}</span>
        </div>
        <div className="row">
          <span>
            {t('common.week')} {s.clock.week}
          </span>
          <span>
            {weeksToElection(s) > 0
              ? t('ui.weeksLeft', { n: weeksToElection(s) })
              : t('dash.electionNow')}
          </span>
        </div>
        <div className="muted">{party ? party.name : t('dash.noParty')}</div>
      </div>
      <div className="card">
        <h2>{t('dash.resources')}</h2>
        <dl className="grid">
          <dt>{t('dash.tu')}</dt>
          <dd>{fmt(r.tu)}</dd>
          <dt>{t('dash.energy')}</dt>
          <dd>
            <meter min={0} max={100} value={r.energy} /> {fmt(r.energy)}
          </dd>
          <dt>{t('dash.money')}</dt>
          <dd>{money(r.money)}</dd>
          <dt>{t('dash.funds')}</dt>
          <dd>{money(r.campaignFunds)}</dd>
          <dt>{t('dash.pc')}</dt>
          <dd>{fmt(r.politicalCapital)}</dd>
          <dt>{t('dash.activists')}</dt>
          <dd>{fmt(r.activists)}</dd>
          <dt>{t('dash.members')}</dt>
          <dd>{fmt(r.recruitedMembers)}</dd>
          <dt>{t('dash.recognition')}</dt>
          <dd>{fmt(rec.reduce((a, b) => a + b, 0) / rec.length)}</dd>
        </dl>
      </div>
      <div className="card">
        <strong>{t('ui.goalLine')}:</strong> {t(`dash.goals.${goalKey(s)}`)}
      </div>
      {pend > 0 && (
        <div className="card warn">
          <span>
            {t('dash.pending')}: {pend}
          </span>
        </div>
      )}
      {errorText && (
        <p className="error" role="alert">
          {errorText}
        </p>
      )}
      {skipNote && (
        <p className="muted">
          {t('dash.skipStopped')}: {t(`skip.${skipNote}`)}
        </p>
      )}
      <div className="row">
        <button className="btn primary" disabled={pend > 0 || s.done} onClick={endWeek}>
          {t('dash.endWeek')}
        </button>
        <button className="btn" disabled={pend > 0 || s.done} onClick={skip}>
          {t('dash.skip')}
        </button>
      </div>
      {pend > 0 && <p className="muted">{t('dash.endWeekLocked')}</p>}
      <div className="card">
        <h2>{t('dash.headlines')}</h2>
        {heads.length === 0 ? (
          <p className="muted">{t('dash.noHeadlines')}</p>
        ) : (
          <ul className="list">
            {heads.map((n) => (
              <li key={n.id}>
                {n.headline} <span className="muted">· {n.outlet}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">{t('cc.fiction')}</p>
      </div>
      <div className="card">
        <h2>{t('dash.lastPoll')}</h2>
        {poll ? (
          <ul className="list">
            {Object.entries(poll.seats)
              .filter(([, n]) => n > 0)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 6)
              .map(([id, n]) => (
                <li key={id} className="row">
                  <span>
                    <i className="dot" style={{ background: s.parties[id]?.color }} />{' '}
                    {s.parties[id]?.name}
                  </span>
                  <span>{t('ui.seatLine', { n })}</span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="muted">{t('dash.noPoll')}</p>
        )}
        <button className="link" onClick={() => setTab('more')}>
          {t('nav.polls')}
        </button>
      </div>
      <span hidden>{fmtPct(0)}</span>
    </section>
  );
}
