import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronRight, Landmark } from 'lucide-react'
import { go } from '../utils/useRoute'

/** Career-mode Knesset area: ONE header row + a 7-tab strip shared by every Knesset screen. */
export type KnTab = 'plenum' | 'list' | 'coalition' | 'opposition' | 'bills' | 'committees' | 'lobby'
export const KN_TABS: { id: KnTab; label: string; route: string }[] = [
  { id: 'plenum', label: 'מליאה', route: 'm-knesset' }, { id: 'list', label: 'רשימה', route: 'knesset' }, { id: 'coalition', label: 'קואליציה', route: 'coalition' },
  { id: 'opposition', label: 'אופוזיציה', route: 'opposition' }, { id: 'bills', label: 'חוקים', route: 'm-bills' }, { id: 'committees', label: 'ועדות', route: 'm-committees' }, { id: 'lobby', label: 'שדולות', route: 'm-lobby' },
]
export const KN_ROUTE_TAB: Record<string, KnTab> = Object.fromEntries(KN_TABS.map(t => [t.route, t.id]))

export function KnessetShell({ tab, children, pill }: { tab: KnTab; children: ReactNode; pill?: ReactNode }) {
  const cur = useRef<HTMLButtonElement>(null)
  useEffect(() => { cur.current?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [tab])
  return (<div className="grid gap-3 pb-24" data-testid="knesset-area">
    <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="kn-head">
      <h1 className="flex items-center gap-2 text-xl font-black min-w-0"><Landmark size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="truncate">בכנסת</span></h1>
      <div className="flex items-center gap-1.5 shrink-0">{pill}
        <button type="button" className="min-h-[44px] px-3 rounded-xl border border-line bg-white/[.04] text-xs font-bold flex items-center gap-1" onClick={() => go('month')} data-testid="back-month"><ChevronRight size={14} strokeWidth={1.75} aria-hidden />החודש שלי</button></div></div>
    <div className="relative" data-testid="kn-tabs-wrap">
      <div role="tablist" aria-label="תחומי הכנסת" className="flex gap-1 overflow-x-auto border-b border-line pb-0 [scrollbar-width:none]" data-testid="kn-tabs">
        {KN_TABS.map(t => <button key={t.id} ref={t.id === tab ? cur : undefined} type="button" role="tab" aria-selected={t.id === tab} data-testid={`kn-tab-${t.id}`} onClick={() => go(t.route)}
          className={`shrink-0 min-h-[44px] px-3.5 text-sm font-bold whitespace-nowrap border-b-2 -mb-px ${t.id === tab ? 'border-accent text-accent' : 'border-transparent text-tx2'}`}>{t.label}</button>)}</div>
      <span className="pointer-events-none absolute left-0 inset-y-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent" aria-hidden /></div>
    {children}
  </div>)
}
