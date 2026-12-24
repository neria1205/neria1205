import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronRight, Landmark } from 'lucide-react'
import { go } from '../utils/useRoute'
import { useGame } from '../store/gameStore'
import { isSittingMk } from '../engine/knesset61'

/** Career-mode Knesset area: ONE header row + a compact tab strip shared by every Knesset screen.
 *  Sitting MKs: מליאה · חוקים · ועדות · סיעות · מאזן כוחות (coalition + opposition share one tab with a segmented toggle).
 *  Citizens (outside the Knesset): no coalition/opposition. Old routes keep working through KN_ROUTE_TAB; lobbies live under סיעות. */
export type KnTab = 'plenum' | 'list' | 'coalition' | 'opposition' | 'bills' | 'committees' | 'lobby'
export const KN_TABS: { id: KnTab; label: string; route: string }[] = [
  { id: 'plenum', label: 'מליאה', route: 'm-knesset' }, { id: 'list', label: 'רשימה', route: 'knesset' }, { id: 'coalition', label: 'קואליציה', route: 'coalition' },
  { id: 'opposition', label: 'אופוזיציה', route: 'opposition' }, { id: 'bills', label: 'חוקים', route: 'm-bills' }, { id: 'committees', label: 'ועדות', route: 'm-committees' }, { id: 'lobby', label: 'שדולות', route: 'm-lobby' },
]
export const KN_ROUTE_TAB: Record<string, KnTab> = Object.fromEntries(KN_TABS.map(t => [t.route, t.id]))
const ACTIVE_OF: Record<KnTab, KnTab> = { plenum: 'plenum', bills: 'bills', committees: 'committees', list: 'list', lobby: 'list', coalition: 'coalition', opposition: 'coalition' }
export const visibleTabs = (sitting: boolean) => (sitting
  ? [['plenum', 'מליאה'], ['bills', 'חוקים'], ['committees', 'ועדות'], ['list', 'סיעות'], ['coalition', 'מאזן כוחות']]
  : [['plenum', 'מול הכנסת'], ['bills', 'חוקים'], ['committees', 'ועדות'], ['list', 'רשימה']]) as [KnTab, string][]

export function KnessetShell({ tab, children, pill }: { tab: KnTab; children: ReactNode; pill?: ReactNode }) {
  const cur = useRef<HTMLButtonElement>(null); const { game: g } = useGame(); const sitting = isSittingMk(g); const active = ACTIVE_OF[tab]
  useEffect(() => { cur.current?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [active])
  return (<div className="grid gap-3 pb-36" data-testid="knesset-area">
    <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="kn-head">
      <h1 className="flex items-center gap-2 text-xl font-black min-w-0"><Landmark size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="truncate">בכנסת</span></h1>
      <div className="flex items-center gap-1.5 shrink-0">{pill}
        <button type="button" className="min-h-[44px] px-3 rounded-xl border border-line bg-white/[.04] text-xs font-bold flex items-center gap-1" onClick={() => go('month')} data-testid="back-month"><ChevronRight size={14} strokeWidth={1.75} aria-hidden />החודש שלי</button></div></div>
    <div className="relative" data-testid="kn-tabs-wrap">
      <div role="tablist" aria-label="תחומי הכנסת" className="flex gap-1 overflow-x-auto border-b border-line pb-0 [scrollbar-width:none]" data-testid="kn-tabs">
        {visibleTabs(sitting).map(([id, label]) => <button key={id} ref={id === active ? cur : undefined} type="button" role="tab" aria-selected={id === active} data-testid={`kn-tab-${id}`} onClick={() => go(KN_TABS.find(x => x.id === id)!.route)}
          className={`flex-1 min-h-[44px] px-2 text-[13px] font-bold whitespace-nowrap border-b-2 -mb-px ${id === active ? 'border-accent text-accent' : 'border-transparent text-tx2'}`}>{label}</button>)}</div>
      <span className="pointer-events-none absolute left-0 inset-y-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent" aria-hidden /></div>
    {children}
  </div>)
}
