import { lazy, Suspense, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, Modal, PageTitle } from '../components/ui'
import { C24, T24, domainById, isPM, ministerOf, playerDomains, scoreOf, situationRoom, deskView, cabOf, getPlayerCabinetRole, pendingDesk, whipOf, type Domain } from '../engine/cabinet24'
import { FOREIGN_ACTORS } from '../engine/nation'
import { eligibleForPost } from '../components/ministers'
import { go } from '../utils/useRoute'
import { BrewCard } from '../components/Phase67'
import { PolicyDesk, policyAccess } from '../components/PolicyDesk'
import { ForeignPosture, InstitutionsCard } from '../components/Phase71'
import { Building2, CalendarClock, Coins, FolderOpen, Globe2, Handshake, Landmark, Lock, Mic, PenLine, Plane, RefreshCw, Wrench } from 'lucide-react'

const OldGovernment = lazy(() => import('./GovernmentPage'))
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('')
const LBL: Record<string, string> = { securityCondition: 'ביטחון', economyCondition: 'כלכלה', socialCohesion: 'חברה', intlRelations: 'יחסי חוץ', publicTrust: 'אמון', governmentPerformance: 'ביצועי ממשלה', healthcare: 'בריאות', education: 'חינוך', infrastructure: 'תשתיות', coalitionStability: 'קואליציה', inflation: 'אינפלציה', unemployment: 'אבטלה', housingIndex: 'מחירי דיור', deficit: 'גירעון', gdpGrowth: 'צמיחה', investment: 'השקעות', defenseSpend: 'תקציב ביטחון' }
const barTone = (v: number) => (v >= 65 ? 'bg-emerald-500' : v >= 40 ? 'bg-amber-500' : 'bg-red-500')
const sign = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 100) / 100}`

function Gauge({ v, label }: { v: number; label: string }) {
  return <div role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} className="h-2 rounded-full bg-white/10 overflow-hidden" dir="ltr"><div className={`h-full ${barTone(v)}`} style={{ width: `${v}%` }} /></div>
}

export default function Government24() {
  const { game: g, apply } = useGame()
  const [view, setView] = useState<'hub' | 'desk' | 'custom' | 'actions' | 'partners' | 'foreign' | 'brew' | 'cabinet' | 'policy'>('hub'); const [cat, setCat] = useState('all'); const [q, setQ] = useState('')
  const [adv, setAdv] = useState(false); const [resign, setResign] = useState(false)
  const [rep, setRep] = useState<string | null>(null); const [custom, setCustom] = useState<Record<string, string>>({}); const [prop, setProp] = useState<Record<string, string>>({})
  if (!g.career61 || !g.career) return <Suspense fallback={null}><OldGovernment /></Suspense>
  const k = g.career61; const c = g.career; const cab = cabOf(g); const mine = playerDomains(g); const pm = isPM(g)
  const canAct = k.actionsLeft > 0 && !c.legacy
  const partyOf = (id?: string | null) => g.parties.find(p => p.id === id)
  const rows = C24.domains.filter(d => (cat === 'all' || d.cat === cat) && (!q.trim() || d.name.includes(q.trim()) || (ministerOf(g, d)?.name ?? '').includes(q.trim())))
  const merged = new Set(cab.size === 'merged' ? T24.size.merged : [])
  const pmName = g.politicians.find(p => p.id === g.government.primeMinisterId)?.name

  const card = (d: Domain) => {
    const m = ministerOf(g, d); const party = partyOf(m?.partyId); const v = scoreOf(g, d.id)
    return (
      <li key={d.id} className="card p-3 grid gap-1.5" data-testid="min-card" style={{ borderInlineStart: `5px solid ${party?.color ?? '#334155'}` }} title={d.role}>
        <div className="flex items-start justify-between gap-2"><h3 className="font-bold text-sm leading-snug">{d.name}</h3>{merged.has(d.id) ? <Badge tone="mute">אוחד</Badge> : mine.includes(d.id) ? <Badge tone="info">שלכם</Badge> : null}</div>
        <p className="text-[11px] text-tx2 leading-snug">{d.role}</p>
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-extrabold text-white shrink-0" style={{ background: party?.color ?? '#475569' }} aria-hidden>{m ? initials(m.name) : '?'}</span>
          <div className="min-w-0 flex-1"><div className="text-sm font-semibold truncate">{m?.name ?? 'לא מאויש'}</div>{party && <span className="text-[11px] px-1.5 rounded-full border border-line" style={{ color: party.color }}>{party.hebrewName}</span>}</div>
          <b className="text-sm" dir="ltr" data-testid="min-score">{v}</b>
        </div>
        <Gauge v={v} label={`ביצועי ${d.name}`} />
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
            <div key={it.idx} className="border border-line rounded-lg p-2.5 grid gap-1.5" data-testid="dilemma">
              <b className="text-sm">{dl.t}</b>
              {dl.o.map((o, ci) => <button key={ci} disabled={it.picked !== undefined} aria-pressed={it.picked === ci} onClick={() => apply({ type: 'CAB_DILEMMA', domain: id, idx: it.idx, choice: ci })} className={`card p-2 text-start min-h-[48px] grid gap-1 ${it.picked === ci ? 'border-accent bg-accent/10' : ''} ${it.picked !== undefined && it.picked !== ci ? 'opacity-50' : ''}`}><span className="text-sm font-semibold">{o.l}</span><span className="flex flex-wrap gap-1">{fxChips(C24.arch[o.a], d)}</span></button>)}
            </div>) })}
          {sh('act') && <h4 className="font-bold text-sm">פעולות המשרד</h4>}
          {sh('act') && <div className="grid gap-1.5">{d.actions.map((a, i) => { const used = cab.used[`${id}:${i}`] === cab.month; return (
            <Btn key={i} variant="primary" className="min-h-[48px] justify-between text-start" disabled={!canAct || used} onClick={() => apply({ type: 'CAB_ACT', domain: id, idx: i })} data-testid="dom-act"><span>{a.label}</span><span className="text-[11px] opacity-80 shrink-0">{used ? 'בוצע' : `פעולה${a.cost ? ` · גירעון +${a.cost}` : ''}`}</span></Btn>) })}</div>}
          {sh('act') && id === 'fin' && <FinanceDesk />}
          {sh('act') && id === 'foreign' && <ForeignDesk />}
          {sh('custom') && <><h4 className="font-bold text-sm">הגשה לישיבת הממשלה</h4>
          <div className="flex gap-1.5"><input className="input flex-1" aria-label="כותרת הצעה לממשלה" maxLength={100} placeholder="הצעה גדולה: הסכם שכר, סבסוד, מכרז…" value={prop[id] ?? ''} onChange={e => setProp({ ...prop, [id]: e.target.value })} /><Btn className="min-h-[44px]" disabled={(prop[id] ?? '').trim().length < 6} onClick={() => { if (apply({ type: 'CAB_PROPOSE', domain: id, title: prop[id] })) setProp({ ...prop, [id]: '' }) }}>הגשה לישיבת הממשלה</Btn></div>
          {mineProps.map(p => <div key={p.id} className="text-[11px] text-tx2" data-testid="my-proposal">• {p.title} · <b className={p.status === 'approved' ? 'text-emerald-300' : p.status === 'rejected' ? 'text-red-300' : ''}>{{ pending: 'ממתינה לישיבה', approved: 'אושרה', rejected: 'נדחתה', pulled: 'ירדה מסדר היום' }[p.status]}</b></div>)}
          <h4 className="font-bold text-sm">החלטת ממשלה משלך</h4>
          <div className="flex gap-1.5"><input className="input flex-1" aria-label="החלטה משלכם" maxLength={200} placeholder={`למשל: ${d.kw[0] ? `תוספת תקציב ל${d.kw[0]}` : 'החלטה'}`} value={custom[id] ?? ''} onChange={e => setCustom({ ...custom, [id]: e.target.value })} /><Btn variant="primary" className="min-h-[44px]" disabled={!canAct || (custom[id] ?? '').trim().length < 6} onClick={() => { if (apply({ type: 'CAB_CUSTOM', domain: id, text: custom[id] })) setCustom({ ...custom, [id]: '' }) }} data-testid="custom-go">החלטה (פעולה)</Btn></div>
          <p className="text-[11px] text-tx2">ההחלטה מוערכת דטרמיניסטית לפי מילות מפתח בתחום המשרד.</p></>}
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
  const ind = g.indicators; const metrics: [string, number, boolean?][] = [['כלכלה', ind.economyCondition], ['ביטחון', ind.securityCondition], ['חברה', ind.socialCohesion], ['יחסי חוץ', ind.intlRelations], ['מחאה', 100 - (ind.socialCohesion + ind.publicTrust) / 2, true]]
  const mainDom = mine.find(x => x !== 'pm') ?? mine[0]
  const lowest = FOREIGN_ACTORS.map(a => ({ name: a.name, v: Math.round(g.nation?.foreign[a.id]?.relation ?? 50) })).sort((x, y) => x.v - y.v)[0]
  const brewN = (k.brewing ?? []).filter(b => !b.done).length
  const repMinistry = rep ? g.government.ministries.find(m => m.id === rep) : null
  return (
    <div className="grid gap-3" data-testid="gov24">
      {view !== 'hub' && <Btn size="sm" className="min-h-[44px] self-start" onClick={() => setView('hub')} data-testid="gov-back">‹ הממשלה</Btn>}
      {g.architect?.active && <button className="card p-2.5 text-sm text-start min-h-[44px] border-amber-500/40" onClick={() => go('architect')} data-testid="gov-architect"><Wrench size={13} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />מצב ארכיטקט פעיל: עריכת משרדים (שם, שר, תחום, ציון, גודל) בכלי במאי ← קבוצת ״ממשלה״</button>}
      {view === 'hub' && <>
        <PageTitle title="הממשלה" sub={`${pmName ? `ראש הממשלה: ${pmName}${pm ? ' (אתם)' : ''}` : 'ללא ממשלה מכהנת'}`} />
        <div className="card p-2 grid grid-cols-5 gap-1 text-center" data-testid="metrics" role="group" aria-label="מדדים לאומיים">
          {metrics.map(([l, v, inv]) => { const good = inv ? 100 - v : v; return <div key={l} className="grid gap-0.5 py-1"><span className="text-[10px] text-tx2 leading-tight">{l}</span><b className={`text-lg ${good >= 65 ? 'text-emerald-300' : good >= 40 ? 'text-amber-300' : 'text-red-300'}`} dir="ltr">{Math.round(v)}</b></div> })}
        </div>
        <div className="flex items-center gap-2 justify-start" data-testid="role-row"><span className="text-sm font-extrabold">{role.roleTitle === 'ח"כ מן השורה' ? 'ח"כ — ללא תיק בממשלה' : role.roleTitle}</span>{(role.isPM || role.ministries.length > 0) && <Badge tone="info">{role.isPM ? 'ראשות הממשלה' : (k.gender === 'f' ? 'שרה בממשלה' : 'שר בממשלה')}</Badge>}</div>
        <div className="grid grid-cols-2 gap-2.5" data-testid="gov-tiles">
          <Tile icon={<FolderOpen size={22} />} title="השולחן שלך" sub={!mine.length ? 'לשרים ורה"מ בלבד' : pend ? `${pend} החלטות ממתינות` : 'השולחן נקי'} dot={pend > 0} locked={!mine.length} tid="tile-desk" onClick={() => setView('desk')} />
          <Tile icon={<Mic size={22} />} title="מסיבת עיתונאים" sub="פעולה אחת" tid="tile-press" onClick={() => go('m-public')} />
          <Tile icon={<PenLine size={22} />} title="החלטה משלך" sub={mine.length ? 'פעולה אחת' : 'לשרים ורה"מ בלבד'} locked={!mine.length} tid="tile-custom" onClick={() => setView('custom')} />
          <Tile icon={<Landmark size={22} />} title="פעולות המשרד" sub={mainDom ? `תפקוד המשרד: ${scoreOf(g, mainDom)}` : 'דורש תיק בממשלה'} locked={!mine.length} tid="tile-actions" onClick={() => setView('actions')} />
          {(() => { const pa = policyAccess(g); const t = pa.economy && pa.security ? 'מדיניות כלכלית וביטחונית' : pa.economy ? 'מדיניות כלכלית' : pa.security ? 'מדיניות ביטחון' : ''; return t ? <Tile icon={<Landmark size={22} />} title={t} sub="הכרעות מדיניות גדולות" tid="tile-policy" onClick={() => setView('policy')} wide /> : null })()}
          <Tile icon={<Handshake size={22} />} title="השותפות" sub={`${g.government.coalitionPartyIds.length} שותפות`} tid="tile-partners" onClick={() => setView('partners')} />
          <Tile icon={<Globe2 size={22} />} title="יחסי חוץ" sub={lowest ? `הכי נמוך: ${lowest.name} ${lowest.v}` : 'אין נתונים'} tid="tile-foreign" onClick={() => setView('foreign')} />
          <Tile icon={<Building2 size={22} />} title="הקבינט" sub="מי מחזיק כל תיק (24 משרדים)" tid="tile-cabinet" onClick={() => setView('cabinet')} />
          <Tile icon={<CalendarClock size={22} />} title="מה מתבשל" sub={brewN ? (brewN === 1 ? "סיפור פעיל אחד" : `${brewN} סיפורים פעילים`) : 'אין כרגע'} tid="tile-brew" onClick={() => setView('brew')} wide />
        </div>
      </>}
      {view === 'desk' && <><PageTitle title="השולחן שלך" />{mine.length ? mine.map(id => deskFor(id, 'dil')) : <Empty>לשרים ורה"מ בלבד.</Empty>}</>}
      {view === 'custom' && <><PageTitle title="החלטה משלך" />{mine.length ? mine.map(id => deskFor(id, 'custom')) : <Empty>לשרים ורה"מ בלבד.</Empty>}</>}
      {view === 'actions' && <><PageTitle title="פעולות המשרד" />{mine.length ? mine.map(id => deskFor(id, 'act')) : <Empty>דורש תיק בממשלה.</Empty>}</>}
      {view === 'policy' && <><PageTitle title="מדיניות" /><PolicyDesk /></>}
      {view === 'partners' && <><PageTitle title="השותפות בקואליציה" />{pmTab.partners}</>}
      {view === 'foreign' && <><PageTitle title="יחסי חוץ" /><Card><ForeignDesk /></Card></>}
      {view === 'cabinet' && <InstitutionsCard />}
      {view === 'brew' && <><PageTitle title="מה מתבשל" /><BrewCard /></>}
      {view === 'cabinet' && <>
        <PageTitle title="הקבינט" sub="24 משרדים · ציון ביצועים 0-100" />
        <div className="chip-scroll" role="tablist" aria-label="קטגוריה">{[['all', 'הכל'], ...Object.entries(C24.cats)].map(([id, l]) => <Btn key={id} size="sm" role="tab" aria-selected={cat === id} data-testid={`cat-${id}`} variant={cat === id ? 'primary' : 'default'} className="min-h-[40px] shrink-0" onClick={() => setCat(id)}>{l}</Btn>)}</div>
        <input className="input" type="search" aria-label="חיפוש משרד או שר" placeholder="חיפוש משרד או שר" value={q} onChange={e => setQ(e.target.value)} data-testid="gov-search" />
        {rows.length === 0 ? <Empty>לא נמצאו משרדים.</Empty> : <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5" data-testid="roster">{rows.map(card)}</ul>}
        <p className="text-[11px] text-tx2">הציון מתעדכן מדי חודש לפי כשירות השר/ה, מצב הממשלה והחלטות. משרדים שאוחדו לא מתעדכנים.</p>
        {pm && <>{pmTab.room}{pmTab.rest}</>}
      </>}
      <Modal open={rep !== null} onClose={() => setRep(null)} title={repMinistry ? `החלפת שר ב${repMinistry.name}` : 'באיזה משרד להחליף שר?'} full>
        {!repMinistry ? <ul className="grid gap-1.5">{g.government.ministries.filter(m => m.active).map(m => <li key={m.id}><button className="card w-full p-2.5 text-start min-h-[48px]" onClick={() => setRep(m.id)}>{m.name}<span className="block text-[11px] text-tx2">{g.politicians.find(p => p.id === m.ministerId)?.name ?? 'לא מאויש'}</span></button></li>)}</ul>
          : <ul className="grid gap-1.5">{g.politicians.filter(p => eligibleForPost(g, p) && p.id !== repMinistry.ministerId).slice(0, 80).map(p => <li key={p.id}><button className="card w-full p-2.5 text-start min-h-[48px]" disabled={!canAct} onClick={() => { if (apply({ type: 'CAB_REPLACE', ministryId: repMinistry.id, politicianId: p.id })) setRep(null) }}><b className="text-sm">{p.name}</b><span className="block text-[11px] text-tx2">{partyOf(p.partyId)?.hebrewName ?? 'ללא מפלגה'} · כשירות {Math.round(p.leadership)}</span></button></li>)}</ul>}
      </Modal>
      <Confirm open={resign} text="להתפטר מראשות הממשלה? הקריירה תסתיים." yes="להתפטר" onNo={() => setResign(false)} onYes={() => { setResign(false); apply({ type: 'CAB_RESIGN' }) }} />
    </div>)
}

function Tile({ icon, title, sub, onClick, tid, dot, locked, wide }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void; tid: string; dot?: boolean; locked?: boolean; wide?: boolean }) {
  return (
    <button className={`card p-3 text-start min-h-[88px] flex items-start gap-2.5 ${wide ? 'col-span-2' : ''} ${locked ? 'opacity-60' : ''}`} onClick={onClick} data-testid={tid}>
      <span className="text-accent shrink-0 mt-0.5" aria-hidden>{icon}</span>
      <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 font-extrabold text-sm leading-snug">{title}{dot && <i className="w-2 h-2 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden />}</span><span className="block text-[11px] text-tx2 leading-snug">{locked && <Lock size={12} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />}{sub}</span></span>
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
function ForeignDesk() {
  const { game: g, apply } = useGame(); const cab = cabOf(g); const allowed = isPM(g) || playerDomains(g).includes('foreign'); const can = (g.career61?.actionsLeft ?? 0) > 0 && allowed
  return (
    <div className="grid gap-2" data-testid="foreign-desk"><h4 className="font-bold text-sm">יחסי חוץ</h4><ForeignPosture />{!allowed && <p className="text-[11px] text-tx2">ביקורים רשמיים: לשר/ת החוץ ולראש הממשלה בלבד.</p>}
      {FOREIGN_ACTORS.map(a => { const r = g.nation?.foreign[a.id]; const last = cab.visits[a.id]; const wait = last !== undefined && cab.month - last < T24.visit.cooldownMonths; return (
        <div key={a.id} className="flex items-center gap-2 border-b border-line/60 pb-1.5"><span className="flex-1 min-w-0 text-sm truncate">{a.name}</span><b dir="ltr" className="text-sm">{Math.round(r?.relation ?? 0)}</b>
          <Btn size="sm" className="min-h-[44px] min-w-[44px]" aria-label={`ביקור רשמי: ${a.name}`} disabled={!can || wait} onClick={() => apply({ type: 'CAB_VISIT', actorId: a.id })} data-testid="visit"><Plane size={16} strokeWidth={1.75} aria-hidden /></Btn></div>) })}
    </div>)
}
