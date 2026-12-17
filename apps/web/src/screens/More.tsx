import { useState } from 'react';
import { lawAt } from '@ipg/engine';
import { t, fmt, fmtPct } from '../i18n';
import { useStore } from '../store';
import { AUTO_SLOTS, MANUAL_SLOTS } from '../persist';
import { lastPoll } from '../selectors';
import { weekCheckpoints } from '../history';

function Polls() {
  const s = useStore((x) => x.state)!;
  const dispatch = useStore((x) => x.dispatch);
  const poll = lastPoll(s);
  const recent = s.polls.slice(-3);
  const ordered = s.flags['internalPollWeek'] === s.clock.week;
  const avg: Record<string, number> = {};
  for (const pl of recent)
    for (const [id, v] of Object.entries(pl.results)) avg[id] = (avg[id] ?? 0) + v / recent.length;
  const rows = Object.entries(avg)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  const th = lawAt(s.clock.dateISO).thresholdBp / 10000;
  return (
    <section className="stack">
      <h2>{t('polls.title')}</h2>
      {!poll && <p className="muted">{t('polls.none')}</p>}
      {poll && (
        <>
          <p className="muted">
            {t('polls.avg')} · {t('polls.pollster')}: {poll.pollster} · {t('common.week')}{' '}
            {poll.week}
          </p>
          <ul className="list">
            {rows.map(([id, v]) => (
              <li key={id} className="bar">
                <div className="row">
                  <span>
                    <i className="dot" style={{ background: s.parties[id]?.color }} />{' '}
                    {s.parties[id]?.name}
                  </span>
                  <span>
                    {fmtPct(v)} · {t('ui.seatLine', { n: poll.seats[id] ?? 0 })}
                  </span>
                </div>
                <div className="track">
                  <div
                    className="fill"
                    style={{
                      inlineSize: `${Math.min(100, (v / 0.3) * 100)}%`,
                      background: s.parties[id]?.color,
                    }}
                  />
                </div>
                {v < th && <span className="muted">{t('polls.belowThreshold')}</span>}
              </li>
            ))}
          </ul>
          <p className="muted">
            {t('polls.threshold')}: {fmtPct(th, 2)}
          </p>
        </>
      )}
      <button
        className="btn"
        disabled={ordered}
        onClick={() => dispatch({ type: 'ORDER_INTERNAL_POLL' })}
      >
        {ordered ? t('actions.pollOrdered') : t('actions.internalPoll')}
      </button>
    </section>
  );
}

