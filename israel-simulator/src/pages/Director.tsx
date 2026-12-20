import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, Lightbulb, Lock, Trophy, Zap } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Modal, PageTitle, SevBadge, Stat } from '../components/ui'
import { EventPanel } from '../components/EventPanel'
import { Report } from '../components/Report'
import { buildBriefing, CAT_LABEL, CATS, chanceOf, costOf, DC, DIR_ACTIONS, targetsOf, type DirActionDef } from '../engine/director'
import { ensureNation } from '../engine/nation'
import { GOAL_LABEL } from '../engine/actors'
import { ACHIEVEMENTS, TIER_LABEL, metricValue, progressOf } from '../engine/objectives'
import { grievance } from '../engine/memory'
import { directorOpsOf } from '../engine/dirstats'
import { formatDate } from '../utils/misc'
import { go } from '../utils/useRoute'
import type { DirDone, DirectorReport } from '../types'
import { ElectionMilestone, LastElectionCard } from './DirElection'

const pct = (p: number | null) => (p === null ? '—' : `${Math.round(p * 100)}%`)

function ReportCard({ r, onClose }: { r: DirectorReport; onClose: () => void }) {
  const sign = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}`
  return (
    <Card title={<span>סיכום חודש {r.month} · {formatDate(r.from)} → {formatDate(r.to)}</span>} className="border-accent/50 mb-4" actions={<Btn size="sm" variant="primary" onClick={onClose}>הבנתי, לחודש הבא <ArrowLeft size={14} /></Btn>}>
      {r.quiet && <div className="text-sm rounded-lg border border-emerald-400/40 bg-emerald-400/10 p-2 mb-2" data-testid="quiet-month"><b>חודש שקט.</b> לא נוצר משבר חדש וההון הפוליטי עלה. זה הזמן לחזק יחסים, לטפל בשותפים לפני שיתעוררו בעיות ולהכין מהלכים.</div>}
      {r.event && <div className="text-xs rounded-lg border border-line bg-white/5 p-2 mb-2"><b>{r.event.chained ? 'תוצאה מאוחרת: ' : 'אירוע חדש: '}</b>{r.event.title} · {r.event.why.join(' · ')}</div>}
      <p className="text-sm font-bold mb-2">{r.headline}{r.stopped && <span className="text-orange-300"> · {r.stopped}</span>}</p>
      {r.objectives && (r.objectives.done.length + r.objectives.expired.length + r.objectives.achievements.length + r.objectives.created.length > 0) && <Sec t="יעדים והישגים">
        <ul className="text-xs space-y-1">{r.objectives.achievements.map(a => <li key={a.id} className="text-emerald-200"><b><Trophy size={14} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />הישג חדש: {a.title}</b> · {a.desc}</li>)}
          {r.objectives.done.map((o, i) => <li key={'d' + i} className="text-emerald-300">✓ יעד הושג: {o.title} (+{o.reward} הון פוליטי)</li>)}
          {r.objectives.expired.map((o, i) => <li key={'e' + i} className="text-orange-300">✗ יעד פג: {o.title}</li>)}
          {r.objectives.created.map((o, i) => <li key={'c' + i} className="text-tx2">+ יעד חדש ({TIER_LABEL[o.tier]}): {o.title}</li>)}</ul></Sec>}
      {(r.directorOps?.length ?? 0) > 0 && <Sec t="פעולות במאי (מחוץ למשחק הרגיל)"><div data-testid="editor-ops" className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/10 p-2"><ul className="text-xs space-y-0.5 list-disc ps-4">{r.directorOps!.map((o, i) => <li key={i}><Badge tone="mute">{o.kind === 'inject' ? 'הזרקה' : o.kind === 'command' ? 'פקודה' : 'עקיפה'}</Badge> {o.text}</li>)}</ul><p className="text-[11px] text-tx2 mt-1">פעולות כאלה אינן עולות פעולות או הון, ואינן נספרות להישגים. עקיפה ישירה מקפיאה את סגירת היעדים והישגים באותו חודש.</p></div></Sec>}
      {r.objectives?.held && <p className="text-xs text-fuchsia-200 mt-2" data-testid="objectives-held">{r.objectives.held}</p>}
      {r.actions.length > 0 && <Sec t="הפעולות שלכם">{r.actions.map((a, i) => <ActionLine key={i} a={a} />)}</Sec>}
      {r.indicators.length > 0 && <Sec t="מה זז במדינה">
        <div className="grid grid-cols-2 gap-1.5 text-xs">{r.indicators.map(x => <div key={x.key} className="flex justify-between gap-2 bg-white/5 rounded-lg px-2 py-1"><span>{x.label}</span><span className={`num font-bold ${x.after >= x.before ? 'text-emerald-300' : 'text-red-300'}`}>{Math.round(x.before)} → {Math.round(x.after)} ({sign(x.after - x.before)})</span></div>)}</div></Sec>}
      {(r.benefited.length > 0 || r.harmed.length > 0) && <Sec t="מי הרוויח ומי הפסיד">
        <ul className="text-xs space-y-1">{r.benefited.map(b => <li key={'b' + b.id}><span className="text-emerald-300 font-bold">▲ {b.name}</span> · {b.text}</li>)}{r.harmed.map(b => <li key={'h' + b.id}><span className="text-red-300 font-bold">▼ {b.name}</span> · {b.text}</li>)}</ul></Sec>}
      {r.events.length > 0 && <Sec t="אירועים">{r.events.map((e, i) => <div key={i} className="text-xs flex flex-wrap items-center gap-1.5"><Badge tone={e.kind === 'new' ? 'warn' : 'ok'}>{e.kind === 'new' ? 'חדש' : 'נסגר'}</Badge>{e.title}{e.kind === 'new' && <SevBadge s={e.severity} />}</div>)}</Sec>}
      {(r.moves?.length ?? 0) > 0 && <Sec t="מהלכים של שחקנים (פעלו בעצמם)"><ul className="text-xs space-y-1">{r.moves!.map((m, i) => <li key={i}><Badge tone={m.ok ? 'ok' : 'warn'}>{GOAL_LABEL[m.goal]}</Badge> {m.text}</li>)}</ul></Sec>}
      {r.relations.length > 0 && <Sec t="יחסים שהשתנו (זיכרון פוליטי)"><ul className="text-xs space-y-0.5 list-disc ps-4">{r.relations.map((x, i) => <li key={i}>{x}</li>)}</ul></Sec>}
      {r.world.length > 0 && <Sec t="מה העולם עשה בעצמו"><ul className="text-xs space-y-0.5 list-disc ps-4 text-tx2">{r.world.map((x, i) => <li key={i}>{x}</li>)}</ul></Sec>}
      {r.carry.length > 0 && <Sec t="ממשיך לחודש הבא"><ul className="text-xs space-y-0.5 list-disc ps-4 text-orange-200">{r.carry.map((x, i) => <li key={i}>{x}</li>)}</ul></Sec>}
    </Card>
  )
}
const Sec = ({ t, children }: { t: string; children: React.ReactNode }) => <div className="mt-3"><div className="text-[11px] font-bold text-tx2 mb-1">{t}</div><div className="space-y-1">{children}</div></div>
function ActionLine({ a }: { a: DirDone }) {
  return (
    <div className="text-xs bg-white/5 rounded-lg px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-1.5"><b>{a.label}{a.targetLabel ? ` · ${a.targetLabel}` : ''}</b>
        {a.ok === null ? <Badge tone="info">בוצע</Badge> : <Badge tone={a.ok ? 'ok' : 'bad'}>{a.ok ? 'הצליח' : 'נכשל'}{a.chance !== null ? ` (סיכוי ${pct(a.chance)})` : ''}</Badge>}</div>
      <div className="text-tx2">{a.text}</div>
      {a.changes.length > 0 && <div className="text-[11px] text-tx2 mt-0.5">{a.changes.join(' · ')}</div>}
    </div>
  )
}

function Fold({ id, title, summary, open, onToggle, children, className = '', tone = '' }: { id: string; title: React.ReactNode; summary?: React.ReactNode; open: boolean; onToggle: () => void; children: React.ReactNode; className?: string; tone?: string }) {
  return (
    <section id={id} data-testid={`fold-${id}`} className={`card mb-4 scroll-mt-16 ${tone} ${className}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-center justify-between gap-2 p-3 min-h-[52px] text-start">
        <span className="min-w-0"><span className="block font-bold text-sm">{title}</span>{!open && summary && <span className="block text-xs text-tx2 truncate">{summary}</span>}</span>
        <span className="text-accent text-sm shrink-0" aria-hidden>{open ? '▲' : '▼'}</span></button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </section>)
}
function ObjectivesCard({ onHelp, fold, onFold }: { onHelp: (act: string) => void; fold: boolean; onFold: () => void }) {
  const { game: g } = useGame(); const d = g.director!; const objs = d.objectives ?? []
  const [open, setOpen] = useState(false); const [allObjs, setAllObjs] = useState(false)
  const unlocked = Object.keys(d.achievements ?? {}).length
  return (
    <div data-testid="objectives"><Fold id="sec-objectives" title={`יעדים והישגים (${objs.length} פעילים · ${unlocked}/${ACHIEVEMENTS.length} הישגים)`} summary={objs[0] ? `הקרוב: ${objs[0].title}` : 'אין יעד פעיל כרגע'} open={fold} onToggle={onFold}>
      {objs.length === 0 && <p className="text-sm text-tx2">אין יעד פעיל כרגע: המצב יציב. יעדים חדשים נולדים כשמשהו משתנה.</p>}
      <div className="space-y-2">{(['short', 'medium', 'long'] as const).flatMap(tier => objs.filter(o => o.tier === tier)).slice(0, allObjs ? 99 : 3).map(o => { const pr = progressOf(g, o); const left = o.deadlineMonth - d.month
        return (
          <div key={o.id} className="rounded-xl border border-line p-2.5" data-testid="objective">
            <div className="flex flex-wrap items-center gap-1.5"><Badge tone={o.tier === 'short' ? 'warn' : o.tier === 'medium' ? 'info' : 'ok'}>{TIER_LABEL[o.tier]}</Badge><b className="text-sm">{o.title}</b></div>
            <div className="text-xs text-tx2 mt-0.5">{o.why}</div>
            <div className="h-1.5 rounded bg-white/10 mt-1.5" role="progressbar" aria-valuenow={Math.round(pr.frac * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-1.5 rounded bg-accent" style={{ width: `${Math.round(pr.frac * 100)}%` }} /></div>
            <div className="text-[11px] text-tx2 mt-1 flex flex-wrap gap-x-3"><span>כעת {Math.round(pr.value * 10) / 10}{o.op === '+=' ? ` (מבוסס על ${Math.round(o.baseline * 10) / 10}, נדרש +${o.target})` : ` · יעד ${o.target}`}</span><span>{left > 0 ? `נותרו ${left} חודשים` : 'חודש אחרון'}</span></div>
            {o.helpers.length > 0 && <div className="flex flex-wrap gap-1.5 mt-1.5">{o.helpers.map(h => { const def = DIR_ACTIONS.find(x => x.id === h); return def ? <button key={h} onClick={() => onHelp(h)} className="px-2 py-1 rounded-full border border-line text-[11px] min-h-[40px] hover:border-accent">{def.label}</button> : null })}</div>}
          </div>) })}</div>
      {objs.length > 3 && <button className="mt-2 text-sm font-bold text-accent min-h-[44px]" onClick={() => setAllObjs(!allObjs)}>{allObjs ? 'הצג פחות יעדים' : `הצג את כל היעדים (${objs.length})`}</button>}
      <button className="mt-1 text-sm font-bold text-accent min-h-[44px]" onClick={() => setOpen(!open)} aria-expanded={open}>הישגים ({unlocked}/{ACHIEVEMENTS.length}) {open ? '▲' : '▼'}</button>
      {open && <ul className="mt-1 space-y-1.5" data-testid="achievements">{ACHIEVEMENTS.map(a => { const got = d.achievements?.[a.id]; const v = Math.min(a.target, metricValue(g, a.metric))
        return <li key={a.id} className={`text-xs rounded-lg p-2 ${got ? 'bg-emerald-400/10 border border-emerald-400/40' : 'bg-white/5'}`}><b>{got ? <Trophy size={14} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden /> : <Lock size={12} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />}{a.title}</b> · {a.desc}{!got && <span className="text-tx2"> ({Math.round(v)}/{a.target})</span>}{got && <span className="text-emerald-200"> · חודש {got.month}</span>}</li> })}</ul>}
    </Fold></div>)
}

function ActorsCard({ fold, onFold }: { fold: boolean; onFold: () => void }) {
  const { game: g, apply } = useGame(); const [all, setAll] = useState(false)
  const ags = Object.values(g.director?.agendas ?? {}); if (!ags.length) return null
  const nm = (id?: string) => g.politicians.find(p => p.id === id)?.name
  const shown = all ? ags : ags.slice(0, 5)
  const hot = ags.filter(a => a.goal === 'retaliate' || a.goal === 'topple').length
  return (
    <Fold id="sec-actors" title={`שחקנים מרכזיים (${ags.length})`} summary={hot ? `${hot} פועלים נגדכם` : 'אף אחד לא פועל נגדכם כרגע'} open={fold} onToggle={onFold}>
      <p className="text-xs text-tx2 mb-2">כל מנהיג/ה פועל/ת לפי יעד שנגזר מהמצב ומהזיכרון שלו/ה. אתם יכולים להשפיע עליהם, אבל הם לא ממתינים לכם.</p>
      <div className="space-y-2">{shown.map(a => { const lead = g.politicians.find(p => p.id === a.personId); const party = g.parties.find(p => p.id === a.partyId); if (!lead || !party) return null
        const gr = grievance(lead); const mem = [...(lead.memory ?? [])].sort((x, y) => y.weight - x.weight)[0]
        return (
          <details key={a.personId} className="rounded-xl border border-line p-2.5" data-testid="actor">
            <summary className="cursor-pointer min-h-[40px] flex flex-wrap items-center gap-x-2 gap-y-0.5"><b className="text-sm">{lead.name}</b><span className="text-xs text-tx2">{party.shortName}</span><Badge tone={a.goal === 'retaliate' ? 'bad' : a.goal === 'support' ? 'ok' : 'info'}>{GOAL_LABEL[a.goal]}</Badge></summary>
            <div className="text-xs mt-2 space-y-1">
              <div><b>למה: </b>{a.reason}</div>
              {lead.ambitions && <div><b>יעד ארוך טווח: </b>{lead.ambitions}</div>}
              <div className="flex flex-wrap gap-x-4"><span><b>יריב/ה: </b>{nm(a.rivalId) ?? '—'}</span><span><b>בעל/ת ברית: </b>{nm(a.allyId) ?? '—'}</span></div>
              <div><b>יחס אליכם: </b>{gr >= 3 ? 'טינה' : gr <= -2 ? 'רצון טוב' : 'ניטרלי'}{mem ? ` · זוכר/ת: ${mem.text}` : ''}</div>
              {a.lastMove && <div className={a.lastMove.ok ? 'text-emerald-200' : 'text-orange-200'}><b>מהלך אחרון: </b>{a.lastMove.text}</div>}
              <Btn size="sm" onClick={() => apply({ type: 'DIRECTOR_ACT', act: 'meetLeader', target: party.id })} disabled={(g.director?.actionsLeft ?? 0) <= 0}>פגישה אישית</Btn>
            </div>
          </details>) })}</div>
      {ags.length > 5 && <Btn size="sm" variant="ghost" className="mt-2" onClick={() => setAll(!all)}>{all ? 'הצג פחות' : `הצג את כולם (${ags.length})`}</Btn>}
      <p className="text-[11px] text-tx2 mt-3 leading-relaxed">המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים.</p>
    </Fold>)
}

export default function Director() {
  const { game: g, apply, report } = useGame()
  const d = g.director
  const [pick, setPick] = useState<{ def: DirActionDef; target?: string } | null>(null)
  const [cat, setCat] = useState<string | null>(null)
  const [hideRep, setHideRep] = useState<number>(0)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [fold, setFold] = useState({ obj: false, actors: false, sched: false, ed: false })
  const tog = (k: keyof typeof fold) => setFold(f => ({ ...f, [k]: !f[k] }))
  const jump = (id: string, k?: keyof typeof fold) => { if (k) setFold(f => ({ ...f, [k]: true })); setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) }
  const started = useRef(false)
  const canRun = g.phase === 'simulation' && !g.career61
  useEffect(() => { if (canRun && !d && !started.current) { started.current = true; apply({ type: 'DIRECTOR_START' }) } }, [canRun, d, apply])
  const b = useMemo(() => (d ? buildBriefing(g) : null), [g, d])
  if (g.career61) return <Card title="החודש"><p className="text-sm text-tx2">במצב קריירה משחקים בלולאה החודשית של השחקן (לשונית "החודש שלי").</p></Card>
  if (d && (g.phase === 'campaign' || g.phase === 'formation')) return <ElectionMilestone />
  if (g.phase !== 'simulation') return (<><PageTitle title="החודש" sub="הלולאה החודשית פועלת בשלב סימולציית הממשלה" /><Card><p className="text-sm text-tx2 mb-3">כרגע המשחק בשלב "{g.phase === 'campaign' ? 'קמפיין בחירות' : g.phase === 'election' ? 'הגדרת בחירות' : 'הקמת ממשלה'}".</p><Btn variant="primary" onClick={() => go(g.phase === 'formation' ? 'coalition' : 'elections')}>להמשך השלב</Btn></Card></>)
  if (!d || !b) return <div className="text-tx2 py-10 text-center">פותח את החודש…</div>
  const n = ensureNation(g); const pending = g.events.find(e => e.id === g.currentEventId)?.status === 'pending'
  const showRep = d.report && hideRep !== d.month
  const rem = d.actionsLeft
  const edOps = directorOpsOf(g)
  const upcoming = [g.settings.electionDate ? `בחירות: ${formatDate(g.settings.electionDate)}` : null, !g.economy.budgetApproved ? 'תקציב ממתין לאישור' : null].filter(Boolean)
  const doPick = (def: DirActionDef, target?: string) => setPick({ def, target: target ?? (def.target === 'none' ? undefined : targetsOf(g, def)[0]?.id) })
  const ch = pick ? chanceOf(g, pick.def, pick.target) : null
  const cost = pick ? costOf(pick.def) : 0
  return (<>
    <PageTitle title={`חודש ${d.month}`} sub={`${formatDate(g.currentDate)} · כנסת ${g.currentKnesset}`}
      right={<div className="flex items-center gap-2 text-sm"><Badge tone={rem > 0 ? 'info' : 'warn'}>פעולות: <span className="num">{rem}/{d.actionsMax}</span></Badge><Badge tone={n.capital < DC.opportunity.lowCapital ? 'warn' : 'info'}>הון פוליטי: <span className="num">{Math.round(n.capital * 10) / 10}</span></Badge>{edOps.length > 0 && <Badge tone="mute"><span data-testid="editor-badge">פעולות במאי: <span className="num">{edOps.length}</span></span></Badge>}</div>} />
    <LastElectionCard />
    {showRep && <ReportCard r={d.report!} onClose={() => setHideRep(d.month)} />}
    <nav aria-label="קפיצה בין אזורים" data-testid="jump" className="chip-scroll mb-3 -mx-1 px-1">
      {pending || b.urgent.length > 0 ? <button className="chip !min-h-[40px] shrink-0" onClick={() => jump('sec-urgent')}>דחוף</button> : null}
      <button className="chip !min-h-[40px] shrink-0" onClick={() => jump('sec-actions')}>פעולות ({rem})</button>
      <button className="chip !min-h-[40px] shrink-0" onClick={() => jump('sec-objectives', 'obj')}>יעדים</button>
      <button className="chip !min-h-[40px] shrink-0" onClick={() => jump('sec-actors', 'actors')}>שחקנים</button>
      <button className="chip !min-h-[40px] shrink-0" onClick={() => jump('sec-ed', 'ed')}>כלי במאי</button></nav>
    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
      {b.national.map(x => <div key={x.id}><Stat label={x.label} value={x.value} suffix={x.suffix} tone={x.tone} delta={x.delta} />{x.note && <div className="text-[10px] text-tx2 px-1 mt-0.5">{x.note}</div>}</div>)}
    </div>
    {b.urgent.length > 0 && <Card id="sec-urgent" title={<span className="flex items-center gap-1.5"><Zap size={16} className="text-orange-300" />דחוף</span>} className="mb-4 border-orange-400/40">
      <ul className="space-y-1.5 text-sm">{b.urgent.map((u, i) => <li key={i} className="flex items-center justify-between gap-2"><span>{u.text}</span>{u.route && u.kind !== 'event' && <Btn size="sm" onClick={() => go(u.route!)}>לטיפול</Btn>}</li>)}</ul></Card>}
    {pending && <div className="mb-4"><EventPanel /></div>}
    {report && !pending && <Card title="תוצאות ההחלטה האחרונה" className="mb-4"><Report r={report} game={g} /></Card>}
    {b.developments.length > 0 && <Card title="מה קרה בעולם" className="mb-4"><ul className="text-sm space-y-1 list-disc ps-5">{b.developments.map((x, i) => <li key={i}>{x}</li>)}</ul></Card>}
    <ObjectivesCard fold={fold.obj} onFold={() => tog('obj')} onHelp={h => { const def = DIR_ACTIONS.find(x => x.id === h); if (def && rem > 0) doPick(def) }} />
    {b.opportunities.length > 0 && <Card title={<span className="flex items-center gap-1.5"><Lightbulb size={16} className="text-yellow-300" />כדאי לשקול החודש</span>} className="mb-4">
      <div className="space-y-2">{b.opportunities.map((o, i) => { const def = DIR_ACTIONS.find(x => x.id === o.act)!; return (
        <div key={i} className="flex items-center justify-between gap-2 bg-white/5 rounded-lg p-2"><div className="text-sm min-w-0">{o.text}<div className="text-[11px] text-tx2">{def.label}</div></div><Btn size="sm" variant="primary" className="shrink-0 whitespace-nowrap" disabled={rem <= 0} onClick={() => doPick(def, o.target)}>בצע</Btn></div>) })}</div></Card>}
    <Card id="sec-actions" title={`פעולות (${rem} נותרו)`} className="mb-4 scroll-mt-16">
      <div className="flex flex-wrap gap-1.5 mb-3">{CATS.map(c => <button key={c} onClick={() => setCat(cat === c ? null : c)} className={`px-3 py-1.5 rounded-full text-xs font-bold border min-h-[44px] ${cat === c ? 'border-accent bg-accent/15 text-accent' : 'border-line text-tx2'}`}>{CAT_LABEL[c]}</button>)}</div>
      {cat ? <div className="grid gap-2 sm:grid-cols-2">{DIR_ACTIONS.filter(a => a.cat === cat).map(a => { const cst = costOf(a); const can = rem > 0 && n.capital >= cst; return (
        <button key={a.id} disabled={!can} onClick={() => doPick(a)} className={`text-start p-3 rounded-xl border border-line min-h-[64px] ${can ? 'hover:border-accent' : 'opacity-50'}`}>
          <div className="font-bold text-sm">{a.label}</div><div className="text-xs text-tx2 mt-0.5">{a.hint}</div>
          <div className="text-[11px] mt-1 text-tx2">עלות: פעולה אחת{cst ? ` + ${cst} הון` : ''}{a.base !== undefined ? ` · סיכוי בסיס ${pct(a.base)}` : ' · ללא סיכון'}</div></button>) })}</div>
        : <p className="text-sm text-tx2">בחרו קטגוריה כדי לראות את הפעולות הזמינות. כל פעולה עולה פעולה אחת מהתקציב החודשי, ולעיתים גם הון פוליטי.</p>}
    </Card>
    <ActorsCard fold={fold.actors} onFold={() => tog('actors')} />
    {d.done.length > 0 && <Card title="בוצע החודש" className="mb-4"><div className="space-y-1.5">{d.done.map((a, i) => <ActionLine key={i} a={a} />)}</div></Card>}
    <Fold id="sec-sched" title={<span className="flex items-center gap-1.5"><CalendarDays size={16} />לוח זמנים והגדרות</span>} summary={`${formatDate(g.currentDate)} · סיום החודש מקדם ${DC.ticksPerMonth} שבועות`} open={fold.sched} onToggle={() => tog('sched')}>      <div className="text-sm text-tx2 flex flex-wrap gap-x-4 gap-y-1"><span>החודש הנוכחי: {formatDate(g.currentDate)}</span>{upcoming.map((u, i) => <span key={i}>{u}</span>)}<span>סיום החודש מקדם {DC.ticksPerMonth} שבועות</span></div>
      <label className="flex items-center gap-2 text-xs text-tx2 mt-2"><input type="checkbox" checked={d.advanced} onChange={e => apply({ type: 'DIRECTOR_ADVANCED', on: e.target.checked })} />מצב מתקדם: הצגת בקרת זמן שבועית (עוקף את מגבלת החודש)</label>
    </Fold>
    <Fold id="sec-ed" tone="border-fuchsia-400/30" title="כלי במאי (לא חלק מהמשחק הרגיל)" summary={edOps.length ? `${edOps.length} פעולות במאי החודש` : 'פעולות במאי אינן עולות פעולות ולא נספרות להישגים'} open={fold.ed} onToggle={() => tog('ed')}>      <p className="text-xs text-tx2 leading-relaxed" data-testid="editor-note">הפעולות למעלה הן המשחק: הן עולות פעולות והון, תלויות בסיכוי ונספרות ליעדים ולהישגים. כלי הבמאי (ארכיטקט ופקודות) משנים את העולם ישירות או מזריקים אירועים, בלי עלות ובלי סיכון. הם מסומנים ביומן ובדוח החודשי, ועקיפה ישירה מקפיאה את סגירת היעדים והישגים באותו חודש.</p>
      {edOps.length > 0 && <ul className="text-xs mt-2 space-y-0.5 list-disc ps-5">{edOps.slice(-4).map((o, i) => <li key={i}>{o.text}</li>)}</ul>}
      <Btn size="sm" className="mt-2" onClick={() => go('architect')}>לכלי הבמאי</Btn></Fold>
    <div className="sticky bottom-[72px] lg:bottom-2 z-10 flex justify-center pb-1"><Btn variant="primary" className="shadow-lg min-h-[48px] px-6" onClick={() => (rem > 0 || pending ? setConfirmEnd(true) : apply({ type: 'DIRECTOR_END_MONTH' }, undefined))}>סיום חודש {d.month} · {rem} פעולות נותרו <ArrowLeft size={16} /></Btn></div>
    <div className="h-20 lg:hidden" aria-hidden />

    <Modal open={!!pick} onClose={() => setPick(null)} title={pick?.def.label ?? ''}>
      {pick && ch && <div className="space-y-3">
        <p className="text-sm text-tx2">{pick.def.hint}</p>
        {pick.def.target !== 'none' && <div><label className="label" htmlFor="dt">יעד</label><select id="dt" className="input" value={pick.target} onChange={e => setPick({ ...pick, target: e.target.value })}>{targetsOf(g, pick.def).map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>}
        <div className="text-sm"><b>עלות:</b> פעולה אחת{cost ? ` + ${cost} הון פוליטי` : ''} · <b>סיכוי הצלחה:</b> {ch.p === null ? 'ללא סיכון (השפעה הדרגתית)' : pct(ch.p)}</div>
        {ch.factors.length > 0 && <details className="text-xs"><summary className="cursor-pointer text-accent font-bold">למה זה הסיכוי?</summary><ul className="mt-1 space-y-0.5">{ch.factors.map((f, i) => <li key={i} className="flex justify-between gap-2"><span>{f.label}</span><span className={`num font-bold ${f.d >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{f.d > 0 ? '+' : ''}{Math.round(f.d * 100)}%</span></li>)}</ul></details>}
        {pick.def.nation && <p className="text-xs text-tx2">השפעה הדרגתית: תוצאות בחודשים הקרובים.</p>}
        <div className="flex gap-2 justify-end"><Btn onClick={() => setPick(null)}>ביטול</Btn>
          <Btn variant="primary" disabled={rem <= 0 || n.capital < cost || (pick.def.target !== 'none' && !pick.target)} onClick={() => { const p = pick; if (apply({ type: 'DIRECTOR_ACT', act: p.def.id, target: p.target })) setPick(null) }}>בצע</Btn></div>
      </div>}
    </Modal>
    <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} title="לסיים את החודש?">
      <div className="space-y-3 text-sm">
        {rem > 0 && <p>נשארו לכם <b>{rem}</b> פעולות שלא ינוצלו. הן לא עוברות לחודש הבא.</p>}
        {pending && <p className="text-orange-200">יש אירוע שממתין להחלטה. אם תתקדמו, הוא יישאר פתוח והמשבר ימשיך להחמיר.</p>}
        <div className="flex gap-2 justify-end"><Btn onClick={() => setConfirmEnd(false)}>חזרה</Btn><Btn variant="primary" onClick={() => { setConfirmEnd(false); apply({ type: 'DIRECTOR_END_MONTH' }) }}>סיים חודש</Btn></div>
      </div>
    </Modal>
  </>)
}
