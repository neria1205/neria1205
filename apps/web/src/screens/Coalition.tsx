import { useReducer, useState } from 'react';
import { content } from '@ipg/content';
import {
  BUDGET_POOL,
  MAJORITY,
  coalitionSeats,
  coalitionStep,
  outsideSeats,
  scoreOffer,
  startCoalition,
  type CoalitionCommand,
  type CoalitionParty,
  type CoalitionState,
} from '@ipg/engine';
import { t, fmt, fmtSigned } from '../i18n';

interface RS {
  cs: CoalitionState | null;
  error: string | null;
}
type RA =
  | { type: 'start'; parties: CoalitionParty[]; formateur: string; seed: number }
  | { type: 'cmd'; cmd: CoalitionCommand }
  | { type: 'reset' };
function reducer(s: RS, a: RA): RS {
  if (a.type === 'start')
    return { cs: startCoalition(a.parties, a.formateur, a.seed), error: null };
  if (a.type === 'reset') return { cs: null, error: null };
  if (!s.cs) return s;
  const r = coalitionStep(s.cs, a.cmd);
  return { cs: r.state, error: r.errors[0]?.reasonHe ?? null };
}

function Setup({ parties, onStart }: { parties: CoalitionParty[]; onStart: (k: string) => void }) {
  return (
    <section className="stack">
      <p>{t('coal.pickFormateur')}</p>
      <ul className="cards">
        {[...parties]
          .sort((a, b) => b.seats - a.seats)
          .map((p) => (
            <li key={p.key}>
              <button
                className="pcard"
                style={{ ['--pc' as string]: p.color }}
                onClick={() => onStart(p.key)}
              >
                <span className="emblem" style={{ background: p.color }}>
                  {p.shortName.replace(/[^\u05D0-\u05EA]/g, '').slice(0, 2)}
                </span>
                <span className="pname">{p.shortName}</span>
                <span className="pseats">{p.seats}</span>
              </button>
            </li>
          ))}
      </ul>
      <p className="note">{t('coal.assumption')}</p>
    </section>
  );
}

