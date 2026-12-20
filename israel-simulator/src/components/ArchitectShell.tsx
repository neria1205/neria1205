import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, ListChecks, Minus, Plus, Redo2, Undo2, Wrench, X } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { go } from '../utils/useRoute'

/** Architect-mode shell: ONE compact amber bar, a one-tap module strip, a floating pending-changes bar and a reusable bottom sheet. */
export const ARCH_TABS: { id: string; label: string; routes: string[] }[] = [
  { id: 'architect', label: 'מרכז', routes: ['architect'] }, { id: 'economy', label: 'כלכלה', routes: ['economy', 'nation'] }, { id: 'security', label: 'ביטחון', routes: ['security'] },
  { id: 'politicians', label: 'פוליטיקאים', routes: ['politicians'] }, { id: 'politics', label: 'פוליטיקה', routes: ['politics', 'storylines'] }, { id: 'legislation', label: 'חקיקה', routes: ['legislation'] },
  { id: 'parties', label: 'מפלגות', routes: ['parties'] }, { id: 'government', label: 'ממשלה', routes: ['government'] }, { id: 'elections', label: 'בחירות', routes: ['elections'] },
  { id: 'knesset', label: 'כנסת', routes: ['knesset', 'coalition', 'opposition'] }, { id: 'commands', label: 'פקודות', routes: ['commands'] },
]

export function ArchitectTopBar({ onReturn }: { onReturn: () => void }) {
  const { architect, undo, redo } = useGame()
  const ib = 'min-h-[44px] min-w-[44px] rounded-xl border border-amber-500/40 bg-black/20 grid place-items-center text-amber-200 disabled:opacity-35'
  return (<div className="flex items-center justify-between gap-2 min-h-[48px] px-3 py-1 border-y border-amber-500/50 bg-amber-500/10" role="status" data-testid="arch-topbar">
    <span className="flex items-center gap-2 min-w-0"><Wrench size={18} strokeWidth={1.75} className="text-amber-400 shrink-0" aria-hidden /><b className="text-sm text-amber-300 whitespace-nowrap">מצב ארכיטקט</b>
      <span className="hidden min-[380px]:inline px-2 py-0.5 rounded-full bg-amber-500/15 text-[11px] text-amber-200/90 whitespace-nowrap">הקריירה מושהית</span></span>
    <span className="flex items-center gap-1.5 shrink-0">
      <button type="button" className={ib} aria-label="בטל" disabled={!architect.undo} onClick={undo} data-testid="arch-undo"><Undo2 size={18} strokeWidth={1.75} aria-hidden /></button>
      <button type="button" className={ib} aria-label="שחזר" disabled={!architect.redo} onClick={redo} data-testid="arch-redo"><Redo2 size={18} strokeWidth={1.75} aria-hidden /></button>
      <button type="button" className="min-h-[44px] px-3 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold whitespace-nowrap" onClick={onReturn} data-testid="return-player">חזרה לשחקן</button></span></div>)
}

