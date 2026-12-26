import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Party, Severity } from '../types'
import { onColor } from '../utils/partyColors'
import { SEVERITY_LABEL } from '../engine/eventgen'
import { STATUS_LABEL } from '../engine/coalition'

export function Card({ title, actions, children, className = '', pad = true, id }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean; id?: string }) {
  return (
    <section id={id} className={`card min-w-0 ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-1">
          <h3 className="font-bold text-[15px] text-tx">{title}</h3>{actions}
        </header>
      )}
      <div className={pad ? 'p-4' : ''}>{children}</div>
    </section>
  )
}

export function Btn({ variant = 'default', size, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'primary' | 'danger' | 'ghost'; size?: 'sm' }) {
  return <button type="button" {...p} className={`btn ${variant === 'primary' ? 'btn-primary' : variant === 'danger' ? 'btn-danger' : variant === 'ghost' ? 'btn-ghost' : ''} ${size === 'sm' ? 'btn-sm' : ''} ${className}`} />
}

export function Badge({ children, tone = 'info', title }: { children: ReactNode; tone?: 'ok' | 'warn' | 'bad' | 'info' | 'mute'; title?: string }) {
  const c = { ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', warn: 'bg-orange-500/15 text-orange-300 border-orange-500/40', bad: 'bg-red-500/15 text-red-300 border-red-500/40', info: 'bg-blue-500/15 text-blue-300 border-blue-500/40', mute: 'bg-slate-500/15 text-slate-300 border-slate-500/40' }[tone]
  return <span title={title} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${c}`}>{children}</span>
}

export const sevTone = (s: Severity) => (s === 'critical' ? 'bad' : s === 'high' ? 'warn' : s === 'moderate' ? 'info' : 'mute') as 'bad' | 'warn' | 'info' | 'mute'
export const SevBadge = ({ s }: { s: Severity }) => <Badge tone={sevTone(s)}>חומרה: {SEVERITY_LABEL[s]}</Badge>
export const statusTone = (s: Party['status']) => (s === 'loyal' || s === 'supportive' ? 'ok' : s === 'dissatisfied' ? 'info' : s === 'demanding' ? 'warn' : 'bad') as 'ok' | 'info' | 'warn' | 'bad'
export const StatusBadge = ({ s }: { s: Party['status'] }) => <Badge tone={statusTone(s)}>{STATUS_LABEL[s]}</Badge>

/** Party identity chip: colour comes ONLY from the party object (central registry). */
export function PartyChip({ party, label, extra }: { party?: Party; label?: string; extra?: ReactNode }) {
  if (!party) return <span className="text-tx2">-</span>
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <span aria-hidden className="inline-block w-3 h-3 rounded-full shrink-0" style={{ background: party.color, outline: `1px solid ${onColor(party.color)}33` }} />
      <span className="truncate font-medium">{label ?? party.shortName}</span>{extra}
    </span>
  )
}

/** semantic colour: good / ok / bad (higher = better) or reversed for risk */
export const semanticColor = (v: number, risk = false) => { const x = risk ? 100 - v : v; return x >= 56 ? '#22c55e' : x >= 40 ? '#f59e0b' : '#ef4444' }
export function Bar({ value, color = '#38bdf8', max = 100, label, showNum = true, tone, semantic }: { value: number; color?: string; max?: number; label?: string; showNum?: boolean; tone?: 'good' | 'bad'; semantic?: boolean | 'risk' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const c = semantic ? semanticColor((value / max) * 100, semantic === 'risk') : tone === 'bad' ? '#ef4444' : tone === 'good' ? '#22c55e' : color
  return (
    <div className="w-full" role="meter" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: c }} /></div>
      {showNum && <div className="num text-[11px] text-tx2 mt-0.5">{Math.round(value * 10) / 10}</div>}
    </div>
  )
}

/** Animated counter (short count-up on change). */
export function AnimNum({ value, digits = 0, suffix = '' }: { value: number; digits?: number; suffix?: string }) {
  const [v, setV] = useState(value); const from = useRef(value)
  useEffect(() => {
    const start = from.current; const t0 = performance.now(); const d = 450; let raf = 0
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || start === value) { from.current = value; raf = requestAnimationFrame(() => setV(value)); return () => cancelAnimationFrame(raf) }
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / d); setV(start + (value - start) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(tick); else from.current = value }
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf)
  }, [value])
  return <span className="num">{v.toFixed(digits)}{suffix}</span>
}

