import { useMemo, useState } from 'react'
import { Badge } from './ui'
import type { RealMkRow } from '../engine/realmk'

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('')
const TONE: Record<string, 'ok' | 'warn' | 'info' | 'bad' | 'mute'> = { pm: 'ok', minister: 'info', oppLeader: 'warn', speaker: 'info', leader: 'warn', chair: 'mute', mk: 'mute' }

/** Searchable list of the real 26th-Knesset members (+ seatless ministers) with party filter pills and role badges. */
export function RealMkPicker({ rows, value, onPick }: { rows: RealMkRow[]; value: string; onPick: (r: RealMkRow) => void }) {
  const [q, setQ] = useState(''); const [party, setParty] = useState('all')
  const parties = useMemo(() => { const m = new Map<string, { id: string; name: string; n: number }>(); for (const r of rows) { const e = m.get(r.partyId) ?? { id: r.partyId, name: r.partyName, n: 0 }; e.n++; m.set(r.partyId, e) } return [...m.values()].sort((a, b) => b.n - a.n) }, [rows])
  const list = rows.filter(r => (party === 'all' || r.partyId === party) && (!q.trim() || `${r.name} ${r.partyName} ${r.badge}`.includes(q.trim())))
  return (
    <div className="grid gap-2" data-testid="real-mk-picker">
      <input className="input" type="search" aria-label="חיפוש לפי שם, מפלגה או תפקיד" placeholder="חיפוש לפי שם, מפלגה או תפקיד…" value={q} onChange={e => setQ(e.target.value)} data-testid="real-mk-search" />
      <div className="chip-scroll" role="tablist" aria-label="סינון לפי מפלגה">{[{ id: 'all', name: 'הכול' }, ...parties].map(p => <button key={p.id} role="tab" aria-selected={party === p.id} data-testid={`real-party-${p.id}`} onClick={() => setParty(p.id)} className={`shrink-0 px-3 min-h-[40px] rounded-full border text-xs font-bold ${party === p.id ? 'border-accent bg-accent/15 text-accent' : 'border-line text-tx2'}`}>{p.name}</button>)}</div>
      <div className="text-[11px] text-tx2" aria-live="polite">{list.length} מתוך {rows.length}</div>
      <ul className="grid gap-1.5 max-h-[46vh] overflow-y-auto pe-1" role="radiogroup" aria-label="בחירת דמות">
        {list.map(r => (
          <li key={r.id}><button role="radio" aria-checked={value === r.id} data-testid="real-mk-card" data-id={r.id} onClick={() => onPick(r)} className={`w-full text-start card p-2.5 min-h-[56px] flex items-center gap-3 ${value === r.id ? 'border-accent bg-accent/10' : ''}`}>
            <span className="w-10 h-10 rounded-full grid place-items-center text-xs font-extrabold shrink-0 text-white" style={{ background: r.color }} aria-hidden>{initials(r.name)}</span>
            <span className="min-w-0 flex-1"><b className="block text-sm truncate">{r.name}</b><span className="block text-[11px] text-tx2 truncate">{r.partyName}</span></span>
            <Badge tone={TONE[r.role]}>{r.badge}</Badge></button></li>))}
        {list.length === 0 && <li className="text-xs text-tx2 py-3 text-center">לא נמצאו תוצאות.</li>}
      </ul>
    </div>)
}
