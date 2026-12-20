import { useMemo, useState } from 'react'
import type { GameState, KnessetMember, Party } from '../types'
import { Badge, Btn, Empty } from './ui'
import { useGame } from '../store/gameStore'
import { activistsOf } from '../engine/activists61'
import { C61 } from '../engine/career61'

/** Phase 66: "עם מי להיפגש?" — segmented פגישה / רקע, live search, party-colored initials avatars, dossier in רקע mode. */
const AXES: [keyof Party['positions'], string, string, string][] = [['security', 'ביטחון', 'מתון', 'נוקשה'], ['economy', 'כלכלה', 'חברתית', 'שוק חופשי'], ['religion', 'דת', 'חילונית', 'דתית'], ['judiciary', 'משפט', 'בית משפט חזק', 'מרסנת בג"ץ']]
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('')

type GroupBy = 'none' | 'party' | 'trust' | 'imp'
const GROUPS: [GroupBy, string][] = [['none', 'ללא'], ['party', 'מפלגה'], ['trust', 'רמת אמון'], ['imp', 'חשיבות']]
const TRUST_BANDS: [string, (t: number) => boolean][] = [['אמון גבוה (25 ומעלה)', t => t >= 25], ['אמון בינוני (1 עד 24)', t => t >= 1 && t < 25], ['ניטרלי (0)', t => t === 0], ['אמון שלילי', t => t < 0]]
export interface MkRow { m: KnessetMember; t: number; party?: Party }

