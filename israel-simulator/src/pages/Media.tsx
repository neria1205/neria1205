import { useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Card, Empty, PageTitle, PartyChip, SevBadge, Tabs } from '../components/ui'
import { GROUPS, OUTLETS } from '../data/world'
import { formatDate } from '../utils/misc'
import { ORIENTATION_LABEL, REAL_OUTLETS, type Orientation } from '../data/realMedia'
import { bySpectrum } from '../engine/seats'

const CAT = { politics: 'פוליטיקה', security: 'ביטחון', economy: 'כלכלה', society: 'חברה', foreign: 'חוץ' } as const
const CATCOL = { politics: 'border-blue-400', security: 'border-red-400', economy: 'border-emerald-400', society: 'border-amber-400', foreign: 'border-violet-400' } as const

export default function Media() {
  const { game: g } = useGame()
  const [tab, setTab] = useState<'news' | 'polls' | 'public' | 'outlets' | 'real'>('news')
  const [ori, setOri] = useState<Orientation | ''>('')
  const [cat, setCat] = useState<string>('')
  const news = g.news.filter(n => !cat || n.category === cat)
  const polls = g.polls.map(p => ({ d: p.date.slice(2, 7), ...Object.fromEntries(Object.entries(p.seats).map(([k, v]) => [k, v])) }))
  const live = bySpectrum(g.parties.filter(p => p.seats > 0))
  return (<>
    <PageTitle title="מדיה וסקרים" sub="כל הכותרות, הכלים והמקורות הם בדיוניים ואינם חדשות אמיתיות" />
    <Tabs tabs={[{ id: 'news', label: 'מרכז החדשות' }, { id: 'polls', label: 'סקרים' }, { id: 'public', label: 'דעת קהל' }, { id: 'outlets', label: 'כלי תקשורת' }, { id: 'real', label: 'אתרים וערוצים אמיתיים' }]} value={tab} onChange={setTab} />
    {tab === 'news' && <><div className="flex gap-1 flex-wrap mb-3"><button className={`btn btn-sm ${!cat ? 'btn-primary' : ''}`} onClick={() => setCat('')}>הכול</button>{(Object.keys(CAT) as (keyof typeof CAT)[]).map(k => <button key={k} className={`btn btn-sm ${cat === k ? 'btn-primary' : ''}`} onClick={() => setCat(k)}>{CAT[k]}</button>)}</div>
      {news.length === 0 ? <Empty>אין חדשות.</Empty> : <div className="grid md:grid-cols-2 gap-3">{news.slice(0, 40).map(n => (
        <article key={n.id} className={`card p-3 border-s-4 ${CATCOL[n.category]}`}><div className="flex flex-wrap gap-2 items-center mb-1"><Badge tone="mute">{CAT[n.category]}</Badge><SevBadge s={n.severity} /><span className="text-[11px] text-tx2">{formatDate(n.date)}</span></div>
          <h3 className="font-bold text-sm">{n.headline}</h3><p className="text-xs text-tx2 mt-1">{n.summary}</p>{n.partyIds.length > 0 && <div className="flex gap-3 mt-1.5 flex-wrap">{n.partyIds.slice(0, 4).map(id => <PartyChip key={id} party={g.parties.find(p => p.id === id)} />)}</div>}</article>))}</div>}</>}
    {tab === 'polls' && <Card title="סקרי מנדטים (חיזוי סימולציה, לא תוצאה מחייבת)"><p className="text-xs text-tx2 mb-2">מכוני סקרים בדיוניים עם הטיות בית ורעש; במצב ארכיטקט מוצגים הערכים האמיתיים.</p>{polls.length < 2 ? <Empty>הסקרים יצטברו עם התקדמות התורות.{g.polls.length === 1 && ' סקר נוכחי: ' + Object.entries(g.polls[0].seats).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${g.parties.find(p => p.id === id)?.shortName ?? id} ${n}`).join(', ')}</Empty> :
      <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={320}><LineChart data={polls}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#a8b3c2" fontSize={11} /><YAxis stroke="#a8b3c2" fontSize={11} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155' }} /><Legend />
        {live.map(p => <Line key={p.id} dataKey={p.id} name={p.shortName} stroke={p.color} strokeWidth={2.5} dot={false} />)}</LineChart></ResponsiveContainer></div>}</Card>}
    {tab === 'public' && <Card title="דעת קהל לפי קבוצות (0–100)"><div className="grid md:grid-cols-2 gap-x-8 gap-y-3">{GROUPS.map(gr => <div key={gr.id}><div className="text-sm font-semibold">{gr.name}</div><Bar value={g.publicOpinion.groups[gr.id] ?? 50} label={gr.name} tone={(g.publicOpinion.groups[gr.id] ?? 50) < 35 ? 'bad' : undefined} /></div>)}</div></Card>}
    {tab === 'real' && <Card title="אתרי חדשות וערוצים אמיתיים בישראל">
      <p className="text-xs text-tx2 mb-2">הסיווג לפי הנטייה הכללית הנתפסת הוא הערכה גסה וסובייקטיבית, לא עובדה ולא דירוג (לא מאומת). הקישורים נפתחים באתר חיצוני.</p>
      <div className="flex gap-1.5 flex-wrap mb-3" role="group" aria-label="סינון לפי נטייה"><button className={`btn btn-sm ${!ori ? 'btn-primary' : ''}`} onClick={() => setOri('')}>הכול</button>
        {(Object.keys(ORIENTATION_LABEL) as Orientation[]).map(o => <button key={o} className={`btn btn-sm ${ori === o ? 'btn-primary' : ''}`} aria-pressed={ori === o} onClick={() => setOri(o)}>{ORIENTATION_LABEL[o]}</button>)}</div>
      {(Object.keys(ORIENTATION_LABEL) as Orientation[]).filter(o => !ori || ori === o).map(o => <section key={o} className="mb-3"><h3 className="font-bold text-sm mb-1.5">{ORIENTATION_LABEL[o]}</h3>
        <ul className="grid sm:grid-cols-2 gap-2">{REAL_OUTLETS.filter(x => x.orientation === o).map(x => <li key={x.name}><a href={x.url} target="_blank" rel="noopener noreferrer" className="card p-3 min-h-[48px] flex items-center justify-between gap-2"><span className="min-w-0"><b className="text-sm">{x.name}</b>{x.note && <span className="block text-[11px] text-tx2">{x.note}</span>}</span><Badge tone="mute">{x.kind === 'channel' ? 'ערוץ' : x.kind === 'paper' ? 'עיתון' : 'אתר'}</Badge></a></li>)}</ul></section>)}
    </Card>}
    {tab === 'outlets' && <Card title="כלי תקשורת בדיוניים"><div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{OUTLETS.map(o => <div key={o.id} className="border border-line rounded-xl p-3 text-sm"><div className="font-bold">{o.name}</div><div className="text-xs text-tx2">{o.medium}</div>
      <div className="mt-2 text-xs">נטייה: <b>{o.govBias > 0.3 ? 'פרו-ממשלתית' : o.govBias < -0.3 ? 'ביקורתית' : 'מאוזנת'}</b></div><div className="text-xs mt-1">חשיפה<Bar value={o.reach} label="חשיפה" /></div></div>)}</div></Card>}
  </>)
}
