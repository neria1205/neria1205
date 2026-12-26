import { useState } from 'react'
import { ChevronLeft, Landmark } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { SeatMap } from './SeatViz'
import { majorityInfo } from '../engine/coalition'
import { go } from '../utils/useRoute'

type Filter = 'all' | 'coalition' | 'opposition'
/** "מפת הכנסת": 120-seat hemicycle by party. Filter coalition / opposition, tap a party (chip or seat) for its card; your own party carries a gold ring. */
export function KnessetMap({ compact }: { compact?: boolean }) {
  const { game: g } = useGame(); const [flt, setFlt] = useState<Filter>('all'); const [sel, setSel] = useState<string | null>(null)
  const parties = g.parties.filter(p => p.seats > 0)
  const co = g.government.coalitionPartyIds; const ext = g.government.externalSupportPartyIds ?? []
  const m = majorityInfo(g); const mine = g.career?.partyId
  const dimIds = flt === 'all' ? [] : parties.filter(p => (flt === 'coalition' ? !co.includes(p.id) : co.includes(p.id))).map(p => p.id)
  const shown = parties.filter(p => !dimIds.includes(p.id)).sort((a, b) => b.seats - a.seats)
  const p = sel ? parties.find(x => x.id === sel) : undefined
  const role = (id: string) => (co.includes(id) ? 'קואליציה' : ext.includes(id) ? 'תמיכה מבחוץ' : 'אופוזיציה')
  const leader = p?.leaderId ? (g.politicians.find(x => x.id === p.leaderId)?.name ?? g.members.find(x => x.id === p.leaderId)?.fullName) : undefined
  const FL: [Filter, string][] = [['all', 'כולם'], ['coalition', 'קואליציה'], ['opposition', 'אופוזיציה']]
  return (
    <div className="last:pb-28" data-testid="knesset-map-wrap"><section className="card p-3 grid gap-2" data-testid="knesset-map" aria-label="מפת הכנסת">
      <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-extrabold text-sm"><Landmark size={16} strokeWidth={1.75} className="text-accent" aria-hidden />מפת הכנסת</h2>
        <span className="text-[11px] text-tx2">קואליציה <b className="num" dir="ltr">{m.paper}</b> · אופוזיציה <b className="num" dir="ltr">{120 - m.paper}</b></span></div>
      <div className="flex gap-1.5" role="tablist" aria-label="סינון מפת הכנסת">{FL.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={flt === id} data-testid={`map-filter-${id}`} onClick={() => { setFlt(id); setSel(null) }}
        className={`flex-1 min-h-[44px] rounded-xl border text-xs font-bold ${flt === id ? 'border-accent bg-accent/15 text-accent' : 'border-line text-tx2'}`}>{l}</button>)}</div>
      <SeatMap parties={parties} coalitionIds={co} externalIds={ext} selectedId={sel} onSelect={id => setSel(sel === id ? null : id)} dimIds={dimIds} markId={mine ?? undefined} noLegend height={compact ? 230 : 280} />
      <p className="text-[11px] text-tx2 text-center">טבעת לבנה = קואליציה · מקווקוות = תמיכה מבחוץ · טבעת זהובה = המפלגה שלך</p>
      <div className="flex flex-wrap gap-1.5 justify-center" data-testid="map-chips">{shown.map(x => <button key={x.id} type="button" onClick={() => setSel(sel === x.id ? null : x.id)} data-testid={`map-chip-${x.id}`} aria-pressed={sel === x.id}
        className={`min-h-[44px] px-2.5 rounded-xl border text-xs flex items-center gap-1.5 whitespace-nowrap ${sel === x.id ? 'border-accent bg-accent/10' : 'border-line'}`}><i className="w-3 h-3 rounded-full" style={{ background: x.color }} aria-hidden />{x.shortName}<b className="num" dir="ltr">{x.seats}</b>{x.id === mine && <span className="text-[10px] text-amber-300">שלך</span>}</button>)}</div>
      {p && <div className="rounded-xl border border-accent/40 bg-accent/5 p-3 grid gap-1" data-testid="map-detail">
        <b className="flex items-center gap-2"><i className="w-3 h-3 rounded-full" style={{ background: p.color }} aria-hidden />{p.hebrewName}</b>
        <div className="text-xs text-tx2">{role(p.id)} · <b className="num" dir="ltr">{p.seats}</b> מנדטים{leader ? <> · יו"ר: {leader}</> : null}</div>
        <div className="text-xs text-tx2">תמיכה בסקר: <b className="num" dir="ltr">{p.popularity.toFixed(1)}%</b> · אחדות <b className="num" dir="ltr">{Math.round(p.unity)}</b></div>
        <button type="button" className="min-h-[44px] mt-1 rounded-xl border border-line text-xs font-bold flex items-center justify-center gap-1" onClick={() => go('knesset')} data-testid="map-to-members">ח"כי המפלגה ברשימה<ChevronLeft size={14} aria-hidden /></button>
      </div>}
    </section></div>)
}
