import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { GameState, Party } from '../types'

type Range = 6 | 12 | 0
/** "מגמות בסקרים": multi-party seat trend. Tap a party chip to show/hide its line, pick 6 / 12 months / all; your party is drawn thicker. */
export function PollTrends({ g }: { g: GameState }) {
  const hist = g.career61?.newsHist ?? []; const mine = g.career?.partyId
  const last = hist[hist.length - 1]?.seats ?? {}
  const all = useMemo(() => g.parties.filter(p => p.kind !== 'faction' && (last[p.id] ?? 0) > 0).sort((a, b) => (last[b.id] ?? 0) - (last[a.id] ?? 0)), [g.parties, hist.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const [off, setOff] = useState<string[]>([]); const [range, setRange] = useState<Range>(12)
  const data = (range ? hist.slice(-range) : hist).map(h => ({ d: `ח׳ ${h.month}`, ...h.seats }))
  const shown = all.filter(p => !off.includes(p.id)).slice(0, 12)
  const th = Math.max(1, Math.round(120 * (g.settings.threshold ?? 3.25) / 100))
  const toggle = (id: string) => setOff(o => (o.includes(id) ? o.filter(x => x !== id) : [...o, id]))
  const delta = (p: Party) => { const a = hist[hist.length - 1]?.seats[p.id] ?? 0; const b = hist[Math.max(0, hist.length - 2)]?.seats[p.id] ?? a; return a - b }
  return (
    <div className="grid gap-2" data-testid="poll-trends">
      <div className="flex gap-1.5" role="tablist" aria-label="טווח זמן">{([[6, '6 חודשים'], [12, '12 חודשים'], [0, 'הכול']] as [Range, string][]).map(([r, l]) => <button key={r} type="button" role="tab" aria-selected={range === r} data-testid={`trend-range-${r}`} onClick={() => setRange(r)} className={`flex-1 min-h-[44px] rounded-xl border text-xs font-bold ${range === r ? 'border-accent bg-accent/15 text-accent' : 'border-line text-tx2'}`}>{l}</button>)}</div>
      <div style={{ direction: 'ltr' }} aria-label="גרף מגמות בסקרים" role="img"><ResponsiveContainer width="100%" height={230}><LineChart data={data} margin={{ left: 0, right: 8, top: 6, bottom: 0 }}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#a8b3c2" fontSize={11} interval="preserveStartEnd" /><YAxis stroke="#a8b3c2" fontSize={11} width={28} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155', fontSize: 12 }} />
        <ReferenceLine y={th} stroke="#f59e0b" strokeDasharray="4 3" label={{ value: 'אחוז החסימה', fill: '#f59e0b', fontSize: 10, position: 'insideTopRight' }} />
        {(g.career61?.x?.marks ?? []).filter(m => data.some(d => d.d === `ח׳ ${m.month}`)).map((m, i) => <ReferenceLine key={i} x={`ח׳ ${m.month}`} stroke="#a78bfa" strokeDasharray="2 3" label={{ value: m.label, fill: '#a78bfa', fontSize: 9, position: i % 2 ? 'insideBottomLeft' : 'insideTopLeft' }} />)}
        {shown.map(p => <Line key={p.id} dataKey={p.id} name={p.shortName} stroke={p.color} strokeWidth={p.id === mine ? 3.5 : 2} dot={false} isAnimationActive={false} />)}</LineChart></ResponsiveContainer></div>
      <div className="flex flex-wrap gap-1.5" data-testid="trend-chips" role="group" aria-label="מפלגות בגרף">{all.map(p => { const on = !off.includes(p.id); const d = delta(p)
        return <button key={p.id} type="button" aria-pressed={on} data-testid={`trend-chip-${p.id}`} onClick={() => toggle(p.id)} className={`min-h-[44px] px-2.5 rounded-xl border text-xs flex items-center gap-1.5 whitespace-nowrap ${on ? 'border-accent/60 bg-accent/10' : 'border-line opacity-50'}`}><i className="w-3 h-3 rounded-full" style={{ background: p.color }} aria-hidden />{p.shortName}<b className="num" dir="ltr">{last[p.id]}</b>{d !== 0 && <span className={`num text-[10px] ${d > 0 ? 'text-emerald-300' : 'text-rose-300'}`} dir="ltr">{d > 0 ? '+' : ''}{d}</span>}{p.id === mine && <span className="text-[10px] text-amber-300">שלך</span>}</button> })}</div>
    </div>)
}
