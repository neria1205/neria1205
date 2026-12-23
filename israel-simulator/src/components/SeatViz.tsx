import { useMemo } from 'react'
import type { Party } from '../types'
import { bySpectrum, hemicycle } from '../engine/seats'
import { onColor } from '../utils/partyColors'

interface Props {
  parties: Party[]
  coalitionIds?: string[]
  externalIds?: string[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  height?: number
  /** Phase 3: parties drawn faded, a gold ring on the player's own party, and an option to hide the built-in legend */
  dimIds?: string[]; markId?: string; noLegend?: boolean
}

/** 120-seat hemicycle. One circle per MP; colour from Party.color (central registry). Coalition seats get a white ring. */
export function SeatMap({ parties, coalitionIds, externalIds, selectedId, onSelect, height = 300, dimIds, markId, noLegend }: Props) {
  const ordered = useMemo(() => bySpectrum(parties.filter(p => p.seats > 0)), [parties])
  const total = ordered.reduce((a, p) => a + p.seats, 0)
  const pts = useMemo(() => hemicycle(total, 640, height), [total, height])
  const seats = useMemo(() => {
    const out: { x: number; y: number; p: Party }[] = []; let i = 0
    for (const p of ordered) for (let k = 0; k < p.seats; k++) out.push({ ...pts[i++], p })
    return out
  }, [ordered, pts])
  return (
    <div>
      <svg viewBox={`0 0 640 ${height}`} className="w-full h-auto" role="img" aria-label={`מפת ${total} מושבי הכנסת`} direction="ltr" style={{ direction: 'ltr' }}>
        {seats.map((s, i) => {
          const co = coalitionIds?.includes(s.p.id); const ext = externalIds?.includes(s.p.id)
          const dim = (selectedId && selectedId !== s.p.id) || dimIds?.includes(s.p.id); const mine = markId === s.p.id
          return (
            <circle key={i} className="seat" cx={s.x} cy={s.y} r={height > 250 ? 10.5 : 8} fill={s.p.color} opacity={dim ? 0.25 : 1}
              stroke={mine ? '#fde047' : co ? '#fff' : ext ? '#fff' : 'transparent'} strokeWidth={mine || co || ext ? 2 : 0} strokeDasharray={ext && !co ? '3 2' : undefined}
              onClick={() => onSelect?.(s.p.id)} style={{ cursor: onSelect ? 'pointer' : 'default' }}><title>{s.p.hebrewName}</title></circle>
          )
        })}
        <text x="320" y={height - 42} textAnchor="middle" fill="#f5f7fa" fontSize="40" fontWeight="800">{total}</text>
        <text x="320" y={height - 18} textAnchor="middle" fill="#a8b3c2" fontSize="13">מושבים בכנסת</text>
      </svg>
      {coalitionIds && !noLegend && <p className="text-[11px] text-tx2 text-center">טבעת לבנה רציפה = קואליציה · מקווקוות = תמיכה חיצונית</p>}
      {!noLegend && <Legend parties={ordered} coalitionIds={coalitionIds} externalIds={externalIds} selectedId={selectedId} onSelect={onSelect} />}
    </div>
  )
}

export function Legend({ parties, coalitionIds, externalIds, selectedId, onSelect }: { parties: Party[]; coalitionIds?: string[]; externalIds?: string[]; selectedId?: string | null; onSelect?: (id: string) => void }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1.5 justify-center mt-2">
      {parties.filter(p => p.seats > 0).map(p => (
        <li key={p.id}>
          <button type="button" onClick={() => onSelect?.(p.id)} className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-md border ${selectedId === p.id ? 'border-accent bg-accent/10' : 'border-transparent hover:border-line'}`}>
            <span className="w-3 h-3 rounded-full" style={{ background: p.color }} aria-hidden />
            <span>{p.shortName}</span><span className="num text-tx2">{p.seats}</span>
            {coalitionIds?.includes(p.id) && <span className="text-[10px] text-emerald-300">● קואליציה</span>}
            {externalIds?.includes(p.id) && <span className="text-[10px] text-sky-300">◐ חיצונית</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Proportional horizontal seat bar (always sums to 120 wide when seats valid). */
export function SeatBar({ parties, total = 120, showMajority = true }: { parties: Party[]; total?: number; showMajority?: boolean }) {
  const ordered = bySpectrum(parties.filter(p => p.seats > 0))
  const sum = ordered.reduce((a, p) => a + p.seats, 0)
  return (
    <div>
      <div className="relative flex h-9 rounded-lg overflow-hidden border border-line" style={{ direction: 'ltr' }} role="img" aria-label="התפלגות המנדטים">
        {ordered.map(p => (
          <div key={p.id} className="flex items-center justify-center text-[11px] font-bold overflow-hidden transition-all duration-500" title={`${p.hebrewName}: ${p.seats}`}
            style={{ width: `${(p.seats / Math.max(total, sum)) * 100}%`, background: p.color, color: onColor(p.color) }}>{p.seats >= 4 ? p.seats : ''}</div>
        ))}
        {showMajority && <div className="absolute top-0 bottom-0 border-l-2 border-dashed border-white/80" style={{ left: `${(61 / total) * 100}%` }} title="רוב: 61" />}
      </div>
      <div className="flex justify-between text-[10px] text-tx2 mt-1" style={{ direction: 'ltr' }}><span>0</span>{showMajority && <span style={{ marginLeft: `${(61 / total) * 100 - 50}%` }}>61 (רוב)</span>}<span>{total}</span></div>
    </div>
  )
}
