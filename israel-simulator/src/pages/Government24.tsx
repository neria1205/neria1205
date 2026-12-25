import { LiveCabinetCard } from '../components/LiveCabinet'
import { FatigueCard, LeaksCard } from '../components/Realism4'
import { lazy, Suspense, useState } from 'react'
import { BudgetCard } from '../components/BudgetCard'
import { NorwegianCard } from '../components/Realism1'
import { PressConferenceModal } from '../components/PressConference'
import { canHoldPressConference, LOCK_TEXT } from '../engine/pressconf'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, Modal } from '../components/ui'
import { C24, T24, previewCustom, domainById, isPM, ministerOf, playerDomains, scoreOf, situationRoom, deskView, cabOf, getPlayerCabinetRole, pendingDesk, whipOf, type Domain } from '../engine/cabinet24'
import { FOREIGN_ACTORS } from '../engine/nation'
import { eligibleForPost } from '../components/ministers'
import { brewOf } from '../engine/phase67'
import { BrewScreen, ForeignScreen, InstitutionsBar, LockedCard, Strip, Chip, SubHead, metricText, metricTone, relOf, ScoreBar } from '../components/GovParts'
import { govPick } from '../store/partyPick'
import { ArchitectBottomSheet } from '../components/ArchitectShell'
import { MinistryDesk, LockedMkDesk } from '../components/MinistryDesk'
import { PolicyDesk, policyAccess } from '../components/PolicyDesk'
import type { LucideIcon } from 'lucide-react'
import { Building2, ChevronDown, ChevronUp, Coins, Flame, FolderOpen, Globe2, Handshake, Landmark, Lock, Megaphone, Mic, PenLine, RefreshCw, Search, TrendingUp, Shield, Users, Wrench, Award, ExternalLink, Gauge as GaugeIcon, Layers } from 'lucide-react'
import { mkInitials } from '../engine/members'

