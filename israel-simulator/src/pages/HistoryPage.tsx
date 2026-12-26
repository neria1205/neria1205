import { useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useGame } from '../store/gameStore'
import { Badge, Card, Empty, PageTitle, SevBadge, Tabs } from '../components/ui'
import { formatDate } from '../utils/misc'
import { OPTION_KIND_LABEL } from '../data/events'
import { CATEGORY_LABEL } from '../data/world'

const KIND = { decision: 'החלטה', event: 'אירוע', coalition: 'קואליציה', election: 'בחירות', command: 'פקודה', economy: 'כלכלה', system: 'מערכת' } as const
export default function HistoryPage() {
  const { game: g } = useGame()
  const [tab, setTab] = useState<'timeline' | 'decisions' | 'ai' | 'events' | 'trends'>('timeline')
  const trend = g.indicatorHistory.map(h => ({ d: h.date.slice(0, 7), 'יציבות קואליציה': h.values.coalitionStability, 'תמיכה ציבורית': h.values.publicSupport, 'מצב כלכלי': h.values.economyCondition, 'מצב ביטחוני': h.values.securityCondition, 'תפקוד הממשלה': h.values.governmentPerformance }))
  return (<>
    <PageTitle title="היסטוריה" sub="ציר זמן, החלטות ואירועים. כולם נשמרים לצמיתות במשחק." />
    <Tabs tabs={[{ id: 'timeline', label: 'ציר זמן' }, { id: 'decisions', label: `החלטות (${g.historicalDecisions.length})` }, { id: 'ai', label: 'החלטות AI' }, { id: 'events', label: `אירועים (${g.events.length})` }, { id: 'trends', label: 'מגמות' }]} value={tab} onChange={setTab} />
    {tab === 'timeline' && <Card><ul className="space-y-2">{[...g.timeline].reverse().slice(0, 150).map(t => <li key={t.id} className="flex gap-3 text-sm"><span className="num text-xs text-tx2 w-24 shrink-0">{t.date}</span><Badge tone="mute">{KIND[t.kind]}</Badge><span>{t.text}</span></li>)}</ul></Card>}
    {tab === 'decisions' && (g.historicalDecisions.length === 0 ? <Empty>עדיין לא התקבלו החלטות.</Empty> : <div className="space-y-3">{[...g.historicalDecisions].reverse().map(d => { const ev = g.events.find(e => e.id === d.eventId)
      return <Card key={d.id} title={`תור ${d.turn}: ${ev?.title ?? ''}`} actions={<Badge tone="info">{OPTION_KIND_LABEL[d.optionKind]}</Badge>}><div className="text-xs text-tx2 mb-1">{formatDate(d.date)}</div><div className="text-sm font-semibold">{d.title}</div>
        {d.extraInstructions && <div className="text-xs text-tx2">הנחיות נוספות: {d.extraInstructions}</div>}<ul className="text-xs text-tx2 mt-1 list-disc ps-5">{d.consequenceSummary.map((c, i) => <li key={i}>{c}</li>)}</ul></Card> })}</div>)}
    {tab === 'ai' && <Card title="החלטות הדמויות והמפלגות – עם נימוק">{(() => { const l = (g.log ?? []).filter(x => x.source === 'ai').slice(-80).reverse(); return l.length === 0 ? <Empty>עוד לא התקבלו החלטות. התקדמו כמה שבועות.</Empty> : <ul className="space-y-2">{l.map(x => <li key={x.seq} className="text-sm"><span className="num text-xs text-tx2">{x.date}</span> <Badge tone="mute">{({ strategy: 'אסטרטגיה', defection: 'עריקה', split: 'פיצול', merger: 'איחוד', vote: 'הצבעה' } as Record<string, string>)[x.kind] ?? x.kind}</Badge> {x.text}</li>)}</ul> })()}</Card>}
    {tab === 'events' && <div className="space-y-3">{[...g.events].reverse().map(e => <Card key={e.id} title={e.title} actions={<div className="flex gap-2"><Badge tone="mute">{CATEGORY_LABEL[e.category]}</Badge><SevBadge s={e.severity} /><Badge tone={e.status === 'resolved' ? 'ok' : e.status === 'ongoing' ? 'warn' : 'info'}>{e.status === 'resolved' ? 'נסגר' : e.status === 'ongoing' ? 'מתמשך' : 'ממתין להחלטה'}</Badge></div>}>
      <ul className="text-xs text-tx2 space-y-0.5">{e.history.map((h, i) => <li key={i}><span className="num">{h.date}</span> – {h.text}</li>)}</ul></Card>)}{g.events.length === 0 && <Empty>אין אירועים.</Empty>}</div>}
    {tab === 'trends' && <Card title="מדדים לאורך זמן">{trend.length < 2 ? <Empty>המגמות יופיעו לאחר כמה תורות.</Empty> : <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={340}><LineChart data={trend}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#a8b3c2" fontSize={11} /><YAxis domain={[0, 100]} stroke="#a8b3c2" fontSize={11} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155' }} /><Legend />
      {(['יציבות קואליציה', 'תמיכה ציבורית', 'מצב כלכלי', 'מצב ביטחוני', 'תפקוד הממשלה'] as const).map((k, i) => <Line key={k} dataKey={k} stroke={['#34d399', '#4b9eff', '#fbbf24', '#f87171', '#a78bfa'][i]} strokeWidth={2.5} dot={false} />)}</LineChart></ResponsiveContainer></div>}</Card>}
  </>)
}
