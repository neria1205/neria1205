import { useMemo, useState, type ReactNode } from 'react'
import { Award, ChevronDown, ChevronLeft, ChevronUp, Clock, Flame, Globe2, Info, Landmark, Lock, Megaphone, Plane, Radio, Search, Siren, Sparkles, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Modal } from './ui'
import { T24, cabOf, isPM, playerDomains } from '../engine/cabinet24'
import { FOREIGN_ACTORS, NATION_ACTIONS, nationOf } from '../engine/nation'
import { governAccess } from '../engine/access'
import { brewOf, brewTpl, P67 } from '../engine/phase67'
import { W1219 } from '../data/world1219'
import { ForeignPosture, InstitutionsCard } from './Phase71'
import { partyPick } from '../store/partyPick'
import { go } from '../utils/useRoute'
import type { GameState } from '../types'

const U = T24.ui
export type GovTone = 'emerald' | 'sky' | 'amber' | 'red'
const TXT: Record<GovTone, string> = { emerald: 'text-emerald-300', sky: 'text-sky-300', amber: 'text-amber-300', red: 'text-red-300' }
const BG: Record<GovTone, string> = { emerald: 'bg-emerald-500', sky: 'bg-sky-400', amber: 'bg-amber-500', red: 'bg-red-500' }
const PILL: Record<GovTone, string> = { emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', sky: 'bg-sky-500/15 text-sky-300 border-sky-500/40', amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40', red: 'bg-red-500/15 text-red-300 border-red-500/40' }
export const metricTone = (v: number, inverted?: boolean): GovTone => inverted ? (v >= U.protestBad ? 'red' : v >= U.protestMid ? 'amber' : 'emerald') : (v >= U.metricGood ? 'emerald' : v >= U.metricMid ? 'amber' : 'red')
export const countryTone = (v: number): GovTone => (v >= U.countryGood ? 'emerald' : v >= U.countryMid ? 'sky' : v >= U.countryLow ? 'amber' : 'red')
export const metricText = (t: GovTone) => TXT[t]

/** One compact header row for every government sub-screen: icon + title (start), small back pill (end). */
export function SubHead({ icon: I, title, onBack }: { icon: LucideIcon; title: ReactNode; onBack: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="gov-head">
      <h1 className="flex items-center gap-2 text-xl font-black leading-tight min-w-0"><I size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="truncate">{title}</span></h1>
      <button type="button" className="shrink-0 min-h-[44px] px-3 rounded-xl border border-line bg-white/[.04] text-xs font-bold flex items-center gap-1" onClick={onBack} data-testid="gov-back"><ChevronLeft size={15} strokeWidth={1.75} aria-hidden />הממשלה</button>
    </div>)
}

