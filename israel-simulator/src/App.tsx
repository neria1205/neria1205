import { ResultsSheet } from './components/Phase1'
import { MeetingRoomHost } from './components/MeetingRoom'
import { ArchitectTopBar, ArchitectModuleTabs, ArchitectPendingBar } from './components/ArchitectShell'
import KnessetArea, { ArchitectKnesset } from './pages/KnessetArea'
import type { KnTab } from './components/KnessetShell'
import { SwearingIn } from './components/FormationGame'
import { TimeControls } from './components/TimeControls'
import { lazy, Suspense, useEffect, useState } from 'react'
import { CheckCircle2, CircleAlert, Landmark, FastForward, Loader2, Menu, Save, Wrench, X } from 'lucide-react'
import { getPlayerCabinetRole } from './engine/cabinet24'
import { advanceTurn } from './engine/turn'
import { useGame } from './store/gameStore'
import { NAV, NAV61 } from './components/nav'
import { Hud61, EndMonthBar, ActionDots } from './components/Hud61'
import { useRoute } from './utils/useRoute'
import { formatDate } from './utils/misc'
import { Btn, Modal } from './components/ui'
import Home from './pages/Home'
import { Hub, HUB_OF } from './pages/Hubs'

const hubPage = (h: string) => () => <Hub hub={h} />
const pages: Record<string, React.ComponentType> = {
  ...Object.fromEntries(Object.entries(HUB_OF).map(([r, h]) => [r, hubPage(h)])),
  overview: lazy(() => import('./pages/Overview')),
  director: lazy(() => import('./pages/Director')),
  elections: lazy(() => import('./pages/Elections')),
  government: lazy(() => import('./pages/Government24')),
  negotiation: lazy(() => import('./pages/Negotiation')),
  parties: lazy(() => import('./pages/Parties')),
  politicians: lazy(() => import('./pages/Politicians')),
  media: lazy(() => import('./pages/Media')),
  history: lazy(() => import('./pages/HistoryPage')),
  legislation: lazy(() => import('./pages/Legislation')),
  career: lazy(() => import('./pages/Career')),
  month: lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" /> }))),
  'm-bills': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="bills" /> }))),
  'm-knesset': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="knesset" /> }))),
  'm-field': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="field" /> }))),
  'm-movement': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="movement" /> }))),
  'm-public': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="public" /> }))),
  'm-moves': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" /> }))), // A6: the old "big moves" screen is gone; old links land on "החודש שלי"
  'm-outside': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="outside" /> }))),
  'm-committees': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="committees" /> }))),
  'm-lobby': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="lobby" /> }))),
  'm-bureau': lazy(() => import('./pages/PartyBureau').then(m => ({ default: m.Bureau }))),
  'm-split': lazy(() => import('./pages/PartyBureau').then(m => ({ default: m.SplitMerge }))),
  'm-party': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="party" /> }))),
  'm-ach': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="ach" /> }))),
  'm-staff': lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="month" view="staff" /> }))),
  people: lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="people" /> }))),
  news: lazy(() => import('./pages/Career61').then(m => ({ default: () => <m.default tab="news" /> }))),
  map: lazy(() => import('./pages/MapPage')),
  chat: lazy(() => import('./pages/Chat')),
  settings: lazy(() => import('./pages/SettingsPage')),
  more: lazy(() => import('./pages/More')),
  state: lazy(() => import('./pages/StateOfNation')),
}
const ElectionCycle = lazy(() => import('./pages/DirElection'))
/** world editors and their menus exist only in Architect mode; a career deep link to one lands on "עוד" */
const CAREER_HIDDEN = ['politicians', 'politics', 'storylines', 'legislation', 'nation', 'economy', 'security', 'architect', 'commands']
const PHASE_LABEL = { election: 'הגדרת בחירות', campaign: 'קמפיין בחירות', formation: 'הקמת ממשלה', simulation: 'סימולציית ממשלה' } as const

