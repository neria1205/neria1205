import { useMemo, useState } from 'react'
import { Badge } from './ui'
import type { RealMkRow } from '../engine/realmk'
import { mkInitials } from '../engine/members'
import { Check, Info } from 'lucide-react'
import { gnd } from '../utils/gender'

const initials = mkInitials
const TONE: Record<string, 'ok' | 'warn' | 'info' | 'bad' | 'mute'> = { pm: 'ok', minister: 'info', oppLeader: 'warn', speaker: 'info', leader: 'warn', chair: 'mute', mk: 'mute' }

/** Searchable list of the real 26th-Knesset members (+ seatless ministers) with party filter pills and role badges. */
export function RealMkPicker({ rows, value, onPick }: { rows: RealMkRow[]; value: string; onPick: (r: RealMkRow) => void }) {
  const [q, setQ] = useState(''); const [party, setParty] = useState('all')
  const parties = useMemo(() => { const m = new Map<string, { id: string; name: string; n: number }>(); for (const r of rows) { const e = m.get(r.partyId) ?? { id: r.partyId, name: r.partyName, n: 0 }; e.n++; m.set(r.partyId, e) } return [...m.values()].sort((a, b) => b.n - a.n) }, [rows])
  const list = rows.filter(r => (party === 'all' || r.partyId === party) && (!q.trim() || `${r.name} ${r.partyName} ${r.badge}`.includes(q.trim())))
  return (
    <div className="grid gap-2" data-testid="real-mk-picker">
      <input className="input" type="search" aria-label="חיפוש לפי שם, מפלגה או תפקיד" placeholder="חיפוש לפי שם, מפלגה או תפקיד…" value={q} onChange={e => setQ(e.target.value)} data-testid="real-mk-search" />
      <div className="relative"><div className="chip-scroll" role="tablist" aria-label="סינון לפי מפלגה">{[{ id: 'all', name: 'הכול' }, ...parties].map(p => <button key={p.id} role="tab" aria-selected={party === p.id} data-testid={`real-party-${p.id}`} onClick={() => setParty(p.id)} className={`shrink-0 px-3 min-h-[40px] rounded-full border text-xs font-bold ${party === p.id ? 'border-accent bg-accent/15 text-accent' : 'border-line text-tx2'}`}>{p.name}</button>)}</div><span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#131c31] to-transparent" /></div>
      <div className="text-[11px] text-tx2" aria-live="polite">{list.length} מתוך {rows.length}</div>
      <ul className="grid gap-1.5 max-h-[46vh] overflow-y-auto pe-1" role="radiogroup" aria-label="בחירת דמות">
        {list.map(r => (
          <li key={r.id}><button role="radio" aria-checked={value === r.id} data-testid="real-mk-card" data-id={r.id} onClick={() => onPick(r)} className={`relative w-full text-start card p-2.5 min-h-[56px] flex flex-col gap-2 ${value === r.id ? '!border-2 !border-[#38bdf8] bg-[#38bdf8]/10' : ''}`}>
            <span className="flex items-center gap-3 w-full">
              <span className="w-10 h-10 rounded-full grid place-items-center text-xs font-extrabold shrink-0 text-white" style={{ background: r.color }} aria-hidden>{initials(r.name)}</span>
              <span className="min-w-0 flex-1"><b className="block text-sm truncate">{r.name}</b><span className="block text-[11px] text-tx2 truncate">{r.partyName} · מקום <span className="num">#{r.pos}</span> ברשימה</span></span>
              <Badge tone={TONE[r.role]}>{gnd(r.badge, r.female ? 'f' : 'm')}</Badge>
              {value === r.id && <span aria-hidden className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#38bdf8] text-[#0b1120] grid place-items-center"><Check size={13} strokeWidth={3} /></span>}</span>
            {value === r.id && <span className="flex items-center gap-1.5 w-full rounded-lg bg-black/25 border border-line/60 px-2 py-1.5 text-[11px] text-tx2" data-testid="real-mk-satire"><Info size={13} strokeWidth={1.75} className="shrink-0" aria-hidden />דמות סאטירית בדיונית · אינה מייצגת את האדם האמיתי</span>}
          </button></li>))}
        {list.length === 0 && <li className="text-xs text-tx2 py-3 text-center">לא נמצאו תוצאות.</li>}
      </ul>
    </div>)
}
