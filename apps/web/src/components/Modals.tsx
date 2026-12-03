import { useState } from 'react';
import {
  getTemplate,
  optionChance,
  renderBody,
  type ElectionRecord,
  type GameState,
} from '@ipg/engine';
import { t, fmt, fmtPct, fmtSigned } from '../i18n';
import { useStore } from '../store';

export function Modal({
  title,
  children,
  onClose,
  label,
}: {
  title: string;
  children: React.ReactNode;
  onClose?: () => void;
  label?: string;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={label ?? title}>
      <div className="modal">
        <h2>{title}</h2>
        {children}
        {onClose && (
          <button className="btn primary" onClick={onClose}>
            {t('report.continue')}
          </button>
        )}
      </div>
    </div>
  );
}

export function ReportModal() {
  const rep = useStore((s) => s.report);
  const night = useStore((s) => s.night);
  const close = useStore((s) => s.closeReport);
  if (!rep || night) return null;
  const rows: Array<[string, number, number]> = [
    ['report.tu', rep.before.tu, rep.after.tu],
    ['report.energy', rep.before.energy, rep.after.energy],
    ['report.money', rep.before.money, rep.after.money],
    ['report.funds', rep.before.funds, rep.after.funds],
    ['report.pc', rep.before.pc, rep.after.pc],
    ['report.recruited', rep.before.recruited, rep.after.recruited],
    ['report.activists', rep.before.activists, rep.after.activists],
    ['report.recognition', rep.before.recognition, rep.after.recognition],
  ];
  const changed = rows.filter((r) => Math.round(r[1]) !== Math.round(r[2]));
  const evs = rep.events
    .filter((e) => e.visibility === 'public' || e.visibility === 'player')
    .slice(-14);
  return (
    <Modal
      title={`${t('report.title')} · ${t('common.week')} ${rep.after.week}${rep.weeks > 1 ? ` (${rep.weeks} ${t('common.weeks')})` : ''}`}
      onClose={close}
    >
      <h3>{t('report.changes')}</h3>
      {changed.length === 0 ? (
        <p className="muted">{t('report.nothing')}</p>
      ) : (
        <ul className="list">
          {changed.map(([k, a, b]) => (
            <li key={k} className="row">
              <span>{t(k)}</span>
              <span>
                {fmt(a)} ← {fmt(b)} ({fmtSigned(b - a)})
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3>{t('report.events')}</h3>
      {evs.length === 0 ? (
        <p className="muted">{t('report.nothing')}</p>
      ) : (
        <ul className="list">
          {evs.map((e) => (
            <li key={e.id}>{String(e.payload['summaryHe'] ?? e.payload['headline'] ?? e.type)}</li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export function DecisionModal() {
  const s = useStore((x) => x.state);
  const dispatch = useStore((x) => x.dispatch);
  const report = useStore((x) => x.report);
  const night = useStore((x) => x.night);
  const [result, setResult] = useState<string | null>(null);
  if (!s || report || night) return null;
  const pd = Object.values(s.pendingDecisions)[0];
  if (!pd)
    return result ? (
      <Modal title={t('decision.title')} onClose={() => setResult(null)}>
        <p>{result}</p>
      </Modal>
    ) : null;
  const tpl = getTemplate(pd.templateId);
  if (!tpl) return null;
  const { title, body } = renderBody(s, pd.templateId, pd.bindings);
  const r = s.characters[s.playerId]!.resources;
  return (
    <Modal title={title} label={t('decision.title')}>
      <p>{body}</p>
      <ul className="list">
        {tpl.options.map((o) => {
          const ch = optionChance(s, o);
          const cost = o.cost ?? {};
          const lack = Object.entries(cost).some(
            ([k, v]) => ((r as unknown as Record<string, number>)[k] ?? 0) < v,
          );
          return (
            <li key={o.id}>
              <button
                className="btn block"
                disabled={lack}
                onClick={() => {
                  const rr = dispatch({
                    type: 'RESOLVE_DECISION',
                    decisionId: pd.id,
                    optionId: o.id,
                  });
                  if (rr) {
                    const ev = rr.events.find(
                      (e) => e.type === 'decision_result' || e.payload['optionId'],
                    );
                    setResult(ev ? String(ev.payload['summaryHe'] ?? '') || null : null);
                  }
                }}
              >
                {o.label}
                {ch !== undefined ? ` · ${t('decision.chance')} ${fmtPct(ch, 0)}` : ''}
                {Object.keys(cost).length
                  ? ` · ${t('decision.cost')}: ${Object.entries(cost)
                      .map(([k, v]) => `${v} ${k}`)
                      .join(', ')}`
                  : ''}
              </button>
              {lack && <span className="muted"> {t('decision.cannot')}</span>}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function Hemicycle({
  seats,
  order,
  s,
}: {
  seats: Record<string, number>;
  order: string[];
  s: GameState;
}) {
  const dots: string[] = [];
  for (const id of order) for (let i = 0; i < (seats[id] ?? 0); i++) dots.push(id);
  const total = Math.max(120, dots.length);
  const rows = 6;
  const pts: Array<{ a: number; r: number }> = [];
  const per = (r: number): number =>
    Math.round(
      (total * (r + 3)) / Array.from({ length: rows }, (_, i) => i + 3).reduce((a, b) => a + b, 0),
    );
  for (let r = 0; r < rows; r++) {
    const n = r === rows - 1 ? total - pts.length : per(r);
    for (let i = 0; i < n; i++) pts.push({ a: Math.PI * (1 - (i + 0.5) / n), r: 40 + r * 12 });
  }
  pts.sort((x, y) => y.a - x.a);
  return (
    <svg viewBox="0 0 200 110" role="img" aria-label={t('ui.hemiAria')} className="hemi">
      {pts.map((p, i) => (
        <circle
          key={i}
          cx={100 + p.r * Math.cos(p.a) * 1.4}
          cy={104 - p.r * Math.sin(p.a)}
          r={3.2}
          fill={dots[i] ? (s.parties[dots[i]!]?.color ?? '#888') : 'none'}
          stroke="#555"
          strokeWidth={0.3}
        />
      ))}
    </svg>
  );
}

function ElectionNight({
  rec,
  s,
  close,
}: {
  rec: ElectionRecord;
  s: GameState;
  close: () => void;
}) {
  const [stage, setStage] = useState(25);
  const ids = Object.keys(rec.votes).sort((a, b) => (rec.votes[b] ?? 0) - (rec.votes[a] ?? 0));
  const final = stage >= 100;
  const mySlot = rec.playerSlot;
  const elected = rec.elected?.includes(s.playerId);
  const seatOrder = Object.keys(rec.seats)
    .filter((k) => (rec.seats[k] ?? 0) > 0)
    .sort((a, b) => (rec.seats[b] ?? 0) - (rec.seats[a] ?? 0));
  return (
    <Modal
      title={`${t('election.title')} · ${t(`ui.stages.${stage}`)}`}
      {...(final ? { onClose: close } : {})}
    >
      <p className="muted">
        {t('election.turnout')}: {fmtPct(rec.turnout)} · {t('election.threshold')}:{' '}
        {fmt(rec.threshold)}
      </p>
      <ul className="list">
        {ids.slice(0, 14).map((id) => {
          const v = Math.round(((rec.votes[id] ?? 0) * stage) / 100);
          const pass = rec.passed.includes(id);
          return (
            <li key={id} className="row">
              <span>
                <i className="dot" style={{ background: s.parties[id]?.color }} />{' '}
                {s.parties[id]?.name}
              </span>
              <span>
                {final ? `${t('ui.seatLine', { n: rec.seats[id] ?? 0 })} · ` : ''}
                {fmt(v)}
                {final && !pass ? ` · ${t('ui.passedNo')}` : ''}
              </span>
            </li>
          );
        })}
      </ul>
      {final && (
        <>
          <Hemicycle seats={rec.seats} order={seatOrder} s={s} />
          <div className="card">
            {mySlot === undefined
              ? t('election.noList')
              : elected
                ? t('election.elected')
                : t('election.missed')}
            {mySlot !== undefined && (
              <span className="muted"> · {t('ui.slotYou', { n: mySlot })}</span>
            )}
          </div>
          {rec.audit && (
            <details>
              <summary>{t('election.audit')}</summary>
              <p>
                {t('election.auditQuota')}: {fmt(rec.audit.quota)}
              </p>
              <p>
                {t('election.auditFirst')}:{' '}
                {Object.entries(rec.audit.firstAllocation)
                  .filter(([, n]) => n > 0)
                  .map(([id, n]) => `${s.parties[id]?.shortName ?? id} ${n}`)
                  .join(' · ')}
              </p>
              <ul className="list small">
                {rec.audit.rounds.slice(0, 40).map((r, i) => (
                  <li key={i}>
                    {t('election.auditRound')} {i + 1}:{' '}
                    {s.parties[r.winner]?.shortName ?? s.characters[r.winner]?.name ?? r.winner}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      {!final && (
        <button
          className="btn primary"
          onClick={() => setStage(stage === 25 ? 50 : stage === 50 ? 75 : 100)}
        >
          {t('ui.next')}
        </button>
      )}
      {!final && (
        <button className="btn" onClick={() => setStage(100)}>
          {t('primaries.skipEnd')}
        </button>
      )}
    </Modal>
  );
}

function PrimariesNight({
  rec,
  s,
  close,
}: {
  rec: ElectionRecord;
  s: GameState;
  close: () => void;
}) {
  const list = rec.lists?.[rec.partyId ?? ''] ?? Object.keys(rec.votes);
  const top = Object.entries(rec.votes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  const yours = rec.playerSlot;
  return (
    <Modal
      title={`${t('primaries.title')} · ${s.parties[rec.partyId ?? '']?.name ?? ''}`}
      onClose={close}
    >
      <ul className="list">
        {top.map(([id, v], i) => (
          <li key={id} className={`row ${id === s.playerId ? 'you' : ''}`}>
            <span>
              {i + 1}. {s.characters[id]?.name ?? s.lightMks[id]?.name ?? id}
              {id === s.playerId ? ` (${t('ui.you')})` : ''}
            </span>
            <span>
              {fmt(v)} {t('primaries.votes')}
            </span>
          </li>
        ))}
      </ul>
      <p>{yours === undefined ? t('primaries.youNotIn') : t('ui.slotYou', { n: yours })}</p>
      <span hidden>{list.length}</span>
    </Modal>
  );
}

export function NightModal() {
  const s = useStore((x) => x.state);
  const night = useStore((x) => x.night);
  const close = useStore((x) => x.closeNight);
  const closeReport = useStore((x) => x.closeReport);
  if (!s || !night) return null;
  const recs = Object.values(s.elections).filter((e) =>
    night === 'election'
      ? e.kind === 'knesset'
      : e.kind === 'primaries' && e.partyId === s.characters[s.playerId]?.partyId,
  );
  const rec = recs.sort((a, b) => b.week - a.week)[0];
  if (!rec) return null;
  const done = (): void => {
    closeReport();
    close();
  };
  return night === 'election' ? (
    <ElectionNight rec={rec} s={s} close={done} />
  ) : (
    <PrimariesNight rec={rec} s={s} close={done} />
  );
}
