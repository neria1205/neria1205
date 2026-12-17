import { Fragment, useMemo, useState } from 'react';
import { t, fmt } from '../i18n';
import { Hemicycle, type Bookmark } from '../components/Hemicycle';
import { IdeologyChart } from '../components/Charts';
import type { Book } from '../books';
import { Party as MyParty } from './Party';

type Seg = 'hemicycle' | 'parties' | 'table' | 'mine';

function Emblem({ p }: { p: Bookmark }) {
  return (
    <span className="emblem" style={{ background: p.color }} aria-hidden="true">
      {p.shortName.replace(/[^\u05D0-\u05EA]/g, '').slice(0, 2)}
    </span>
  );
}

function Detail({
  p,
  book,
  onPick,
  seatNo,
}: {
  p: Bookmark;
  book: Book;
  onPick: (k: string) => void;
  seatNo?: { i: number; n: number } | undefined;
}) {
  const name = (k: string): string => book.entries.find((e) => e.key === k)?.shortName ?? k;
  const power = Math.round((p.seats / 120) * 100);
  return (
    <div className="card party-detail" style={{ borderInlineStartColor: p.color }}>
      <div className="row">
        <h3 className="ph">
          <Emblem p={p} /> {p.name}
        </h3>
        <span className="chip">{t('ui.seatLine', { n: p.seats })}</span>
      </div>
      {seatNo && (
        <p className="muted">
          {seatNo.n === 1 && p.leaderName && !p.collective
            ? t('explorer.leaderLine', { n: p.leaderName, r: p.leaderRole ?? '' })
            : t('explorer.mkLine', { n: seatNo.n, p: p.shortName })}{' '}
          · {t('explorer.seat', { n: seatNo.i + 1 })}
        </p>
      )}
      {p.leaderName && (
        <p>
          {t('explorer.leader')}: <strong>{p.leaderName}</strong>
          {p.collective ? ` (${t('explorer.collective')})` : ''}
        </p>
      )}
      <p className="muted">
        {t('explorer.power')}: {power} · {book.game ? '' : t(`explorer.bloc.${p.bloc}`)}
      </p>
      <div className="meter-row">
        <div className="track">
          <div
            className="fill"
            style={{ inlineSize: `${Math.min(100, power * 3)}%`, background: p.color }}
          />
        </div>
      </div>
      {p.partners && p.partners.length > 0 && (
        <p>
          {t('explorer.partners')}:{' '}
          {p.partners.map((k) => (
            <button key={k} className="link chipbtn" onClick={() => onPick(k)}>
              {name(k)}
            </button>
          ))}
        </p>
      )}
      {p.rivals && p.rivals.length > 0 && (
        <p>
          {t('explorer.rivals')}:{' '}
          {p.rivals.map((k) => (
            <button key={k} className="link chipbtn" onClick={() => onPick(k)}>
              {name(k)}
            </button>
          ))}
        </p>
      )}
      <dl className="grid">
        {book.axes.map((k) => (
          <Fragment key={k}>
            <dt>{book.axisLabel(k)}</dt>
            <dd className="ltr">{fmt(p.ideology[k] ?? 0)}</dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

export function Parliament({
  book,
  hasMine,
  onBack,
  onCoalition,
}: {
  book: Book;
  hasMine: boolean;
  onBack?: () => void;
  onCoalition?: () => void;
}) {
  const [seg, setSeg] = useState<Seg>('hemicycle');
  const [sel, setSel] = useState<string | undefined>(undefined);
  const [seat, setSeat] = useState<{ i: number; n: number } | undefined>(undefined);
  const [fp, setFp] = useState('');
  const [fb, setFb] = useState('');
  const [ax, setAx] = useState(book.axes[0] ?? '');
  const [ay, setAy] = useState(book.axes[2] ?? book.axes[1] ?? '');
  const blocs = useMemo(() => [...new Set(book.entries.map((e) => e.bloc))], [book]);
  const chosen = book.entries.find((e) => e.key === sel);
  const pick = (k: string): void => {
    setSel(k);
  };
  const total = book.entries.reduce((a, b) => a + b.seats, 0);
  const segs: Seg[] = hasMine
    ? ['hemicycle', 'parties', 'table', 'mine']
    : ['hemicycle', 'parties', 'table'];
  return (
    <section className="stack">
      <div className="row">
        <h2>{book.title}</h2>
        {onBack && (
          <button className="btn" onClick={onBack}>
            {t('explorer.back')}
          </button>
        )}
        {onCoalition && (
          <button className="btn primary" onClick={onCoalition}>
            {t('coal.open')}
          </button>
        )}
      </div>
      {book.unverified && (
        <p className="note">
          {t('explorer.unverified')} · {t('explorer.assumption')}
        </p>
      )}
      <div className="seg" role="tablist">
        {segs.map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={seg === k}
            className={seg === k ? 'on' : ''}
            onClick={() => setSeg(k)}
          >
            {t(`explorer.${k}`)}
          </button>
        ))}
      </div>
      {seg === 'hemicycle' && (
        <>
          <div className="card hemi-card">
            <Hemicycle
              book={book.entries}
              selected={sel}
              onSelect={pick}
              filterParty={fp}
              filterBloc={fb}
              selectedSeat={seat?.i}
              onSeat={(i, _k, n) => setSeat({ i, n })}
            />
            <p className="muted center">{t('explorer.seatsTotal', { n: total })}</p>
          </div>
          <div className="row filters">
            <select
              aria-label={t('explorer.filterParty')}
              value={fp}
              onChange={(e) => setFp(e.target.value)}
            >
              <option value="">{t('explorer.allParties')}</option>
              {book.entries.map((e) => (
                <option key={e.key} value={e.key}>
                  {e.shortName}
                </option>
              ))}
            </select>
            {!book.game && (
              <select
                aria-label={t('explorer.filterBloc')}
                value={fb}
                onChange={(e) => setFb(e.target.value)}
              >
                <option value="">{t('explorer.allBlocs')}</option>
                {blocs.map((b) => (
                  <option key={b} value={b}>
                    {t(`explorer.bloc.${b}`)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <ul className="legend">
            {book.entries.map((e) => (
              <li key={e.key}>
                <button
                  className={`chipbtn ${sel === e.key ? 'on' : ''}`}
                  onClick={() => {
                    setSel(e.key);
                    setSeat(undefined);
                  }}
                >
                  <i className="dot" style={{ background: e.color }} />
                  {e.shortName} {e.seats}
                </button>
              </li>
            ))}
          </ul>
          {chosen ? (
            <Detail p={chosen} book={book} onPick={pick} seatNo={seat} />
          ) : (
            <p className="muted">{t('explorer.pickParty')}</p>
          )}
        </>
      )}
      {seg === 'parties' && (
        <>
          <ul className="cards">
            {book.entries.map((e) => (
              <li key={e.key}>
                <button
                  className={`pcard ${sel === e.key ? 'on' : ''}`}
                  style={{ ['--pc' as string]: e.color }}
                  onClick={() => setSel(e.key)}
                >
                  <Emblem p={e} />
                  <span className="pname">{e.shortName}</span>
                  <span className="pseats">{e.seats}</span>
                  <span className="muted pleader">{e.leaderName}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="card">
            <h3>{t('explorer.chart')}</h3>
            <IdeologyChart
              book={book.entries}
              axes={book.axes}
              ax={ax}
              ay={ay}
              setAx={setAx}
              setAy={setAy}
              selected={sel}
              onSelect={pick}
              axisLabel={book.axisLabel}
            />
          </div>
          {chosen ? (
            <Detail p={chosen} book={book} onPick={pick} />
          ) : (
            <p className="muted">{t('explorer.pickParty')}</p>
          )}
          {book.historical && (
            <div className="card">
              <h3>{t('explorer.history')}</h3>
              <ul className="list small">
                {book.historical.map((h) => (
                  <li key={h.key}>{t('explorer.historicalNote', { n: h.name, note: h.note })}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {seg === 'table' && (
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>{t('explorer.parties')}</th>
                <th>{t('explorer.leader')}</th>
                <th>{t('explorer.seats')}</th>
                {!book.game && <th>{t('explorer.filterBloc')}</th>}
              </tr>
            </thead>
            <tbody>
              {[...book.entries]
                .sort((a, b) => b.seats - a.seats)
                .map((e) => (
                  <tr
                    key={e.key}
                    onClick={() => {
                      setSel(e.key);
                      setSeg('hemicycle');
                    }}
                  >
                    <td>
                      <i className="dot" style={{ background: e.color }} />
                      {e.shortName}
                    </td>
                    <td>{e.leaderName}</td>
                    <td>{e.seats}</td>
                    {!book.game && <td>{t(`explorer.bloc.${e.bloc}`)}</td>}
                  </tr>
                ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>{t('common.total')}</td>
                <td>{total}</td>
                {!book.game && <td />}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {seg === 'mine' && hasMine && <MyParty />}
      {book.source && (
        <p className="muted small">
          {t('explorer.source')}: {book.source}
        </p>
      )}
    </section>
  );
}
