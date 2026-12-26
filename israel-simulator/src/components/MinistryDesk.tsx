import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BudgetCard } from './BudgetCard'
import { AlertTriangle, Award, BookOpen, Briefcase, Building2, Bus, Car, Clock, Coins, Cpu, Droplets, Dumbbell, Factory, FileCheck, FileSignature, FileText, Flag, Flame, FolderOpen, Gauge, Gavel, Globe2, GraduationCap, Hammer, Handshake, Heart, HeartPulse, Home, Hotel, Landmark, Leaf, Lock, Map as MapIcon, MapPin, Megaphone, Microscope, Music, Palette, Percent, Plane, Radio, Recycle, Rocket, Route, Scale, Scissors, Shield, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Store, Sun, Target, Timer, Train, Trophy, TrendingUp, Truck, Tv, UserPlus, Users, Wallet, Waves, Wheat, Wifi, Wind, Zap, ThumbsUp, Check, Ticket, Warehouse, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { SubHead } from './GovParts'
import { isPM, scoreOf } from '../engine/cabinet24'
import { budgetOf, deskUnits, impactsOf, isOwnUnit, kpiViews, leverViews, pipelineOf, type DeskUnit, type Tone } from '../engine/ministryDesk'
import { P67 } from '../engine/phase67'
import { partyPick } from '../store/partyPick'
import { go } from '../utils/useRoute'

const ICONS: Record<string, LucideIcon> = { AlertTriangle, Award, BookOpen, Briefcase, Building2, Bus, Car, Coins, Cpu, Droplets, Dumbbell, Factory, FileCheck, FileSignature, FileText, Flag, Flame, Gauge, Gavel, Globe2, GraduationCap, Hammer, Handshake, Heart, HeartPulse, Home, Hotel, Landmark, Leaf, Map: MapIcon, MapPin, Megaphone, Microscope, Music, Palette, Percent, Plane, Radio, Recycle, Rocket, Route, Scale, Scissors, Shield, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Store, Sun, Target, Timer, Train, Trophy, TrendingUp, Truck, Tv, UserPlus, Users, Wallet, Waves, Wheat, Wifi, Wind, Zap, ThumbsUp, Hospital: HeartPulse, Church: Landmark, HandCoins: Coins, HeartHandshake: Handshake, Ticket, Warehouse }
const Ic = ({ n, size = 16, className = '' }: { n: string; size?: number; className?: string }) => { const I = ICONS[n] ?? Building2; return <I size={size} strokeWidth={1.75} className={className} aria-hidden /> }
const BAR: Record<Tone, string> = { emerald: 'bg-emerald-400', amber: 'bg-amber-400', red: 'bg-red-500' }
const TXT: Record<Tone, string> = { emerald: 'text-emerald-300', amber: 'text-amber-300', red: 'text-red-300' }
const CHIP = { ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', bad: 'border-red-500/40 bg-red-500/10 text-red-300', risk: 'border-amber-500/40 bg-amber-500/10 text-amber-300', time: 'border-slate-500/40 bg-slate-500/10 text-slate-300' }

const NQ = 'נק׳'
const ONB = 'israelsim.deskOnboarded'
const Ltr = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span dir="ltr" className={`num inline-block ${className}`}>{children}</span>
const Pill = ({ children, cls, testid }: { children: ReactNode; cls: string; testid?: string }) => <span data-testid={testid} className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full border text-xs font-bold ${cls}`}>{children}</span>
const shortName = (n: string) => n.replace(/^המשרד /, '').replace(/^משרד /, '')

export function MinistrySwitcherBar({ units, sel, onSel, own }: { units: DeskUnit[]; sel: string; onSel: (k: string) => void; own: (u: DeskUnit) => boolean }) {
  const at = Math.max(0, units.findIndex(u => u.key === sel)) + 1
  return (
    <div className="grid gap-1.5" data-testid="mdesk-switch">
      <div className="flex items-center justify-between text-[11px] text-tx2"><span>משרדי הממשלה</span><span className="num" data-testid="switch-count">{at} מתוך {units.length}</span></div>
      <div className="relative">
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="מעבר בין משרדים">
          {units.map(x => <button key={x.key} type="button" role="tab" aria-selected={x.key === sel} data-testid="mdesk-pill" onClick={() => onSel(x.key)} className={`shrink-0 min-h-[44px] px-3 rounded-full border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${x.key === sel ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-line text-tx2'}`}><Ic n={x.cfg.icon} size={14} />{shortName(x.name)}{own(x) && <i className="w-2 h-2 rounded-full bg-emerald-400" data-testid="own-dot" aria-hidden />}</button>)}
        </div>
        <span className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent" aria-hidden />
      </div>
    </div>
  )
}

function OnboardingBanner({ onClose }: { onClose: () => void }) {
  return (
    <section className="rounded-2xl border border-sky-400/50 bg-sky-500/10 p-3 grid gap-2" data-testid="mdesk-onboarding">
      <div className="flex items-start gap-2"><Sparkles size={20} strokeWidth={1.75} className="text-sky-300 shrink-0 mt-0.5" aria-hidden /><div className="min-w-0"><b className="block text-sm">ברוך הבא ללשכה</b><p className="text-xs text-tx2 leading-snug">הפעל מהלך חודשי בתקציב המשרד; פרויקטים ארוכים רצים בצנרת ומשפיעים רק כשהם מסתיימים.</p></div></div>
      <button type="button" className="min-h-[44px] rounded-xl bg-sky-400 text-slate-950 font-extrabold text-sm" data-testid="onboarding-ok" onClick={onClose}>הבנתי</button>
    </section>
  )
}

function KpiTile({ v }: { v: ReturnType<typeof kpiViews>[number] }) {
  const edge = v.critical ? (v.severe ? 'border-red-500/50 bg-red-500/5' : 'border-amber-500/50 bg-amber-500/5') : ''
  return (
    <div className={`card p-2.5 grid gap-1.5 min-w-0 ${edge}`} data-testid="kpi-tile" data-critical={v.critical}>
      <span className="flex items-center gap-1.5 text-[11px] text-tx2 min-w-0"><Ic n={v.kpi.icon} size={14} className="shrink-0 text-sky-300" /><span className="truncate">{v.kpi.label}</span></span>
      <span className="flex items-baseline gap-1.5 flex-wrap">
        <b className={`num text-2xl font-black leading-none whitespace-nowrap ${TXT[v.tone]}`} dir="ltr">{v.text}</b>
        {v.delta !== null && <Ltr className={`text-[11px] font-bold ${v.delta * v.kpi.good > 0 ? 'text-emerald-300' : 'text-red-300'}`}>{v.deltaText}</Ltr>}
      </span>
      <span className="h-1.5 rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className={`block h-full ${BAR[v.tone]}`} style={{ width: `${Math.max(4, v.pct)}%` }} /></span>
      <span className="flex gap-1 flex-wrap">
        {v.critical && <span className={`self-start text-[10px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap ${v.severe ? CHIP.bad : CHIP.risk}`} data-testid="kpi-critical">דורש טיפול</span>}
        {v.pend !== 0 && <span data-testid="kpi-pipe" className={`self-start text-[10px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap ${v.pendGood ? CHIP.ok : CHIP.risk}`}>{v.pend > 0 ? '▲' : '▼'} בצנרת</span>}
      </span>
    </div>
  )
}

function PipelineProjectCard({ u, p }: { u: DeskUnit; p: ReturnType<typeof pipelineOf>[number] }) {
  const imp = impactsOf(u, p)
  return (
    <div className="card p-3 grid gap-2" data-testid="pipe-item">
      <div className="flex items-center justify-between gap-2"><b className="text-sm leading-snug min-w-0">{p.label}</b><span className="num text-[11px] text-tx2 whitespace-nowrap shrink-0 inline-flex items-center gap-1"><Clock size={12} strokeWidth={1.75} aria-hidden />עוד {p.left} חודשים</span></div>
      <span className="h-1.5 rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className="block h-full bg-sky-400" style={{ width: `${Math.round(((p.total - p.left) / Math.max(1, p.total)) * 100)}%` }} /></span>
      {imp.length > 0 && <span className="flex flex-wrap gap-1.5" data-testid="pipe-impacts">{imp.map(i => <span key={i.label} className={`inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-full border text-[11px] ${i.good ? CHIP.ok : CHIP.bad}`}>{i.label} <Ltr>{i.text}</Ltr></span>)}</span>}
    </div>
  )
}

function MinistryLeverCard({ l, onPull, disabled }: { l: ReturnType<typeof leverViews>[number]; onPull: () => void; disabled: boolean }) {
  const locked = !l.afford; const dis = locked || l.used || disabled
  const hint = l.wait === null ? 'מעל תקרת התקציב של המשרד' : `חסרים ${l.missing} ${NQ} · זמין ${l.wait === 1 ? 'בעוד חודש' : `בעוד ${l.wait} חודשים`}`
  return (
    <button type="button" disabled={dis} data-testid={locked ? 'lever-locked' : 'lever-card'} data-used={l.used} onClick={onPull} className={`card p-3 grid gap-2 text-start min-h-[44px] ${locked ? 'opacity-70 border-dashed' : ''} ${l.used ? 'opacity-[.65]' : ''} disabled:cursor-not-allowed`}>
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 min-w-0"><Ic n={l.lever.icon} size={18} className={locked ? 'text-tx2' : 'text-sky-300'} /><b className={`text-sm leading-snug ${locked ? 'text-tx2' : ''}`}>{l.lever.label}</b>{locked && <Lock size={14} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden />}</span>
        <Pill cls={locked ? CHIP.bad : 'border-sky-500/40 bg-sky-500/10 text-sky-300'}><span className="num">{l.lever.cost}</span> {NQ}</Pill>
      </span>
      {l.used ? <span><Pill cls={CHIP.ok}><Check size={12} strokeWidth={2} aria-hidden />בוצע החודש</Pill></span> : <>
        {l.effects.length > 0 && <span className="flex flex-wrap gap-1.5" data-testid="lever-effects">{l.effects.map((c, i) => <span key={i} className={`px-2 py-0.5 rounded-full border text-[11px] whitespace-nowrap ${CHIP[c.tone]}`}>{c.text}</span>)}</span>}
        <span className="flex flex-wrap gap-1.5" data-testid="lever-timing">{l.timing.map((c, i) => <span key={i} className={`px-2 py-0.5 rounded-full border text-[11px] inline-flex items-center gap-1 whitespace-nowrap ${CHIP[c.tone]}`}>{c.tone === 'time' && <Clock size={11} strokeWidth={1.75} aria-hidden />}{c.text}</span>)}</span>
        {locked && <span className="text-[11px] text-red-300 leading-snug" data-testid="lever-hint">{hint}</span>}</>}
    </button>
  )
}

/** "השולחן שלך": a ministry's Blueprint desk. The PM (or anyone with several portfolios) can switch ministries. */
export function MinistryDesk({ onBack, dilemmas }: { onBack: () => void; dilemmas?: (u: DeskUnit) => ReactNode }) {
  const { game: g, apply } = useGame(); const units = useMemo(() => deskUnits(g), [g])
  const [sel, setSel] = useState(''); const pm = isPM(g)
  const [onb, setOnb] = useState(() => { try { return localStorage.getItem(ONB) !== '1' } catch { return false } })
  useEffect(() => { if (units.length && !units.some(u => u.key === sel)) setSel(units[0].key) }, [units, sel])
  const u = units.find(x => x.key === sel) ?? units[0]
  if (!u) return null
  const k = g.career61; const left = k?.actionsLeft ?? 0
  const kv = kpiViews(g, u); const pipe = pipelineOf(g, u); const lv = leverViews(g, u); const bud = budgetOf(g, u)
  const score = u.domain ? scoreOf(g, u.domain.id) : Math.round(g.indicators.governmentPerformance)
  const sTone: Tone = score >= 65 ? 'emerald' : score >= 40 ? 'amber' : 'red'
  const closeOnb = () => { try { localStorage.setItem(ONB, '1') } catch { /* private mode */ } setOnb(false) }
  return (
    <div className="grid gap-3 pb-28" data-testid="mdesk">
      <SubHead icon={FolderOpen} title="השולחן שלך" onBack={onBack} />
      <BudgetCard />
      {(pm || units.length > 1) && <MinistrySwitcherBar units={units} sel={u.key} onSel={setSel} own={x => isOwnUnit(g, x)} />}
      {onb && <OnboardingBanner onClose={closeOnb} />}
      <section className="card p-3 grid gap-2" data-testid="mdesk-hero"><div className="flex items-center gap-2">
        <span className="w-10 h-10 rounded-xl border border-sky-400/40 bg-sky-500/10 grid place-items-center shrink-0 text-sky-300"><Ic n={u.cfg.icon} size={22} /></span>
        <span className="min-w-0 flex-1"><b className="block text-base font-extrabold leading-tight truncate">{u.name}</b><span className="block text-[11px] text-tx2 truncate">{u.cfg.sub}</span></span></div>
        <span className="flex gap-1.5 flex-wrap">
          <Pill testid="mdesk-budget" cls="border-sky-500/40 bg-sky-500/10 text-sky-300"><Coins size={13} strokeWidth={1.75} aria-hidden />תקציב: <span className="num">{bud}</span> {NQ}</Pill>
          <Pill testid="mdesk-score" cls={`border-line ${TXT[sTone]}`}>ציון: <span className="num">{score}</span></Pill>
        </span>
      </section>
      <div className="grid grid-cols-2 gap-2.5" data-testid="kpi-grid" data-count={kv.length}>{kv.map(v => <KpiTile key={v.kpi.id} v={v} />)}</div>
      {pipe.length > 0 && (
        <section className="grid gap-2" data-testid="mdesk-pipeline" aria-label="פרויקטים בצנרת">
          <h3 className="text-sm font-extrabold flex items-center gap-2"><Hammer size={15} strokeWidth={1.75} className="text-tx2" aria-hidden />פרויקטים בצנרת</h3>
          {pipe.map(p => <PipelineProjectCard key={p.id} u={u} p={p} />)}
        </section>
      )}
      <section className="grid gap-2" aria-label="המהלך של החודש">
        <h3 className="text-sm font-extrabold flex items-center gap-2"><Target size={15} strokeWidth={1.75} className="text-tx2" aria-hidden />המהלך של החודש (פעולה)<span className="num text-[11px] text-tx2 font-normal">· {left} פעולות</span></h3>
        {lv.map(l => <MinistryLeverCard key={l.idx} l={l} disabled={left <= 0} onPull={() => apply({ type: 'MDESK_LEVER', unit: u.key, lever: l.idx }, u.name)} />)}
      </section>
      {dilemmas?.(u)}
    </div>
  )
}

/** MK without a portfolio: how to get one, with two direct routes. */
export function LockedMkDesk({ onBack }: { onBack: () => void }) {
  const g = useGame(s => s.game); const power = Math.round(g.career61?.camp?.power ?? P67.camp.start); const need = P67.camp.ministerPower; const pct = Math.min(100, Math.round((power / need) * 100))
  const steps: [LucideIcon, string][] = [[Users, 'חיזוק מעמד במפלגה'], [Handshake, 'משא ומתן קואליציוני'], [Briefcase, 'קבלת תיק וניהול לשכה']]
  return (
    <div className="grid gap-3 pb-28">
      <SubHead icon={FolderOpen} title="השולחן שלך" onBack={onBack} />
      <div className="card p-4 grid gap-3" data-testid="mk-locked"><span data-testid="locked-card" className="contents" />
        <span className="mx-auto w-14 h-14 rounded-full grid place-items-center border-2 border-amber-400/60 text-amber-300 bg-amber-500/10" aria-hidden><Lock size={26} strokeWidth={1.75} /></span>
        <h2 className="text-lg font-black text-center">עדיין אין לך תיק בממשלה</h2>
        <ol className="grid gap-2" data-testid="portfolio-path">{steps.map(([I, t], i) => <li key={t} className="flex items-center gap-2.5 min-h-[44px]"><span className="w-8 h-8 rounded-full border border-sky-400/50 text-sky-300 flex items-center justify-center text-sm font-bold shrink-0"><span className="num leading-none">{i + 1}</span></span><I size={16} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden /><span className="text-sm font-bold">{t}</span></li>)}</ol>
        <div className="rounded-xl border border-line bg-black/20 p-3 grid gap-1.5">
          <div className="text-sm font-bold">כוח מחנה פנימי: <span className="num" data-testid="camp-power">{power} מתוך {need}</span></div>
          <div className="h-2.5 rounded-full bg-white/10 overflow-hidden" dir="ltr" role="progressbar" aria-valuenow={power} aria-valuemin={0} aria-valuemax={need} aria-label="כוח מחנה פנימי"><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>
        </div>
        <button type="button" className="w-full min-h-[48px] rounded-xl bg-sky-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2" data-testid="to-coalition" onClick={() => go('negotiation')}><Handshake size={16} strokeWidth={1.75} aria-hidden />למשא ומתן קואליציוני</button>
        <button type="button" className="w-full min-h-[48px] rounded-xl border border-sky-400/50 text-sky-300 font-extrabold text-sm flex items-center justify-center gap-2" data-testid="to-camp" onClick={() => { partyPick.tab = 'camp'; go('m-party') }}><Users size={16} strokeWidth={1.75} aria-hidden />למעמד שלי במפלגה</button>
      </div>
    </div>
  )
}
