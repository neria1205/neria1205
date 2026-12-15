import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, PageTitle, PartyChip, StatusBadge } from '../components/ui'
import { SeatBar, SeatMap } from '../components/SeatViz'
import { majorityInfo, inCoalition, isExternal } from '../engine/coalition'
import { go } from '../utils/useRoute'

export default function Knesset() {
  const { game: g } = useGame()
  const [sel, setSel] = useState<string | null>(null)
  const p = g.parties.find(x => x.id === sel)
  const m = majorityInfo(g)
  const showCo = g.phase === 'simulation' || g.government.coalitionPartyIds.length > 0
  return (<>
    <PageTitle title={`הכנסת ה-${g.currentKnesset}`} sub="120 מושבים – כל עיגול הוא חבר כנסת" />
    <div className="grid lg:grid-cols-3 gap-4">
      <Card className="lg:col-span-2" title="מפת המושבים"><SeatMap parties={g.parties} coalitionIds={showCo ? g.government.coalitionPartyIds : undefined} externalIds={showCo ? g.government.externalSupportPartyIds : undefined} selectedId={sel} onSelect={id => setSel(sel === id ? null : id)} />
        <div className="mt-3"><SeatBar parties={g.parties} /></div></Card>
      <div className="space-y-4">
        {showCo && <Card title="רוב פרלמנטרי"><div className="grid grid-cols-2 gap-2 text-sm">
          <div>קואליציה: <b className="num">{m.paper}</b></div><div>אופוזיציה: <b className="num">{m.opposition}</b></div>
          <div>תמיכה אמינה: <b className="num">{m.reliable}</b></div><div>מורדים משוערים: <b className="num">{m.rebels}</b></div></div>
          <Badge tone={m.hasMajority ? 'ok' : 'bad'}>{m.hasMajority ? `רוב (+${m.margin})` : 'ממשלת מיעוט'}</Badge></Card>}
        {p ? (
          <Card title={p.hebrewName} actions={<Btn size="sm" onClick={() => go('parties')}>פרופיל</Btn>}>
            <div className="space-y-2 text-sm"><PartyChip party={p} label={`${p.seats} מנדטים`} /><div>מנהיג/ה: {g.politicians.find(x => x.id === p.leaderId)?.name ?? '—'}</div><div>אידיאולוגיה: {p.ideology}</div>
              <div className="flex gap-2 items-center">סטטוס: {inCoalition(g, p.id) ? <><Badge tone="ok">קואליציה</Badge><StatusBadge s={p.status} /></> : isExternal(g, p.id) ? <Badge tone="info">תמיכה חיצונית</Badge> : <Badge tone="mute">אופוזיציה</Badge>}</div>
              <div><div className="text-xs text-tx2">אחדות פנימית</div><Bar value={p.unity} color={p.color} /></div></div></Card>
        ) : <Card><p className="text-sm text-tx2">לחצו על מפלגה במפה כדי לראות פרטים.</p></Card>}
      </div>
    </div>
  </>)
}
