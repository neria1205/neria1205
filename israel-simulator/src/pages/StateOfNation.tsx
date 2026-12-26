import { useState, type ReactNode } from 'react'
import { Activity, ArrowDown, ArrowUp, ChevronLeft, Globe2, Minus, Shield, ShieldAlert, TrendingUp, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { metricTone, metricText, type GovTone } from '../components/GovParts'
import { FRONT_LABEL, nationOf } from '../engine/nation'
import { go } from '../utils/useRoute'
import type { GameState } from '../types'

/** "מצב המדינה": the read-only State of the Nation report. No sliders, no overrides; every number is bound to the live game state. World editing lives in Architect mode only. */
type Tab = 'over' | 'econ' | 'sec' | 'soc'
const TABS: { id: Tab; label: string }[] = [{ id: 'over', label: 'סקירה' }, { id: 'econ', label: 'כלכלה' }, { id: 'sec', label: 'ביטחון' }, { id: 'soc', label: 'חברה וחוץ' }]
const BG: Record<GovTone, string> = { emerald: 'bg-emerald-500', sky: 'bg-sky-400', amber: 'bg-amber-500', red: 'bg-red-500' }
const PILL: Record<GovTone, string> = { emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', sky: 'bg-sky-500/15 text-sky-300 border-sky-500/40', amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40', red: 'bg-red-500/15 text-red-300 border-red-500/40' }
const R = (v: number, d = 0) => (Number.isFinite(v) ? v : 0).toFixed(d)
const clamp = (v: number) => Math.max(0, Math.min(100, v))

function Sec({ title, icon: I, children, id }: { title: string; icon?: LucideIcon; children: ReactNode; id?: string }) {
  return <section className="card p-3 grid gap-3" data-testid={id}><h2 className="flex items-center gap-2 font-extrabold text-sm">{I && <I size={17} strokeWidth={1.75} className="text-accent" aria-hidden />}{title}</h2>{children}</section>
}
function Bar({ label, v, tone, text }: { label: string; v: number; tone: GovTone; text?: string }) {
  return <div className="grid gap-1"><div className="flex items-center justify-between gap-2 text-xs"><span className="text-tx2 min-w-0">{label}</span><b className={`num ${metricText(tone)} shrink-0`} dir="ltr">{text ?? R(v)}</b></div>
    <span className="h-2 rounded-full bg-white/10 overflow-hidden block" dir="ltr" role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><span className={`block h-full ${BG[tone]}`} style={{ width: `${clamp(v)}%` }} /></span></div>
}
const Pill = ({ tone, children }: { tone: GovTone; children: ReactNode }) => <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${PILL[tone]}`}>{children}</span>
const level = (v: number, good = 60, mid = 45): [GovTone, string] => (v >= good ? ['emerald', 'גבוהה'] : v >= mid ? ['amber', 'בינונית'] : ['red', 'נמוכה'])
const risk = (v: number, bad = 60, mid = 35): [GovTone, string] => (v >= bad ? ['red', 'גבוה'] : v >= mid ? ['amber', 'מתיחות'] : ['emerald', 'נמוך'])
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="flex items-center justify-between gap-2 min-h-[32px] text-sm"><span className="text-tx2">{label}</span>{children}</div>
const Val = ({ label, v, suffix = '', d = 1 }: { label: string; v: number; suffix?: string; d?: number }) => <div className="flex items-center justify-between gap-2 min-h-[32px] text-sm border-b border-line/50 last:border-0"><span className="text-tx2">{label}</span><b className="num" dir="ltr">{R(v, d)}{suffix}</b></div>

function delta(g: GameState, pick: (v: GameState['indicators']) => number) {
  const h = g.indicatorHistory ?? []; if (h.length < 2) return 0
  return Math.round(pick(h[h.length - 1].values) - pick(h[h.length - 2].values))
}
function Trend({ d }: { d: number }) {
  const tone: GovTone = d > 0 ? 'emerald' : d < 0 ? 'red' : 'amber'; const I = d > 0 ? ArrowUp : d < 0 ? ArrowDown : Minus
  return <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full border text-[11px] font-bold ${PILL[tone]}`} dir="ltr" aria-label={`שינוי חודשי ${d}`}><I size={11} strokeWidth={2} aria-hidden /><span className="num">{d > 0 ? `+${d}` : d}</span></span>
}

