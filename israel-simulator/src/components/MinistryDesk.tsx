import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, Award, BookOpen, Briefcase, Building2, Bus, Car, Clock, Coins, Cpu, Droplets, Dumbbell, Factory, FileCheck, FileSignature, FileText, Flag, Flame, FolderOpen, Gauge, Gavel, Globe2, GraduationCap, Hammer, Handshake, Heart, HeartPulse, Home, Hotel, Landmark, Leaf, Lock, Map as MapIcon, MapPin, Megaphone, Microscope, Music, Palette, Percent, Plane, Radio, Recycle, Rocket, Route, Scale, Scissors, Shield, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Store, Sun, Target, Timer, Train, Trophy, TrendingUp, Truck, Tv, UserPlus, Users, Wallet, Waves, Wheat, Wifi, Wind, Zap, ThumbsUp, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { SubHead } from './GovParts'
import { isPM, scoreOf } from '../engine/cabinet24'
import { budgetOf, deskUnits, isOwnUnit, kpiViews, leverViews, pipelineOf, type DeskUnit, type Tone } from '../engine/ministryDesk'

const ICONS: Record<string, LucideIcon> = { AlertTriangle, Award, BookOpen, Briefcase, Building2, Bus, Car, Coins, Cpu, Droplets, Dumbbell, Factory, FileCheck, FileSignature, FileText, Flag, Flame, Gauge, Gavel, Globe2, GraduationCap, Hammer, Handshake, Heart, HeartPulse, Home, Hotel, Landmark, Leaf, Map: MapIcon, MapPin, Megaphone, Microscope, Music, Palette, Percent, Plane, Radio, Recycle, Rocket, Route, Scale, Scissors, Shield, ShieldAlert, ShieldCheck, Smartphone, Sparkles, Store, Sun, Target, Timer, Train, Trophy, TrendingUp, Truck, Tv, UserPlus, Users, Wallet, Waves, Wheat, Wifi, Wind, Zap, ThumbsUp, Hospital: HeartPulse, Church: Landmark, HandCoins: Coins, HeartHandshake: Handshake }
const Ic = ({ n, size = 16, className = '' }: { n: string; size?: number; className?: string }) => { const I = ICONS[n] ?? Building2; return <I size={size} strokeWidth={1.75} className={className} aria-hidden /> }
const BAR: Record<Tone, string> = { emerald: 'bg-emerald-400', amber: 'bg-amber-400', red: 'bg-red-500' }
const TXT: Record<Tone, string> = { emerald: 'text-emerald-300', amber: 'text-amber-300', red: 'text-red-300' }
const CHIP = { ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', bad: 'border-red-500/40 bg-red-500/10 text-red-300', risk: 'border-amber-500/40 bg-amber-500/10 text-amber-300', time: 'border-slate-500/40 bg-slate-500/10 text-slate-300' }

/** "השולחן שלך": a ministry's Blueprint desk — hero, KPI grid, pipeline, monthly levers. The PM can switch ministries. */
export function MinistryDesk({ onBack, dilemmas }: { onBack: () => void; dilemmas?: (u: DeskUnit) => ReactNode }) {
  const { game: g, apply } = useGame(); const units = useMemo(() => deskUnits(g), [g])
  const [sel, setSel] = useState(''); const pm = isPM(g)
  useEffect(() => { if (units.length && !units.some(u => u.key === sel)) setSel(units[0].key) }, [units, sel])
  const u = units.find(x => x.key === sel) ?? units[0]
  if (!u) return null
  const k = g.career61; const left = k?.actionsLeft ?? 0
  const kv = kpiViews(g, u); const pipe = pipelineOf(g, u); const lv = leverViews(g, u); const bud = budgetOf(g, u)
  const score = u.domain ? scoreOf(g, u.domain.id) : Math.round(g.indicators.governmentPerformance)
  const sTone: Tone = score >= 65 ? 'emerald' : score >= 40 ? 'amber' : 'red'
  return (
    <div className="grid gap-3" data-testid="mdesk">
      <SubHead icon={FolderOpen} title="השולחן שלך" onBack={onBack} />
      {pm && units.length > 1 && (
        <div className="relative" data-testid="mdesk-switch">
          <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="מעבר בין משרדים">
            {units.map(x => <button key={x.key} type="button" role="tab" aria-selected={x.key === u.key} data-testid="mdesk-pill" onClick={() => setSel(x.key)} className={`shrink-0 min-h-[44px] px-3 rounded-full border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${x.key === u.key ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-line text-tx2'}`}><Ic n={x.cfg.icon} size={14} />{x.name.replace(/^המשרד /, '').replace(/^משרד /, '')}{isOwnUnit(g, x) && <i className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden />}</button>)}
          </div>
          <span className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent" aria-hidden />
        </div>
      )}
      <section className="card p-3 flex items-center gap-2 flex-wrap" data-testid="mdesk-hero">
        <span className="w-10 h-10 rounded-xl border border-sky-400/40 bg-sky-500/10 grid place-items-center shrink-0 text-sky-300"><Ic n={u.cfg.icon} size={22} /></span>
        <span className="min-w-[8rem] flex-1"><b className="block text-base font-extrabold leading-tight truncate">{u.name}</b><span className="block text-[11px] text-tx2 truncate">{u.cfg.sub}</span></span>
        <span className="flex gap-1.5 shrink-0">
          <span className="num px-2.5 py-1 rounded-full border border-sky-500/40 bg-sky-500/10 text-sky-300 text-xs font-bold flex items-center gap-1 whitespace-nowrap" data-testid="mdesk-budget"><Coins size={13} strokeWidth={1.75} aria-hidden />תקציב: {bud} נק'</span>
          <span className={`num px-2.5 py-1 rounded-full border border-line text-xs font-bold whitespace-nowrap ${TXT[sTone]}`} data-testid="mdesk-score">ציון: {score}</span>
        </span>
      </section>
      <div className="grid grid-cols-2 gap-2.5" data-testid="kpi-grid" data-count={kv.length}>
        {kv.map(v => (
          <div key={v.kpi.id} className="card p-2.5 grid gap-1.5 min-w-0" data-testid="kpi-tile">
            <span className="flex items-center gap-1.5 text-[11px] text-tx2 min-w-0"><Ic n={v.kpi.icon} size={14} className="shrink-0 text-sky-300" /><span className="truncate">{v.kpi.label}</span></span>
            <b className={`num text-2xl font-black leading-none ${TXT[v.tone]}`} dir="ltr" style={{ textAlign: 'start' }}>{v.text}</b>
            <span className="h-1.5 rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className={`block h-full ${BAR[v.tone]}`} style={{ width: `${Math.max(4, v.pct)}%` }} /></span>
            {v.pend !== 0 && <span data-testid="kpi-pipe" className={`self-start text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${v.pendGood ? CHIP.ok : CHIP.risk}`}>{v.pend > 0 ? '▲' : '▼'} בצנרת</span>}
          </div>
        ))}
      </div>
      {pipe.length > 0 && (
        <section className="grid gap-2" data-testid="mdesk-pipeline" aria-label="פרויקטים בצנרת">
          <h3 className="text-sm font-extrabold flex items-center gap-2"><Hammer size={15} strokeWidth={1.75} className="text-tx2" aria-hidden />פרויקטים בצנרת</h3>
          {pipe.map(p => (
            <div key={p.id} className="card p-3 grid gap-2" data-testid="pipe-item">
              <div className="flex items-center justify-between gap-2"><b className="text-sm leading-snug min-w-0">{p.label}</b><span className="num text-[11px] text-tx2 whitespace-nowrap flex items-center gap-1"><Clock size={12} strokeWidth={1.75} aria-hidden />עוד {p.left} חודשים</span></div>
              <span className="h-1.5 rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className="block h-full bg-sky-400" style={{ width: `${Math.round(((p.total - p.left) / Math.max(1, p.total)) * 100)}%` }} /></span>
            </div>
          ))}
        </section>
      )}
      <section className="grid gap-2" aria-label="המהלך של החודש">
        <h3 className="text-sm font-extrabold flex items-center gap-2"><Target size={15} strokeWidth={1.75} className="text-tx2" aria-hidden />המהלך של החודש (פעולה)<span className="num text-[11px] text-tx2 font-normal">· {left} פעולות</span></h3>
        {lv.map(l => {
          const locked = !l.afford; const dis = locked || l.used || left <= 0
          return (
            <button key={l.idx} type="button" disabled={dis} data-testid={locked ? 'lever-locked' : 'lever-card'} data-used={l.used} onClick={() => apply({ type: 'MDESK_LEVER', unit: u.key, lever: l.idx }, u.name)} className={`card p-3 grid gap-2 text-start min-h-[44px] ${locked ? 'opacity-60 border-dashed' : ''} ${l.used ? 'opacity-50' : ''} disabled:cursor-not-allowed`}>
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0"><Ic n={l.lever.icon} size={18} className={locked ? 'text-tx2' : 'text-sky-300'} /><b className={`text-sm leading-snug ${locked ? 'text-tx2' : ''}`}>{l.lever.label}</b>{locked && <Lock size={14} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden />}</span>
                <span className={`num shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full border text-[11px] font-bold ${locked ? CHIP.bad : 'border-sky-500/40 bg-sky-500/10 text-sky-300'}`}>{l.lever.cost} נק'{locked ? ' · אין מספיק תקציב' : ''}</span>
              </span>
              <span className="flex flex-wrap gap-1.5">{l.used ? <span className={`px-2 py-0.5 rounded-full border text-[11px] ${CHIP.time}`}>בוצע החודש</span> : l.chips.map((c, i) => <span key={i} className={`px-2 py-0.5 rounded-full border text-[11px] inline-flex items-center gap-1 ${CHIP[c.tone]}`}>{c.tone === 'time' && <Clock size={11} strokeWidth={1.75} aria-hidden />}{c.text}</span>)}</span>
            </button>
          )
        })}
      </section>
      {dilemmas?.(u)}
    </div>
  )
}
