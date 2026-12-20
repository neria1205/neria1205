import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Circle, Lock, Medal } from 'lucide-react'
import { recordWeekly } from '../utils/weeklyHistory'
import { Badge, Btn, Card } from '../components/ui'
import { useGame } from '../store/gameStore'
import { C61, currentTracks } from '../engine/career61'
import { go } from '../utils/useRoute'
import { goalsOf, stageBar, PRG } from '../engine/progress61'

/** Phase C8: where you are on the career ladder, and the 2–3 nearest goals. */
export function ProgressCard() {
  const { game: g } = useGame(); const b = stageBar(g); const goals = goalsOf(g)
  return (
    <div data-testid="progress-card" className="card p-3 grid gap-2">
      <div className="text-[11px] text-tx2 font-bold">סולם קריירה</div>
      <div className="flex items-center gap-2 text-sm font-extrabold flex-wrap"><span data-testid="stage-label">{b.label}</span>{b.next && <><ArrowLeft size={14} strokeWidth={1.75} className="text-accent" aria-hidden /><span className="text-tx2 font-bold">הבא: <span className="text-tx">{b.next}</span></span></>}{!b.next && <span className="text-tx2 font-bold">פסגת הסולם</span>}</div>
      <div className="seg-bar" style={{ gridTemplateColumns: `repeat(${b.total}, minmax(0, 1fr))` }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={b.pct} aria-label="התקדמות בסולם הקריירה">{Array.from({ length: b.total }, (_, i) => <i key={i} className={`block h-2 rounded-full ${i <= b.index ? 'bg-sky-400' : 'bg-white/10'}`} />)}</div>
      {goals.length > 0 && <ul className="grid gap-1.5 text-[13px]" data-testid="goals">{goals.map(x => <li key={x.id} className="flex items-center gap-2">{x.remaining <= 0 ? <CheckCircle2 size={16} strokeWidth={1.75} className="text-sky-400 shrink-0" aria-hidden /> : <Circle size={9} strokeWidth={2} className="text-tx2 shrink-0 mx-[3.5px]" aria-hidden />}<span className={x.remaining <= 0 ? '' : 'text-tx2'}>{x.text}</span></li>)}</ul>}
    </div>)
}
export function AchievementsCard() {
  const { game: g } = useGame(); const have = g.career61?.achievements ?? {}
  return (
    <div data-testid="achievements-card"><Card title={`הישגים (${Object.keys(have).length}/${PRG.achievements.length})`}>
      <ul className="grid gap-1.5 text-xs">{PRG.achievements.map(a => <li key={a.id} className={`flex gap-2 items-center rounded-lg px-2 py-1.5 ${have[a.id] !== undefined ? 'bg-emerald-500/10' : 'bg-white/5 text-tx2'}`} data-done={have[a.id] !== undefined}><span aria-hidden>{have[a.id] !== undefined ? <Medal size={14} strokeWidth={1.75} /> : <Lock size={14} strokeWidth={1.75} />}</span><span><b>{a.label}</b> · {a.text}</span></li>)}</ul>
    </Card></div>)
}

/** Phase 61-D: the tracks the world has put the player on, and the ending screen with a share text. */
export function TracksCard() {
  const { game: g } = useGame(); const k = g.career61!
  const now = currentTracks(g); const reached = k.tracks ?? {}
  const all = Object.keys(C61.tracks.labels)
  return (
    <div data-testid="tracks-card"><Card title="מסלולי קריירה">
      <ul className="flex flex-wrap gap-1.5">{all.map(t => <li key={t}><Badge tone={now.includes(t) ? 'ok' : reached[t] !== undefined ? 'info' : 'mute'}>{reached[t] !== undefined ? (now.includes(t) ? '● ' : '✓ ') : '○ '}{C61.tracks.labels[t]}</Badge></li>)}</ul>
      <p className="text-[11px] text-tx2 mt-2">● המסלול הנוכחי · ✓ מסלול שכבר חציתם · ○ עוד לא. המסלולים נקבעים לפי מה שקורה בעולם, לא לפי כפתור.</p>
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
      {en.highlights.length > 0 && <><div className="text-[11px] font-bold text-tx2 mt-3">רגעי מפתח</div><ul className="text-xs list-disc ps-4 space-y-0.5">{en.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul></>}
      <div className="flex flex-wrap gap-2 mt-3"><Btn variant="primary" className="min-h-[48px]" onClick={share}>שיתוף התוצאה</Btn><Btn className="min-h-[48px]" onClick={() => go('home')}>קריירה חדשה</Btn></div>
      {msg && <p className="text-xs text-tx2 mt-1" role="status">{msg}</p>}
      <p className="text-[11px] text-tx2 mt-2">{en.share}</p>
      <p className="text-[11px] text-tx2 leading-relaxed mt-1">המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים.</p>
    </Card></div>)
}

/** Retirement lives here (not among the monthly moves): a deliberate, confirmed decision. */
export function RetireCard({ canAct, onRetire }: { canAct: boolean; onRetire: () => void }) {
  const [ask, setAsk] = useState(false)
  if (!canAct) return null
  return (
    <div data-testid="retire-card"><Card title="פרישה מהחיים הפוליטיים">
      <p className="text-sm text-tx2 mb-2">מסיימת את הקריירה ומציגה הערכה היסטורית ומורשת. אי אפשר לבטל.</p>
      {!ask ? <Btn className="min-h-[48px]" onClick={() => setAsk(true)} data-testid="retire-open">לפרוש</Btn>
        : <div className="flex gap-2"><Btn variant="danger" className="min-h-[48px] flex-1" onClick={onRetire} data-testid="retire-confirm">כן, לפרוש</Btn><Btn className="min-h-[48px] flex-1" onClick={() => setAsk(false)}>ביטול</Btn></div>}
    </Card></div>)
}