function Result({ cs }: { cs: CoalitionState }) {
  if (cs.status === 'failed')
    return (
      <div className="card warn">
        <strong>{t('coal.failed')}</strong>
      </div>
    );
  const o = cs.outcome;
  if (!o) return null;
  const opp = 120 - o.coalitionSeats - o.outsideSeats;
  return (
    <div className="card result stack">
      <h2>
        {t('coal.formed')} · {t(`coal.kind.${o.kind}`)}
      </h2>
      <p>
        {t('coal.seatsLine', { c: o.coalitionSeats, o: o.outsideSeats, r: MAJORITY })} ·{' '}
        {t('coal.opposition', { n: opp })}
      </p>
      <h3>{t('coal.metrics')}</h3>
      <dl className="grid">
        <dt>{t('coal.margin')}</dt>
        <dd>{fmtSigned(o.metrics.margin)}</dd>
        <dt>{t('coal.disputes')}</dt>
        <dd>{o.metrics.disputes}</dd>
        <dt>{t('coal.fallRisk')}</dt>
        <dd>{o.metrics.fallRisk}%</dd>
        <dt>{t('coal.trust')}</dt>
        <dd>{o.metrics.publicTrust}</dd>
      </dl>
      <ul className="list">
        {cs.parties
          .filter((p) => o.metrics.satisfaction[p.key] !== undefined)
          .map((p) => (
            <li key={p.key} className="row">
              <span>
                <i className="dot" style={{ background: p.color }} />
                {p.shortName}
              </span>
              <span>
                {t('coal.satisfaction')} {o.metrics.satisfaction[p.key]} · {t('coal.exitRisk')}{' '}
                {o.metrics.exitRisk[p.key]}%
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}

export function Coalition({
  parties,
  title,
  onBack,
}: {
  parties: CoalitionParty[];
  title: string;
  onBack: () => void;
}) {
  const [st, dispatch] = useReducer(reducer, { cs: null, error: null });
  const [open, setOpen] = useState<string | null>(null);
  const cs = st.cs;
  const cmd = (c: CoalitionCommand): void => dispatch({ type: 'cmd', cmd: c });
  return (
    <section className="stack">
      <div className="row">
        <h2>
          {t('coal.title')} · {title}
        </h2>
        <button className="btn" onClick={onBack}>
          {t('explorer.back')}
        </button>
      </div>
      {!cs && (
        <Setup
          parties={parties}
          onStart={(k) =>
            dispatch({
              type: 'start',
              parties,
              formateur: k,
              seed: Math.floor(Math.random() * 1e9),
            })
          }
        />
      )}
      {cs && (
        <>
          <div className="card">
            <div className="row">
              <strong>{t('coal.round', { n: cs.round, m: cs.maxRounds })}</strong>
              <span className="chip">
                {t('coal.seatsLine', { c: coalitionSeats(cs), o: outsideSeats(cs), r: MAJORITY })}
              </span>
            </div>
            <div className="track">
              <div
                className="fill"
                style={{
                  inlineSize: `${Math.min(100, (coalitionSeats(cs) / 120) * 100)}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>
          </div>
          {st.error && (
            <p className="error" role="alert">
              {st.error}
            </p>
          )}
          {cs.status === 'negotiating' ? (
            <>
              <div className="card">
                <h3>{t('coal.guidelines')}</h3>
                <ul className="legend">
                  {content.coalition.guidelines.map((g) => (
                    <li key={g.id}>
                      <label className="inline">
                        <input
                          type="checkbox"
                          checked={cs.guidelines.includes(g.id)}
                          onChange={(e) =>
                            cmd({ type: 'GUIDELINE', guidelineId: g.id, on: e.target.checked })
                          }
                        />
                        {g.nameHe}
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="card">
                <h3>{t('coal.portfolios')}</h3>
                <ul className="list">
                  <li className="row">
                    <span>{t('coal.pm')}</span>
                    <strong>{parties.find((p) => p.key === cs.formateur)?.shortName}</strong>
                  </li>
                  {content.coalition.portfolios.map((pf) => (
                    <li key={pf.id} className="row">
                      <span>{pf.nameHe}</span>
                      <select
                        aria-label={pf.nameHe}
                        value={cs.portfolios[pf.id] ?? ''}
                        onChange={(e) =>
                          cmd({
                            type: 'ASSIGN',
                            portfolioId: pf.id,
                            partyKey: e.target.value || null,
                          })
                        }
                      >
                        <option value="">{t('coal.unassigned')}</option>
                        {cs.parties.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.shortName}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
              <h3>{t('coal.partners')}</h3>
              <ul className="list">
                {cs.parties
                  .filter((p) => p.key !== cs.formateur)
                  .map((p) => {
                    const ag = cs.agreements[p.key] ?? 'none';
                    const sc = scoreOffer(cs, p.key, 'coalition');
                    const signed = ag === 'coalition' || ag === 'outside';
                    return (
                      <li
                        key={p.key}
                        className="card"
                        style={{ borderInlineStartColor: p.color, borderInlineStartWidth: 4 }}
                      >
                        <div className="row">
                          <strong>
                            <i className="dot" style={{ background: p.color }} />
                            {p.shortName} · {p.seats}
                          </strong>
                          <span className="chip">{t(`coal.status.${ag}`)}</span>
                        </div>
                        <label>
                          {t('coal.budget', { n: BUDGET_POOL })}: {cs.budget[p.key] ?? 0}
                          <input
                            type="range"
                            min={0}
                            max={BUDGET_POOL}
                            step={1}
                            value={cs.budget[p.key] ?? 0}
                            onChange={(e) =>
                              cmd({
                                type: 'BUDGET',
                                partyKey: p.key,
                                amount: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                        <p className="muted">
                          {t('coal.willing')}: {fmtSigned(sc.value)}{' '}
                          <button
                            className="link"
                            onClick={() => setOpen(open === p.key ? null : p.key)}
                          >
                            {t('actions.breakdown')}
                          </button>
                        </p>
                        {open === p.key && (
                          <ul className="list small">
                            {sc.breakdown.map((b, i) => (
                              <li key={i} className="row">
                                <span>{b.label}</span>
                                <span>{fmtSigned(b.delta)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="row">
                          {!signed && (
                            <button
                              className="btn primary"
                              onClick={() =>
                                cmd({ type: 'NEGOTIATE', partyKey: p.key, mode: 'coalition' })
                              }
                            >
                              {t('coal.negCoal')}
                            </button>
                          )}
                          {!signed && (
                            <button
                              className="btn"
                              onClick={() =>
                                cmd({ type: 'NEGOTIATE', partyKey: p.key, mode: 'outside' })
                              }
                            >
                              {t('coal.negOut')}
                            </button>
                          )}
                          {signed && (
                            <button
                              className="btn"
                              onClick={() => cmd({ type: 'BREAK', partyKey: p.key })}
                            >
                              {t('coal.break')}
                            </button>
                          )}
                        </div>
                        {cs.log
                          .filter((l) => l.partyKey === p.key)
                          .slice(-1)
                          .map((l, i) => (
                            <p key={i} className="muted small">
                              {l.textHe}
                            </p>
                          ))}
                      </li>
                    );
                  })}
              </ul>
              <div className="row">
                <button className="btn primary" onClick={() => cmd({ type: 'FINALIZE' })}>
                  {t('coal.finalize')}
                </button>
                <button className="btn" onClick={() => cmd({ type: 'PASS_MANDATE' })}>
                  {t('coal.pass')}
                </button>
              </div>
            </>
          ) : (
            <>
              <Result cs={cs} />
              <button className="btn primary" onClick={() => dispatch({ type: 'reset' })}>
                {t('coal.new')}
              </button>
            </>
          )}
          <details>
            <summary>
              {t('coal.log')} ({fmt(cs.log.length)})
            </summary>
            <ul className="list small">
              {cs.log.map((l, i) => (
                <li key={i}>
                  {t('common.week')} {l.round}:{' '}
                  {cs.parties.find((p) => p.key === l.partyKey)?.shortName} · {l.textHe}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}