/** Scene identity: each arena gets its own accent (top glow + stripe). Sky = Knesset/month, crimson = government, red = news/media, amber = field/party, emerald = outside. */
const ARENA: Record<string, string> = { government: '#e11d48', news: '#ef4444', media: '#ef4444', 'm-field': '#f59e0b', 'm-party': '#f59e0b', 'm-bureau': '#f59e0b', more: '#38bdf8', state: '#38bdf8', 'm-split': '#f59e0b', parties: '#f59e0b', 'm-outside': '#10b981', 'm-lobby': '#10b981', 'm-committees': '#6366f1', 'm-bills': '#38bdf8', map: '#10b981' }
const KN_BY_ROUTE: Record<string, KnTab> = { knesset: 'list', coalition: 'coalition', opposition: 'opposition' }
function KnessetAreaRoute() { const [r] = useRoute(); return <KnessetArea tab={KN_BY_ROUTE[r] ?? 'list'} /> }
function ArchKnessetRoute() { const [r] = useRoute(); return <ArchitectKnesset tab={r === 'coalition' ? 'coalition' : r === 'opposition' ? 'opposition' : 'list'} /> }
import { GenderFilter } from './components/GenderFilter'
export default function App() {
  const { game, ready, init, toasts, dismissToast, saveStatus, saveNow, lastSavedAt, act, enterArchitect, exitArchitect } = useGame()
  const [route, nav] = useRoute()
  const [more, setMore] = useState(false)
  const newsKey = `newsSeen:${game.id}`; const [seenTick, setSeenTick] = useState(0)
  useEffect(() => { if (route === 'news' && game.news[0]) { try { localStorage.setItem(newsKey, game.news[0].id) } catch { /* ignore */ } setSeenTick(t => t + 1) } }, [route, game.news, newsKey])
  // the home screen opens on launch (unless the URL deep-links to a page)
  const [launched, setLaunched] = useState(() => location.hash.replace(/^#\/?/, '') !== '')
  useEffect(() => { void init() }, [init])
  useEffect(() => {
    const set = () => { const el = document.querySelector('[data-testid="top-chrome"]'); document.documentElement.style.setProperty('--chrome-h', `${el ? Math.round(el.getBoundingClientRect().bottom) + 8 : 12}px`) }
    set(); const ro = new ResizeObserver(set); ro.observe(document.body); const t = window.setInterval(set, 800)
    return () => { ro.disconnect(); window.clearInterval(t) }
  }, [])
  const pm = game.politicians.find(p => p.id === game.government.primeMinisterId)
  const Page = pages[route] ?? pages.overview
  const cur = HUB_OF[route] ?? route // a hub's tabs highlight the hub's menu entry
  if (!ready) return <div className="h-full grid place-items-center text-tx2"><Loader2 className="animate-spin" /></div>
  const c61 = !!game.career61 && !!game.career && !game.architect?.active
  const mk = game.members.some(m => m.id === game.career?.personId && m.status === 'active')
  const role = c61 ? getPlayerCabinetRole(game) : null
  const inGov = !!role && (role.isPM || role.ministries.length > 0)
  // bottom bar (fixed 5): החודש שלי · קשרים · חדשות · מפה · עוד. The cabinet hub lives under "עוד" and as a featured card on the month screen
  const NAV61X = NAV61
  const NAVV = (c61 ? [...NAV61X, ...NAV.filter(n => !['home', 'career', 'director', 'media', ...CAREER_HIDDEN, ...(inGov ? [] : ['overview'])].includes(n.id) && !NAV61X.some(x => x.id === n.id))] : NAV) // the all-powerful Command Center is hidden during a career (D7)
  const seenNews = (() => { void seenTick; try { return localStorage.getItem(newsKey) } catch { return null } })()
  const unread = game.news.length === 0 ? 0 : seenNews === null ? Math.min(game.news.length, 99) : Math.max(0, game.news.findIndex(n => n.id === seenNews)) || (game.news.some(n => n.id === seenNews) ? 0 : Math.min(game.news.length, 99))
  const primary = c61 ? NAV61X.filter(n => n.primary) : game.architect?.active ? NAV.filter(n => ['architect', 'knesset', 'government', 'parties'].includes(n.id)).map(n => n.id === 'architect' ? { ...n, label: 'ארכיטקט' } : n) : NAVV.filter(n => n.primary)
  void mk
  const monthly = !!game.director && !game.director.advanced && !game.architect?.active
  const Routed = game.architect?.active && KN_BY_ROUTE[route] ? ArchKnessetRoute : c61 && KN_BY_ROUTE[route] ? KnessetAreaRoute : c61 && CAREER_HIDDEN.includes(route) ? pages.more : c61 && !inGov && route === 'overview' ? pages.month : route === 'elections' && (c61 || monthly) ? ElectionCycle : Page // career & monthly director: the integrated election cycle, not the legacy page
  if (!launched || route === 'home') return <Home onEnter={() => { setLaunched(true); if (route === 'home') nav(game.career61 && !game.architect?.active ? 'month' : game.phase === 'simulation' && !game.architect?.active ? 'director' : 'overview') }} />
  return (
    <div className={`h-full flex flex-col lg:flex-row ${game.architect?.active ? 'architect-mode' : ''}`} dir="rtl">
      <GenderFilter />
      <aside className="hidden lg:flex w-60 shrink-0 flex-col bg-bg2 border-l border-line overflow-y-auto" aria-label="ניווט ראשי">
        <div className="px-4 py-4 border-b border-line"><div className="text-[11px] text-accent font-bold tracking-wide">THE POLITICAL SIMULATOR</div><div className="font-extrabold text-lg leading-tight">ישראל</div></div>
        <nav className="p-2 flex flex-col gap-0.5">
          {NAVV.map(n => (
            <button key={n.id} onClick={() => nav(n.id)} aria-current={cur === n.id ? 'page' : undefined}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold text-start ${cur === n.id ? 'bg-accent/15 text-accent' : 'text-tx2 hover:bg-white/5 hover:text-tx'}`}>
              <n.icon size={17} />{n.label}</button>))}
        </nav>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="sticky top-0 z-30 bg-[#0e1526] shadow-[0_6px_14px_-8px_rgba(0,0,0,.7)]" data-testid="top-chrome">
        <header className="flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2 bg-bg2 border-b border-line text-sm sm:flex-wrap sticky top-0 z-20 backdrop-blur-md bg-bg2/95 pt-[max(.5rem,env(safe-area-inset-top))]">
          <button className="lg:hidden font-extrabold text-accent flex items-center gap-1 px-2 py-1 min-h-[44px] min-w-[44px] justify-center rounded-lg bg-accent/10 border border-accent/30" onClick={() => nav('home')} aria-label="מסך הבית"><Landmark size={16} strokeWidth={1.75} aria-hidden /><span className="max-[400px]:hidden">ישראל</span></button>
          <div className="min-w-0 leading-tight flex-1 sm:flex-none">
            <div className="flex items-center gap-1.5 min-w-0"><span className="text-tx2 shrink-0 sm:hidden">רה״מ:</span><span className="text-tx2 hidden sm:inline">ראש הממשלה:</span><b className="truncate">{pm?.name ?? 'טרם נבחר'}</b><span className="text-tx2 hidden sm:inline">· כנסת <span className="num">{game.currentKnesset}</span></span></div>
            <div className="text-[11px] text-tx2 whitespace-nowrap">{formatDate(game.currentDate)}{game.settings.paused && <span className="text-orange-300"> · מושהה</span>}</div></div>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-accent/15 text-accent border border-accent/40 whitespace-nowrap max-sm:hidden">{PHASE_LABEL[game.phase]}</span>
          <div className="ms-auto flex items-center gap-2">
            {c61 && <ActionDots />}
            <span className="flex items-center gap-1 text-xs text-tx2 [&>span]:hidden sm:[&>span]:inline" role="status" aria-live="polite">
              {saveStatus === 'saved' && <><CheckCircle2 size={14} className="text-ok" /><span>נשמר{lastSavedAt ? ` ${new Date(lastSavedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}` : ''}</span></>}
              {saveStatus === 'saving' && <><Loader2 size={14} className="animate-spin" /><span>שומר…</span></>}
              {saveStatus === 'unsaved' && <><span className="w-2 h-2 rounded-full bg-orange-400 !inline-block" aria-hidden /><span>שינויים ממתינים</span></>}
              {saveStatus === 'error' && <><CircleAlert size={14} className="text-bad" /><span className="!inline">שמירה נכשלה</span></>}
            </span>
            <Btn size="sm" aria-label="כלי במאי (מצב ארכיטקט)" onClick={() => { if (!game.architect?.active) enterArchitect(); nav('architect') }}><Wrench size={14} /><span className="hidden sm:inline">{game.architect?.active ? 'במאי פעיל' : 'כלי במאי'}</span></Btn>
            {game.phase === 'simulation' && !game.architect?.active && !c61 && !monthly && <Btn size="sm" variant="primary" className="whitespace-nowrap" disabled={game.settings.paused} aria-label="התקדם תור" onClick={() => {
              if (game.events.find(e => e.id === game.currentEventId)?.status === 'pending') { nav('overview'); return }
              act(s => { const r = advanceTurn(s); return { state: r.state, report: null, message: `התור התקדם. ${r.summary.lines[0] ?? ''}` } })
            }}><span>התקדם תור</span><FastForward size={14} className="rotate-180" /></Btn>}
            <span className="max-sm:hidden"><Btn size="sm" onClick={() => void saveNow()} aria-label="שמירה ידנית"><Save size={14} /><span className="hidden sm:inline">שמירה</span></Btn></span>
          </div>
        </header>
        {c61 ? <Hud61 /> : null}
        </div>
        {c61 ? null : monthly ? null : <TimeControls />}
        {game.architect?.active && <><ArchitectTopBar onReturn={() => { exitArchitect(true); nav(game.career61 ? 'month' : 'home') }} /><ArchitectModuleTabs route={route} /></>}
        <div className="arena-stripe shrink-0" data-testid="arena-stripe" style={{ ['--arena-accent' as string]: ARENA[route] ?? '#38bdf8' }} aria-hidden />
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 main-pad arena" id="main" data-arena={route} style={c61 || game.architect?.active ? { ['--arena-accent' as string]: ARENA[route] ?? '#38bdf8', paddingBottom: 'calc(8rem + env(safe-area-inset-bottom))' } : { ['--arena-accent' as string]: ARENA[route] ?? '#38bdf8' }}>
          <div className="max-w-[1400px] mx-auto fade-in" key={route}>
            <Suspense fallback={<div className="py-20 grid place-items-center text-tx2"><Loader2 className="animate-spin" /></div>}><Routed /></Suspense>
          </div>
        </main>
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-bg2/95 backdrop-blur-lg border-t border-line grid mobile-nav" style={{ gridTemplateColumns: `repeat(${primary.length + 1}, minmax(0, 1fr))` }} aria-label="ניווט מהיר">
          {primary.map(n => <button key={n.id} onClick={() => nav(n.id)} aria-current={cur === n.id ? 'page' : undefined} className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold min-h-[56px] ${cur === n.id ? 'text-accent bg-accent/10 nav-active' : 'text-tx2'}`}><n.icon size={20} />{n.label}{c61 && n.id === 'news' && unread > 0 && cur !== 'news' && <i data-testid="news-badge" className="absolute top-1 end-[22%] min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-extrabold grid place-items-center not-italic">{unread}</i>}</button>)}
          <button onClick={() => (c61 ? nav('more') : setMore(true))} aria-current={c61 && ['more', 'state', 'settings'].includes(route) ? 'page' : undefined} className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold min-h-[56px] ${c61 && ['more', 'state', 'settings'].includes(route) ? 'text-accent' : 'text-tx2'}`}><Menu size={20} />עוד</button>
        </nav>
      </div>
      {c61 && route !== 'chat' && <EndMonthBar />}
      <SwearingIn />
      <Modal open={more} onClose={() => setMore(false)} title="כל הסעיפים">
        <div className="grid grid-cols-2 gap-2">{NAVV.map(n => <button key={n.id} onClick={() => { nav(n.id); setMore(false) }} className={`flex items-center gap-2 p-3 rounded-lg border text-sm font-semibold ${cur === n.id ? 'border-accent text-accent' : 'border-line'}`}><n.icon size={18} />{n.label}</button>)}</div>
      </Modal>
      {game.architect?.active && <ArchitectPendingBar />}
      <ResultsSheet />
      <div style={{ top: 'calc(env(safe-area-inset-top) + 9.5rem)' }} className="fixed inset-x-3 z-[60] flex flex-col items-center gap-2 pointer-events-none" aria-live="assertive" data-testid="toasts">
        {toasts.map(t => (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`pointer-events-auto fade-in card px-4 py-2.5 text-sm max-w-lg flex items-start gap-2 ${t.kind === 'error' ? 'border-red-500/60' : t.kind === 'success' ? 'border-emerald-500/50' : ''}`}>
            <span className="flex-1" onClick={() => dismissToast(t.id)}>{t.text}</span><button aria-label="סגירה" onClick={() => dismissToast(t.id)}><X size={14} /></button></div>))}
      </div>
      <MeetingRoomHost />
    </div>
  )
}
