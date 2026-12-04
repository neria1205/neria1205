import { useMemo } from 'react';
import { t } from '../i18n';

export interface Bookmark {
  key: string;
  name: string;
  shortName: string;
  color: string;
  seats: number;
  bloc: string;
  leaderName?: string;
  leaderRole?: string;
  collective?: boolean;
  ideology: Record<string, number>;
  partners?: string[];
  rivals?: string[];
  core?: string[];
  prevSeats?: number;
  source?: string;
}

export interface SeatPos {
  x: number;
  y: number;
  angle: number;
  row: number;
}

/** Layout 120 (or n) seats on concentric arcs; sorted left→right so each party forms a wedge. */
export function layoutSeats(n: number, rows = 7): SeatPos[] {
  const radii = Array.from({ length: rows }, (_, i) => 38 + i * 11);
  const sum = radii.reduce((a, b) => a + b, 0);
  const pts: SeatPos[] = [];
  radii.forEach((r, row) => {
    const cnt = row === rows - 1 ? n - pts.length : Math.round((n * r) / sum);
    for (let i = 0; i < cnt; i++) {
      const angle = Math.PI * (1 - (i + 0.5) / cnt);
      pts.push({ x: 150 + r * 1.35 * Math.cos(angle), y: 112 - r * Math.sin(angle), angle, row });
    }
  });
  return pts.sort((a, b) => b.angle - a.angle || a.row - b.row);
}

export function Hemicycle({
  book,
  selected,
  onSelect,
  filterParty,
  filterBloc,
  selectedSeat,
  onSeat,
}: {
  book: Bookmark[];
  selected?: string | undefined;
  onSelect: (k: string) => void;
  filterParty?: string;
  filterBloc?: string;
  selectedSeat?: number | undefined;
  onSeat?: (i: number, k: string, n: number) => void;
}) {
  const total = book.reduce((a, b) => a + b.seats, 0);
  const pos = useMemo(() => layoutSeats(total), [total]);
  const owners = useMemo(() => {
    const o: Array<{ key: string; n: number }> = [];
    for (const p of book) for (let i = 0; i < p.seats; i++) o.push({ key: p.key, n: i + 1 });
    return o;
  }, [book]);
  const byKey = useMemo(() => Object.fromEntries(book.map((p) => [p.key, p])), [book]);
  return (
    <svg viewBox="0 0 300 124" className="hemi" role="group" aria-label={t('ui.hemiAria')}>
      {pos.map((p, i) => {
        const o = owners[i];
        const party = o ? byKey[o.key] : undefined;
        const dim =
          !!party &&
          ((filterParty && filterParty !== party.key) || (filterBloc && filterBloc !== party.bloc));
        const hot = !!party && selected === party.key;
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={hot || selectedSeat === i ? 3.9 : 3.3}
            fill={party?.color ?? 'none'}
            className={`seat ${dim ? 'dim' : ''} ${hot ? 'hot' : ''}`}
            tabIndex={0}
            role="button"
            aria-label={party ? `${party.shortName} ${t('explorer.seat', { n: i + 1 })}` : ''}
            onClick={() => {
              if (o) {
                onSelect(o.key);
                onSeat?.(i, o.key, o.n);
              }
            }}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && o) {
                e.preventDefault();
                onSelect(o.key);
                onSeat?.(i, o.key, o.n);
              }
            }}
          >
            <title>{party ? `${party.shortName} · ${t('explorer.seat', { n: i + 1 })}` : ''}</title>
          </circle>
        );
      })}
      <text x={150} y={108} textAnchor="middle" className="hemi-total">
        {total}
      </text>
    </svg>
  );
}