export default function StateOfNation() {
  const { game: g } = useGame(); const [tab, setTab] = useState<Tab>('over')
  const ind = g.indicators; const e = g.economy; const sec = nationOf(g).security
  const protest = clamp(100 - (ind.socialCohesion + ind.publicTrust) / 2)
  const core: [string, number, LucideIcon, number][] = [['כלכלה', ind.economyCondition, TrendingUp, delta(g, v => v.economyCondition)], ['ביטחון', ind.securityCondition, Shield, delta(g, v => v.securityCondition)], ['חברה ולכידות', ind.socialCohesion, Users, delta(g, v => v.socialCohesion)], ['יחסי חוץ', ind.intlRelations, Globe2, delta(g, v => v.intlRelations)]]
  const tile = ([l, v, I, d]: (typeof core)[number]) => { const t = metricTone(v); return (
    <div key={l} className="rounded-xl border border-line bg-black/20 p-3 grid gap-1.5" data-testid="core-tile"><span className="flex items-center gap-1.5 text-xs text-tx2"><I size={14} strokeWidth={1.75} aria-hidden />{l}</span><div className="flex items-center justify-between gap-2"><b className={`num text-3xl leading-none ${metricText(t)}`} dir="ltr">{Math.round(v)}</b><Trend d={d} /></div></div>) }
  const fronts = Object.entries(sec.fronts)
  const [rt, rl] = level(sec.readiness); const [ft, fl] = risk(Math.max(0, ...fronts.map(([, v]) => v))); const [it] = risk(100 - ind.socialCohesion, 55, 35)
  const defTone = (v: number) => metricTone(v)
  return (<div className="grid gap-3 pb-24" data-testid="state-page">
    <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="state-head">
      <h1 className="flex items-center gap-2 text-xl font-black min-w-0"><Activity size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="truncate">מצב המדינה</span></h1>
      <div className="flex items-center gap-1.5 shrink-0"><span className="hidden min-[390px]:inline-flex px-2.5 py-1 rounded-full border border-line text-[11px] text-tx2">דוח עיון</span>
        <button type="button" className="min-h-[44px] px-3 rounded-xl border border-line bg-white/[.04] text-xs font-bold flex items-center gap-1" onClick={() => go('more')} data-testid="state-back"><ChevronLeft size={15} strokeWidth={1.75} aria-hidden />עוד</button></div></div>
    <div role="tablist" aria-label="מצב המדינה" className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="state-tabs">{TABS.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} data-testid={`stab-${t.id}`} onClick={() => setTab(t.id)} className={`min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap ${tab === t.id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{t.label}</button>)}</div>

    {tab === 'over' && <>
      <Sec title="מדדי ליבה לאומיים" icon={Activity} id="core"><div className="grid grid-cols-2 gap-2">{core.map(tile)}</div></Sec>
      <Sec title="כלכלה ותקציב" icon={TrendingUp} id="econ-sum"><Bar label="גירעון תקציבי (% תוצר)" v={e.deficit * 10} tone={e.deficit >= 5 ? 'red' : e.deficit >= 3.5 ? 'amber' : 'emerald'} text={`${R(e.deficit)}%`} />
        <Bar label="יוקר המחיה (מדד)" v={e.costOfLiving} tone={e.costOfLiving >= 75 ? 'red' : e.costOfLiving >= 60 ? 'amber' : 'emerald'} text={R(e.costOfLiving)} />
        <Bar label="יציבות שווקים (מצב כלכלי)" v={ind.economyCondition} tone={metricTone(ind.economyCondition)} /></Sec>
      <Sec title="ביטחון וחזיתות" icon={ShieldAlert} id="sec-sum"><Row label={'כשירות צה"ל'}><Pill tone={rt}>{rl}</Pill></Row><Row label="חזיתות ומתיחות"><Pill tone={ft}>{fl}</Pill></Row><Row label="ביטחון פנים"><Pill tone={it}>{it === 'emerald' ? 'יציב' : it === 'amber' ? 'בינוני' : 'מתוח'}</Pill></Row></Sec></>}

    {tab === 'econ' && <>
      <Sec title="תקציב וגירעון" icon={TrendingUp} id="econ-full"><Val label="גירעון (% תוצר)" v={e.deficit} suffix="%" /><Val label="חוב (% תוצר)" v={e.debt} suffix="%" /><Val label="הוצאות המדינה" v={e.expenditure} d={1} /><Val label="הכנסות ממסים" v={e.taxRevenue} d={1} /><Val label="הוצאות ביטחון (% תוצר)" v={e.defenseSpend} suffix="%" />
        <Row label="תקציב המדינה"><Pill tone={e.budgetApproved ? 'emerald' : 'amber'}>{e.budgetApproved ? 'אושר' : e.budgetOverdueMonths > 0 ? `באיחור ${e.budgetOverdueMonths} חודשים` : 'טרם אושר'}</Pill></Row></Sec>
      <Sec title="מחירים ותעסוקה" id="econ-prices"><Val label="צמיחה" v={e.gdpGrowth} suffix="%" /><Val label="אינפלציה" v={e.inflation} suffix="%" /><Val label="אבטלה" v={e.unemployment} suffix="%" /><Val label="יוקר המחיה (מדד)" v={e.costOfLiving} /><Val label="מדד דיור" v={e.housingIndex} /><Val label="השקעות" v={e.investment} /></Sec>
      <Sec title="מדדי שירותים וכלכלה" id="econ-ind"><Bar label="מצב כלכלי" v={ind.economyCondition} tone={metricTone(ind.economyCondition)} /><Bar label="תשתיות" v={ind.infrastructure} tone={metricTone(ind.infrastructure)} /><Bar label="בריאות" v={ind.healthcare} tone={metricTone(ind.healthcare)} /><Bar label="חינוך" v={ind.education} tone={metricTone(ind.education)} /></Sec>
      <Sec title="השפעות כלכליות ממתינות" id="econ-mod">{g.scheduled.length === 0 ? <p className="text-sm text-tx2">אין השפעות ממתינות כרגע.</p> : <ul className="grid gap-1.5">{g.scheduled.slice(0, 8).map(s => <li key={s.id} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate">{s.label}</span><span className="num text-xs text-tx2 shrink-0" dir="ltr">{s.dueDate}</span></li>)}</ul>}</Sec></>}

    {tab === 'sec' && <>
      <Sec title="תמונת מצב ביטחונית" icon={Shield} id="sec-full"><Bar label="רמת איום לאומית" v={sec.threat} tone={sec.threat >= 60 ? 'red' : sec.threat >= 35 ? 'amber' : 'emerald'} /><Bar label="כשירות צבאית" v={sec.readiness} tone={defTone(sec.readiness)} /><Bar label="גיוס מילואים (עומס)" v={sec.reserves} tone={sec.reserves >= 70 ? 'red' : sec.reserves >= 45 ? 'amber' : 'emerald'} /><Bar label="אמון הציבור בביטחון" v={sec.confidence} tone={defTone(sec.confidence)} /><Bar label="אחדות הקבינט" v={sec.cabinetUnity} tone={defTone(sec.cabinetUnity)} />{sec.lastShock && <p className="text-xs text-tx2">אירוע אחרון: {sec.lastShock}</p>}</Sec>
      <Sec title="חזיתות אזוריות" icon={ShieldAlert} id="fronts">{fronts.map(([k, v]) => <Bar key={k} label={FRONT_LABEL[k] ?? k} v={v} tone={v >= 60 ? 'red' : v >= 35 ? 'amber' : 'emerald'} />)}</Sec>
      <Sec title="ביטחון פנים" id="internal"><Bar label="לכידות חברתית" v={ind.socialCohesion} tone={metricTone(ind.socialCohesion)} /><Bar label="מדד ביטחון" v={ind.securityCondition} tone={metricTone(ind.securityCondition)} /></Sec></>}

    {tab === 'soc' && <>
      <Sec title="חברה ואמון" icon={Users} id="social"><Bar label="לכידות חברתית" v={ind.socialCohesion} tone={metricTone(ind.socialCohesion)} /><Bar label="אמון הציבור" v={ind.publicTrust} tone={metricTone(ind.publicTrust)} /><Bar label="תמיכה ציבורית בממשלה" v={ind.publicSupport} tone={metricTone(ind.publicSupport)} /><Bar label="רמת מחאה ברחוב (נגזרת)" v={protest} tone={metricTone(protest, true)} /></Sec>
      <Sec title="יציבות קואליציה" id="coalition"><Bar label="יציבות הקואליציה" v={ind.coalitionStability} tone={metricTone(ind.coalitionStability)} /><Bar label="מתיחות בקואליציה" v={ind.coalitionTension} tone={ind.coalitionTension >= 60 ? 'red' : ind.coalitionTension >= 35 ? 'amber' : 'emerald'} /><Bar label="תפקוד הממשלה" v={ind.governmentPerformance} tone={metricTone(ind.governmentPerformance)} /></Sec>
      <Sec title="מעמד מדיני" icon={Globe2} id="foreign"><Bar label="יחסי חוץ (ממוצע משוקלל)" v={ind.intlRelations} tone={metricTone(ind.intlRelations)} />
        <button type="button" className="min-h-[48px] rounded-xl border border-accent/50 text-accent font-bold text-sm flex items-center justify-center gap-2" onClick={() => go('government')} data-testid="to-foreign"><Globe2 size={16} strokeWidth={1.75} aria-hidden />ליחסי חוץ בממשלה, מדינה אחר מדינה</button></Sec></>}
  </div>)
}
