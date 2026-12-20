import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChevronDown, ChevronUp, ExternalLink, Globe, Heart, Info, Mic, MessageCircle, Newspaper as PaperIcon, Repeat2, Search, TrendingUp, Tv, X } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Empty, SevBadge } from './ui'
import { Newspaper } from './Newspaper'
import { ChronicleCard } from './Phase71'
import { GROUPS } from '../data/world'
import { ORIENTATION_LABEL, REAL_OUTLETS, type Orientation, type RealOutlet } from '../data/realMedia'
import { ATTITUDE_LABEL, attitudeTo, outletNameFor, type Attitude } from '../engine/media'
import { SOC } from '../engine/social'
import { pollPoint } from '../engine/campaign'
import { makeFeed, myPosts } from '../engine/feed'
import { SEGMENTS } from '../engine/electorate'
import { go } from '../utils/useRoute'
import { ivPick } from '../store/ivPick'

type Tab = 'news' | 'polls' | 'outlets' | 'chron'
const TABS: [Tab, string][] = [['news', 'חדשות'], ['polls', 'סקרים'], ['outlets', 'כלי תקשורת'], ['chron', 'כרוניקה']]
const CAT = { politics: 'פוליטיקה', security: 'ביטחון', economy: 'כלכלה', society: 'חברה', foreign: 'חוץ' } as const
const dmy = (d: string) => { const [y, m, dd] = d.split('-'); return `${dd}.${m}.${y.slice(2)}` }
const sgn = (n: number, d = 0) => (n > 0 ? '+' : '') + n.toFixed(d)

