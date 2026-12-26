import { lazy, Suspense, type ComponentType } from 'react'
import { Loader2 } from 'lucide-react'
import { Tabs } from '../components/ui'
import { useGame } from '../store/gameStore'
import { useRoute } from '../utils/useRoute'

/** Navigation consolidation: related sections share one menu entry and show as tabs. Old routes stay valid (deep links, go()). */
const L = (f: () => Promise<{ default: ComponentType }>) => lazy(f)
const PAGES: Record<string, React.LazyExoticComponent<ComponentType>> = {
  knesset: L(() => import('./Knesset')), coalition: L(() => import('./Coalition')), opposition: L(() => import('./Opposition')),
  nation: L(() => import('./Nation')), economy: L(() => import('./Economy')), security: L(() => import('./Security')),
  architect: L(() => import('./Architect')), commands: L(() => import('./Commands')),
  politics: L(() => import('./Politics')), storylines: L(() => import('./Storylines')),
}
export const HUBS: Record<string, { label: string; tabs: { id: string; label: string }[] }> = {
  knesset: { label: 'כנסת', tabs: [{ id: 'knesset', label: 'כנסת' }, { id: 'coalition', label: 'קואליציה' }, { id: 'opposition', label: 'אופוזיציה' }] },
  nation: { label: 'מערכות לאומיות', tabs: [{ id: 'nation', label: 'מערכות' }, { id: 'economy', label: 'כלכלה' }, { id: 'security', label: 'מצב ביטחוני' }] },
  architect: { label: 'כלי במאי', tabs: [{ id: 'architect', label: 'ארכיטקט' }, { id: 'commands', label: 'פקודות במאי' }] },
  politics: { label: 'פוליטיקה ועלילות', tabs: [{ id: 'politics', label: 'פוליטיקה' }, { id: 'storylines', label: 'עלילות' }] },
}
/** route id → hub id */
export const HUB_OF: Record<string, string> = Object.fromEntries(Object.entries(HUBS).flatMap(([h, d]) => d.tabs.map(t => [t.id, h])))

export function Hub({ hub }: { hub: string }) {
  const [route, nav] = useRoute(); const { game } = useGame()
  const careerOnly = !!game.career && !game.architect?.active
  const tabs = HUBS[hub].tabs.filter(t => !(careerOnly && t.id === 'commands')) // Command Center stays hidden during a career (D7)
  const cur = tabs.some(t => t.id === route) ? route : tabs[0].id
  const Page = PAGES[cur]
  return (
    <div className="grid gap-3">
      {tabs.length > 1 && !game.architect?.active && <Tabs tabs={tabs} value={cur} onChange={nav} />}
      <Suspense fallback={<div className="py-16 grid place-items-center text-tx2"><Loader2 className="animate-spin" /></div>}><Page /></Suspense>
    </div>
  )
}
