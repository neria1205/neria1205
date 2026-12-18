import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Card, PageTitle } from '../components/ui'
import { regionalPoll } from '../engine/regions'

/** Our own schematic map (stylised areas, not a cartographic map). Shows the poll leader per area; tap an area for the breakdown. */
export default function MapPage() {
  const { game: g } = useGame()
  const rs = regionalPoll(g); const [sel, setSel] = useState(rs[0].id); const cur = rs.find(r => r.id === sel)!
  const leaders = new Map<string, { name: string; color: string; areas: string[] }>()
  for (const r of rs) { const l = leaders.get(r.top.partyId) ?? { name: r.top.name, color: r.top.color, areas: [] }; l.areas.push(r.name); leaders.set(r.top.partyId, l) }
  return (
    <div className="grid gap-3" data-testid="map-page">
      <PageTitle title="מפה" sub="מי מוביל בסקר בכל אזור (מפה סכמטית, מודל משחקי)" />
      <Card pad={false}>
        <svg viewBox="30 0 220 530" className="w-full max-h-[62vh]" role="img" aria-label="מפה סכמטית של אזורי הארץ ומפלגה מובילה בכל אזור">
          {rs.map(r => (
            <g key={r.id} tabIndex={0} role="button" aria-label={`${r.name}: ${r.top.name} ${r.top.pct}%`} onClick={() => setSel(r.id)} onKeyDown={e => { if (e.key === 'Enter') setSel(r.id) }} style={{ cursor: 'pointer', outline: 'none' }}>
              <polygon points={r.points} fill={r.top.color} fillOpacity={sel === r.id ? 0.95 : 0.6} stroke={sel === r.id ? '#fff' : '#0b1020'} strokeWidth={sel === r.id ? 3 : 1.5} strokeLinejoin="round" />
              <text x={r.label[0]} y={r.label[1]} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" stroke="#0b1020" strokeWidth="2.5" paintOrder="stroke">{r.short}</text>
              <text x={r.label[0]} y={r.label[1] + 14} textAnchor="middle" fontSize="11" fill="#fff" stroke="#0b1020" strokeWidth="2.5" paintOrder="stroke">{r.top.pct}%</text>
            </g>))}
        </svg>
      </Card>
      <Card title={`${cur.name}: פילוח`} >
        <ul className="grid gap-1.5" data-testid="region-shares">{cur.shares.map(s => <li key={s.partyId} className="flex items-center gap-2 text-sm"><i className="w-3 h-3 rounded-full" style={{ background: s.color }} /><span className="flex-1">{s.name}</span><b dir="ltr">{s.pct}%</b></li>)}</ul>
      </Card>
      <ul className="flex flex-wrap gap-1.5">{[...leaders.values()].map(l => <li key={l.name} className="rounded-full border border-line px-3 py-1 text-xs flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full" style={{ background: l.color }} /><b>{l.name}</b> {l.areas.join(' · ')}</li>)}</ul>
      <p className="text-[11px] text-tx2">המפה היא מודל משחקי: ההנחות לגבי האזורים הן הנחות עבודה (לא מאומתות) ואינן נתוני בחירות אמיתיים.</p>
    </div>)
}
