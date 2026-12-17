import { useMemo, useState } from 'react';
import { type ActionId } from '@ipg/engine';
import { t, fmtPct, fmtSigned } from '../i18n';
import { useStore } from '../store';
import { actionChance, actionCost, actionRows, type ActionRow } from '../selectors';

const CATS = ['party', 'people', 'media', 'resources', 'campaign', 'rest'];

function Row({ row }: { row: ActionRow }) {
  const s = useStore((x) => x.state)!;
  const dispatch = useStore((x) => x.dispatch);
  const preset = useStore((x) => x.actionPreset);
  const [sel, setSel] = useState(() => {
    const i =
      preset && preset.actionId === row.id
        ? row.variants.findIndex((v) => v.params.targetId === preset.targetId)
        : 0;
    return Math.max(0, i);
  });
  const v = row.variants[sel];
  const locked = !v;
  const cost = v ? actionCost(s, row.id, v.params) : undefined;
  const chance = v ? actionChance(s, row.id, v.params) : undefined;
  return (
    <li className={`card action ${locked ? 'locked' : ''}`}>
      <div className="row">
        <strong>{row.label}</strong>
        {chance && (
          <span className="chip">{t('ui.chanceLine', { p: fmtPct(chance.value, 0) })}</span>
        )}
      </div>
      <p className="muted">{row.description}</p>
      {locked && (
        <p className="muted">
          {t('common.locked')}: {row.lockedReason}
        </p>
      )}
      {v && row.variants.length > 1 && (
        <select
          value={sel}
          aria-label={t('actions.pickTarget')}
          onChange={(e) => setSel(Number(e.target.value))}
        >
          {row.variants.map((x, i) => (
            <option key={x.key} value={i}>
              {x.label}
            </option>
          ))}
        </select>
      )}
      {v && row.variants.length === 1 && v.label && <p>{v.label}</p>}
      {cost && (
        <p className="muted">
          {t('ui.costLine', { tu: cost.tu, en: cost.energy })}
          {cost.money ? ` · ${t('ui.moneyLine', { n: cost.money })}` : ''}
          {cost.campaignFunds ? ` · ${t('dash.funds')} ${cost.campaignFunds}` : ''}
          {cost.politicalCapital ? ` · ${t('dash.pc')} ${cost.politicalCapital}` : ''}
        </p>
      )}
      {chance && (
        <details>
          <summary>{t('actions.breakdown')}</summary>
          <ul className="list">
            {chance.breakdown.map((b, i) => (
              <li key={i} className="row">
                <span>{b.label}</span>
                <span>{fmtSigned(b.delta * 100)}%</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <button
        className="btn primary"
        disabled={locked}
        onClick={() =>
          v && dispatch({ type: 'PLAYER_ACTION', actionId: row.id as ActionId, params: v.params })
        }
      >
        {t('actions.execute')}
      </button>
    </li>
  );
}

export function Actions() {
  const s = useStore((x) => x.state)!;
  const { actionResult, clearActionResult, errorText, clearError } = useStore();
  const rows = useMemo(() => actionRows(s), [s]);
  const tierKey = actionResult?.tier;
  return (
    <section className="stack">
      <h2>{t('actions.title')}</h2>
      {actionResult && (
        <div className="card result" role="status">
          <strong>
            {t('actions.result')}
            {tierKey ? `: ${t(`actions.tier.${tierKey}`)}` : ''}
          </strong>
          <p>{actionResult.summaryHe}</p>
          <button className="btn" onClick={clearActionResult}>
            {t('common.close')}
          </button>
        </div>
      )}
      {errorText && (
        <p className="error" role="alert">
          {errorText}{' '}
          <button className="link" onClick={clearError}>
            {t('ui.dismiss')}
          </button>
        </p>
      )}
      {CATS.map((c) => {
        const list = rows.filter((r) => r.category === c);
        if (!list.length) return null;
        return (
          <div key={c}>
            <h3>{t(`actions.cat.${c}`)}</h3>
            <ul className="list">
              {list.map((r) => (
                <Row key={`${r.id}-${s.clock.week}-${actionResult?.summaryHe ?? ''}`} row={r} />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