function News() {
  const s = useStore((x) => x.state)!;
  const [q, setQ] = useState('');
  const quotes = Object.values(s.quotes)
    .filter((x) => x.speakerId === s.playerId && (!q || x.text.includes(q)))
    .sort((a, b) => b.week - a.week);
  const proms = Object.values(s.promises).filter((p) => p.promiserId === s.playerId);
  return (
    <section className="stack">
      <h2>{t('news.title')}</h2>
      <h3>{t('news.headlines')}</h3>
      {s.news.length === 0 ? (
        <p className="muted">{t('ui.noNews')}</p>
      ) : (
        <ul className="list">
          {[...s.news]
            .reverse()
            .slice(0, 30)
            .map((n) => (
              <li key={n.id}>
                {n.headline}{' '}
                <span className="muted">
                  · {n.outlet} · {t('common.week')} {n.week}
                </span>
              </li>
            ))}
        </ul>
      )}
      <h3>{t('news.quotes')}</h3>
      <input
        type="search"
        value={q}
        placeholder={t('news.searchPlaceholder')}
        onChange={(e) => setQ(e.target.value)}
      />
      {quotes.length === 0 ? (
        <p className="muted">{t('news.noQuotes')}</p>
      ) : (
        <ul className="list">
          {quotes.map((x) => (
            <li key={x.id} className="card">
              “{x.text}”<br />
              <span className="muted">
                {t('news.week')} {x.week} · {t('news.commitment')} {x.commitment}
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3>{t('news.promises')}</h3>
      {proms.length === 0 ? (
        <p className="muted">{t('ui.noPromises')}</p>
      ) : (
        <ul className="list">
          {proms.map((p) => (
            <li key={p.id} className="row">
              <span>{p.text}</span>
              <span className="chip">{t(`news.status.${p.status}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function History() {
  const { commands, rewind } = useStore();
  const [pending, setPending] = useState<number | null>(null);
  const weeks = weekCheckpoints(commands).slice(-20).reverse();
  return (
    <div className="stack">
      <h3>{t('history.title')}</h3>
      <p className="muted small">{t('history.hint')}</p>
      <ul className="list small">
        {weeks.map((w) => (
          <li key={w.week} className="row">
            <span>
              {t('ui.weekLine', { n: w.week + 1 })}:{' '}
              {w.labels.length ? w.labels.join(', ') : t('history.noActions')}
            </span>
            <button
              className="btn"
              onClick={() =>
                pending === w.startIdx
                  ? (rewind(w.startIdx), setPending(null))
                  : setPending(w.startIdx)
              }
            >
              {pending === w.startIdx ? t('history.confirm') : t('history.back')}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Settings() {
  const { settings, setSettings, saveManual, doExport, state, loadSlot } = useStore();
  const [saved, setSaved] = useState<number | null>(null);
  return (
    <section className="stack">
      <h2>{t('settings.title')}</h2>
      <label>
        {t('settings.theme')}
        <select
          value={settings.theme}
          onChange={(e) => setSettings({ theme: e.target.value as 'dark' | 'light' })}
        >
          <option value="dark">{t('settings.dark')}</option>
          <option value="light">{t('settings.light')}</option>
        </select>
      </label>
      <label>
        {t('settings.textSize')}
        <select
          value={settings.textSize}
          onChange={(e) => setSettings({ textSize: e.target.value as 'small' })}
        >
          {['small', 'medium', 'large'].map((k) => (
            <option key={k} value={k}>
              {t(`settings.${k}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('settings.motion')}
        <select
          value={settings.motion}
          onChange={(e) => setSettings({ motion: e.target.value as 'fast' })}
        >
          {['fast', 'slow', 'off'].map((k) => (
            <option key={k} value={k}>
              {t(`settings.${k}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('settings.routine')}
        <select
          value={settings.routine}
          onChange={(e) => setSettings({ routine: e.target.value as 'none' })}
        >
          <option value="none">{t('settings.routineNone')}</option>
          <option value="branch_activity">{t('settings.routineBranch')}</option>
          <option value="rest">{t('settings.routineRest')}</option>
        </select>
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={settings.dev}
          onChange={(e) => setSettings({ dev: e.target.checked })}
        />
        {t('settings.dev')}
      </label>
      {settings.dev && state && (
        <div className="card">
          <p>
            {t('settings.seed')}: {state.rng.seed}
          </p>
          <details>
            <summary>{t('settings.log')}</summary>
            <ul className="list small">
              {state.log.slice(-40).map((e) => (
                <li key={e.id}>
                  {e.week} · {e.type}
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
      <h3>{t('settings.save')}</h3>
      <ul className="list">
        {MANUAL_SLOTS.map((_k, i) => (
          <li key={i} className="row">
            <span>{t('ui.slotN', { n: i + 1 })}</span>
            <span>
              <button className="btn" onClick={() => void saveManual(i).then(() => setSaved(i))}>
                {t('ui.saveHere')}
              </button>{' '}
              <button className="btn" onClick={() => void loadSlot(MANUAL_SLOTS[i]!)}>
                {t('ui.load')}
              </button>
            </span>
          </li>
        ))}
      </ul>
      {saved !== null && (
        <p role="status" className="good">
          {t('settings.saved')}
        </p>
      )}
      <p className="muted">
        {t('settings.autoSaved')} ({AUTO_SLOTS.length})
      </p>
      <History />
      <button className="btn" onClick={doExport}>
        {t('settings.exportFile')}
      </button>
      <span hidden>{fmt(0)}</span>
    </section>
  );
}

export function More() {
  const { moreTab, setMore } = useStore();
  return (
    <div className="stack">
      <div className="seg" role="tablist">
        {(['polls', 'news', 'settings'] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={moreTab === k}
            className={moreTab === k ? 'on' : ''}
            onClick={() => setMore(k)}
          >
            {t(`nav.${k}`)}
          </button>
        ))}
      </div>
      {moreTab === 'polls' ? <Polls /> : moreTab === 'news' ? <News /> : <Settings />}
    </div>
  );
}