function Strip({ label, children, tid }: { label: string; children: ReactNode; tid?: string }) {
  return (
    <div className="relative">
      <div className="chip-scroll pe-8" role="tablist" aria-label={label} data-testid={tid}>{children}</div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden />
    </div>)
}
export const Chip = ({ on, children, ...r }: { on: boolean; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" role="tab" aria-selected={on} className={`shrink-0 min-h-[44px] px-3.5 rounded-full border text-xs font-bold whitespace-nowrap ${on ? 'bg-accent text-slate-950 border-accent' : 'bg-black/20 border-line text-tx'}`} {...r}>{children}</button>
export { Strip }

export const ScoreBar = ({ v, tone }: { v: number; tone: GovTone }) => <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr" aria-hidden><div className={`h-full ${BG[tone]}`} style={{ width: `${Math.max(0, Math.min(100, v))}%` }} /></div>

/* ───────── locked states (MK without a portfolio) ───────── */
const LOCK_COPY: Record<'desk' | 'custom' | 'actions', { title: string; text: string }> = {
  desk: { title: 'השולחן שלך', text: 'כאן תטפלו בדילמות ביצועיות של המשרד, תאשרו תקציבים ותגישו החלטות ממשלה.' },
  custom: { title: 'החלטה משלך', text: 'כאן תנסחו החלטת ממשלה משלכם בתחום המשרד ותגישו אותה לישיבת הקבינט.' },
  actions: { title: 'פעולות המשרד', text: 'כאן תפעילו פעולות ייעודיות בתחום המשרד: רפורמה, מינוי מנכ"ל ותדרוך משרד.' },
}
export function LockedCard({ kind, onCabinet }: { kind: 'desk' | 'custom' | 'actions'; onCabinet: () => void }) {
  const g = useGame(s => s.game); const power = Math.round(g.career61?.camp?.power ?? P67.camp.start); const need = P67.camp.ministerPower; const pct = Math.min(100, Math.round((power / need) * 100))
  const t = LOCK_COPY[kind]
  return (
    <div className="card p-4 grid gap-3 text-center" data-testid="locked-card">
      <span className="mx-auto w-14 h-14 rounded-full grid place-items-center border-2 border-amber-400/60 text-amber-300 bg-amber-500/10" aria-hidden><Lock size={26} strokeWidth={1.75} /></span>
      <div className="grid gap-1"><h2 className="text-lg font-black">נפתח לשרים ולראש הממשלה</h2><p className="text-sm text-tx2 leading-snug"><b className="text-tx">{t.title}:</b> {t.text}</p></div>
      <div className="rounded-xl border border-line bg-black/20 p-3 grid gap-2 text-start" data-testid="portfolio-path">
        <div className="flex items-center gap-1.5 text-accent text-sm font-extrabold"><Award size={16} strokeWidth={1.75} aria-hidden />הדרך לתיק בממשלה:</div>
        <div className="text-sm font-bold">כוח מחנה פנימי: <span className="num" data-testid="camp-power">{power} מתוך {need}</span> <span className="text-xs text-tx2 font-normal">(תיק מובטח מ-{need})</span></div>
        <div className="h-2.5 rounded-full bg-white/10 overflow-hidden" dir="ltr" role="progressbar" aria-valuenow={power} aria-valuemin={0} aria-valuemax={need} aria-label="כוח מחנה פנימי"><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>
        <p className="text-xs text-tx2">או דרך משא ומתן קואליציוני כראש סיעה.</p>
      </div>
      <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2" data-testid="to-camp" onClick={() => { partyPick.tab = 'camp'; go('m-party') }}><Users size={16} strokeWidth={1.75} aria-hidden />לחזק מחנה במפלגה</button>
      <button type="button" className="min-h-[48px] rounded-xl border border-accent/50 text-accent font-bold text-sm flex items-center justify-center gap-2" data-testid="to-cabinet" onClick={onCabinet}><Landmark size={16} strokeWidth={1.75} aria-hidden />לראות את הרכב הקבינט</button>
    </div>)
}

/* ───────── foreign relations: 18 countries ───────── */
const REGIONS = [['all', 'הכול'], ['west', 'אמריקה ואירופה'], ['me', 'המזרח התיכון'], ['asia', 'אסיה ומעצמות']] as const
export const relOf = (g: GameState, id: string) => Math.round(g.nation?.foreign[id]?.relation ?? FOREIGN_ACTORS.find(a => a.id === id)?.relation ?? 0)

export function ForeignScreen({ onBack }: { onBack: () => void }) {
  const { game: g, apply } = useGame(); const [reg, setReg] = useState<(typeof REGIONS)[number][0]>('all'); const [q, setQ] = useState(''); const [open, setOpen] = useState<string | null>(null); const [brief, setBrief] = useState(false)
  const cab = cabOf(g); const allowed = isPM(g) || playerDomains(g).includes('foreign'); const canAct = (g.career61?.actionsLeft ?? 0) > 0 && allowed
  const count = (r: string) => FOREIGN_ACTORS.filter(a => r === 'all' || a.region === r).length
  const rows = useMemo(() => FOREIGN_ACTORS.filter(a => (reg === 'all' || a.region === reg) && (!q.trim() || a.name.includes(q.trim()) || a.iso.toLowerCase().includes(q.trim().toLowerCase()))).map(a => ({ a, v: relOf(g, a.id) })).sort((x, y) => y.v - x.v), [g, reg, q])
  const wait = (id: string) => { const last = cab.visits[id]; return last !== undefined && cab.month - last < T24.visit.cooldownMonths ? T24.visit.cooldownMonths - (cab.month - last) : 0 }
  const sel = FOREIGN_ACTORS.find(a => a.id === open); const selRel = sel ? g.nation?.foreign[sel.id] : undefined
  const totalW = FOREIGN_ACTORS.reduce((t, a) => t + a.weight, 0)
  const gov = governAccess(g); const cap = nationOf(g).capital
  const costOf = (id: string) => NATION_ACTIONS.find(d => d.id === id)?.cost ?? 0
  const bar = (label: string, v: number) => <div className="grid gap-1"><div className="flex justify-between text-xs"><span className="text-tx2">{label}</span><b className="num" dir="ltr">{Math.round(v)}</b></div><ScoreBar v={v} tone={countryTone(v)} /></div>
  return (
    <div className="grid gap-3" data-testid="foreign-screen">
      <SubHead icon={Globe2} title={`יחסי חוץ (${FOREIGN_ACTORS.length})`} onBack={onBack} />
      <div className="card" data-testid="foreign-brief">
        <button type="button" className="w-full min-h-[44px] px-3 flex items-center justify-between gap-2 text-start" aria-expanded={brief} onClick={() => setBrief(v => !v)} data-testid="brief-toggle"><span className="text-sm min-w-0 truncate"><b>תדריך פתיחה</b><span className="text-tx2"> · ארה"ב, האיחוד האירופי, ספרד ואירלנד</span></span>{brief ? <ChevronUp size={16} strokeWidth={1.75} aria-hidden /> : <ChevronDown size={16} strokeWidth={1.75} aria-hidden />}</button>
        {brief && <div className="px-3 pb-3"><ForeignPosture /></div>}
      </div>
      <label className="relative block"><span className="sr-only">חיפוש מדינה</span><Search size={16} strokeWidth={1.75} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2 pointer-events-none" aria-hidden /><input className="input w-full min-h-[44px]" style={{ paddingInlineStart: "2.25rem" }} type="search" placeholder="חיפוש מדינה..." value={q} onChange={e => setQ(e.target.value)} data-testid="foreign-search" /></label>
      <Strip label="אזור" tid="foreign-regions">{REGIONS.map(([id, l]) => <Chip key={id} on={reg === id} data-testid={`freg-${id}`} onClick={() => setReg(id)}>{l} ({count(id)})</Chip>)}</Strip>
      {!allowed && <p className="flex items-center gap-2 text-xs text-tx2 rounded-xl border border-line bg-sky-500/5 px-3 py-2" data-testid="visit-note"><Info size={14} strokeWidth={1.75} className="shrink-0" aria-hidden />ביקורים רשמיים: לשר/ת החוץ ולרה"מ בלבד</p>}
      {rows.length === 0 && <p className="text-sm text-tx2 text-center py-6">לא נמצאו מדינות.</p>}
      <ul className="grid gap-1.5" data-testid="countries">{rows.map(({ a, v }) => { const tone = countryTone(v); const w = wait(a.id); const dis = !canAct || !!w || !!a.noVisit; return (
        <li key={a.id} className="card flex items-stretch gap-1.5 p-1.5 min-h-[64px]" data-testid="country-row">
          <button type="button" className="flex-1 min-w-0 flex items-center gap-2 text-start rounded-lg px-1" onClick={() => setOpen(a.id)} aria-label={`${a.name}: פרטי יחסים`} data-testid={`country-${a.iso}`}>
            <span className="shrink-0 w-9 text-center rounded-md border border-line bg-white/5 text-[11px] font-black py-1 tracking-wide" dir="ltr">{a.iso}</span>
            <span className="min-w-0 flex-1"><b className="block text-sm truncate">{a.name}</b><span className={`inline-block max-w-full truncate text-[10px] leading-none px-1.5 py-1 rounded-md border ${PILL[tone]}`}>{a.tag}</span></span>
            <span className="shrink-0 w-14 grid gap-1 justify-items-end"><b className={`num text-base leading-none ${TXT[tone]}`} dir="ltr" data-testid="country-score">{v}</b><span className="w-full"><ScoreBar v={v} tone={tone} /></span></span>
          </button>
          <button type="button" className={`shrink-0 min-h-[44px] self-center px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 ${dis ? 'border-line text-tx2/60 opacity-70' : 'border-accent/50 text-accent'}`} disabled={dis} aria-label={`ביקור רשמי: ${a.name}`} title={a.noVisit ? 'אין יחסים דיפלומטיים' : !allowed ? 'ביקורים רשמיים: לשר/ת החוץ ולרה"מ בלבד' : w ? `אפשר שוב בעוד ${w} חודשים` : undefined} onClick={() => apply({ type: 'CAB_VISIT', actorId: a.id })} data-testid="visit"><Plane size={14} strokeWidth={1.75} aria-hidden />{a.noVisit ? 'אין יחסים' : 'ביקור'}</button>
        </li>) })}</ul>
      <p className="text-[11px] text-tx2">הציונים, התגיות והמשקלות הם הנחות משחק (לא נתון עובדתי על יחסים אמיתיים).</p>
      <Modal open={!!sel} onClose={() => setOpen(null)} title={sel ? <span className="flex items-center gap-2"><span className="text-[11px] font-black border border-line rounded-md px-1.5 py-0.5" dir="ltr">{sel.iso}</span>{sel.name}</span> : ''}>
        {sel && (() => { const v = relOf(g, sel.id); const tone = countryTone(v); const w = wait(sel.id); const share = Math.round(((10 * sel.weight) / totalW) * 10) / 10; return (
          <div className="grid gap-3" data-testid="country-sheet">
            <div className="flex items-center gap-2 flex-wrap"><span className={`text-xs px-2 py-1 rounded-md border ${PILL[tone]}`}>{sel.tag}</span>{selRel?.agreement && <span className="text-xs px-2 py-1 rounded-md border border-emerald-500/40 text-emerald-300">הסכם בתוקף</span>}{selRel?.dispute && <span className="text-xs px-2 py-1 rounded-md border border-red-500/40 text-red-300">סכסוך דיפלומטי</span>}{(selRel?.negotiating ?? 0) > 0 && <span className="text-xs px-2 py-1 rounded-md border border-sky-500/40 text-sky-300">במשא ומתן ({Math.ceil(selRel!.negotiating)} חודשים)</span>}</div>
            <div className="grid gap-2">{bar('יחסים', v)}{bar('סחר', selRel?.trade ?? sel.trade)}{bar('שיתוף ביטחוני', selRel?.coop ?? sel.coop)}{bar('אמון', selRel?.trust ?? sel.trust)}</div>
            <div className="rounded-xl border border-line bg-black/20 p-3 text-sm grid gap-1" data-testid="country-impact"><b>השפעה על מדדי ישראל</b>
              <span className="text-tx2 text-[13px] leading-snug">משקל במדד יחסי החוץ: ×{sel.weight}. שינוי של 10 נקודות ביחסים מזיז את המדד הלאומי בכ-{share} נקודות. סחר חזק מחזק את הכלכלה, שיתוף ביטחוני מחזק את הביטחון.</span></div>
            {!allowed && <p className="text-xs text-tx2 flex items-center gap-1.5"><Lock size={13} strokeWidth={1.75} aria-hidden />פעולות דיפלומטיות: לשר/ת החוץ ולרה"מ בלבד.</p>}
            <div className="grid gap-2">
              <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-40" disabled={!canAct || !!w || !!sel.noVisit} onClick={() => apply({ type: 'CAB_VISIT', actorId: sel.id })} data-testid="sheet-visit"><Plane size={16} strokeWidth={1.75} aria-hidden />{sel.noVisit ? 'אין יחסים' : w ? `ביקור רשמי (בעוד ${w} חודשים)` : 'ביקור רשמי (פעולה)'}</button>
              <button type="button" className="min-h-[48px] rounded-xl border border-line text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40" disabled={!gov.ok || cap < costOf('negotiate') || !!sel.noVisit} onClick={() => apply({ type: 'NATION_ACT', act: 'negotiate', target: sel.id }, 'שליח מיוחד')} data-testid="sheet-envoy"><Radio size={16} strokeWidth={1.75} aria-hidden />שליח מיוחד: פתיחת משא ומתן ({costOf('negotiate')} הון)</button>
              <button type="button" className="min-h-[48px] rounded-xl border border-line text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40" disabled={!gov.ok || cap < costOf('pressure')} onClick={() => apply({ type: 'NATION_ACT', act: 'pressure', target: sel.id }, 'הצהרה פומבית')} data-testid="sheet-statement"><Megaphone size={16} strokeWidth={1.75} aria-hidden />הצהרה פומבית: לחץ דיפלומטי ({costOf('pressure')} הון)</button>
            </div>
          </div>) })()}
      </Modal>
    </div>)
}

/* ───────── cabinet: collapsible institutions card ───────── */
export function InstitutionsBar() {
  const [open, setOpen] = useState(false); const I = W1219.institutions
  return (
    <div className="card" data-testid="inst-bar">
      <button type="button" className="w-full min-h-[44px] px-3 flex items-center justify-between gap-2 text-start" aria-expanded={open} onClick={() => setOpen(v => !v)} data-testid="inst-bar-toggle"><span className="text-sm min-w-0 truncate"><b>הכנסת ה-26 והממשלה ה-38</b><span className="text-tx2"> · יו"ר: {I.speaker.name} · ועדות</span></span>{open ? <ChevronUp size={16} strokeWidth={1.75} aria-hidden /> : <ChevronDown size={16} strokeWidth={1.75} aria-hidden />}</button>
      {open && <div className="px-1 pb-1"><InstitutionsCard /></div>}
    </div>)
}

/* ───────── what is brewing ───────── */
export function BrewScreen({ onBack }: { onBack: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const [f, setF] = useState<'all' | 'crisis' | 'chance'>('all')
  const active = brewOf(g).filter(b => !b.done); const recent = brewOf(g).filter(b => b.done).slice(-2)
  const list = active.filter(b => f === 'all' || b.kind === f)
  const n = (kind: string) => active.filter(b => b.kind === kind).length
  return (
    <div className="grid gap-3" data-testid="brew-screen">
      <SubHead icon={Flame} title={`מה מתבשל (${active.length})`} onBack={onBack} />
      <Strip label="סוג סיפור">{([['all', `הכול (${active.length})`], ['crisis', `משברים (${n('crisis')})`], ['chance', `הזדמנויות (${n('chance')})`]] as const).map(([id, l]) => <Chip key={id} on={f === id} data-testid={`brew-${id}`} onClick={() => setF(id)}>{l}</Chip>)}</Strip>
      {list.length === 0 && <p className="text-sm text-tx2 text-center py-6">כרגע שקט. סיפורים חדשים מתחילים להתבשל מדי חודש.</p>}
      <div className="grid gap-2.5" data-testid="brewing">{list.map(b => { const left = Math.max(0, b.eruptMonth - k.month); const tpl = brewTpl(b.tplId); const crisis = b.kind === 'crisis'; return (
        <article key={b.id} className={`card p-3 grid gap-2 border-t-[3px] ${crisis ? 'border-t-red-500' : 'border-t-emerald-500'}`} data-testid="brew-item">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold border ${crisis ? PILL.red : PILL.emerald}`}>{crisis ? <Siren size={13} strokeWidth={1.75} aria-hidden /> : <Sparkles size={13} strokeWidth={1.75} aria-hidden />}{crisis ? 'משבר' : 'הזדמנות'}</span>
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border ${left <= U.urgentBrewMonths && crisis ? PILL.red : 'border-line text-tx2'}`} data-testid="brew-left"><Clock size={12} strokeWidth={1.75} aria-hidden />{left === 0 ? 'מתפרץ החודש' : left === 1 ? 'חודש אחד להתפרצות' : left === 2 ? 'חודשיים להתפרצות' : `${left} חודשים להתפרצות`}</span>
          </div>
          <h3 className="font-extrabold text-[15px] leading-snug">{b.title}</h3>
          <p className="text-[13px] text-tx2 leading-snug">{b.blurb}</p>
          <button type="button" className="min-h-[48px] w-full rounded-xl border border-accent/50 bg-accent/10 text-accent text-sm font-bold disabled:opacity-50" disabled={b.intervened || k.actionsLeft <= 0} onClick={() => apply({ type: 'CAREER61_BREW', id: b.id })} data-testid="brew-act">{b.intervened ? 'התערבתם. הצוות מטפל' : `${tpl?.act ?? 'להתערב'} (פעולה)`}</button>
        </article>) })}</div>
      {recent.map(b => <div key={b.id} className="text-[11px] text-tx2">{b.done === 'defused' ? 'נוטרל' : b.kind === 'chance' ? 'התממש' : 'התפרץ'}: {b.title}</div>)}
    </div>)
}
