import { useMemo, useState } from 'react'
import { Building2, ChevronLeft, ChevronRight, Pencil, Search, Trash2, Wrench } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useGame } from '../store/gameStore'
import { AI_STATE_LABEL } from '../engine/ai'
import { Badge, Btn, Card, Confirm, PartyChip, Scroll, StatusBadge } from '../components/ui'
import { PartyEditor } from '../components/PartyEditor'
import { MergeDialog, SplitWorkspace, WarRoom } from '../components/WarRoom'
import { MemberSheet } from '../components/MemberViews'
import { AXIS_LABEL } from '../data/world'
import { inCoalition, isExternal } from '../engine/coalition'
import { removeParty } from '../engine/commands'
import { listSlot, mkInitials, partyRoster, sortMksByListPosition } from '../engine/members'
import { goBack } from '../utils/useRoute'
import type { Axis } from '../types'

const AXES: Axis[] = ['security', 'economy', 'religion', 'judiciary']
const tone = (v: number) => (v >= 65 ? 'bg-emerald-500' : v >= 40 ? 'bg-amber-500' : 'bg-red-500')
const Kpi = ({ label, v, max = 100, dec }: { label: string; v: number; max?: number; dec?: boolean }) => (
  <div className="rounded-xl border border-line bg-black/20 p-2 grid gap-1" data-testid="kpi"><span className="text-[11px] text-tx2 leading-tight">{label}</span><b className="num text-lg leading-none" dir="ltr">{dec ? v.toFixed(1) : Math.round(v)}</b>
    <span className="h-1.5 rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className={`block h-full ${tone((v / max) * 100)}`} style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /></span></div>)

/** "מפלגות וח"כים": ONE read-only directory. Every editing / world-changing control exists only in Architect mode. */
export default function Parties() {
  const { game: g, act } = useGame()
  const arch = !!g.architect?.active
  const [sel, setSel] = useState<string>(g.parties[0]?.id ?? '')
  const [tab, setTab] = useState<'mks' | 'stance' | 'hist'>('mks'); const [q, setQ] = useState(''); const [mem, setMem] = useState<string | null>(null)
  const [edit, setEdit] = useState(false); const [del, setDel] = useState(false); const [room, setRoom] = useState(false)
  const [dlg, setDlg] = useState<null | 'split' | 'merge' | 'dissolve'>(null)
  const p = g.parties.find(x => x.id === sel) ?? g.parties[0]
  const mks = useMemo(() => p ? sortMksByListPosition(partyRoster(g, p.id), p.id) : [], [g, p])
  if (!p) return null
  const leader = g.politicians.find(x => x.id === p.leaderId)
  const own = g.career?.partyId ? g.parties.find(x => x.id === g.career!.partyId) : undefined
  const rel = g.parties.filter(o => o.id !== p.id).map(o => ({ o, d: Math.round(AXES.reduce((t, k) => t + Math.abs(o.positions[k] - p.positions[k]), 0) / 4) })).sort((a, b) => a.d - b.d)
  const toPlayer = own && own.id !== p.id ? Math.round(AXES.reduce((t, k) => t + Math.abs(own.positions[k] - p.positions[k]), 0) / 4) : null
  const hist = [...p.history].sort((a, b) => a.knesset - b.knesset).map(h => ({ name: `כנסת ${h.knesset}`, seats: h.seats }))
  const shown = mks.filter(m => !q.trim() || m.fullName.includes(q.trim()) || (m.governmentRole ?? '').includes(q.trim()) || (m.recordedRole ?? '').includes(q.trim()))
  const seated = mks.filter(m => m.status === 'active').length
  const TABS = [['mks', seated === mks.length ? `חברי כנסת (${mks.length})` : `ח״כים ומועמדים (${mks.length})`], ['stance', 'עמדות'], ['hist', 'היסטוריה וקרבה']] as const
  return (<div className="grid gap-3 pb-32" data-testid="parties-dir">
    <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="dir-head"><h1 className="flex items-center gap-2 text-xl font-black min-w-0"><Building2 size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="truncate">מפלגות וח"כים</span></h1>
      <button type="button" className="shrink-0 min-h-[44px] px-3 rounded-xl border border-line bg-white/[.04] text-xs font-bold flex items-center gap-1" onClick={() => goBack(g.career61 ? 'month' : 'overview')} data-testid="dir-back"><ChevronRight size={15} strokeWidth={1.75} aria-hidden />חזרה</button></div>
    <div className="relative"><div className="chip-scroll pe-8" role="listbox" aria-label="רשימת מפלגות">{g.parties.map(x => (
      <button key={x.id} type="button" role="option" aria-selected={x.id === p.id} onClick={() => { setSel(x.id); setRoom(false); setQ('') }} className={`shrink-0 min-h-[44px] px-3 rounded-full border text-sm flex items-center gap-2 ${x.id === p.id ? 'border-accent bg-slate-800' : 'border-line bg-black/20'}`}><i className="w-2.5 h-2.5 rounded-full" style={{ background: x.color }} /><span className="whitespace-nowrap">{x.hebrewName}</span><b className="num text-xs text-tx2">{x.seats}</b></button>))}</div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden /></div>

    {arch && <div className="card p-2 flex flex-wrap items-center gap-1.5 border-amber-500/40" data-testid="arch-tools"><span className="text-[11px] text-amber-300 flex items-center gap-1 me-auto"><Wrench size={13} strokeWidth={1.75} aria-hidden />כלי ארכיטקט</span>
      <Btn size="sm" onClick={() => setEdit(true)} data-testid="arch-edit"><Pencil size={13} />עריכה</Btn><Btn size="sm" onClick={() => setRoom(v => !v)} data-testid="arch-room">{room ? 'סגירת הלשכה' : 'לשכה, פיצול ואיחוד'}</Btn><Btn size="sm" variant="danger" onClick={() => setDel(true)} aria-label="הסרת מפלגה" data-testid="arch-delete"><Trash2 size={13} /></Btn></div>}
    {arch && room && <WarRoom partyId={p.id} onSplit={() => setDlg('split')} onMerge={() => setDlg('merge')} onDissolve={() => setDlg('dissolve')} />}

    <div className="card p-3 grid gap-3" data-testid="party-card">
      <div className="flex items-start gap-3">
        <div className="w-14 h-14 rounded-xl grid place-items-center text-xl font-black shrink-0 shadow-lg" style={{ background: p.color, color: '#fff' }} aria-label="סמל המפלגה (מציין מיקום, לא לוגו רשמי)">{p.shortName.slice(0, 2)}</div>
        <div className="min-w-0 flex-1 grid gap-1 text-sm"><b className="text-lg leading-tight">{p.hebrewName}</b><span className="text-[11px] text-tx2 truncate" dir="ltr" style={{ textAlign: 'start' }}>{p.name}</span>
          <span>מנהיג/ה: <b>{leader?.name ?? '-'}</b></span><span className="text-tx2 text-[13px]">אידיאולוגיה: {p.ideology}</span>
          <div className="flex flex-wrap items-center gap-1.5"><Badge tone="info"><span className="num">{p.seats}</span> מנדטים</Badge>{inCoalition(g, p.id) ? <><Badge tone="ok">קואליציה</Badge>{g.phase === 'simulation' && <StatusBadge s={p.status} />}</> : isExternal(g, p.id) ? <Badge tone="info">תמיכה חיצונית</Badge> : <Badge tone="mute">אופוזיציה</Badge>}{p.aiState && <Badge tone="info" title={p.aiState.reason}>{AI_STATE_LABEL[p.aiState.state]}</Badge>}{p.source !== 'verified' && <Badge tone="warn" title="נתון ברירת מחדל של המשחק">{p.source === 'player' ? 'נוצרה ע"י שחקן' : 'הנחת משחק'}</Badge>}</div></div></div>
      <div className="grid grid-cols-2 gap-2"><Kpi label="פופולריות בסקרים (%)" v={p.popularity} max={40} dec /><Kpi label="אחדות פנימית" v={p.unity} /><Kpi label="נאמנות לממשלה" v={p.loyalty} /><Kpi label="שביעות רצון מההסכם" v={p.satisfaction} /></div>
    </div>

    <div role="tablist" aria-label="תצוגת מפלגה" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="dir-tabs">{TABS.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`dtab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-[11px] min-[400px]:text-xs font-bold px-1 whitespace-nowrap ${tab === id ? 'bg-accent/20 text-white border border-accent/50' : 'text-tx2'}`}>{l}</button>)}</div>

    {tab === 'mks' && <div className="grid gap-2 pb-24" data-testid="mk-list">
      <label className="relative block"><span className="sr-only">חיפוש ח"כ</span><Search size={16} strokeWidth={1.75} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2 pointer-events-none" aria-hidden /><input className="input w-full min-h-[44px]" style={{ paddingInlineStart: '2.25rem' }} type="search" placeholder={'חיפוש ח"כ לפי שם או תפקיד...'} value={q} onChange={e => setQ(e.target.value)} data-testid="mk-search" /></label>
      {shown.length === 0 && <p className="text-sm text-tx2 text-center py-4">לא נמצאו ח"כים.</p>}
      <ul className="card divide-y divide-line/60">{shown.map(m => { const role = m.id === p.leaderId ? 'יו"ר הסיעה' : m.status === 'candidate' ? 'מועמד/ת ברשימה' : m.isMinister ? (m.governmentRole ?? 'שר/ה') : 'ח"כ'; return (
        <li key={m.id}><button type="button" className="w-full min-h-[56px] px-3 py-2 flex items-center gap-2.5 text-start" onClick={() => setMem(m.id)} data-testid="mk-row">
          <span className="w-9 h-9 rounded-lg grid place-items-center text-xs font-black text-white shrink-0" style={{ background: p.color }} aria-hidden>{mkInitials(m.fullName)}</span>
          <span className="num shrink-0 min-w-[28px] text-center text-[11px] px-1.5 py-0.5 rounded-md bg-white/5 text-tx2" dir="ltr" title="מקום ברשימה" data-testid="slot">#{listSlot(m)}</span><span className="min-w-0 flex-1 grid gap-0.5"><b className="text-sm truncate">{m.fullName}</b><span className="h-1.5 rounded-full bg-white/10 overflow-hidden block max-w-[120px]" dir="ltr" aria-label={`נאמנות ליו"ר ${m.loyaltyToLeader}`}><span className={`block h-full ${tone(m.loyaltyToLeader)}`} style={{ width: `${m.loyaltyToLeader}%` }} /></span></span>
          <span className="shrink-0 max-w-[110px] truncate text-[11px] px-2 py-1 rounded-full border border-line text-tx2">{role}</span><ChevronLeft size={15} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /></button></li>) })}</ul>
      <p className="text-[11px] text-tx2">נאמנות ליו"ר: מאפיין סימולציה בדיוני, לא נתון על אדם אמיתי.</p></div>}

    {tab === 'stance' && <Card title="עמדות מדיניות (קריאה בלבד)"><div className="grid gap-2.5" data-testid="stances">{AXES.map(a => { const v = p.positions[a]; return (
      <div key={a}><div className="flex justify-between text-xs mb-1"><span>{AXIS_LABEL[a]}</span><b className="num" dir="ltr">{v}</b></div>
        <div className="relative h-2 rounded bg-[#0f1824]" dir="ltr"><div className="absolute top-0 bottom-0 w-px bg-slate-500 left-1/2" /><div className="absolute top-[-3px] w-3 h-3 rounded-full" style={{ left: `calc(${(v + 100) / 2}% - 6px)`, background: p.color }} /></div></div>) })}</div>
      <p className="text-[11px] text-tx2 mt-2">ערכי העמדות הם הערכות משחק (-100 עד 100).</p></Card>}

    {tab === 'hist' && <div className="grid gap-3">
      <Card title="תוצאות היסטוריות (מנדטים)">{hist.length ? <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={170}><LineChart data={hist}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="name" stroke="#94a3b8" fontSize={11} /><YAxis stroke="#94a3b8" fontSize={11} width={30} /><Tooltip contentStyle={{ background: '#131c31', border: '1px solid #1e293b' }} /><Line dataKey="seats" stroke={p.color} strokeWidth={2} dot /></LineChart></ResponsiveContainer></div> : <p className="text-sm text-tx2">אין נתונים היסטוריים.</p>}
        <p className="text-[11px] text-tx2">נתוני הכנסת ה-25 מסומנים כמאומתים רק היכן שהוזנו; הכנסת ה-26 היא הנחת משחק.</p></Card>
      {toPlayer !== null && own && <div className="card p-3 flex items-center justify-between gap-2 text-sm" data-testid="to-player"><span>קרבה אידיאולוגית ל<b>{own.hebrewName}</b> (המפלגה שלך)</span><Badge tone={toPlayer < 25 ? 'ok' : toPlayer < 50 ? 'warn' : 'bad'}><span className="num">{toPlayer}</span></Badge></div>}
      <Card title="קרבה אידיאולוגית (מרחק ממוצע – נמוך = קרוב)"><Scroll><table className="tbl"><tbody>{rel.map(({ o, d }) => <tr key={o.id}><td><PartyChip party={o} /></td><td className="w-1/2"><span className="h-2 rounded bg-white/10 overflow-hidden block" dir="ltr"><span className="block h-full bg-sky-400" style={{ width: `${Math.max(4, 100 - d / 2)}%` }} /></span></td><td className="num text-end">{d}</td></tr>)}</tbody></table></Scroll></Card>
      <Card title="יומן סיבות ושינויים">{p.reasonLog.length ? <ul className="text-sm space-y-1">{p.reasonLog.slice(0, 8).map((r, i) => <li key={i}><span className="num text-tx2 text-xs">{r.date}</span> – {r.text}</li>)}</ul> : <p className="text-sm text-tx2">אין עדיין שינויים מתועדים.</p>}</Card></div>}

    <MemberSheet id={mem} onClose={() => setMem(null)} />
    {arch && dlg === 'split' && <SplitWorkspace partyId={p.id} onClose={() => setDlg(null)} />}
    {arch && (dlg === 'merge' || dlg === 'dissolve') && <MergeDialog partyId={p.id} mode={dlg} onClose={() => { setDlg(null); if (!g.parties.some(x => x.id === sel)) setSel(g.parties[0]?.id ?? '') }} />}
    {arch && edit && <PartyEditor partyId={p.id} onClose={() => setEdit(false)} />}
    {arch && <Confirm open={del} danger yes="הסרה" onNo={() => setDel(false)} text={`להסיר את ${p.hebrewName} מהמשחק? ${p.seats > 0 ? 'יש לה מנדטים – ההסרה אפשרית רק בשלב הבחירות.' : ''}`}
      onYes={() => { act(s => removeParty(s, p.id)); setDel(false); setSel(g.parties.find(x => x.id !== p.id)?.id ?? '') }} />}
  </div>)
}
