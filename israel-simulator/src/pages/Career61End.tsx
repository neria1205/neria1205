import { useEffect, useState } from 'react'
import { ArrowLeft, Briefcase, ChevronLeft, CheckCircle2, Circle, Clock, Gavel, Handshake, LogOut, Medal, ScrollText, Shield, TrendingUp, type LucideIcon } from 'lucide-react'
import { recordWeekly } from '../utils/weeklyHistory'
import { Badge, Btn, Card } from '../components/ui'
import { useGame } from '../store/gameStore'
import { C61, currentTracks } from '../engine/career61'
import { go } from '../utils/useRoute'
import { achievementProgress, goalsOf, stageBar, PRG } from '../engine/progress61'
import { gnd } from '../utils/gender'

/** Phase C8: where you are on the career ladder, and the 2–3 nearest goals. */
const GOAL_TO: Record<string, string> = { laws: 'm-bills', pledges: 'm-ach', due: 'm-ach', trust: 'm-public', stage: 'm-party' }
export function ProgressCard() {
  const { game: g } = useGame(); const b = stageBar(g); const goals = goalsOf(g).slice(0, 2)
  return (
    <div data-testid="progress-card" className="card p-3 grid gap-2">
      <div className="flex items-center justify-between"><span className="text-[11px] text-tx2 font-bold">סולם קריירה</span><bdi dir="ltr" className="num text-[11px] text-tx2" data-testid="stage-index">{b.index + 1} / {b.total}</bdi></div>
      <div className="flex items-center gap-2 text-sm font-extrabold flex-wrap"><span data-testid="stage-label">{b.label}</span>{b.next && <><ArrowLeft size={14} strokeWidth={1.75} className="text-accent" aria-hidden /><span className="text-tx2 font-bold">{b.next}</span></>}{!b.next && <span className="text-tx2 font-bold">פסגת הסולם</span>}</div>
      <div className="seg-bar" style={{ gridTemplateColumns: `repeat(${b.total}, minmax(0, 1fr))` }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={b.pct} aria-label="התקדמות בסולם הקריירה">{Array.from({ length: b.total }, (_, i) => <i key={i} className={`block h-2 rounded-full ${i < b.index ? 'bg-sky-400' : i === b.index ? 'bg-sky-300 shadow-[0_0_8px_rgba(56,189,248,.8)]' : 'bg-white/10'}`} />)}</div>
      {goals.length > 0 && <ul className="grid gap-1" data-testid="goals">{goals.map(x => <li key={x.id}><button type="button" onClick={() => go(GOAL_TO[x.id] ?? 'm-ach')} data-testid={`goal-${x.id}`} className="w-full min-h-[44px] flex items-center gap-2 text-[13px] text-start">{x.remaining <= 0 ? <CheckCircle2 size={16} strokeWidth={1.75} className="text-sky-400 shrink-0" aria-hidden /> : <Circle size={9} strokeWidth={2} className="text-tx2 shrink-0 mx-[3.5px]" aria-hidden />}<span className={`flex-1 ${x.remaining <= 0 ? '' : 'text-tx2'}`}>{x.text}</span><ChevronLeft size={15} className="text-tx2 shrink-0" aria-hidden /></button></li>)}</ul>}
    </div>)
}
const ACH_ICON: Record<string, LucideIcon> = { firstLaw: ScrollText, fiveLaws: Gavel, keeper: Handshake, clean: CheckCircle2, trusted: Shield, climber: TrendingUp, minister: Briefcase, dealmaker: Handshake, veteran: Clock }
export function AchievementsCard() {
  const { game: g } = useGame(); const have = g.career61?.achievements ?? {}; const pr = achievementProgress(g)
  return (
    <div data-testid="achievements-card" className="grid gap-2"><h3 className="font-extrabold text-sm">הישגים · <bdi dir="ltr">{Object.keys(have).length}/{PRG.achievements.length}</bdi></h3>
      <ul className="grid grid-cols-2 gap-2.5">{PRG.achievements.map(a => { const done = have[a.id] !== undefined; const p = pr[a.id] ?? { cur: 0, max: 1 }; const I = ACH_ICON[a.id] ?? Medal
        return <li key={a.id} data-done={done} className={`rounded-2xl border p-2.5 grid gap-1.5 ${done ? 'border-amber-400/60 bg-amber-400/10' : 'border-line bg-white/[0.03]'}`}>
          <div className="flex items-start gap-2"><span className={`w-8 h-8 rounded-lg grid place-items-center border shrink-0 ${done ? 'text-amber-300 border-amber-400/50' : 'text-tx2 border-line'}`} aria-hidden><I size={16} strokeWidth={1.75} /></span><div className="min-w-0 flex-1"><b className="text-[13px] leading-tight block">{a.label}</b><span className="text-[11px] text-tx2 leading-snug block">{a.text}</span></div></div>
          {done ? <span className="text-[11px] font-bold text-amber-300 inline-flex items-center gap-1"><CheckCircle2 size={12} aria-hidden />הושלם</span>
            : <div className="flex items-center gap-1.5"><span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr" role="progressbar" aria-valuemin={0} aria-valuemax={p.max} aria-valuenow={p.cur}><i className="block h-full bg-accent rounded-full" style={{ width: `${(p.cur / p.max) * 100}%` }} /></span><span className="text-[11px] tabular-nums text-tx2" dir="ltr">{p.cur}/{p.max}</span></div>}
        </li> })}</ul></div>)
}

/** Phase 61-D: the career ladder as a stepper (MK -> committee -> chair -> minister -> PM) plus side-track pills. */
const LADDER: [string, string][] = [['mk', 'ח"כ'], ['committee', 'חבר/ת ועדה'], ['chair', 'יו"ר ועדה'], ['minister', 'שר/ה'], ['pm', 'רה"מ']]
export function TracksCard() {
  const { game: g } = useGame(); const k = g.career61!
  const now = currentTracks(g); const reached = k.tracks ?? {}
  const idx = Math.max(...LADDER.map(([id], i) => (now.includes(id) || reached[id] !== undefined ? i : 0)))
  const side = ['partyLeader', 'oppLeader', 'founder']
  return (
    <div data-testid="tracks-card"><Card title={<span className="inline-flex items-center gap-1.5"><Briefcase size={16} aria-hidden />מסלולי קריירה</span>}>
      <ol className="flex items-start justify-between" aria-label="סולם הקריירה">{LADDER.map(([id, l0], i) => { const l = gnd(l0, k.gender); return <li key={id} className="flex-1 flex flex-col items-center gap-1 relative">
        {i > 0 && <i className={`absolute top-3 end-1/2 w-full h-0.5 ${i <= idx ? 'bg-accent' : 'bg-white/10'}`} aria-hidden />}
        <span className={`relative z-10 w-6 h-6 rounded-full border-2 grid place-items-center bg-[#0b1120] ${i < idx ? 'border-accent' : i === idx ? 'border-emerald-400 text-emerald-300' : 'border-slate-600'}`}>{i <= idx && <CheckCircle2 size={14} aria-hidden />}</span>
        <span className={`text-[10px] text-center leading-tight ${i <= idx ? 'text-tx1 font-bold' : 'text-tx2'}`}>{l}</span></li> })}</ol>
      <ul className="flex flex-wrap gap-1.5 mt-3">{side.map(t => <li key={t}><Badge tone={now.includes(t) ? 'ok' : reached[t] !== undefined ? 'info' : 'mute'}>{C61.tracks.labels[t]}</Badge></li>)}</ul>
    </Card></div>)
}

export function EndingCard() {
  const { game: g } = useGame(); const k = g.career61!; const en = k.ending; const [msg, setMsg] = useState('')
  useEffect(() => { if (en?.week && en.score !== undefined && !k.directed) recordWeekly({ week: en.week, score: en.score, grade: en.grade, peak: en.peakLabel, date: en.date }, C61.weekly.historyKept) }, [en])
  if (!en) return null
  const share = async () => {
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ text: en.share }); setMsg('שותף') }
      else { await navigator.clipboard.writeText(en.share); setMsg('הועתק ללוח') }
    } catch { setMsg('השיתוף בוטל') }
  }
  return (
    <div data-testid="ending-card"><Card title="סוף הקריירה" className="border-accent/50">
      <div className="text-center py-2"><div className="text-xs text-tx2">{en.reason === 'weekly' ? `אתגר ${en.week} הסתיים` : en.reason === 'lostSeat' ? 'יצאתם מהכנסת' : 'פרשתם מהחיים הפוליטיים'}</div>
        <div className="text-2xl font-black mt-1" data-testid="ending-grade">{en.grade}</div>{!!k.directed && <div className="text-xs text-warn" data-testid="ending-directed">הקריירה כללה התערבות במאי ({k.directed} שינויים)</div>}<div className="text-sm text-tx2">שיא: {en.peakLabel} · {en.points} נקודות</div>{en.score !== undefined && <div className="text-3xl font-black num mt-1" data-testid="weekly-score">{en.score}</div>}</div>
      <dl className="grid grid-cols-2 gap-1.5 text-xs">{en.stats.map(x => <div key={x.label} className="bg-white/5 rounded-lg px-2 py-1.5"><dt className="text-tx2">{x.label}</dt><dd className="font-bold">{x.value}</dd></div>)}</dl>
      {en.legacy && <div data-testid="legacy-card" className="mt-3 rounded-xl border border-accent/40 p-3"><div className="text-[11px] text-tx2">המורשת שלכם</div><div className="font-black text-lg" data-testid="legacy-title">{en.legacy.title}</div><ul className="text-xs mt-1 space-y-0.5">{en.legacy.lines.map(l => <li key={l}>{l}</li>)}</ul>{en.legacy.achievements.length > 0 && <div className="text-xs mt-2"><Medal size={14} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />{en.legacy.achievements.join(' · ')}</div>}</div>}
      {en.report && <div className="mt-3" data-testid="legacy-report"><div className="text-[11px] font-bold text-tx2">דוח מורשת מפורט</div><dl className="grid grid-cols-2 gap-1.5 text-xs mt-1">{en.report.map(x => <div key={x.label} className="bg-white/5 rounded-lg px-2 py-1.5"><dt className="text-tx2">{x.label}</dt><dd className="font-bold num">{x.value}</dd></div>)}</dl>{!!en.arcLines?.length && <ul className="text-xs list-disc ps-4 mt-2 space-y-0.5">{en.arcLines.map((l, i) => <li key={i}>{l}</li>)}</ul>}</div>}
      {en.highlights.length > 0 && <><div className="text-[11px] font-bold text-tx2 mt-3">רגעי מפתח</div><ul className="text-xs list-disc ps-4 space-y-0.5">{en.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul></>}
      <div className="flex flex-wrap gap-2 mt-3"><Btn variant="primary" className="min-h-[48px]" onClick={share}>שיתוף התוצאה</Btn><Btn className="min-h-[48px]" onClick={() => go('home')}>קריירה חדשה</Btn></div>
      {msg && <p className="text-xs text-tx2 mt-1" role="status">{msg}</p>}
      <p className="text-[11px] text-tx2 mt-2">{en.share}</p>
      <p className="text-[11px] text-tx2 leading-relaxed mt-1">המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים.</p>
    </Card></div>)
}

/** Retirement lives here (not among the monthly moves): a deliberate, confirmed decision. Compact row. */
export function RetireCard({ canAct, onRetire }: { canAct: boolean; onRetire: () => void }) {
  const [ask, setAsk] = useState(false)
  if (!canAct) return null
  return (
    <div data-testid="retire-card" className="rounded-xl border border-line bg-white/[0.03] p-3 grid gap-2">
      <div className="flex items-center gap-2"><LogOut size={18} className="text-tx2 shrink-0" aria-hidden /><div className="min-w-0 flex-1"><b className="text-sm block">פרישה מהחיים הפוליטיים</b><span className="text-[11px] text-tx2">מסיימת את הקריירה. אי אפשר לבטל.</span></div>
        {!ask && <Btn size="sm" className="min-h-[44px] shrink-0 !border-rose-500/50 !text-rose-300" onClick={() => setAsk(true)} data-testid="retire-open">לפרוש</Btn>}</div>
      {ask && <div className="flex gap-2"><Btn variant="danger" className="min-h-[48px] flex-1" onClick={onRetire} data-testid="retire-confirm">כן, לפרוש</Btn><Btn className="min-h-[48px] flex-1" onClick={() => setAsk(false)}>ביטול</Btn></div>}
    </div>)
}
