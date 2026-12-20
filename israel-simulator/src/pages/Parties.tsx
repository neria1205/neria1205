import { ACC, partyAccess } from '../engine/access'
import { useState } from 'react'
import { Landmark, Lock, Pencil, Trash2 } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useGame } from '../store/gameStore'
import { AI_STATE_LABEL } from '../engine/ai'
import { Badge, Bar, Btn, Card, Confirm, PageTitle, PartyChip, Scroll, StatusBadge } from '../components/ui'
import { PartyEditor } from '../components/PartyEditor'
import { MergeDialog, SplitWorkspace, WarRoom } from '../components/WarRoom'
import { AXIS_LABEL } from '../data/world'
import { inCoalition, isExternal } from '../engine/coalition'
import { removeParty } from '../engine/commands'
import type { Axis } from '../types'

const AXES: Axis[] = ['security', 'economy', 'religion', 'judiciary']
export default function Parties() {
  const { game: g, act } = useGame()
  const [sel, setSel] = useState<string>(g.parties[0]?.id ?? '')
  const [edit, setEdit] = useState(false)
  const [del, setDel] = useState(false)
  const [dlg, setDlg] = useState<null | 'split' | 'merge' | 'dissolve'>(null)
  const [room, setRoom] = useState(false)
  const p = g.parties.find(x => x.id === sel) ?? g.parties[0]
  if (!p) return null
  const leader = g.politicians.find(x => x.id === p.leaderId)
  const acc = partyAccess(g, p.id)
  const rel = g.parties.filter(o => o.id !== p.id).map(o => ({ o, d: Math.round(AXES.reduce((t, k) => t + Math.abs(o.positions[k] - p.positions[k]), 0) / 4) })).sort((a, b) => a.d - b.d)
  const hist = [...p.history].sort((a, b) => a.knesset - b.knesset).map(h => ({ name: `כנסת ${h.knesset}`, seats: h.seats }))
  return (<>
    <PageTitle title="מפלגות • לשכת המפלגה" sub="ניהול פוליטי, משמעת סיעתית וסיכוני עריקה" />
    <div className="grid lg:grid-cols-4 gap-4">
      <div className="min-w-0 flex lg:block gap-1.5 overflow-x-auto lg:overflow-x-visible lg:space-y-1.5 lg:max-h-[75vh] lg:overflow-y-auto pb-1 [&>button]:shrink-0 max-lg:[&>button]:w-auto" role="listbox" aria-label="רשימת מפלגות">{g.parties.map(x => (
        <button key={x.id} role="option" aria-selected={x.id === p.id} onClick={() => setSel(x.id)} className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full border text-sm text-start ${x.id === p.id ? 'border-amber-400 bg-slate-800 shadow-[0_0_10px_rgba(245,158,11,.25)]' : 'border-line bg-slate-900/70 hover:border-slate-500'}`}><PartyChip party={x} /><span className="num text-tx2 font-bold">{x.seats}</span></button>))}</div>
      <div className="lg:col-span-3 space-y-4 min-w-0">
        <Btn onClick={() => setRoom(!room)} aria-expanded={room} disabled={!acc.open} title={acc.open ? undefined : ACC.texts.partyLocked}>{room ? 'חזרה לפרופיל' : (acc.open ? <><Landmark size={14} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />לשכת המפלגה, פיצול ואיחוד</> : <>{<Lock size={13} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />}לשכת המפלגה</>)}</Btn>
        {!acc.open && <p className="text-xs text-tx2" data-testid="office-locked">{ACC.texts.partyLocked}</p>}
        {room && acc.open && <WarRoom partyId={p.id} onSplit={() => setDlg('split')} onMerge={() => setDlg('merge')} onDissolve={() => setDlg('dissolve')} />}
        {!room && <>
        <Card title={p.hebrewName} actions={<div className="flex gap-2"><Btn size="sm" onClick={() => setEdit(true)} disabled={!acc.can.ideology} title={acc.can.ideology ? undefined : 'עריכת עמדות דורשת כוח יו"ר או מצב ארכיטקט'}><Pencil size={13} />עריכה</Btn><Btn size="sm" variant="danger" onClick={() => setDel(true)} disabled={!acc.can.structure} aria-label="הסרת מפלגה"><Trash2 size={13} /></Btn></div>}>
          <div className="flex items-start gap-4 flex-wrap">
            <div className="w-14 h-14 rounded-xl grid place-items-center text-xl font-black shrink-0 shadow-lg" style={{ background: p.color, color: '#fff' }} aria-label="סמל המפלגה (מציין מיקום, לא לוגו רשמי)">{p.shortName.slice(0, 2)}</div>
            <div className="text-sm space-y-1 min-w-[200px]"><div className="ltr text-tx2" dir="ltr">{p.name}</div><div>מנהיג/ה: <b>{leader?.name ?? '—'}</b></div><div>אידיאולוגיה: {p.ideology}</div>
              <div className="flex flex-wrap items-center gap-2">מנדטים: <b className="num">{p.seats}</b>
                {inCoalition(g, p.id) ? <><Badge tone="ok">קואליציה</Badge>{g.phase === 'simulation' && <StatusBadge s={p.status} />}</> : isExternal(g, p.id) ? <Badge tone="info">תמיכה חיצונית</Badge> : <Badge tone="mute">אופוזיציה</Badge>}{p.aiState && <Badge tone="info" title={p.aiState.reason}>{AI_STATE_LABEL[p.aiState.state]}</Badge>}
                {p.source !== 'verified' && <Badge tone="warn" title="נתון ברירת מחדל של המשחק">{p.source === 'player' ? 'נוצרה ע"י שחקן' : 'הנחת משחק'}</Badge>}</div></div>
            <div className="grid grid-cols-2 gap-3 min-w-[220px] flex-1"><div><div className="text-xs text-tx2">פופולריות בסקרים (%)</div><Bar value={p.popularity} max={40} semantic /></div>
              <div><div className="text-xs text-tx2">אחדות פנימית</div><Bar value={p.unity} semantic /></div>
              <div><div className="text-xs text-tx2">נאמנות לממשלה</div><Bar value={p.loyalty} semantic /></div><div><div className="text-xs text-tx2">שביעות רצון מההסכם</div><Bar value={p.satisfaction} semantic /></div></div></div>
        </Card>
        <div className="grid md:grid-cols-2 gap-4">
          <Card title="עמדות מדיניות">{AXES.map(a => <div key={a} className="mb-2"><div className="flex justify-between text-xs"><span>{AXIS_LABEL[a]}</span><span className="num">{p.positions[a]}</span></div>
            <div className="relative h-2 rounded bg-[#0f1824]"><div className="absolute top-0 bottom-0 w-px bg-slate-500 left-1/2" /><div className="absolute top-[-3px] w-3 h-3 rounded-full" style={{ left: `calc(${(p.positions[a] + 100) / 2}% - 6px)`, background: p.color }} /></div></div>)}
            <p className="text-[11px] text-tx2">ערכי העמדות הם הערכות משחק ניתנות לעריכה.</p></Card>
          <Card title="תוצאות היסטוריות (מנדטים)">{hist.length ? <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={170}><LineChart data={hist}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="name" stroke="#a8b3c2" fontSize={11} /><YAxis stroke="#a8b3c2" fontSize={11} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155' }} /><Line type="monotone" dataKey="seats" name="מנדטים" stroke={p.color} strokeWidth={3} dot /></LineChart></ResponsiveContainer></div> : <p className="text-sm text-tx2">אין נתונים.</p>}
            <p className="text-[11px] text-tx2">נתוני הכנסת ה-25 מסומנים כמאומתים רק היכן שהוזנו; הכנסת ה-26 היא הנחת משחק.</p></Card>
          <Card title="קרבה אידיאולוגית (מרחק ממוצע – נמוך = קרוב)"><Scroll><table className="tbl"><tbody>{rel.map(({ o, d }) => <tr key={o.id}><td><PartyChip party={o} /></td><td className="w-1/2"><Bar value={200 - d} max={200} color={o.color} showNum={false} /></td><td className="num text-tx2">{d}</td></tr>)}</tbody></table></Scroll></Card>
          <Card title="יומן סיבות ושינויים">{p.reasonLog.length ? <ul className="text-sm space-y-1">{p.reasonLog.slice(0, 8).map((r, i) => <li key={i}><span className="num text-tx2 text-xs">{r.date}</span> – {r.text}</li>)}</ul> : <p className="text-sm text-tx2">אין שינויים רשומים.</p>}</Card>
        </div>
      </>}
      </div>
    </div>
    {dlg === 'split' && <SplitWorkspace partyId={p.id} onClose={() => setDlg(null)} />}
    {(dlg === 'merge' || dlg === 'dissolve') && <MergeDialog partyId={p.id} mode={dlg} onClose={() => { setDlg(null); if (!g.parties.some(x => x.id === sel)) setSel(g.parties[0]?.id ?? '') }} />}
    {edit && <PartyEditor partyId={p.id} onClose={() => setEdit(false)} />}
    <Confirm open={del} danger yes="הסרה" onNo={() => setDel(false)} text={`להסיר את ${p.hebrewName} מהמשחק? ${p.seats > 0 ? 'יש לה מנדטים – ההסרה אפשרית רק בשלב הבחירות.' : ''}`}
      onYes={() => { act(s => removeParty(s, p.id)); setDel(false); setSel(g.parties.find(x => x.id !== p.id)?.id ?? '') }} />
  </>)
}
