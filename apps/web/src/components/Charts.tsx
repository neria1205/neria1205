import { t } from '../i18n';
import type { Bookmark } from './Hemicycle';

export function IdeologyChart({
  book,
  axes,
  ax,
  ay,
  setAx,
  setAy,
  selected,
  onSelect,
  axisLabel,
}: {
  book: Bookmark[];
  axes: string[];
  ax: string;
  ay: string;
  setAx: (k: string) => void;
  setAy: (k: string) => void;
  selected?: string | undefined;
  onSelect: (k: string) => void;
  axisLabel: (k: string) => string;
}) {
  const W = 300;
  const H = 240;
  const pad = 28;
  const sx = (v: number): number => pad + ((v + 100) / 200) * (W - 2 * pad);
  const sy = (v: number): number => H - pad - ((v + 100) / 200) * (H - 2 * pad);
  const maxSeats = Math.max(1, ...book.map((b) => b.seats));
  return (
    <div className="stack">
      <div className="row">
        <label>
          {t('explorer.axisX')}
          <select value={ax} onChange={(e) => setAx(e.target.value)}>
            {axes.map((k) => (
              <option key={k} value={k}>
                {axisLabel(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('explorer.axisY')}
          <select value={ay} onChange={(e) => setAy(e.target.value)}>
            {axes.map((k) => (
              <option key={k} value={k}>
                {axisLabel(k)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={t('explorer.chart')}
        style={{ direction: 'ltr' }}
      >
        <rect x={pad} y={pad} width={W - 2 * pad} height={H - 2 * pad} className="plot" />
        <line x1={sx(0)} x2={sx(0)} y1={pad} y2={H - pad} className="axisline" />
        <line y1={sy(0)} y2={sy(0)} x1={pad} x2={W - pad} className="axisline" />
        {book.map((b) => (
          <g
            key={b.key}
            className={`pt ${selected === b.key ? 'hot' : ''}`}
            tabIndex={0}
            role="button"
            aria-label={b.shortName}
            onClick={() => onSelect(b.key)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSelect(b.key);
            }}
          >
            <circle
              cx={sx(b.ideology[ax] ?? 0)}
              cy={sy(b.ideology[ay] ?? 0)}
              r={5 + (b.seats / maxSeats) * 11}
              fill={b.color}
            />
            <text
              x={sx(b.ideology[ax] ?? 0)}
              y={sy(b.ideology[ay] ?? 0) - 9 - (b.seats / maxSeats) * 10}
              textAnchor="middle"
              className="ptlabel"
            >
              {b.shortName}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function LineChart({
  series,
  labels,
}: {
  series: Array<{ key: string; name: string; color: string; points: number[] }>;
  labels: number[];
}) {
  const W = 320;
  const H = 160;
  const pl = 30;
  const pb = 18;
  const pt = 8;
  const pr = 8;
  const n = labels.length;
  const max = Math.max(10, ...series.flatMap((s) => s.points));
  const x = (i: number): number => pl + (n <= 1 ? 0 : (i / (n - 1)) * (W - pl - pr));
  const y = (v: number): number => H - pb - (v / max) * (H - pb - pt);
  const ticks = [0, Math.round(max / 2), Math.round(max)];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="chart"
      role="img"
      aria-label={t('cc.seatsChart')}
      style={{ direction: 'ltr' }}
    >
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} className="grid" />
          <text x={pl - 4} y={y(v) + 3} textAnchor="end" className="tick">
            {v}
          </text>
        </g>
      ))}
      {series.map((s) => (
        <g key={s.key}>
          <polyline
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeLinejoin="round"
            points={s.points.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            className="line"
          />
          <circle cx={x(n - 1)} cy={y(s.points[n - 1] ?? 0)} r={3} fill={s.color} />
        </g>
      ))}
      <text x={pl} y={H - 4} className="tick">
        {labels[0]}
      </text>
      <text x={W - pr} y={H - 4} textAnchor="end" className="tick">
        {labels[n - 1]}
      </text>
    </svg>
  );
}