export function Stat({ label, value, digits = 0, suffix = '', hint, tone, delta }: { label: string; value: number; digits?: number; suffix?: string; hint?: string; tone?: 'good' | 'bad' | 'warn'; delta?: number }) {
  const col = tone === 'good' ? 'text-emerald-300' : tone === 'bad' ? 'text-red-300' : tone === 'warn' ? 'text-orange-300' : 'text-tx'
  return (
    <div className="card p-3 min-w-0">
      <div className="text-[11px] text-tx2 truncate" title={hint ?? label}>{label}</div>
      <div className={`text-2xl font-extrabold ${col} flex items-baseline gap-1.5`}><AnimNum value={value} digits={digits} suffix={suffix} />
        {delta !== undefined && Math.abs(delta) >= 0.1 && <span className={`num text-[11px] font-semibold ${delta > 0 ? 'text-emerald-300' : 'text-red-300'}`}>{delta > 0 ? '▲' : '▼'}{Math.abs(Math.round(delta * 10) / 10)}</span>}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="block"><span className="label">{label}</span>{children}{hint && <span className="text-[11px] text-tx2 mt-1 block">{hint}</span>}</label>
}

export function Modal({ open, onClose, title, children, wide, full }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean; full?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  // keep the latest onClose without re-running the focus effect (an inline onClose would otherwise steal focus on every keystroke)
  const closeRef = useRef(onClose); closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', key); ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus()
    return () => { document.removeEventListener('keydown', key); prev?.focus() }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={`card slide-up w-full !bg-[#131c31] ${wide ? 'sm:max-w-4xl' : 'sm:max-w-xl'} ${full ? 'sheet-full' : 'max-h-[92vh] rounded-b-none sm:rounded-b-[14px]'} overflow-y-auto pb-safe`}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-line sticky top-0 bg-[#131c31] z-10"><h2 className="font-bold">{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="סגירה"><X size={16} /></button></div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  )
}

export function Confirm({ open, text, onYes, onNo, yes = 'אישור', danger }: { open: boolean; text: ReactNode; onYes: () => void; onNo: () => void; yes?: string; danger?: boolean }) {
  return <Modal open={open} onClose={onNo} title="אישור פעולה"><p className="mb-4 text-sm leading-relaxed">{text}</p><div className="flex gap-2 justify-end"><Btn onClick={onNo}>ביטול</Btn><Btn variant={danger ? 'danger' : 'primary'} onClick={onYes}>{yes}</Btn></div></Modal>
}

/** Accessible text-input dialog (replaces window.prompt). */
export function Prompt({ open, title, label, initial = '', yes = 'שמירה', onSubmit, onCancel }: { open: boolean; title: ReactNode; label: string; initial?: string; yes?: string; onSubmit: (v: string) => void; onCancel: () => void }) {
  const [v, setV] = useState(initial)
  useEffect(() => { if (open) setV(initial) }, [open, initial])
  const ok = v.trim().length > 0
  return <Modal open={open} onClose={onCancel} title={title}>
    <form onSubmit={e => { e.preventDefault(); if (ok) onSubmit(v.trim()) }}>
      <label className="block text-sm mb-1" htmlFor="prompt-input">{label}</label>
      <input id="prompt-input" className="input mb-4" value={v} onChange={e => setV(e.target.value)} autoFocus maxLength={80} data-testid="prompt-input" />
      <div className="flex gap-2 justify-end"><Btn type="button" onClick={onCancel}>ביטול</Btn><Btn type="submit" variant="primary" disabled={!ok} data-testid="prompt-yes">{yes}</Btn></div>
    </form></Modal>
}

export function Empty({ children }: { children: ReactNode }) { return <div className="text-sm text-tx2 py-6 text-center">{children}</div> }
export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-2 mb-4"><div><h1 className="text-2xl sm:text-3xl font-black tracking-tight">{title}</h1>{sub && <p className="text-sm text-tx2 mt-0.5">{sub}</p>}</div>{right}</div>
}
export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return <div role="tablist" className="seg">{tabs.map(t => <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>{t.label}</button>)}</div>
}
/** Horizontally scrollable strip: edge fades on whichever side still has content, and the selected tab glides to the centre. */
export function TabStrip({ children, label, className = '', testId, wrapTestId, role = 'tablist' }: { children: ReactNode; label?: string; className?: string; testId?: string; wrapTestId?: string; role?: string }) {
  const ref = useRef<HTMLDivElement>(null); const [edge, setEdge] = useState({ start: false, end: false })
  const measure = () => { const e = ref.current; if (!e) return; const max = e.scrollWidth - e.clientWidth; const x = Math.abs(e.scrollLeft); setEdge({ start: x > 4, end: max - x > 4 }) }
  useEffect(() => { measure(); const e = ref.current; if (!e) return; const sel = e.querySelector<HTMLElement>('[aria-selected="true"]'); if (sel && e.scrollWidth > e.clientWidth) sel.scrollIntoView({ inline: 'center', block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) })
  useEffect(() => { addEventListener('resize', measure); return () => removeEventListener('resize', measure) }, [])
  return (<div className="relative" data-testid={wrapTestId}>
    <div ref={ref} role={role} aria-label={label} onScroll={measure} className={`flex overflow-x-auto [scrollbar-width:none] ${className}`} data-testid={testId}>{children}</div>
    {edge.start && <span className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0b1120] to-transparent" data-testid="fade-start" aria-hidden />}
    {edge.end && <span className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent" data-testid="fade-end" aria-hidden />}</div>)
}
export function Scroll({ children }: { children: ReactNode }) { return <TabStrip role="group" className="-mx-1 px-1">{children}</TabStrip> }

/** Scrollable pill rail for 4+ tabs: snap scrolling, edge fade masks, the active tab is scrolled into view. */
export function PillTabs<T extends string>({ tabs, value, onChange, label, testPrefix }: { tabs: readonly { id: T; label: string }[]; value: T; onChange: (t: T) => void; label?: string; testPrefix?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { const el = ref.current?.querySelector<HTMLElement>('[aria-selected=true]'); el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [value])
  return <div ref={ref} role="tablist" aria-label={label} className="seg" data-testid={testPrefix ? `${testPrefix}-rail` : undefined}>{tabs.map(t => <button key={t.id} role="tab" aria-selected={value === t.id} data-testid={testPrefix ? `${testPrefix}-${t.id}` : undefined} onClick={() => onChange(t.id)}>{t.label}</button>)}</div>
}