export function ArchitectModuleTabs({ route }: { route: string }) {
  const cur = useRef<HTMLButtonElement>(null)
  const active = ARCH_TABS.find(t => t.routes.includes(route))?.id
  useEffect(() => { cur.current?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [active])
  return (<div className="relative" data-testid="arch-tabs-wrap"><div role="tablist" aria-label="מודולי ארכיטקט" className="flex gap-1 overflow-x-auto px-2 border-b border-line [scrollbar-width:none]" data-testid="arch-tabs">
    {ARCH_TABS.map(t => <button key={t.id} ref={t.id === active ? cur : undefined} type="button" role="tab" aria-selected={t.id === active} data-testid={`arch-tab-${t.id}`} onClick={() => go(t.id)}
      className={`shrink-0 min-h-[44px] px-3.5 text-sm font-bold whitespace-nowrap border-b-2 -mb-px ${t.id === active ? 'border-amber-400 text-amber-300' : 'border-transparent text-tx2'}`}>{t.label}</button>)}</div>
    <span className="pointer-events-none absolute left-0 inset-y-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent" aria-hidden /></div>)
}

export function ArchitectPendingBar() {
  const { architect, undo, redo } = useGame(); const [log, setLog] = useState(false)
  if (!architect.undo && !architect.redo) return null
  return (<>
    <div className="fixed inset-x-3 z-40 flex justify-center pointer-events-none" style={{ bottom: 'calc(4.6rem + env(safe-area-inset-bottom))' }}>
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-amber-500/60 bg-[#1a1608]/95 backdrop-blur px-1.5 text-xs font-bold text-amber-300 shadow-lg" data-testid="arch-pending">
        <button type="button" className="min-h-[44px] px-2.5 flex items-center gap-1.5" onClick={() => setLog(true)} aria-label="יומן שינויים"><AlertCircle size={15} strokeWidth={1.75} aria-hidden /><span className="num">{architect.undo}</span> שינויים ממתינים</button>
        <span className="text-amber-500/50" aria-hidden>·</span>
        <button type="button" className="min-h-[44px] px-2.5 disabled:opacity-40" disabled={!architect.undo} onClick={undo} data-testid="pending-undo">בטל</button>
        <span className="text-amber-500/50" aria-hidden>·</span>
        <button type="button" className="min-h-[44px] px-2.5 disabled:opacity-40" disabled={!architect.redo} onClick={redo} data-testid="pending-redo">שחזר</button></div></div>
    <ArchitectBottomSheet open={log} onClose={() => setLog(false)} title="יומן שינויים" icon={ListChecks}>
      {architect.points.length === 0 ? <p className="text-sm text-tx2">אין שינויים.</p> : <ol className="grid gap-1.5 text-sm" data-testid="change-log">{architect.points.slice().reverse().map((p, i) => <li key={i} className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5"><span className="truncate">{p.label || 'פעולה'}</span><span className="num text-[11px] text-tx2 shrink-0">{p.date}</span></li>)}</ol>}
    </ArchitectBottomSheet></>)
}

/** Reusable mobile bottom sheet for any architect edit (party, MK, ministry, bill...). */
export function ArchitectBottomSheet({ open, onClose, title, icon: I = Wrench, children, footer, tone = 'amber' }: { tone?: 'amber' | 'sky'; open: boolean; onClose: () => void; title: ReactNode; icon?: typeof Wrench; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [open, onClose])
  if (!open) return null
  return (<div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-modal="true" data-testid="arch-sheet">
    <button type="button" className="absolute inset-0 bg-black/60" aria-label="סגור" onClick={onClose} />
    <div className={`relative w-full max-h-[88vh] overflow-y-auto rounded-t-2xl border-t ${tone === 'sky' ? 'border-sky-400/60' : 'border-amber-500/50'} bg-[#0f1729] p-4 grid gap-3`} style={{ paddingBottom: footer ? 0 : 'calc(1rem + env(safe-area-inset-bottom))' }}>
      <span className="mx-auto h-1 w-10 rounded-full bg-white/20" aria-hidden />
      <div className="flex items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-extrabold text-base min-w-0"><I size={18} strokeWidth={1.75} className="text-amber-400 shrink-0" aria-hidden /><span className="truncate">{title}</span></h2>
        <button type="button" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-xl border border-line" onClick={onClose} aria-label="סגור"><X size={18} strokeWidth={1.75} aria-hidden /></button></div>
      {children}{footer && <div className="sticky bottom-0 -mx-4 px-4 pt-2 bg-[#0f1729] border-t border-line/50" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>{footer}</div>}</div></div>)
}

/** Editor card: tabular readout, delta badge, slider and - / + steppers. */
export function ArchitectEditCard({ label, value, base, min, max, step = 1, unit = '', onChange }: { label: string; value: number; base?: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  const d = base === undefined ? 0 : +(value - base).toFixed(2); const clamp = (v: number) => Math.min(max, Math.max(min, +v.toFixed(2)))
  const sb = 'min-h-[44px] min-w-[44px] rounded-xl border border-line grid place-items-center'
  return (<div className={`rounded-xl border p-3 grid gap-2 ${d ? 'border-amber-400 bg-amber-500/5' : 'border-line bg-[#131c31]'}`} data-testid="edit-card">
    <div className="flex items-center justify-between gap-2"><b className="text-sm">{label}</b><span className="flex items-center gap-2"><span className="num text-lg font-extrabold text-amber-300" dir="ltr">{value}{unit}</span>{d !== 0 && <span className={`num text-[11px] px-1.5 py-0.5 rounded-full ${d > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`} dir="ltr">{d > 0 ? '+' : ''}{d}{unit}</span>}</span></div>
    <div className="flex items-center gap-2" dir="ltr"><button type="button" className={sb} aria-label={`הפחת ${label}`} onClick={() => onChange(clamp(value - step))}><Minus size={16} aria-hidden /></button>
      <input type="range" className="flex-1" aria-label={label} min={min} max={max} step={step} value={value} onChange={e => onChange(clamp(+e.target.value))} />
      <button type="button" className={sb} aria-label={`הוסף ${label}`} onClick={() => onChange(clamp(value + step))}><Plus size={16} aria-hidden /></button></div></div>)
}

export interface MetricDef { op: 'setEconomy' | 'setIndicator'; key: string; label: string; min: number; max: number; step: number; unit?: string; value: number }
/** Draft sliders for national metrics: nothing is written until "החל" (one undo point per applied metric). Bound to existing state via the architect ops. */
export function ArchitectMetricEditor({ title, metrics }: { title: string; metrics: MetricDef[] }) {
  const { architectOp } = useGame(); const [draft, setDraft] = useState<Record<string, number>>({})
  const changed = metrics.filter(m => draft[m.key] !== undefined && draft[m.key] !== m.value)
  const apply = () => { for (const m of changed) architectOp({ op: m.op, key: m.key, value: draft[m.key] }, `${m.label}: ${draft[m.key]}${m.unit ?? ''}`); setDraft({}) }
  return (<section className="grid gap-2" data-testid="arch-metrics"><div className="flex items-center justify-between gap-2"><h2 className="text-sm font-extrabold flex items-center gap-2"><span className="w-1 h-5 rounded bg-amber-500" aria-hidden />{title}</h2>
    <button type="button" className="min-h-[44px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold disabled:opacity-40" disabled={!changed.length} onClick={apply} data-testid="metrics-apply">החל {changed.length ? <span className="num">({changed.length})</span> : null}</button></div>
    <div className="grid gap-2 md:grid-cols-2">{metrics.map(m => <ArchitectEditCard key={m.key} label={m.label} value={draft[m.key] ?? m.value} base={m.value} min={m.min} max={m.max} step={m.step} unit={m.unit} onChange={v => setDraft({ ...draft, [m.key]: v })} />)}</div></section>)
}