export function MeetPicker({ g, rows, onMeet }: { g: GameState; rows: MkRow[]; onMeet: (m: KnessetMember) => void }) {
  const { apply } = useGame(); const [who, setWho] = useState<'mk' | 'act'>('mk'); const acts = useMemo(() => activistsOf(g), [g])
  const [mode, setMode] = useState<'meet' | 'bg'>('meet'); const [q, setQ] = useState(''); const [by, setBy] = useState<GroupBy>('none'); const [dos, setDos] = useState<MkRow | null>(null); const [qf, setQf] = useState<'all' | 'with' | 'co' | 'opp' | 'chair'>('all')
  const mine = g.parties.find(p => p.id === g.career?.partyId)
  const chairs = useMemo(() => new Set(g.committees.map(c => c.chairId).filter(Boolean) as string[]), [g.committees])
  const inCo = (r: MkRow) => !!r.party && g.government.coalitionPartyIds.includes(r.party.id)
  const QF: [typeof qf, string, (r: MkRow) => boolean][] = [['all', 'הכול', () => true], ['with', 'איתך ב-61', r => r.t >= C61.withYouThreshold], ['co', 'קואליציה', inCo], ['opp', 'אופוזיציה', r => !inCo(r)], ['chair', 'יו"רי ועדות', r => chairs.has(r.m.id)]]
  const list = useMemo(() => { const f = QF.find(x => x[0] === qf)![2]; return rows.filter(r => f(r) && (!q.trim() || r.m.fullName.includes(q.trim()) || (r.party?.hebrewName ?? '').includes(q.trim()))).slice(0, 130) }, [rows, q, qf, chairs, g.government.coalitionPartyIds]) // eslint-disable-line react-hooks/exhaustive-deps
  const groups = useMemo((): { key: string; label: string; color?: string; rows: MkRow[] }[] => {
    const byTrust = (a: MkRow, b: MkRow) => b.t - a.t
    if (by === 'party') { const m = new Map<string, { key: string; label: string; color?: string; rows: MkRow[]; seats: number }>(); for (const r of list) { const id = r.party?.id ?? '?'; if (!m.has(id)) m.set(id, { key: id, label: r.party?.hebrewName ?? 'ללא מפלגה', color: r.party?.color, rows: [], seats: r.party?.seats ?? 0 }); m.get(id)!.rows.push(r) } return [...m.values()].sort((a, b) => b.seats - a.seats).map(x => ({ ...x, rows: x.rows.sort(byTrust) })) }
    if (by === 'trust') return TRUST_BANDS.map(([label, f]) => ({ key: label, label, rows: list.filter(r => f(r.t)).sort(byTrust) })).filter(x => x.rows.length)
    if (by === 'imp') { const tier = (r: MkRow) => (r.m.isMinister ? 0 : chairs.has(r.m.id) ? 1 : r.m.committeeAssignments.length ? 2 : 3); const L = ['שרים וראשי ממשלה', 'יושבי ראש ועדות', 'חברי ועדות', 'שאר חברי הכנסת']; return L.map((label, i) => ({ key: label, label, rows: list.filter(r => tier(r) === i).sort(byTrust) })).filter(x => x.rows.length) }
    return [{ key: 'all', label: '', rows: list }]
  }, [by, list, chairs])
  const align = (p?: Party) => (p && mine ? Math.round(100 - AXES.reduce((t, [a]) => t + Math.abs((p.positions[a] ?? 0) - (mine.positions[a] ?? 0)), 0) / AXES.length / 2) : null)
  if (dos) {
    const p = dos.party; const top = p ? [...AXES].sort((a, b) => Math.abs(p.positions[b[0]] ?? 0) - Math.abs(p.positions[a[0]] ?? 0))[0] : null
    const al = align(p); const side = top && p ? ((p.positions[top[0]] ?? 0) >= 0 ? top[3] : top[2]) : ''
    const comm = dos.m.committeeAssignments.map(id => g.committees.find(c => c.id === id)?.name).filter(Boolean)
    return (
      <div className="grid gap-3" data-testid="dossier">
        <Btn size="sm" className="self-start min-h-[44px]" onClick={() => setDos(null)}>‹ חזרה לרשימה</Btn>
        <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-full grid place-items-center font-extrabold text-white shrink-0" style={{ background: p?.color || '#475569' }} aria-hidden>{initials(dos.m.fullName)}</span><div><b>{dos.m.fullName}</b><div className="text-xs text-tx2">{dos.m.isMinister ? dos.m.governmentRole ?? 'שר/ה' : 'חבר/ת כנסת'} · {p?.hebrewName}</div></div></div>
        <div className="card p-3 grid gap-1.5 text-sm">
          <div className="flex justify-between"><span>אמון אישי כלפיך</span><b dir="ltr">{dos.t}</b></div>
          {al !== null && <div className="flex justify-between"><span>התאמה בהצבעות לסיעה שלך</span><b dir="ltr">{al}%</b></div>}
          <div><span className="text-tx2">תחומי עניין: </span>{comm.length ? comm.join(', ') : top ? `${top[1]}` : 'לא ידוע'}</div>
          <div><span className="text-tx2">מה משכנע: </span>{top ? `הצעות בציר ${top[1]} בכיוון ${side}; הבטחות שנשמרות; ` : ''}{dos.t < 0 ? 'קודם צריך לבנות אמון בפגישה.' : 'פגישה עם הצעה ברורה.'}</div>
          <p className="text-[11px] text-tx2">הרקע נגזר מנתוני המפלגה במשחק ואינו ציטוט או תיאור של אדם אמיתי.</p>
        </div>
        <Btn variant="primary" className="min-h-[48px]" onClick={() => onMeet(dos.m)}>לפגישה עם {dos.m.fullName}</Btn>
      </div>)
  }
  return (
    <div className="grid gap-2.5" data-testid="meet-picker">
      <div className="flex gap-1.5" role="tablist" aria-label="עם מי">{([['mk', 'חברי כנסת'], ['act', 'פעילי מפלגה']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={who === id} data-testid={`mp-who-${id}`} variant={who === id ? 'primary' : 'default'} className="min-h-[44px] flex-1" onClick={() => setWho(id)}>{l}</Btn>)}</div>
      {who === 'act' ? (acts.length === 0 ? <Empty>אין פעילים. דורש חברות במפלגה.</Empty> : <ul className="grid gap-1.5" data-testid="activists">{acts.map(a => (
        <li key={a.id} className="card p-2.5 grid gap-1.5"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><b className="text-sm block">{a.name}</b><span className="text-[11px] text-tx2">{a.role} · {a.city} (דמות בדיונית)</span></div><Badge tone={a.rel >= 50 ? 'ok' : 'info'}><bdi dir="ltr">{a.rel}</bdi></Badge></div>
          <div className="text-xs"><span className="text-tx2">רוצה: </span>{a.want}</div>
          <Btn variant="primary" className="min-h-[44px]" data-testid="activist-meet" onClick={() => apply({ type: 'CAREER61_ACTIVIST', id: a.id })}>פגישה (פעולה)</Btn></li>))}</ul>) : <>
      <div className="flex gap-1.5" role="tablist" aria-label="מצב">{([['meet', 'פגישה'], ['bg', 'רקע']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={mode === id} data-testid={`mp-${id}`} variant={mode === id ? 'primary' : 'default'} className="min-h-[44px] flex-1" onClick={() => setMode(id)}>{l}</Btn>)}</div>
      <input className="input" type="search" aria-label="חיפוש לפי שם או מפלגה" placeholder="חיפוש לפי שם או מפלגה" value={q} onChange={e => setQ(e.target.value)} data-testid="mp-search" />
      <div className="flex gap-1.5 overflow-x-auto" role="tablist" aria-label="סינון מהיר" data-testid="mp-quick">{QF.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={qf === id} data-testid={`mp-q-${id}`} onClick={() => setQf(id)} className={`min-h-[40px] px-3.5 rounded-full border text-xs font-bold whitespace-nowrap ${qf === id ? 'bg-accent text-slate-950 border-accent' : 'border-line text-tx2'}`}>{l}</button>)}</div>
      <div className="flex items-center gap-2 min-w-0" role="group" aria-label="קיבוץ הרשימה"><span className="text-[11px] text-tx2 shrink-0">קבץ לפי</span>
        <div className="seg flex-1 min-w-0 !mb-0" data-testid="mp-group">{GROUPS.map(([id, l]) => <button key={id} role="tab" aria-selected={by === id} data-testid={`mp-by-${id}`} onClick={() => setBy(id)}>{l}</button>)}</div></div>
      {list.length === 0 ? <Empty>לא נמצאו חברי כנסת.</Empty> : groups.map(gr => (
        <section key={gr.key} className="grid gap-1.5" data-testid="mp-group-section">
          {gr.label && <h3 className="text-xs font-bold text-tx2 flex items-center gap-1.5 pt-1">{gr.color && <i className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: gr.color }} aria-hidden />}{gr.label}<span className="stat-chip border border-line bg-white/5">{gr.rows.length}</span></h3>}
          <ul className="grid gap-1.5">{gr.rows.map(r => (
        <li key={r.m.id}><button className="card w-full p-2.5 text-start flex items-center gap-2.5 min-h-[56px]" onClick={() => (mode === 'bg' ? setDos(r) : onMeet(r.m))}>
          <span className="w-10 h-10 rounded-full grid place-items-center font-extrabold text-white text-sm shrink-0" style={{ background: r.party?.color || '#475569' }} aria-hidden>{initials(r.m.fullName)}</span>
          <span className="flex-1 min-w-0"><b className="text-sm block truncate">{r.m.fullName}</b><span className="block text-[11px] text-tx2 truncate">{r.m.isMinister ? r.m.governmentRole ?? 'שר/ה' : chairs.has(r.m.id) ? 'יו"ר ועדה' : 'חבר/ת כנסת'} · {r.party?.hebrewName}</span>
            <span className="flex gap-1 flex-wrap mt-0.5">{r.t >= C61.withYouThreshold && <span className="px-1.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/40">איתך ב-61</span>}{chairs.has(r.m.id) && <span className="px-1.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/40">יו"ר ועדה</span>}{r.m.isMinister && <span className="px-1.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">שר</span>}</span></span>
          <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[11px] font-bold ${r.t >= C61.withYouThreshold ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : r.t > 0 ? 'bg-sky-500/15 text-sky-300 border-sky-500/40' : r.t < 0 ? 'bg-rose-500/15 text-rose-300 border-rose-500/40' : 'bg-white/5 text-tx2 border-line'}`}>אמון <bdi dir="ltr">{r.t > 0 ? `+${r.t}` : r.t}</bdi></span></button></li>))}</ul></section>))}</>}
    </div>)
}
