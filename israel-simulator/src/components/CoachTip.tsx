import { useState } from 'react'
import { Lightbulb, X } from 'lucide-react'

/** One-time contextual coaching tip: shown the first time a system is met, dismissed for good (per device). */
const key = (id: string) => `israel-tip-${id}`
const seen = (id: string) => { try { return localStorage.getItem(key(id)) === '1' } catch { return false } }
export function CoachTip({ id, title, children }: { id: string; title: string; children: string }) {
  const [open, setOpen] = useState(() => !seen(id) && !(typeof window !== 'undefined' && (window as unknown as { __IS_TEST__?: boolean }).__IS_TEST__ && !(window as unknown as { __TIPS__?: boolean }).__TIPS__))
  if (!open) return null
  const close = () => { try { localStorage.setItem(key(id), '1') } catch { /* private mode */ } setOpen(false) }
  return (<div className="w-full rounded-xl border border-accent/40 bg-accent/10 p-3 flex items-start gap-2.5" role="note" data-testid={`tip-${id}`}>
    <Lightbulb size={18} strokeWidth={1.75} className="text-accent shrink-0 mt-0.5" aria-hidden />
    <div className="min-w-0 flex-1 grid gap-0.5"><b className="text-sm">{title}</b><p className="text-xs text-tx2 leading-snug">{children}</p></div>
    <button type="button" className="shrink-0 w-11 h-11 -m-2 grid place-items-center rounded-lg" aria-label="הבנתי, סגירה" onClick={close} data-testid={`tip-close-${id}`}><X size={16} strokeWidth={1.75} aria-hidden /></button></div>)
}
