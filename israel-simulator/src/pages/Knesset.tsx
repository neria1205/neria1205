import { useEffect, useState } from 'react'
import type { KnessetMember } from '../types'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Modal, PageTitle, PartyChip, StatusBadge, Tabs } from '../components/ui'
import { SeatBar } from '../components/SeatViz'
import { MemberFilters, MemberList, MemberSeatMap, MemberSheet, MemberTiles, orderedMembers, useMemberFilter } from '../components/MemberViews'
import { majorityInfo, inCoalition, isExternal } from '../engine/coalition'
import { applyRecordedFactions, validateMembers } from '../engine/members'
import { go } from '../utils/useRoute'
import { colorNameHe } from '../utils/partyColors'

type View = 'map' | 'tiles' | 'list'
const narrow = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 639px)').matches

export default function Knesset() {
  const { game: g, mutate } = useGame()
  const [view, setView] = useState<View>(narrow() ? 'tiles' : 'map')
  const [sel, setSel] = useState<string | null>(null); const [member, setMember] = useState<string | null>(null)
  const [report, setReport] = useState(false); const [factions, setFactions] = useState(false)
  const flt = useMemberFilter(g)
  useEffect(() => { if (sel && !g.parties.some(p => p.id === sel)) setSel(null) }, [g.parties, sel])
  const p = g.parties.find(x => x.id === sel)
  const m = majorityInfo(g)
  const showCo = g.phase === 'simulation' || g.government.coalitionPartyIds.length > 0
  const pred = (x: KnessetMember) => flt.f(x) && (!sel || x.currentPartyId === sel)
  const members = orderedMembers(g, pred, view === 'map' ? 'spectrum' : 'size')
  const v = validateMembers(g)
  return (<>
    <PageTitle title={`הכנסת ה-${g.currentKnesset} • 120 חברי כנסת`} sub="לחצו על מפלגה או מושב לפירוט"
      right={<div className="flex gap-2"><Btn size="sm" onClick={() => setReport(true)}>{v.ok ? '✓ אימות מאגר' : '⚠ אימות מאגר'}</Btn></div>} />
    {showCo && <div className="card px-4 py-3 mb-3 sticky top-[3.4rem] z-10" aria-label="רוב פרלמנטרי">
      <div className="flex items-center justify-between gap-2 flex-wrap"><span className="text-lg font-extrabold text-blue-400">קואליציה: <span className="num">{m.paper}</span></span>
        <Badge tone={m.hasMajority ? 'ok' : 'warn'}>{m.hasMajority ? `רוב (+${m.margin})` : '⚠ ממשלת מיעוט'}</Badge>
        <span className="text-lg font-extrabold text-red-400">אופוזיציה: <span className="num">{m.opposition}</span></span></div>
      <div className="relative mt-2 h-3 rounded-full overflow-hidden bg-red-500/70" dir="ltr"><div className="h-full bg-blue-500" style={{ width: `${(m.paper / 120) * 100}%` }} /><div className="absolute top-[-2px] bottom-[-2px] border-l-2 border-dashed border-white" style={{ left: `${(61 / 120) * 100}%` }} /></div>
      <div className="text-center text-[11px] text-tx2 mt-1">רוב (<span className="num">61</span>)</div>
      <div className="flex items-center justify-between gap-2 mt-1 text-xs"><span>תמיכה אמינה: <b className="num">{m.reliable}</b></span><Badge tone="bad">⚠ מורדים משוערים: <span className="num">{m.rebels}</span></Badge></div>
    </div>}
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2 min-w-0" title="חברי הכנסת" pad>
        <Tabs tabs={[{ id: 'map' as View, label: 'מליאה (מפה)' }, { id: 'tiles' as View, label: 'אריחים' }, { id: 'list' as View, label: 'רשימה' }]} value={view} onChange={setView} />
        <MemberFilters g={g} {...flt} />
        {view === 'map' && <MemberSeatMap g={g} members={members} selectedId={member} onSelect={setMember} />}
        {view === 'tiles' && <MemberTiles g={g} members={members} selectedId={member} onSelect={setMember} />}
        {view === 'list' && <MemberList g={g} members={members} onSelect={setMember} />}
        {members.length === 0 && <p className="text-sm text-tx2 py-4 text-center">אין תוצאות לסינון.</p>}
        <div className="chip-scroll mt-3" aria-label="סיעות">{g.parties.filter(x => x.seats > 0).map(x => (
          <button key={x.id} onClick={() => setSel(sel === x.id ? null : x.id)} className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-full border whitespace-nowrap tap ${sel === x.id ? 'border-accent bg-accent/10' : 'border-line'}`} style={{ borderColor: sel === x.id ? undefined : x.color + '88' }}>
            <span className="w-3 h-3 rounded-full" style={{ background: x.color }} aria-hidden /><b>{x.shortName}:</b><span className="num">{x.seats}</span><span className="text-tx2">• {colorNameHe(x.color)}</span></button>))}</div>
        <div className="mt-3"><SeatBar parties={g.parties} /></div>
      </Card>
      <div className="space-y-4 min-w-0">
        {showCo && <Card title="רוב פרלמנטרי"><div className="grid grid-cols-2 gap-2 text-sm">
          <div>קואליציה: <b className="num">{m.paper}</b></div><div>אופוזיציה: <b className="num">{m.opposition}</b></div>
          <div>תמיכה אמינה: <b className="num">{m.reliable}</b></div><div>מורדים משוערים: <b className="num">{m.rebels}</b></div></div>
          <Badge tone={m.hasMajority ? 'ok' : 'bad'}>{m.hasMajority ? `רוב (+${m.margin})` : 'ממשלת מיעוט'}</Badge></Card>}
        {p ? (
          <Card title={p.hebrewName} actions={<Btn size="sm" onClick={() => go('parties')}>לשכת המפלגה</Btn>}>
            <div className="space-y-2 text-sm"><PartyChip party={p} label={`${p.seats} חברי כנסת`} /><div>יו"ר: {g.politicians.find(x => x.id === p.leaderId)?.name ?? '—'}</div><div>אידיאולוגיה: {p.ideology}</div>
              <div className="flex gap-2 items-center flex-wrap">סטטוס: {inCoalition(g, p.id) ? <><Badge tone="ok">קואליציה</Badge><StatusBadge s={p.status} /></> : isExternal(g, p.id) ? <Badge tone="info">תמיכה חיצונית</Badge> : <Badge tone="mute">אופוזיציה</Badge>}</div>
              <div><div className="text-xs text-tx2">אחדות פנימית</div><Bar value={p.unity} color={p.color} /></div></div></Card>
        ) : <Card><p className="text-sm text-tx2">בחרו סיעה מהצ'יפים כדי לסנן ולראות פרטים.</p></Card>}
        {g.phase === 'election' && g.members.some(x => x.recordedFaction && x.recordedFaction !== x.originalElectoralList) && <Card title="הרכב סיעות לפי רישומי המקור"><p className="text-xs text-tx2 mb-2">לפי המקור, 6 מנבחרי רשימת ביחד יושבים בסיעת ישר!, 5 בסיעת יש עתיד ואחד בביחד. אפשר להחיל את המצב הזה כנקודת פתיחה.</p><Btn size="sm" onClick={() => setFactions(true)}>החלת הרכב הסיעות</Btn></Card>}
      </div>
    </div>
    <MemberSheet id={member} onClose={() => setMember(null)} />
    <Modal open={report} onClose={() => setReport(false)} title="דוח אימות מאגר הכנסת" full>
      <p className="text-sm mb-2">{v.ok ? <Badge tone="ok">המאגר תקין</Badge> : <Badge tone="bad">נמצאו שגיאות</Badge>}</p>
      {v.errors.length > 0 && <ul className="list-disc ps-5 text-sm text-red-300 mb-3">{v.errors.map(e => <li key={e}>{e}</li>)}</ul>}
      {v.warnings.length > 0 && <ul className="list-disc ps-5 text-sm text-orange-300 mb-3">{v.warnings.map(e => <li key={e}>{e}</li>)}</ul>}
      <ul className="list-disc ps-5 text-sm text-tx2 space-y-1">{v.info.map(e => <li key={e}>{e}</li>)}</ul>
      <div className="mt-3 text-sm"><b>סעיפי הבדיקה: </b>120 חברי כנסת מכהנים · מזהים ושמות ייחודיים · סיעה קיימת לכל חבר · סכום המנדטים לכל מפלגה תואם את חבריה · רשום פוליטיקאי לכל חבר.</div>
    </Modal>
    <Modal open={factions} onClose={() => setFactions(false)} title="החלת הרכב הסיעות">
      <p className="text-sm mb-3">חברי הכנסת ייעברו לסיעות כפי שנרשמו במקור. הרשימה בה נבחרו נשמרת. יווצרה סיעת "יש עתיד" (סיעה פרלמנטרית בלבד).</p>
      <div className="flex justify-end gap-2"><Btn onClick={() => setFactions(false)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (mutate(s => { const n = applyRecordedFactions(s); return `הוחל הרכב הסיעות (${n} מעברים)` })) setFactions(false) }}>החלה</Btn></div>
    </Modal>
  </>)
}
