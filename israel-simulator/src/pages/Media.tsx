import { useState } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ExternalLink, Newspaper as PaperIcon, Globe, Tv, Mic } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Card, Empty, PageTitle, PartyChip, SevBadge } from '../components/ui'
import { GROUPS } from '../data/world'
import { formatDate } from '../utils/misc'
import { ORIENTATION_LABEL, REAL_OUTLETS, type Orientation, type RealOutlet } from '../data/realMedia'
import { ATTITUDE_LABEL, attitudeTo, outletNameFor } from '../engine/media'
import { SOC } from '../engine/social'
import { bySpectrum } from '../engine/seats'
import { go } from '../utils/useRoute'
import { ivPick } from '../store/ivPick'

const CAT = { politics: 'פוליטיקה', security: 'ביטחון', economy: 'כלכלה', society: 'חברה', foreign: 'חוץ' } as const
const CATCOL = { politics: 'border-blue-400', security: 'border-red-400', economy: 'border-emerald-400', society: 'border-amber-400', foreign: 'border-violet-400' } as const
type Kind = RealOutlet['kind']
const KIND_LABEL: Record<Kind, string> = { channel: 'טלוויזיה', paper: 'עיתון', site: 'אתר' }
const KIND_ICON = { channel: Tv, paper: PaperIcon, site: Globe } as const
const ORI_TONE: Record<Orientation, string> = { right: 'text-amber-300 border-amber-500/40 bg-amber-500/10', center: 'text-sky-300 border-sky-500/40 bg-sky-500/10', left: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10', none: 'text-slate-300 border-slate-500/40 bg-slate-500/10' }
const ATT_TONE = { friendly: 'text-emerald-300', balanced: 'text-sky-300', hostile: 'text-orange-300' } as const
const ATT_DOT = { friendly: 'bg-emerald-400', balanced: 'bg-sky-400', hostile: 'bg-rose-400' } as const
type Tab = 'news' | 'outlets' | 'public' | 'polls'
const TABS: [Tab, string][] = [['news', 'חדשות'], ['outlets', 'כלי תקשורת'], ['public', 'דעת קהל'], ['polls', 'סקרים']]
const chip = (on: boolean) => `min-h-[40px] px-3 rounded-xl border text-[13px] font-bold whitespace-nowrap ${on ? 'bg-accent/25 text-white border-accent/70' : 'bg-white/[0.03] text-tx2 border-line'}`

export default function Media() {
  const { game: g } = useGame()
  const [tab, setTab] = useState<Tab>('news')
  const [ori, setOri] = useState<Orientation | ''>(''); const [fmt, setFmt] = useState<Kind | ''>('')
  const [cat, setCat] = useState<string>('')
  const news = g.news.filter(n => !cat || n.category === cat)
  const polls = g.polls.map(p => ({ d: p.date.slice(2, 7), ...Object.fromEntries(Object.entries(p.seats).map(([k, v]) => [k, v])) }))
  const live = bySpectrum(g.parties.filter(p => p.seats > 0))
  const career = !!g.career61; const actions = g.career61?.actionsLeft ?? 0
  const shown = REAL_OUTLETS.filter(o => (!ori || o.orientation === ori) && (!fmt || o.kind === fmt)).sort((a, b) => b.reach - a.reach)
  const count = (o: Orientation | '') => REAL_OUTLETS.filter(x => !o || x.orientation === o).length
  return (<>
    <PageTitle title="מדיה וסקרים" sub="הערוצים אמיתיים, אך כל הכותרות, הסיקור והנתונים במשחק הם סימולציה בדיונית בלבד." />
    <div role="tablist" className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-white/[0.03] p-1 mb-3" data-testid="media-tabs">
      {TABS.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} data-testid={`mtab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-xl text-[13px] font-bold px-1 truncate ${tab === id ? 'bg-accent/25 text-white border border-accent/60' : 'text-tx2'}`}>{l}</button>)}
    </div>
    {tab === 'news' && <><div className="flex gap-1 flex-wrap mb-3"><button className={`btn btn-sm ${!cat ? 'btn-primary' : ''}`} onClick={() => setCat('')}>הכול</button>{(Object.keys(CAT) as (keyof typeof CAT)[]).map(k => <button key={k} className={`btn btn-sm ${cat === k ? 'btn-primary' : ''}`} onClick={() => setCat(k)}>{CAT[k]}</button>)}</div>
      {news.length === 0 ? <Empty>אין חדשות.</Empty> : <div className="grid md:grid-cols-2 gap-3">{news.slice(0, 40).map(n => (
        <article key={n.id} className={`card p-3 border-s-4 ${CATCOL[n.category]}`}><div className="flex flex-wrap gap-2 items-center mb-1"><Badge tone="info">{outletNameFor(n)}</Badge><Badge tone="mute">{CAT[n.category]}</Badge><SevBadge s={n.severity} /><span className="text-[11px] text-tx2">{formatDate(n.date)}</span></div>
          <h3 className="font-bold text-sm">{n.headline}</h3><p className="text-xs text-tx2 mt-1">{n.summary}</p>{n.partyIds.length > 0 && <div className="flex gap-3 mt-1.5 flex-wrap">{n.partyIds.slice(0, 4).map(id => <PartyChip key={id} party={g.parties.find(p => p.id === id)} />)}</div>}</article>))}</div>}</>}
    {tab === 'outlets' && <div className="grid gap-3" data-testid="outlets-tab">
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5" role="group" aria-label="סינון לפי נטייה">
        {([['', 'הכול']] as [Orientation | '', string][]).concat((Object.keys(ORIENTATION_LABEL) as Orientation[]).map(o => [o, ORIENTATION_LABEL[o]] as [Orientation, string])).map(([o, l]) => <button key={o || 'all'} data-testid={`ori-${o || 'all'}`} aria-pressed={ori === o} className={chip(ori === o)} onClick={() => setOri(o)}>{l}{o === '' ? ` (${count('')})` : ''}</button>)}
      </div>
      <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5" role="group" aria-label="סינון לפי פורמט">
        {([['', 'כל הפורמטים'], ['channel', 'טלוויזיה'], ['site', 'אתרים'], ['paper', 'עיתונים']] as [Kind | '', string][]).map(([f, l]) => <button key={f || 'all'} data-testid={`fmt-${f || 'all'}`} aria-pressed={fmt === f} className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold whitespace-nowrap ${fmt === f ? 'bg-sky-500/20 text-sky-200 border-sky-400/60' : 'bg-white/[0.03] text-tx2 border-line'}`} onClick={() => setFmt(f)}>{l}</button>)}
      </div>
      {shown.length === 0 && <Empty>אין כלי תקשורת במסנן הזה.</Empty>}
      {shown.map(o => {
        const att = attitudeTo(g, o); const Icon = KIND_ICON[o.kind]; const big = o.reach >= SOC.interview.bigReach
        return (
          <article key={o.id} data-testid="outlet-card" className="rounded-[15px] border border-[rgba(148,163,184,0.15)] bg-[#11192c] p-3.5 grid gap-3">
            <div className="flex items-start gap-3">
              <span className={`w-12 h-12 rounded-xl grid place-items-center border shrink-0 ${ORI_TONE[o.orientation]}`} aria-hidden><Icon size={22} /></span>
              <div className="min-w-0 flex-1"><b className="block text-base leading-tight">{o.name}</b>
                <div className="flex flex-wrap gap-1.5 mt-1.5"><span className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-line text-tx2 bg-white/5">{KIND_LABEL[o.kind]}</span><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${ORI_TONE[o.orientation]}`}>{ORIENTATION_LABEL[o.orientation]}</span>{o.note && <span className="px-2 py-0.5 rounded-full text-[11px] text-tx2 border border-line">{o.note}</span>}</div></div>
            </div>
            <div className="flex items-center gap-2.5" aria-label={`חשיפה ${o.reach}`}><span className="text-xs text-tx2 w-12">חשיפה</span><div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden" dir="rtl"><div className="h-full rounded-full bg-gradient-to-l from-sky-400 to-blue-500" style={{ width: `${o.reach}%` }} /></div><b className="text-sm w-7 text-start" dir="ltr">{o.reach}</b></div>
            <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
              <span className="text-xs text-tx2 flex items-center gap-1.5">יחס אליך: <i className={`w-2 h-2 rounded-full ${ATT_DOT[att]}`} aria-hidden /><b className={ATT_TONE[att]} data-testid="attitude">{ATTITUDE_LABEL[att]}</b></span>
              <span className="flex items-center gap-2">
                {career && <button className="min-h-[44px] px-3 rounded-xl border border-line bg-white/[0.04] text-xs font-bold flex items-center gap-1.5 disabled:opacity-40" data-testid={`ask-${o.id}`} disabled={!big || actions < 1 || !!g.career?.legacy} title={big ? '' : 'ראיון זמין רק בכלי תקשורת גדולים'} onClick={() => { ivPick.id = o.id; go('m-public') }}><Mic size={14} aria-hidden />בקש ראיון</button>}
                <a href={o.url} target="_blank" rel="noopener noreferrer" aria-label={`פתח את האתר של ${o.name}`} className="w-11 h-11 rounded-xl border border-line grid place-items-center text-tx2"><ExternalLink size={16} aria-hidden /></a>
              </span>
            </div>
          </article>)
      })}
      <p className="text-[11px] text-tx2">הסיווג לפי הנטייה הנתפסת הוא הערכה גסה וסובייקטיבית, והחשיפה היא הערכת סימולציה. לא מאומתים.</p>
    </div>}
    {tab === 'polls' && <Card title="סקרי מנדטים (חיזוי סימולציה, לא תוצאה מחייבת)"><p className="text-xs text-tx2 mb-2">מכוני סקרים בדיוניים עם הטיות בית ורעש; במצב ארכיטקט מוצגים הערכים האמיתיים.</p>{polls.length < 2 ? <Empty>הסקרים יצטברו עם התקדמות התורות.{g.polls.length === 1 && ' סקר נוכחי: ' + Object.entries(g.polls[0].seats).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${g.parties.find(p => p.id === id)?.shortName ?? id} ${n}`).join(', ')}</Empty> :
      <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={320}><LineChart data={polls}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#a8b3c2" fontSize={11} /><YAxis stroke="#a8b3c2" fontSize={11} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155' }} /><Legend />
        {live.map(p => <Line key={p.id} dataKey={p.id} name={p.shortName} stroke={p.color} strokeWidth={2.5} dot={false} />)}</LineChart></ResponsiveContainer></div>}</Card>}
    {tab === 'public' && <Card title="דעת קהל לפי קבוצות (0–100)"><div className="grid md:grid-cols-2 gap-x-8 gap-y-3">{GROUPS.map(gr => <div key={gr.id}><div className="text-sm font-semibold">{gr.name}</div><Bar value={g.publicOpinion.groups[gr.id] ?? 50} label={gr.name} tone={(g.publicOpinion.groups[gr.id] ?? 50) < 35 ? 'bad' : undefined} /></div>)}</div></Card>}
  </>)
}