const OldGovernment = lazy(() => import('./GovernmentPage'))
const initials = mkInitials
const LBL: Record<string, string> = { securityCondition: 'ביטחון', economyCondition: 'כלכלה', socialCohesion: 'חברה', intlRelations: 'יחסי חוץ', publicTrust: 'אמון', governmentPerformance: 'ביצועי ממשלה', healthcare: 'בריאות', education: 'חינוך', infrastructure: 'תשתיות', coalitionStability: 'קואליציה', inflation: 'אינפלציה', unemployment: 'אבטלה', housingIndex: 'מחירי דיור', deficit: 'גירעון', gdpGrowth: 'צמיחה', investment: 'השקעות', defenseSpend: 'תקציב ביטחון' }
const barTone = (v: number) => (v >= 65 ? 'bg-emerald-500' : v >= 40 ? 'bg-amber-500' : 'bg-red-500')
const sign = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 100) / 100}`

function Gauge({ v, label }: { v: number; label: string }) {
  return <div role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-2 rounded-full bg-white/10 overflow-hidden" dir="ltr"><div className={`h-full ${barTone(v)}`} style={{ width: `${v}%` }} /></div>
}

export default function Government24() {
  const { game: g, apply } = useGame(); const [press, setPress] = useState(false); const toast = useGame(s => s.toast)
  const [view, setView] = useState<'hub' | 'desk' | 'custom' | 'actions' | 'partners' | 'foreign' | 'brew' | 'cabinet' | 'policy'>(() => { const v = govPick.view || 'hub'; govPick.view = ''; return v }); const [cat, setCat] = useState('all'); const [q, setQ] = useState('')
  const [adv, setAdv] = useState(false); const [resign, setResign] = useState(false); const [openMin, setOpenMin] = useState<string | null>(null)
  const [rep, setRep] = useState<string | null>(null); const [custom, setCustom] = useState<Record<string, string>>({}); const [prop, setProp] = useState<Record<string, string>>({})
  if (!g.career61 || !g.career) return <Suspense fallback={null}><OldGovernment /></Suspense>
  const k = g.career61; const c = g.career; const cab = cabOf(g); const mine = playerDomains(g); const pm = isPM(g)
  const canAct = k.actionsLeft > 0 && !c.legacy
  const partyOf = (id?: string | null) => g.parties.find(p => p.id === id)
  const rows = C24.domains.filter(d => (cat === 'all' || d.cat === cat) && (!q.trim() || d.name.includes(q.trim()) || (ministerOf(g, d)?.name ?? '').includes(q.trim())))
  const merged = new Set(cab.size === 'merged' ? T24.size.merged : [])
  const pmName = g.politicians.find(p => p.id === g.government.primeMinisterId)?.name

  const card = (d: Domain) => {
    const m = ministerOf(g, d); const party = partyOf(m?.partyId); const v = scoreOf(g, d.id); const tone = metricTone(v); const isOpen = openMin === d.id
    const PILL: Record<string, string> = { emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40', red: 'bg-red-500/15 text-red-300 border-red-500/40' }
    return (
      <li key={d.id} className="card overflow-hidden" data-testid="min-card" style={{ borderInlineStart: `4px solid ${party?.color ?? '#334155'}` }}>
        <button type="button" className="w-full min-h-[72px] p-2.5 flex items-center gap-2.5 text-start" aria-expanded={isOpen} onClick={() => setOpenMin(isOpen ? null : d.id)} data-testid="min-toggle">
          <span className="w-10 h-10 rounded-full grid place-items-center text-xs font-extrabold text-white shrink-0" style={{ background: party?.color ?? '#475569' }} aria-hidden>{m ? initials(m.name) : '?'}</span>
          <span className="min-w-0 flex-1 grid gap-1"><b className="text-sm leading-tight truncate">{d.name}{mine.includes(d.id) && <span className="ms-1.5 text-[10px] font-bold text-accent">שלכם</span>}</b><span className="text-[11px] text-tx2 truncate">{m ? `${m.name}${party ? ` (${party.hebrewName})` : ''}` : 'לא מאויש'}</span><ScoreBar v={v} tone={tone} /></span>
          <span className={`shrink-0 num px-2 py-1 rounded-lg border text-sm font-black ${PILL[tone]}`} dir="ltr" data-testid="min-score">{v}</span>
          {isOpen ? <ChevronUp size={14} strokeWidth={1.75} className="shrink-0 text-tx2" aria-hidden /> : <ChevronDown size={14} strokeWidth={1.75} className="shrink-0 text-tx2" aria-hidden />}
        </button>
        {isOpen && <div className="px-3 pb-3 grid gap-1.5 text-xs border-t border-line/60 pt-2" data-testid="min-detail"><p className="text-tx2 leading-snug">{d.role}</p><div className="flex flex-wrap gap-1.5">{merged.has(d.id) && <Badge tone="mute">אוחד</Badge>}{mine.includes(d.id) && <Badge tone="info">שלכם</Badge>}{party && <span className="px-1.5 rounded-full border border-line text-[11px]" style={{ color: party.color }}>{party.hebrewName}</span>}</div></div>}
      </li>)
  }

  const fxChips = (a: { score: number; p?: number; q?: number; def?: number; coal?: number; trust?: number }, d: Domain) => [
    ['ציון המשרד', a.score], [LBL[d.p] ?? d.p, a.p ?? 0], [LBL[d.q] ?? d.q, a.q ?? 0], ['גירעון', a.def ?? 0], ['קואליציה', a.coal ?? 0], ['אמון', a.trust ?? 0],
  ].filter(([, n]) => n).map(([l, n]) => <span key={String(l)} className={`px-1.5 py-0.5 rounded-full text-[10px] border ${(n as number) > 0 === (l !== 'גירעון') ? 'border-emerald-500/40 text-emerald-300' : 'border-red-500/40 text-red-300'}`}>{l} {sign(n as number)}</span>)

  const deskFor = (id: string, part: 'all' | 'dil' | 'act' | 'custom' = 'all') => {
    const sh = (x: string) => part === 'all' || part === x
    const d = domainById(id)!; const desk = deskView(g); const items = desk.items.filter(x => x.domain === id)
    const mineProps = cab.proposals.filter(p => p.domain === id).slice(-3)
    return (
      <Card key={id} title={d.name} actions={<Badge tone={scoreOf(g, id) >= 65 ? 'ok' : scoreOf(g, id) >= 40 ? 'warn' : 'bad'}>ציון {scoreOf(g, id)}</Badge>}>
        <div className="grid gap-3" data-testid={`desk-${id}`}>
          <p className="text-xs text-tx2">{d.role}</p>
          {cab.take?.domain === id && cab.take.month === cab.month && <Badge tone="warn">נלקח על ידיכם לחודש הזה</Badge>}
          {sh('dil') && <h4 className="font-bold text-sm">דילמות החודש</h4>}
          {sh('dil') && items.length === 0 && <Empty>השולחן נקי.</Empty>}
          {sh('dil') && items.map(it => { const dl = d.dilemmas[it.idx]; return (
            <div key={it.idx} className={`rounded-xl p-2.5 grid gap-1.5 border ${it.picked === undefined ? 'border-amber-500/60 bg-amber-500/5' : 'border-line'}`} data-testid="dilemma">
              {it.picked === undefined && <span className="inline-flex items-center gap-1 self-start px-2 py-0.5 rounded-lg text-[11px] font-extrabold border border-amber-500/40 bg-amber-500/10 text-amber-300">דילמה על השולחן · דחוף</span>}
              <b className="text-sm leading-snug">{dl.t}</b>
              {dl.o.map((o, ci) => <button key={ci} disabled={it.picked !== undefined} aria-pressed={it.picked === ci} onClick={() => apply({ type: 'CAB_DILEMMA', domain: id, idx: it.idx, choice: ci })} className={`card p-2 text-start min-h-[48px] grid gap-1 ${it.picked === ci ? 'border-accent bg-accent/10' : ''} ${it.picked !== undefined && it.picked !== ci ? 'opacity-50' : ''}`}><span className="text-sm font-semibold">{o.l}</span><span className="flex flex-wrap gap-1">{fxChips(C24.arch[o.a], d)}</span></button>)}
            </div>) })}
          {sh('act') && <h4 className="font-bold text-sm">פעולות המשרד</h4>}
          {sh('act') && <div className="grid gap-1.5">{d.actions.map((a, i) => { const used = cab.used[`${id}:${i}`] === cab.month; return (
            <Btn key={i} variant="primary" className="min-h-[48px] justify-between text-start" disabled={!canAct || used} onClick={() => apply({ type: 'CAB_ACT', domain: id, idx: i })} data-testid="dom-act"><span>{a.label}</span><span className="text-[11px] opacity-80 shrink-0">{used ? 'בוצע' : `פעולה${a.cost ? ` · גירעון +${a.cost}` : ''}`}</span></Btn>) })}</div>}
          {sh('act') && id === 'fin' && <FinanceDesk />}
          {sh('act') && id === 'foreign' && <Btn className="min-h-[48px]" onClick={() => setView('foreign')} data-testid="to-foreign"><Globe2 size={15} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />למסך יחסי חוץ: ביקורים ושליחים</Btn>}
          {sh('custom') && <><h4 className="font-bold text-sm">הגשה לישיבת הממשלה</h4>
          <div className="flex gap-1.5"><input className="input flex-1" aria-label="כותרת הצעה לממשלה" maxLength={100} placeholder="הצעה גדולה: הסכם שכר, סבסוד, מכרז…" value={prop[id] ?? ''} onChange={e => setProp({ ...prop, [id]: e.target.value })} /><Btn className="min-h-[44px]" disabled={(prop[id] ?? '').trim().length < 6} onClick={() => { if (apply({ type: 'CAB_PROPOSE', domain: id, title: prop[id] })) setProp({ ...prop, [id]: '' }) }}>הגשה לישיבת הממשלה</Btn></div>
          {mineProps.map(p => <div key={p.id} className="text-[11px] text-tx2" data-testid="my-proposal">• {p.title} · <b className={p.status === 'approved' ? 'text-emerald-300' : p.status === 'rejected' ? 'text-red-300' : ''}>{{ pending: 'ממתינה לישיבה', approved: 'אושרה', rejected: 'נדחתה', pulled: 'ירדה מסדר היום' }[p.status]}</b></div>)}
          <h4 className="font-bold text-sm">החלטת ממשלה משלך</h4>
          <div className="flex gap-1.5"><input className="input flex-1" aria-label="החלטה משלכם" maxLength={200} placeholder={`למשל: ${d.kw[0] ? `תוספת תקציב ל${d.kw[0]}` : 'החלטה'}`} value={custom[id] ?? ''} onChange={e => setCustom({ ...custom, [id]: e.target.value })} /><Btn variant="primary" className="min-h-[44px]" disabled={!canAct || (custom[id] ?? '').trim().length < 6} onClick={() => { if (apply({ type: 'CAB_CUSTOM', domain: id, text: custom[id] })) setCustom({ ...custom, [id]: '' }) }} data-testid="custom-go">החלטה (פעולה)</Btn></div>
          <div className="flex flex-wrap gap-1.5" aria-label="תבניות החלטה" data-testid="custom-templates">{d.kw.slice(0, 4).map(w => <button key={w} type="button" className="min-h-[44px] px-2.5 rounded-full border border-line bg-black/20 text-[11px] font-bold" onClick={() => setCustom({ ...custom, [id]: `תוספת תקציב ל${w}` })}>{`תוספת תקציב ל${w}`}</button>)}</div>
          {(() => { const pv = previewCustom(id, custom[id] ?? ''); return pv ? <div className="rounded-xl border border-line bg-black/20 p-2 grid gap-1" data-testid="custom-preview"><span className="text-[11px] text-tx2">תחזית השפעה (לפני ביצוע)</span><div className="flex flex-wrap gap-1">{fxChips({ score: Math.round(pv.score * 10) / 10, p: Math.round(pv.p * 100) / 100, def: Math.round(pv.def * 100) / 100, trust: pv.trust }, d)}{!pv.hits && <span className="text-[11px] text-amber-300">לא זוהה תחום המשרד בנוסח. הוסיפו מילת מפתח.</span>}</div></div> : <p className="text-[11px] text-tx2">נסחו החלטה (לפחות 6 תווים) כדי לראות תחזית. ההערכה דטרמיניסטית לפי מילות מפתח בתחום המשרד.</p> })()}</>}
        </div>
      </Card>)
  }

  const pmTab = (() => {
    const room = situationRoom(g); const parties = g.government.coalitionPartyIds.map(id => partyOf(id)!).filter(Boolean)
    const pending = cab.proposals.filter(p => p.status === 'pending')
    const mood = (v: number) => (v >= 65 ? ['מרוצה', 'ok'] : v >= 40 ? ['סבלני', 'warn'] : ['זועם', 'bad']) as [string, 'ok' | 'warn' | 'bad']
    return { room: <div className="grid gap-3" data-testid="pm-tab"><Card title="חדר המצב">
          <div className="grid gap-2" data-testid="situation-room">{room.map(d => (
            <div key={d.id} className="border border-line rounded-lg p-2.5 grid gap-1.5"><div className="flex justify-between gap-2"><b className="text-sm">{d.name}</b><b dir="ltr" className="text-sm">{scoreOf(g, d.id)}</b></div><Gauge v={scoreOf(g, d.id)} label={`ביצועי ${d.name}`} />
              <div className="text-[11px] text-tx2">שר/ה: {ministerOf(g, d)?.name ?? 'לא מאויש'}</div>
              <Btn size="sm" className="min-h-[44px]" disabled={!canAct || cab.takeUsed === cab.month || mine.includes(d.id)} onClick={() => apply({ type: 'CAB_TAKEOVER', domain: d.id })} data-testid="take-over">לקחת את התיק לחודש</Btn></div>))}</div>
          <p className="text-[11px] text-tx2 mt-1.5">פעם בחודש, בפעולה אחת. הכעס של השר/ה ושל מפלגתם/ן נרשם.</p>
        </Card>
        <LiveCabinetCard />
        <Card title="ישיבת הממשלה">
          {pending.length === 0 ? <Empty>אין הצעות על סדר היום.</Empty> : <ul className="grid gap-1.5">{pending.map(p => { const d = domainById(p.domain)!; const ready = p.ai || p.month < cab.month; const w = whipOf(g, p); const lead = w.for > w.against; return (
            <li key={p.id} className="border border-line rounded-lg p-2.5 grid gap-1.5" data-testid="agenda-item"><b className="text-sm">{p.title}</b><span className="text-[11px] text-tx2">{d.name} · {g.politicians.find(x => x.id === p.by)?.name}{p.ai ? ' · הצעת השר/ה' : ''}</span>
              <div className="text-xs" data-testid="whip" aria-label="ספירת שרים"><b className={lead ? 'text-emerald-300' : 'text-red-300'}>בעד {w.for} · נגד {w.against} · נמנעים {w.abstain}</b>
                <div className="flex flex-wrap gap-1 mt-1">{w.parties.map(r => <span key={r.id} className="px-1.5 py-0.5 rounded-full border border-line text-[11px]" style={{ borderColor: r.color }} data-testid="whip-party">{r.name}: {r.for}/{r.against}/{r.abstain}</span>)}</div>
                <div className="text-[11px] text-tx2 mt-0.5">אם הדיון לא יוכרע עד סוף החודש, ההצעה תיסגר לפי הספירה הנוכחית ({lead ? 'תאושר' : 'תידחה'}).</div></div>
              {ready ? <div className="grid grid-cols-3 gap-1.5"><Btn size="sm" variant="primary" className="min-h-[44px]" data-testid="cab-support" onClick={() => apply({ type: 'CAB_VOTE', id: p.id, approve: true })}>תמיכה</Btn><Btn size="sm" variant="danger" className="min-h-[44px]" data-testid="cab-oppose" onClick={() => apply({ type: 'CAB_VOTE', id: p.id, approve: false })}>התנגדות</Btn><Btn size="sm" className="min-h-[44px]" data-testid="cab-pull" onClick={() => apply({ type: 'CAB_PULL', id: p.id })}>משיכה</Btn></div> : <Badge tone="mute">תעלה לסדר היום בחודש הבא</Badge>}</li>) })}</ul>}
          <Btn className="min-h-[48px] mt-2 w-full" disabled={!canAct || cab.reconUsed === cab.month} onClick={() => apply({ type: 'CAB_RECONCILE' })} data-testid="reconcile">ישיבה מיוחדת לפיוס השותפות (פעולה)</Btn>
        </Card>
        </div>, partners: <><Card title="השותפות בקואליציה">
          <ul className="grid gap-1.5" data-testid="partners">{parties.map(p => { const [l, t] = mood(p.satisfaction); return (
            <li key={p.id} className="flex items-center gap-2 border-b border-line/60 pb-1.5"><i className="w-3 h-3 rounded-full shrink-0" style={{ background: p.color }} /><span className="flex-1 min-w-0 text-sm truncate">{p.hebrewName} · {p.seats}</span><Badge tone={t}>{l}</Badge>
              <Btn size="sm" className="min-h-[44px] min-w-[44px]" aria-label={`כספים קואליציוניים ל${p.hebrewName}`} disabled={!pm && !mine.includes('fin')} onClick={() => apply({ type: 'CAB_FUNDS', partyId: p.id })} data-testid="funds"><Coins size={16} strokeWidth={1.75} aria-hidden /></Btn></li>) })}</ul>
          <p className="text-[11px] text-tx2 mt-1.5">הקצאה מגבירה שביעות רצון אבל מגדילה גירעון. שימוש יתר פוגע באמון הציבור.</p>
        </Card>
        </>, rest: <div className="grid gap-3"><Card title="גודל הממשלה">
          <p className="text-xs text-tx2 mb-2">היום: <b>{cab.size === 'merged' ? 'מצומצמת (משרדים משניים מאוחדים)' : '24 משרדים'}</b>. איחוד חוסך תקציב ומשפר אמון אך מקטין את חלוקת התיקים לשותפות.</p>
          <div className="grid grid-cols-2 gap-1.5">{(['full', 'merged'] as const).map(m => <Btn key={m} variant={cab.size === m ? 'primary' : 'default'} className="min-h-[48px]" disabled={cab.size === m} onClick={() => apply({ type: 'CAB_SIZE', mode: m })} data-testid={`size-${m}`}>{m === 'full' ? '24 משרדים' : 'איחוד משרדים'}</Btn>)}</div>
        </Card>
        <Btn className="min-h-[48px]" onClick={() => setRep('')} data-testid="replace-open"><RefreshCw size={14} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />החלפת שר</Btn>
        <Btn variant="danger" className="min-h-[48px]" disabled={!canAct} onClick={() => setResign(true)}>להתפטר מראשות הממשלה (פעולה)</Btn>
        <Btn className="min-h-[44px]" onClick={() => setAdv(!adv)}>{adv ? 'הסתרת ניהול מבנה הממשלה' : 'ניהול מבנה הממשלה (מתקדם)'}</Btn>
        {adv && <Suspense fallback={null}><OldGovernment /></Suspense>}
</div> }
  })()

  const role = getPlayerCabinetRole(g); const pend = pendingDesk(g)
  const ind = g.indicators; const metrics: [string, number, LucideIcon, boolean?][] = [['כלכלה', ind.economyCondition, TrendingUp], ['ביטחון', ind.securityCondition, Shield], ['חברה', ind.socialCohesion, Users], ['יחסי חוץ', ind.intlRelations, Globe2], ['מחאה', 100 - (ind.socialCohesion + ind.publicTrust) / 2, Megaphone, true]]
  const mainDom = mine.find(x => x !== 'pm') ?? mine[0]
  const lowest = FOREIGN_ACTORS.map(a => ({ name: a.name, v: relOf(g, a.id) })).sort((x, y) => x.v - y.v)[0]
  const brewList = brewOf(g).filter(b => !b.done); const brewN = brewList.length; const urgent = brewList.filter(b => b.kind === 'crisis' && Math.max(0, b.eruptMonth - k.month) <= T24.ui.urgentBrewMonths).length
  const repMinistry = rep ? g.government.ministries.find(m => m.id === rep) : null
  const back = () => setView('hub')
  const partyRows = g.government.coalitionPartyIds.map(id => partyOf(id)!).filter(Boolean)
  const coalSeats = partyRows.reduce((t, x) => t + x.seats, 0)
  const mood = (v: number) => (v >= 65 ? ['מרוצה', 'ok'] : v >= 40 ? ['סבלני', 'warn'] : ['זועם', 'bad']) as [string, 'ok' | 'warn' | 'bad']
  const unlocked = mine.length > 0
  const canPress = canHoldPressConference(g)
  const deskTiles = [
    <Tile key="desk" icon={<FolderOpen size={22} />} title="השולחן שלך" sub={pend ? `${pend} החלטות ממתינות` : 'השולחן נקי'} dot={pend > 0} tid="tile-desk" onClick={() => setView('desk')} />,
    <Tile key="custom" icon={<PenLine size={22} />} title="החלטה משלך" sub="פעולה אחת" tid="tile-custom" onClick={() => setView('custom')} />,
    <Tile key="actions" icon={<Landmark size={22} />} title="פעולות המשרד" sub={mainDom ? `תפקוד המשרד: ${scoreOf(g, mainDom)}` : 'פעולות תחום'} tid="tile-actions" onClick={() => setView('actions')} wide />,
  ]
  const lockedTiles = [
    <Tile key="desk" icon={<FolderOpen size={22} />} title="השולחן שלך" sub="נדרש תיק שר" locked tid="tile-desk" onClick={() => setView('desk')} />,
    <Tile key="custom" icon={<PenLine size={22} />} title="החלטה משלך" sub="נדרש תיק שר" locked tid="tile-custom" onClick={() => setView('custom')} />,
    <Tile key="actions" icon={<Landmark size={22} />} title="פעולות המשרד" sub="נפתח עם קבלת תיק בממשלה" locked tid="tile-actions" onClick={() => setView('actions')} wide />,
  ]
  const shortcuts = <div className="grid grid-cols-2 gap-2.5"><Tile icon={<PenLine size={20} />} title="החלטה משלך" sub="הגש הצעת החלטה · פעולה" tid="sc-custom" onClick={() => setView('custom')} /><Tile icon={<Landmark size={20} />} title="פעולות המשרד" sub="פעולות זמינות" tid="sc-actions" onClick={() => setView('actions')} /></div>
  const roleBanner = unlocked || pm
    ? <div className="card px-3 py-2 flex items-center justify-between gap-2 flex-wrap" data-testid="role-row"><span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-sm font-extrabold bg-emerald-500/15 text-emerald-300 border-emerald-500/40"><Award size={14} strokeWidth={1.75} aria-hidden />{role.isPM ? (k.gender === 'f' ? 'ראשת הממשלה' : 'ראש הממשלה') : role.roleTitle}</span>{mainDom && <span className="text-xs text-tx2">ציון משרד: <b className={`num ${metricText(metricTone(scoreOf(g, mainDom)))}`} dir="ltr">{scoreOf(g, mainDom)}/100</b></span>}</div>
    : <div className="card px-3 py-1.5 flex items-center justify-between gap-2" data-testid="role-row"><span className="text-sm font-extrabold min-w-0 truncate">ח"כ · ללא תיק בממשלה</span><button type="button" className="shrink-0 min-h-[44px] px-2 text-xs font-bold text-accent flex items-center gap-1" data-testid="how-portfolio" onClick={() => setView('desk')}>איך מקבלים תיק?<ExternalLink size={13} strokeWidth={1.75} aria-hidden /></button></div>
  return (
    <div className="grid gap-3 pb-24" data-testid="gov24">
      {g.architect?.active && <MinistryEditor />}
      {view === 'hub' && <>
        <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="gov-head"><h1 className="flex items-center gap-2 text-xl font-black"><Landmark size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden />הממשלה</h1>{pmName && <span className="min-w-0 truncate text-[11px] font-bold px-2.5 py-1.5 rounded-full border border-line bg-white/[.04]" data-testid="pm-pill">רה"מ: {pmName}{pm ? ' (אתם)' : ''}</span>}</div>
        <div className="card p-2 grid grid-cols-5 gap-1 text-center" data-testid="metrics" role="group" aria-label="מדדים לאומיים">
          {metrics.map(([l, v, I, inv]) => <div key={l} className="grid gap-0.5 py-1"><span className="text-[10px] text-tx2 leading-tight">{l}</span><b className={`text-lg inline-flex items-center justify-center gap-1 ${metricText(metricTone(v, inv))}`} dir="ltr"><I size={12} strokeWidth={1.75} aria-hidden />{Math.round(v)}</b></div>)}
        </div>
        {roleBanner}
        <BudgetCard compact />
        <NorwegianCard />
        <FatigueCard />
        <LeaksCard />
        <div className="grid grid-cols-2 gap-2.5" data-testid="gov-tiles">
          {unlocked && deskTiles}
          {unlocked && (() => { const pa = policyAccess(g); const t = pa.economy && pa.security ? 'מדיניות כלכלית וביטחונית' : pa.economy ? 'מדיניות כלכלית' : pa.security ? 'מדיניות ביטחון' : ''; return t ? <Tile icon={<Landmark size={22} />} title={t} sub="הכרעות מדיניות גדולות" tid="tile-policy" onClick={() => setView('policy')} wide /> : null })()}
          {canPress ? <Tile icon={<Mic size={22} />} title="מסיבת עיתונאים" sub="פעולה אחת" tid="tile-press" onClick={() => setPress(true)} />
            : <Tile icon={<Mic size={22} />} title="מסיבת עיתונאים" sub={LOCK_TEXT} tid="tile-press" locked onClick={() => toast('info', 'מסיבת עיתונאים זמינה רק לראש הממשלה, לשרים ולראשי מפלגות.')} />}
          <Tile icon={<Handshake size={22} />} title="השותפות" sub={`${partyRows.length} שותפות`} tid="tile-partners" onClick={() => setView('partners')} />
          <Tile icon={<Globe2 size={22} />} title="יחסי חוץ" sub={<>{FOREIGN_ACTORS.length} מדינות{lowest && <> · {lowest.v < T24.ui.countryLow && <i className="inline-block w-1.5 h-1.5 rounded-full bg-red-500 me-1 align-middle" aria-hidden />}הכי נמוך: {lowest.name} {lowest.v}</>}</>} tid="tile-foreign" onClick={() => setView('foreign')} />
          <Tile icon={<Building2 size={22} />} title="הקבינט" sub={`${C24.domains.length} משרדים`} tid="tile-cabinet" onClick={() => setView('cabinet')} />
          <Tile icon={<Flame size={22} />} title="מה מתבשל" sub={brewN ? <>{brewN === 1 ? 'סיפור פעיל אחד' : `${brewN} סיפורים פעילים`}{urgent > 0 && <b className="text-amber-300"> · {urgent === 1 ? 'משבר דחוף אחד' : `${urgent} משברים דחופים`}</b>}</> : 'אין כרגע'} tid="tile-brew" onClick={() => setView('brew')} wide />
        </div>
        {!unlocked && <section className="grid gap-2" aria-label="נעול לשרים ורה״מ" data-testid="locked-section"><h2 className="flex items-center gap-1.5 text-xs font-bold text-tx2"><Lock size={13} strokeWidth={1.75} aria-hidden />נעול לשרים ורה"מ</h2><div className="grid grid-cols-2 gap-2.5">{lockedTiles}</div></section>}
      </>}
      {press && <PressConferenceModal onClose={() => setPress(false)} />}
      {view === 'desk' && (unlocked || pm ? <><MinistryDesk onBack={back} dilemmas={du => (du.domain && (mine.includes(du.domain.id)) ? deskFor(du.domain.id, 'dil') : null)} />{shortcuts}</> : <LockedMkDesk onBack={back} />)}
      {view === 'custom' && <><SubHead icon={PenLine} title="החלטה משלך" onBack={back} />{unlocked ? mine.map(id => deskFor(id, 'custom')) : <LockedCard kind="custom" onCabinet={() => setView('cabinet')} />}</>}
      {view === 'actions' && <><SubHead icon={Landmark} title="פעולות המשרד" onBack={back} />{unlocked ? mine.map(id => deskFor(id, 'act')) : <LockedCard kind="actions" onCabinet={() => setView('cabinet')} />}</>}
      {view === 'policy' && <><SubHead icon={Landmark} title="מדיניות" onBack={back} /><PolicyDesk /></>}
      {view === 'partners' && <>
        <SubHead icon={Handshake} title="השותפות בקואליציה" onBack={back} />
        <div className="card px-3 py-2.5 flex items-center gap-x-2 gap-y-1 flex-wrap text-sm" data-testid="partners-summary"><Users size={16} strokeWidth={1.75} className="text-accent" aria-hidden /><b className="num text-accent">{coalSeats}</b> מנדטים בקואליציה<span className="text-tx2">·</span><Layers size={14} strokeWidth={1.75} className="text-accent" aria-hidden /><b className="num text-accent">{partyRows.length}</b> שותפות<span className="text-tx2">·</span><GaugeIcon size={14} strokeWidth={1.75} className="text-accent" aria-hidden />יציבות: <b className="num" dir="ltr">{Math.round(ind.coalitionStability)}/100</b></div>
        <div className="card p-2" data-testid="partners"><ul className="grid">{partyRows.map(p => { const [l, t] = mood(p.satisfaction); const can = pm || mine.includes('fin'); return (
          <li key={p.id} className="flex items-center gap-2 border-b border-line/60 last:border-b-0 py-2 px-1 min-h-[56px]"><i className="w-3 h-3 rounded-full shrink-0" style={{ background: p.color }} /><span className="flex-1 min-w-0 text-sm font-semibold truncate">{p.hebrewName} · <span className="num">{p.seats}</span></span><Badge tone={t}>{l}</Badge>
            <button type="button" className={`shrink-0 min-h-[44px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 ${can ? 'border-accent/50 text-accent' : 'border-line text-tx2/60 opacity-70'}`} aria-label={`כספים קואליציוניים ל${p.hebrewName}`} title={can ? undefined : 'כספים קואליציוניים: לראש הממשלה ולשר האוצר'} disabled={!can} onClick={() => apply({ type: 'CAB_FUNDS', partyId: p.id })} data-testid="funds">{can ? <Coins size={14} strokeWidth={1.75} aria-hidden /> : <Lock size={13} strokeWidth={1.75} aria-hidden />}כספים</button></li>) })}</ul></div>
        <p className="text-[12px] rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 leading-snug">הקצאת כספים קואליציוניים מגבירה <b className="text-accent">שביעות רצון</b> אך <b className="text-accent">מגדילה גירעון</b> ופוגעת באמון הציבור.</p>
      </>}
      {view === 'foreign' && <ForeignScreen onBack={back} />}
      {view === 'brew' && <BrewScreen onBack={back} />}
      {view === 'cabinet' && <>
        <SubHead icon={Building2} title={`הקבינט (${C24.domains.length})`} onBack={back} />
        <InstitutionsBar />
        <label className="relative block"><span className="sr-only">חיפוש משרד או שר</span><Search size={16} strokeWidth={1.75} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2 pointer-events-none" aria-hidden /><input className="input w-full min-h-[44px]" style={{ paddingInlineStart: "2.25rem" }} type="search" placeholder="חיפוש משרד או שר..." value={q} onChange={e => setQ(e.target.value)} data-testid="gov-search" /></label>
        <Strip label="קטגוריה">{[['all', 'הכול'], ...Object.entries(C24.cats)].map(([id, l]) => <Chip key={id} on={cat === id} data-testid={`cat-${id}`} onClick={() => setCat(id)}>{l}</Chip>)}</Strip>
        {rows.length === 0 ? <Empty>לא נמצאו משרדים.</Empty> : <ul className="grid gap-2" data-testid="roster">{rows.map(card)}</ul>}
        <p className="text-[11px] text-tx2">הציון מתעדכן מדי חודש לפי כשירות השר/ה, מצב הממשלה והחלטות. משרדים שאוחדו לא מתעדכנים.</p>
        {pm && <>{pmTab.room}</>}
        {pm ? pmTab.rest : <><Btn className="min-h-[44px]" onClick={() => setAdv(!adv)}>{adv ? 'הסתרת ניהול מבנה הממשלה' : 'ניהול מבנה הממשלה (מתקדם)'}</Btn>{adv && <Suspense fallback={null}><OldGovernment /></Suspense>}</>}
      </>}
      <Modal open={rep !== null} onClose={() => setRep(null)} title={repMinistry ? `החלפת שר ב${repMinistry.name}` : 'באיזה משרד להחליף שר?'} full>
        {!repMinistry ? <ul className="grid gap-1.5">{g.government.ministries.filter(m => m.active).map(m => <li key={m.id}><button className="card w-full p-2.5 text-start min-h-[48px]" onClick={() => setRep(m.id)}>{m.name}<span className="block text-[11px] text-tx2">{g.politicians.find(p => p.id === m.ministerId)?.name ?? 'לא מאויש'}</span></button></li>)}</ul>
          : <ul className="grid gap-1.5">{g.politicians.filter(p => eligibleForPost(g, p) && p.id !== repMinistry.ministerId).slice(0, 80).map(p => <li key={p.id}><button className="card w-full p-2.5 text-start min-h-[48px]" disabled={!canAct} onClick={() => { if (apply({ type: 'CAB_REPLACE', ministryId: repMinistry.id, politicianId: p.id })) setRep(null) }}><b className="text-sm">{p.name}</b><span className="block text-[11px] text-tx2">{partyOf(p.partyId)?.hebrewName ?? 'ללא מפלגה'} · כשירות {Math.round(p.leadership)}</span></button></li>)}</ul>}
      </Modal>
      <Confirm open={resign} text="להתפטר מראשות הממשלה? הקריירה תסתיים." yes="להתפטר" onNo={() => setResign(false)} onYes={() => { setResign(false); apply({ type: 'CAB_RESIGN' }) }} />
    </div>)
}

function Tile({ icon, title, sub, onClick, tid, dot, locked, wide }: { icon: React.ReactNode; title: string; sub: React.ReactNode; onClick: () => void; tid: string; dot?: boolean; locked?: boolean; wide?: boolean }) {
  return (
    <button className={`rounded-2xl p-3 text-start min-h-[76px] flex items-start gap-2.5 ${wide ? 'col-span-2' : ''} ${locked ? 'border border-dashed border-slate-600 bg-white/[.02] text-tx2' : 'card'}`} onClick={onClick} data-testid={tid} aria-label={locked ? `${title} (נעול)` : undefined}>
      <span className={`shrink-0 mt-0.5 ${locked ? 'text-slate-500' : 'text-accent'}`} aria-hidden>{icon}</span>
      <span className="min-w-0 flex-1"><span className={`flex items-center gap-1.5 font-extrabold text-sm leading-snug ${locked ? 'text-slate-400' : ''}`}>{title}{dot && <i className="w-2 h-2 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden />}</span><span className="block text-[11px] text-tx2 leading-snug">{sub}</span></span>
      {locked && <Lock size={16} strokeWidth={1.75} className="shrink-0 text-slate-500 mt-0.5" aria-hidden />}
    </button>)
}
function FinanceDesk() {
  const { game: g, apply } = useGame(); const e = g.economy; const cab = cabOf(g); const can = (g.career61?.actionsLeft ?? 0) > 0
  const stat = (l: string, v: string) => <div className="bg-white/5 rounded-lg px-2 py-1.5"><div className="text-[10px] text-tx2">{l}</div><b className="text-sm" dir="ltr">{v}</b></div>
  return (
    <div className="grid gap-2" data-testid="finance-desk">
      <h4 className="font-bold text-sm">לוח מאקרו</h4>
      <div className="grid grid-cols-3 gap-1.5" data-testid="macro">{stat('אינפלציה', `${e.inflation}%`)}{stat('אבטלה', `${e.unemployment}%`)}{stat('גירעון', `${e.deficit}%`)}{stat('מדד דיור', `${e.housingIndex}`)}{stat('צמיחה', `${e.gdpGrowth}%`)}{stat('דירוג אשראי', `${Math.round(e.creditScore)}`)}</div>
      <h4 className="font-bold text-sm">מנופים כלכליים (אחד בחודש)</h4>
      <div className="grid gap-1.5">{T24.levers.map((l, i) => <Btn key={l.id} className="min-h-[44px] justify-start text-start" disabled={(!l.free && !can) || cab.lever === cab.month} onClick={() => apply({ type: 'CAB_LEVER', idx: i })} data-testid="lever">{l.label}{l.free ? '' : ' (פעולה)'}</Btn>)}</div>
      <Btn className="min-h-[44px]" disabled={!can || cab.governorUsed === cab.month} onClick={() => apply({ type: 'CAB_GOVERNOR' })}>ללחוץ על הנגיד להוריד ריבית (פעולה)</Btn>
    </div>)
}

/** Architect-only: tap a ministry to appoint / dismiss / rename its minister in a bottom sheet (no redirect to the studio). */
function MinistryEditor() {
  const { game: g, architectOp } = useGame(); const [id, setId] = useState<string | null>(null); const [open, setOpen] = useState(false)
  const [who, setWho] = useState(''); const [nm, setNm] = useState('')
  const m = g.government.ministries.find(x => x.id === id)
  const pick = (mid: string) => { const x = g.government.ministries.find(y => y.id === mid); setId(mid); setWho(x?.ministerId ?? ''); setNm(x?.name ?? '') }
  const pols = g.politicians.slice().sort((a, b) => a.name.localeCompare(b.name, 'he'))
  const nameOf = (pid: string | null | undefined) => g.politicians.find(p => p.id === pid)?.name ?? 'ללא שר'
  const save = () => { if (!m) return; if (nm.trim() && nm.trim() !== m.name) architectOp({ op: 'renameMinistry', ministryId: m.id, name: nm.trim() }, `שינוי שם משרד: ${nm.trim()}`); if (who && who !== m.ministerId) architectOp({ op: 'appointMinister', ministryId: m.id, personId: who }, `מינוי שר: ${nameOf(who)}`); setId(null) }
  return (<section className="card p-3 grid gap-2 border-amber-500/40" data-testid="gov-architect"><button type="button" className="min-h-[44px] flex items-center justify-between gap-2 text-start" aria-expanded={open} onClick={() => setOpen(!open)}><b className="flex items-center gap-2 text-sm"><Wrench size={16} strokeWidth={1.75} className="text-amber-400" aria-hidden />עריכת משרדים (ארכיטקט)</b><span className="text-[11px] text-tx2 num">{g.government.ministries.length} משרדים</span></button>
    {open && <ul className="grid gap-1.5" data-testid="ministry-list">{g.government.ministries.map(x => <li key={x.id}><button type="button" className="w-full min-h-[48px] rounded-xl border border-line bg-[#131c31] px-3 flex items-center justify-between gap-2 text-start" onClick={() => pick(x.id)} data-testid="ministry-row"><b className="text-sm truncate">{x.name}</b><span className="text-[11px] text-tx2 truncate">{nameOf(x.ministerId)}</span></button></li>)}</ul>}
    <ArchitectBottomSheet open={!!m} onClose={() => setId(null)} title={m ? `משרד · ${m.name}` : ''} footer={<div className="grid grid-cols-2 gap-2"><button type="button" className="min-h-[48px] rounded-xl bg-amber-500 text-slate-950 font-extrabold" onClick={save} data-testid="ministry-save">שמור שינוי</button><button type="button" className="min-h-[48px] rounded-xl border border-line font-bold" onClick={() => setId(null)}>ביטול</button></div>}>
      <label className="grid gap-1 text-xs text-tx2">שם המשרד<input className="input min-h-[44px]" value={nm} onChange={e => setNm(e.target.value)} aria-label="שם המשרד" /></label>
      <label className="grid gap-1 text-xs text-tx2">שר/ה<select className="input min-h-[44px]" value={who} onChange={e => setWho(e.target.value)} aria-label="שר"><option value="">ללא שר</option>{pols.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {m && m.ministerId && <button type="button" className="min-h-[44px] rounded-xl border border-red-500/50 text-red-300 text-sm font-bold" onClick={() => { architectOp({ op: 'dismissMinister', ministryId: m.id }, `פיטורי שר: ${m.name}`); setId(null) }}>פטר את השר/ה</button>}</ArchitectBottomSheet></section>)
}
