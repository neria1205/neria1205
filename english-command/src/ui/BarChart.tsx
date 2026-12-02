import { useState } from 'react';

export interface BarDatum {
  key: string;
  label: string;
  /** 0..1, null = no data */
  value: number | null;
  /** Tooltip detail line. */
  detail: string;
}

/**
 * Single-series bar chart (one hue — magnitude only), recessive grid,
 * 4px rounded data-ends, hover/focus tooltip, plus an accessible table view.
 */
export function BarChart({ data, title, height = 150 }: { data: BarDatum[]; title: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const W = 600;
  const H = height;
  const padB = 22;
  const padT = 8;
  const n = data.length;
  const slot = W / n;
  const bw = Math.min(28, slot - 4);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v);

  return (
    <div className="chart">
      <div className="row between" style={{ marginBottom: 6 }}>
        <span className="small muted">{title}</span>
        <button className="btn ghost sm" onClick={() => setTable((t) => !t)} aria-pressed={table}>
          {table ? 'תרשים' : 'טבלה'}
        </button>
      </div>
      {table ? (
        <table className="table">
          <thead>
            <tr>
              <th>יום</th>
              <th>ערך</th>
              <th>פירוט</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <td className="num">{d.label}</td>
                <td className="num">{d.value === null ? '—' : `${Math.round(d.value * 100)}%`}</td>
                <td>{d.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div style={{ position: 'relative' }} dir="ltr">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
            {[0, 0.5, 1].map((g) => (
              <g key={g}>
                <line x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeWidth={1} strokeDasharray={g === 0 ? undefined : '2 4'} />
                <text x={W} y={y(g) - 3} textAnchor="end" fontSize="10" fill="var(--faint)">
                  {Math.round(g * 100)}%
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = slot * i + slot / 2;
              const h = d.value === null ? 0 : Math.max(2, (H - padT - padB) * d.value);
              const top = H - padB - h;
              const r = Math.min(4, h / 2, bw / 2);
              const path = d.value === null ? '' : `M${cx - bw / 2},${H - padB} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${H - padB} Z`;
              return (
                <g key={d.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.label}: ${d.detail}`}>
                  <rect x={slot * i} y={0} width={slot} height={H} fill="transparent" />
                  {d.value === null ? (
                    <circle cx={cx} cy={H - padB - 2} r={1.5} fill="var(--faint)" />
                  ) : (
                    <path d={path} fill={hover === i ? 'var(--gold-bright)' : 'var(--gold)'} />
                  )}
                  {(i % Math.ceil(n / 7) === 0 || i === n - 1) && (
                    <text x={cx} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--faint)">
                      {d.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div className="tip" style={{ left: `${((hover + 0.5) / n) * 100}%`, top: `${(y(data[hover].value ?? 0) / H) * 100}%` }}>
              <div className="num">{data[hover].label}</div>
              <div className="rtl">{data[hover].detail}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
