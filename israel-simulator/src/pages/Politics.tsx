import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, PageTitle } from '../components/ui'
import { analyzeGovernment } from '../engine/context'
import { majorityInfo } from '../engine/coalition'
import { go } from '../utils/useRoute'

const tone = (n: number): 'ok' | 'warn' | 'bad' => (n >= 60 ? 'ok' : n >= 40 ? 'warn' : 'bad')

export default function Politics() {
  const { game: g } = useGame()
  const p = analyzeGovernment(g)
  const m = majorityInfo(g)
  const has = g.government.coalitionPartyIds.length > 0
  return (<>
    <PageTitle title="ניתוח פוליטי" sub="תגובות הציבור והעולם מחושבות מהרכב הממשלה בפועל (הערכות סימולציה, לא סקרים אמיתיים)"
      right={<div className="flex gap-2"><Btn size="sm" onClick={() => go('government')}>בניית ממשלה</Btn><Btn size="sm" onClick={() => go('media')}>תקשורת</Btn></div>} />
    {!has && <Card><p className="text-sm text-tx2">עוד לא הוקמה קואליציה – הניתוח יתעדכן עם בניית הממשלה.</p></Card>}
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="פרופיל הממשלה">
        <div className="flex flex-wrap gap-1.5 mb-3">{p.labels.length ? p.labels.map(l => <Badge key={l} tone="info">{l}</Badge>) : <Badge tone="mute">ללא סיווג</Badge>}
          <Badge tone={m.hasMajority ? 'ok' : 'bad'}>{m.hasMajority ? `רוב ${m.paper}` : `מיעוט ${m.paper}`}</Badge></div>
        <div className="space-y-2">{([['security', 'ביטחון (נץ ↔ יונה)'], ['economy', 'כלכלה (שוק חופשי)'], ['religion', 'דת ומדינה (דתי)'], ['judiciary', 'מערכת משפט (שמרני)']] as const).map(([k, l]) => (
          <div key={k}><div className="text-xs text-tx2">{l}</div><Bar value={p.traits[k]} /></div>))}</div>
        {p.notes.length > 0 && <ul className="list-disc ps-5 mt-3 text-sm space-y-1">{p.notes.map(n => <li key={n}>{n}</li>)}</ul>}
      </Card>
      <Card title="מערכת בינלאומית">
        <div className="space-y-3">{Object.values(g.intl).map(a => (
          <div key={a.id} className="border-b border-line/60 pb-2 last:border-0">
            <div className="flex justify-between items-center"><b>{a.name}</b><Badge tone={tone(a.relations)}>{a.relations}</Badge></div>
            <Bar value={a.relations} showNum={false} /><p className="text-xs text-tx2 mt-1">{a.stance}</p>
            {a.agreements.slice(0, 2).map(x => <div key={x} className="text-xs text-emerald-300">＋ {x}</div>)}
            {a.disagreements.slice(0, 2).map(x => <div key={x} className="text-xs text-orange-300">－ {x}</div>)}
          </div>))}</div>
        <p className="text-[11px] text-tx2 mt-2">ערכי ההתחלה והנטיות הם הנחות של המשחק.</p>
      </Card>
      <Card className="lg:col-span-2" title="תגובות קבוצות בציבור">
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">{p.groupReactions.map(r => (
          <div key={r.groupId} className="rounded-lg border border-line p-2.5">
            <div className="flex justify-between items-center mb-1"><b className="text-sm">{r.name}</b><Badge tone={tone(r.approval)}>תמיכה {r.approval}</Badge></div>
            <Bar value={r.approval} showNum={false} />
            <p className="text-xs text-tx2 mt-1">{r.concern}</p>
            {r.protest >= 50 && <Badge tone="bad">סיכון להפגנות {r.protest}</Badge>}
          </div>))}</div>
      </Card>
    </div>
  </>)
}
