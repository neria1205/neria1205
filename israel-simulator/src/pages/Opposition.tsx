import { useGame } from '../store/gameStore'
import { Badge, Bar, Card, Empty, PageTitle, PartyChip, Scroll } from '../components/ui'
import { SeatBar } from '../components/SeatViz'
import { majorityInfo, oppositionParties } from '../engine/coalition'
import { distance } from '../engine/analysis'
import { rebellionProb } from '../engine/politics'

export default function Opposition() {
  const { game: g } = useGame()
  const op = oppositionParties(g).sort((a, b) => b.seats - a.seats)
  const m = majorityInfo(g)
  const leader = op[0]
  const rebels = m.rebels
  const defectPool = m.opposition + rebels + m.externalConditional
  const pCall = Math.min(0.95, Math.max(0.03, (g.indicators.coalitionTension / 100) * 0.6 + (m.margin < 6 ? 0.25 : 0) + (leader && leader.ambition > 60 ? 0.1 : 0)))
  const coop = op.flatMap((a, i) => op.slice(i + 1).map(b => ({ a, b, d: distance(a, b) }))).sort((x, y) => x.d - y.d).slice(0, 4)
  const last = g.lastReport?.oppositionReactions ?? []
  return (<>
    <PageTitle title="אופוזיציה" sub="כוחות האופוזיציה, אסטרטגיה וסיכוי לאי-אמון" />
    {op.length === 0 ? <Empty>אין אופוזיציה בכנסת הנוכחית.</Empty> : (
      <div className="grid lg:grid-cols-3 gap-4">
        <Card title="כוחות האופוזיציה" className="lg:col-span-2"><SeatBar parties={op} />
          <Scroll><table className="tbl mt-3"><thead><tr><th>מפלגה</th><th>מנדטים</th><th>מנהיג/ה</th><th>פופולריות</th><th>אסטרטגיה</th></tr></thead><tbody>
            {op.map((p, i) => <tr key={p.id}><td><PartyChip party={p} /></td><td className="num">{p.seats}</td><td>{g.politicians.find(x => x.id === p.leaderId)?.name ?? '—'}</td><td className="min-w-24"><Bar value={p.popularity} max={40} color={p.color} /></td>
              <td className="text-xs text-tx2 min-w-[200px]">{i === 0 ? 'ראשות האופוזיציה: בניית חלופה שלטונית ופגיעה בשותפים החלשים' : p.positions.security < -40 ? 'בלימת חקיקה ותביעת סדר יום חברתי' : p.ambition > 60 ? 'מיצוב עצמאי לקראת בחירות' : 'התנגדות נקודתית ושיתוף פעולה מותנה'}</td></tr>)}</tbody></table></Scroll></Card>
        <div className="space-y-4">
          <Card title="סיכוי להצעת אי-אמון"><div className="text-3xl font-extrabold num">{Math.round(pCall * 100)}%</div><p className="text-xs text-tx2">בתור הקרוב. מבוסס על מתח קואליציוני, מרווח הרוב ושאפתנות המנהיג.</p>
            <ul className="text-sm mt-2 space-y-1"><li>אופוזיציה: <b className="num">{m.opposition}</b></li><li>מורדים אפשריים בקואליציה: <b className="num">{rebels}</b></li><li>תמיכה חיצונית מותנית: <b className="num">{m.externalConditional}</b></li>
              <li>פוטנציאל מצרפי: <b className="num">{defectPool}</b> <Badge tone={defectPool >= 61 ? 'warn' : 'ok'}>{defectPool >= 61 ? 'מספיק לרוב' : 'לא מספיק ל-61'}</Badge></li></ul>
            {leader && <p className="text-sm mt-2">מועמד חלופי לראשות הממשלה: <b>{g.politicians.find(x => x.id === leader.leaderId)?.name ?? leader.shortName}</b></p>}</Card>
          <Card title="שיתוף פעולה אפשרי באופוזיציה">{coop.length ? <ul className="text-sm space-y-1">{coop.map(c => <li key={c.a.id + c.b.id}><PartyChip party={c.a} /> + <PartyChip party={c.b} /> <span className="text-tx2 text-xs">(קרבה {Math.round(200 - c.d / 2)})</span></li>)}</ul> : <Empty>אין.</Empty>}</Card>
        </div>
        <Card title="תגובות להחלטה האחרונה" className="lg:col-span-3">{last.length ? <ul className="grid md:grid-cols-2 gap-2 text-sm">{last.map(r => <li key={r.partyId}><PartyChip party={g.parties.find(p => p.id === r.partyId)} /> <span className="text-tx2">{r.text}</span></li>)}</ul> : <Empty>עדיין לא התקבלו החלטות.</Empty>}
          {g.phase === 'simulation' && <p className="text-xs text-tx2 mt-2">סיכון מרד בקואליציה: {g.parties.filter(p => g.government.coalitionPartyIds.includes(p.id)).map(p => `${p.shortName} ${Math.round(rebellionProb(p) * 100)}%`).join(' · ')}</p>}</Card>
      </div>)}
  </>)
}