/** scroll strip with a left-edge fade mask */
function Strip({ children, label, tid }: { children: React.ReactNode; label: string; tid?: string }) {
  return (
    <div className="relative">
      <div className="chip-scroll pe-8" role="tablist" aria-label={label} data-testid={tid}>{children}</div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden />
    </div>)
}
const Chip = ({ on, children, ...r }: { on: boolean; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" role="tab" aria-selected={on} className={`shrink-0 min-h-[40px] px-3 rounded-full border text-xs font-bold ${on ? 'bg-accent text-slate-950 border-accent' : 'bg-black/20 border-line text-tx'}`} {...r}>{children}</button>

function Trend({ d, goodUp = true, digits = 0, unit = '' }: { d: number; goodUp?: boolean; digits?: number; unit?: string }) {
  const zero = Math.abs(d) < Math.pow(10, -digits) / 2
  const good = goodUp ? d > 0 : d < 0
  const cls = zero ? 'text-slate-400 bg-slate-500/10' : good ? 'text-emerald-300 bg-emerald-500/10' : 'text-red-300 bg-red-500/10'
  return <span className={`num inline-flex items-center gap-0.5 px-1.5 rounded text-[11px] font-bold ${cls}`} dir="ltr" data-testid="trend">{zero ? '▬ 0' : `${d > 0 ? '▲' : '▼'} ${sgn(d, digits)}`}{unit}</span>
}

/* ── חדשות ── */
function NewsTab() {
  const { game: g } = useGame(); const k = g.career61!
  const [open, setOpen] = useState(false); const [cat, setCat] = useState<'all' | 'feed' | keyof typeof CAT>('all'); const [feedTab, setFeedTab] = useState<'foryou' | 'mine'>('foryou')
  const stab = g.indicators.coalitionStability; const street = Math.round(Math.max(0, Math.min(100, 0.5 * (100 - g.indicators.socialCohesion) + 0.5 * (100 - g.indicators.publicTrust))))
  const wx = stab >= 60 && street < 45 ? 'שמשי' : stab < 40 || street >= 60 ? 'סוער' : 'מעונן'
  let top = ''
  try { const seats = pollPoint(g).seats; top = [...g.parties].filter(p => p.kind !== 'faction').sort((a, b) => (seats[b.id] ?? 0) - (seats[a.id] ?? 0)).slice(0, 2).map(p => `${p.hebrewName} ${seats[p.id] ?? 0}`).join(' · ') } catch { /* none */ }
  void k
  const news = g.news.filter(n => cat === 'all' || cat === 'feed' || n.category === cat).slice(0, 25)
  return (
    <div className="grid gap-3">
      <div className="card" data-testid="news-summary">
        <button type="button" className="w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2 text-start text-[12px]" aria-expanded={open} onClick={() => setOpen(v => !v)} data-testid="summary-toggle">
          <span className="min-w-0 truncate">מזג אוויר: {wx} (קואליציה {Math.round(stab)} · מחאה {street}){top && ` · סקר: ${top}`}</span>
          {open ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}</button>
        {open && <div className="p-2 pt-0"><Newspaper g={g} /></div>}
      </div>
      <Strip label="נושא" tid="news-cats">{([['all', 'הכול'], ['feed', 'הפיד'], ['security', 'ביטחון'], ['politics', 'פוליטיקה'], ['economy', 'כלכלה'], ['society', 'חברה'], ['foreign', 'חוץ']] as const).map(([id, l]) => <Chip key={id} on={cat === id} data-testid={`ncat-${id}`} onClick={() => setCat(id)}>{l}</Chip>)}</Strip>
      {cat === 'feed' ? (
        <div className="grid gap-2" data-testid="feed">
          <p className="text-xs text-tx2">הפיד בדיוני: האזרחים כאן מומצאים, והפוסטים הם סאטירה שהמשחק כותב, לא דברים שמישהו אמר.</p>
          <div className="flex gap-1.5" role="tablist" aria-label="סוג הפיד">{([['foryou', 'בשבילך'], ['mine', 'שלי']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={feedTab === id} data-testid={`feed-tab-${id}`} variant={feedTab === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setFeedTab(id)}>{l}</Btn>)}</div>
          {(feedTab === 'foryou' ? makeFeed(g) : myPosts(g)).map(p => (
            <article key={p.id} className="card p-3" data-testid="feed-post"><div className="text-[11px] text-tx2">{p.author}{p.group ? ` · ${SEGMENTS.find(x => x.id === p.group)?.name ?? ''}` : ''} · החודש</div><p className="text-sm">{p.text}</p><div className="text-[11px] text-tx2 flex gap-4 mt-1"><span className="inline-flex items-center gap-1"><Heart size={12} aria-hidden />{p.likes}</span><span className="inline-flex items-center gap-1"><Repeat2 size={12} aria-hidden />{p.reposts}</span><span className="inline-flex items-center gap-1"><MessageCircle size={12} aria-hidden />{p.replies}</span></div></article>))}
          {feedTab === 'mine' && myPosts(g).length === 0 && <Empty>עוד לא פרסמת. הפוסט של החודש (פעולה חינמית) מופיע כאן.</Empty>}
        </div>
      ) : <>
        {news.length === 0 && <div className="card p-3"><Empty>{g.news.length ? 'אין כותרות בנושא הזה.' : 'אין עדיין כותרות. סיימו חודש.'}</Empty></div>}
        {news.map(n => (
          <article key={n.id} className="card p-3 grid gap-1.5" data-testid="news-card">
            <div className="flex items-center gap-1.5 flex-wrap"><span className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-sky-500/40 bg-sky-500/10 text-sky-300">{outletNameFor(n)}</span><span className="px-2 py-0.5 rounded-full text-[11px] border border-line text-tx2">{CAT[n.category]}</span><SevBadge s={n.severity} /><span className="ms-auto text-[11px] text-tx2 num" dir="ltr">{dmy(n.date)}</span></div>
            <h3 className="font-extrabold text-[15px] leading-snug">{n.headline}</h3>
            <p className="text-xs text-tx2 line-clamp-2">{n.summary}</p>
          </article>))}
      </>}
    </div>)
}

/* ── סקרים + דעת קהל ── */
function PollsTab() {
  const { game: g } = useGame(); const k = g.career61!
  const hist = k.newsHist ?? []
  const cur = useMemo(() => { try { return hist.length ? hist[hist.length - 1].seats : pollPoint(g).seats } catch { return {} as Record<string, number> } }, [g, hist])
  const prev = hist.length >= 2 ? hist[hist.length - 2].seats : undefined
  const rows = g.parties.filter(p => p.kind !== 'faction' && (cur[p.id] ?? 0) > 0).map(p => ({ p, n: cur[p.id] ?? 0, d: prev ? (cur[p.id] ?? 0) - (prev[p.id] ?? 0) : 0 })).sort((a, b) => b.n - a.n)
  const max = Math.max(1, ...rows.map(r => r.n)); const mine = g.career?.partyId
  const multi = hist.length >= 2
  const data = hist.map(h => ({ d: `ח׳ ${h.month}`, ...h.seats }))
  const lines = rows.slice(0, 8)
  const pdata = (id: string) => g.publicOpinion.groups[id] ?? 50
  const avg = GROUPS.reduce((a, x) => a + pdata(x.id), 0) / GROUPS.length
  const gprev = hist.length >= 2 ? hist[hist.length - 2].groups : undefined
  return (
    <div className="grid gap-3">
      <section className="card p-3 grid gap-3" data-testid="polls-seats" aria-label="סקרי מנדטים">
        <h2 className="font-extrabold text-sm flex items-center gap-2"><TrendingUp size={16} className="text-accent" aria-hidden />מגמת מנדטים לאורך זמן</h2>
        {!multi ? (
          <div className="rounded-xl border-2 border-dashed border-line p-5 grid gap-1 justify-items-center text-center" data-testid="polls-empty"><TrendingUp size={28} className="text-accent" aria-hidden /><b>הגרף ייפתח בחודש הבא</b><p className="text-xs text-tx2">בחודש הראשון מוצג סקר הפתיחה בלבד. בסיום החודש תיווצר מגמת מנדטים.</p></div>
        ) : <>
          <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={220}><LineChart data={data}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#a8b3c2" fontSize={11} /><YAxis stroke="#a8b3c2" fontSize={11} width={28} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155', fontSize: 12 }} />{lines.map(r => <Line key={r.p.id} dataKey={r.p.id} name={r.p.shortName} stroke={r.p.color} strokeWidth={r.p.id === mine ? 3.5 : 2} dot={false} />)}</LineChart></ResponsiveContainer></div>
          <Strip label="מקרא מפלגות" tid="polls-legend">{lines.map(r => <span key={r.p.id} role="tab" aria-selected={false} className="shrink-0 inline-flex items-center gap-1.5 text-[11px] px-2 min-h-[28px] rounded-full border border-line"><i className="w-2.5 h-2.5 rounded-full" style={{ background: r.p.color }} aria-hidden />{r.p.shortName}</span>)}</Strip>
        </>}
      </section>
      <section className="card p-3 grid gap-2" data-testid="polls-table">
        <h2 className="font-extrabold text-sm">{multi ? 'טבלת מנדטים' : 'סקר פתיחה'}</h2>
        <ol className="grid gap-1.5">{rows.map((r, i) => (
          <li key={r.p.id} data-mine={r.p.id === mine} data-testid="poll-row" className={`flex items-center gap-2 text-sm rounded-lg px-2 min-h-[36px] border ${r.p.id === mine ? 'border-accent bg-accent/10' : 'border-transparent'}`}>
            <span className="w-5 text-tx2 num text-[12px]">{i + 1}.</span>
            <span className="w-28 shrink-0 truncate">{r.p.hebrewName}{r.p.id === mine && <b className="text-accent text-[11px]"> (שלך)</b>}</span>
            <span className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden" dir="ltr"><span className="block h-full rounded-full" style={{ width: `${(r.n / max) * 100}%`, background: r.p.id === mine ? '#38bdf8' : '#475569' }} /></span>
            <b className="num w-6 text-end" dir="ltr">{r.n}</b>
            {multi ? <span className="w-12 text-end"><Trend d={r.d} /></span> : null}
          </li>))}</ol>
        <p className="text-[11px] text-tx2">מכוני סקרים בדיוניים עם הטיות בית ורעש.</p>
      </section>
      <section className="card p-3 grid gap-3" data-testid="opinion" aria-label="דעת קהל">
        <div className="flex items-center justify-between"><h2 className="font-extrabold text-sm">דעת קהל לפי קבוצות (0–100)</h2><span className="text-[11px] text-tx2 num">ממוצע <b dir="ltr">{Math.round(avg)}</b></span></div>
        {GROUPS.map(x => { const v = pdata(x.id); const d = gprev ? v - (gprev[x.id] ?? v) : 0; const col = v < 40 ? '#ef4444' : v < 55 ? '#f59e0b' : '#10b981'; return (
          <div key={x.id} className="grid gap-1" data-testid="opinion-row"><div className="text-xs font-semibold">{x.name}</div>
            <div className="flex items-center gap-2"><div className="relative h-2.5 flex-1 rounded-full bg-slate-800" dir="ltr" role="meter" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={x.name}><div className="absolute inset-y-0 start-0 rounded-full" style={{ width: `${v}%`, background: col }} /><span className="absolute -top-1 -bottom-1 border-s border-dashed border-slate-300/70" style={{ left: `${avg}%` }} aria-hidden /></div>
              <b className="num w-7 text-end text-sm" dir="ltr">{Math.round(v)}</b><span className="w-14"><Trend d={d} digits={0} /></span></div></div>) })}
      </section>
    </div>)
}

/* ── כלי תקשורת ── */
const KIND_LABEL = { channel: 'טלוויזיה', paper: 'עיתון', site: 'אתר' } as const
const KIND_ICON = { channel: Tv, paper: PaperIcon, site: Globe } as const
const ATT_PILL: Record<Attitude, string> = { hostile: 'bg-red-500/15 text-red-300 border-red-500/40', balanced: 'bg-slate-500/15 text-slate-300 border-slate-500/40', friendly: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' }
function OutletsTab() {
  const { game: g } = useGame(); const k = g.career61!; const actions = k.actionsLeft
  const [q, setQ] = useState(''); const [ori, setOri] = useState<Orientation | ''>(''); const [fmt, setFmt] = useState<RealOutlet['kind'] | ''>('')
  const nq = q.trim()
  const shown = REAL_OUTLETS.filter(o => (!ori || o.orientation === ori) && (!fmt || o.kind === fmt) && (!nq || o.name.toLowerCase().includes(nq.toLowerCase()))).sort((a, b) => b.reach - a.reach)
  const all = !ori && !fmt
  return (
    <div className="grid gap-3" data-testid="outlets-tab">
      <label className="relative block"><Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2" aria-hidden />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="חיפוש ערוץ, אתר או עיתון..." aria-label="חיפוש כלי תקשורת" data-testid="outlet-search" className="w-full min-h-[44px] rounded-xl border border-line bg-black/20 ps-9 pe-10 text-sm" />
        {q && <button type="button" className="absolute top-1/2 -translate-y-1/2 end-1 w-10 h-10 grid place-items-center text-tx2" aria-label="נקה חיפוש" data-testid="outlet-search-clear" onClick={() => setQ('')}><X size={16} aria-hidden /></button>}</label>
      <Strip label="סינון כלי תקשורת" tid="outlet-filters">
        <Chip on={all} data-testid="ori-all" onClick={() => { setOri(''); setFmt('') }}>הכול ({REAL_OUTLETS.length})</Chip>
        {(['right', 'center', 'left', 'none'] as Orientation[]).map(o => <Chip key={o} on={ori === o} data-testid={`ori-${o}`} onClick={() => setOri(ori === o ? '' : o)}>{ORIENTATION_LABEL[o]}</Chip>)}
        {([['channel', 'טלוויזיה'], ['site', 'אתרים'], ['paper', 'עיתונים']] as const).map(([f, l]) => <Chip key={f} on={fmt === f} data-testid={`fmt-${f}`} onClick={() => setFmt(fmt === f ? '' : f)}>{l}</Chip>)}
      </Strip>
      {shown.length === 0 && <p className="text-sm text-tx2 text-center py-6">לא נמצאו כלי תקשורת.</p>}
      {shown.map(o => { const att = attitudeTo(g, o); const I = KIND_ICON[o.kind]; const big = o.reach >= SOC.interview.bigReach; return (
        <article key={o.id} data-testid="outlet-card" className="card p-2.5 grid gap-1.5">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-xl grid place-items-center border border-line text-accent shrink-0" aria-hidden><I size={18} strokeWidth={1.75} /></span>
            <div className="min-w-0 flex-1"><b className="block text-[15px] leading-tight">{o.name}</b>
              <div className="flex items-center gap-2 text-[11px] mt-0.5" aria-label={`חשיפה ${o.reach}`}><span className="text-tx2 shrink-0">{KIND_LABEL[o.kind]} · {ORIENTATION_LABEL[o.orientation]}</span><div className="h-1.5 flex-1 min-w-[28px] rounded-full bg-slate-800 overflow-hidden" dir="rtl"><div className="h-full rounded-full bg-gradient-to-l from-sky-400 to-blue-500" style={{ width: `${o.reach}%` }} /></div><span className="shrink-0 text-tx2">חשיפה <b className="num text-tx" dir="ltr">{o.reach}</b></span></div></div>
            <span className={`shrink-0 px-2.5 py-1 rounded-full border text-[11px] font-bold ${ATT_PILL[att]}`} data-testid="attitude">יחס: {ATTITUDE_LABEL[att]}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" className="min-h-[44px] px-3 rounded-xl border border-accent/50 bg-accent/10 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40" data-testid={`ask-${o.id}`} disabled={!big || actions < 1 || !!g.career?.legacy} title={big ? '' : 'ראיון זמין רק בכלי תקשורת גדולים'} onClick={() => { ivPick.id = o.id; go('m-public') }}><Mic size={14} aria-hidden />בקש ראיון</button>
            <a href={o.url} target="_blank" rel="noopener noreferrer" aria-label={`פתח את האתר של ${o.name}`} title={`פתח את האתר של ${o.name}`} className="min-h-[44px] px-3 rounded-xl border border-line text-xs font-bold inline-flex items-center justify-center gap-1.5"><ExternalLink size={14} aria-hidden />לאתר</a>
          </div>
        </article>) })}
      <p className="text-[11px] text-tx2 text-center" data-testid="outlets-note">שמות הערוצים אמיתיים; הכותרות, הסיקור והנתונים הם סימולציה בדיונית בלבד. הסיווג והחשיפה הם הערכות לא מאומתות.</p>
    </div>)
}

/* ── כרוניקה ── */
function ChronTab() {
  const { game: g } = useGame(); const f = g.fiscal; const e = g.economy; const hist = g.career61?.newsHist ?? []
  const p = hist.length >= 2 ? hist[hist.length - 2].eco : undefined; const [more, setMore] = useState(false)
  const dm = (d: string) => { const [y, m, dd] = d.split('-'); return `${+dd}.${+m}.${y}` }
  const kpis: { l: string; v: string; d: number; up: boolean; dg: number; u: string; tid: string }[] = [
    { l: 'אינפלציה שנתית', v: `${e.inflation.toFixed(1)}%`, d: p ? e.inflation - p.infl : 0, up: false, dg: 1, u: '%', tid: 'f-infl' },
    { l: 'אבטלה', v: `${e.unemployment.toFixed(1)}%`, d: p ? e.unemployment - p.unemp : 0, up: false, dg: 1, u: '%', tid: 'f-unemp' },
    { l: 'גירעון (% תוצר)', v: `${e.deficit.toFixed(1)}%`, d: p ? e.deficit - p.deficit : 0, up: false, dg: 1, u: '%', tid: 'f-def' },
    { l: 'ריבית בנק ישראל', v: `${(f?.interestRate ?? 0).toFixed(2)}%`, d: p && f ? f.interestRate - p.rate : 0, up: false, dg: 2, u: '%', tid: 'f-rate' }]
  return (
    <div className="grid gap-3">
      {f && <section className="card p-3 grid gap-3" data-testid="fiscal" aria-label="תמונת מצב כלכלית">
        <h2 className="font-extrabold text-sm">תמונת מצב כלכלית</h2>
        <div className="grid grid-cols-2 gap-2">{kpis.map(x => <div key={x.tid} className="rounded-lg border border-line p-2.5 grid gap-1 text-center"><div className="text-[11px] text-tx2">{x.l}</div><b className="text-lg num" dir="ltr" data-testid={x.tid}>{x.v}</b><div><Trend d={x.d} goodUp={x.up} digits={x.dg} unit={x.u} /></div></div>)}</div>
        <ul className="grid gap-1 text-[13px] list-disc ps-5" data-testid="fiscal-bullets">
          <li><b>תקציב ביטחון:</b> ₪{f.defenseBudgetBn}B ({e.defenseSpend.toFixed(0)}% מהתוצר)</li>
          <li><b>דירוג אשראי:</b> Fitch <bdi>{f.ratings.fitch}</bdi> · S&amp;P <bdi>{f.ratings.sp}</bdi> · Moody’s <bdi>{f.ratings.moodys}</bdi></li>
          <li><b>דדליין תקציב:</b> אישור עד <bdi dir="ltr">{dm(f.approveBy)}</bdi> (אחרת התפזרות)</li>
        </ul>
        <Btn className="min-h-[44px]" aria-expanded={more} data-testid="fiscal-more" onClick={() => setMore(v => !v)}>{more ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}{more ? 'צמצם' : 'הרחב נתונים מלאים'}</Btn>
        {more && <div className="grid gap-2 text-sm" data-testid="fiscal-full"><p><b>תקציב הביטחון:</b> ₪{f.defenseBudgetBn} מיליארד (כ-{e.defenseSpend.toFixed(0)}% מהתוצר). פער פיסקלי שהאוצר צריך לסגור בקיצוץ או במסים.</p><p><b>מצב תקציב:</b> {f.budgetMode}. הגשה עד <bdi dir="ltr">{dm(f.submitBy)}</bdi>, אישור סופי עד <bdi dir="ltr">{dm(f.approveBy)}</bdi>, אחרת הכנסת מתפזרת ב-<bdi dir="ltr">{dm(f.dissolveOn)}</bdi>.</p></div>}
        <p className="text-[11px] text-tx2">מבוסס על תדריך שסופק למשחק. לא אומת מול מקורות רשמיים. המשחק סאטירי ובדיוני.</p>
      </section>}
      <ChronicleCard />
    </div>)
}

export function NewsHub() {
  const [tab, setTab] = useState<Tab>('news')
  return (
    <div className="grid gap-3" data-testid="news-hub">
      <div className="flex items-center justify-between gap-2"><h1 className="text-xl min-[400px]:text-2xl font-extrabold flex items-center gap-2"><PaperIcon size={22} className="text-accent" aria-hidden />חדשות</h1>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-line text-[11px] text-tx2 bg-black/20"><Info size={12} aria-hidden />סימולציה בדיונית</span></div>
      <div role="tablist" aria-label="חדשות" className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="ntab-rail">{TABS.map(([id, l]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`ntab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-[12px] min-[400px]:text-[13px] font-bold px-0 tracking-tight ${tab === id ? 'bg-accent/20 text-accent border border-accent/50' : 'text-tx2'}`}>{l}</button>)}</div>
      {tab === 'news' && <NewsTab />}{tab === 'polls' && <PollsTab />}{tab === 'outlets' && <OutletsTab />}{tab === 'chron' && <ChronTab />}
    </div>)
}
