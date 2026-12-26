import { useState } from 'react'
import { Check, ChevronLeft, Circle, MessageCircle, Target, TrendingDown, TrendingUp, Minus, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { go } from '../utils/useRoute'
import { taskDone } from '../engine/tasks61'
import { FOCUS, headlineRisks, inboxMessages, momentum, monthFocus, type Tone } from '../engine/focus61'
import { buzz } from '../utils/haptics'

const TONE: Record<Tone, string> = { ok: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300', warn: 'border-amber-500/50 bg-amber-500/10 text-amber-300', bad: 'border-rose-500/50 bg-rose-500/10 text-rose-300', info: 'border-accent/50 bg-accent/10 text-accent' }

/** Momentum badge + headline-risk chips (the same signals the month-end edition shows). */
export function PulseChips() {
  const { game: g } = useGame(); const m = momentum(g); const risks = headlineRisks(g)
  const M: LucideIcon = m.dir === 'up' ? TrendingUp : m.dir === 'down' ? TrendingDown : Minus
  return (
    <div className="flex flex-wrap gap-1.5" data-testid="pulse-chips">
      <span className={`stat-chip border ${m.dir === 'up' ? TONE.ok : m.dir === 'down' ? TONE.bad : 'border-line bg-white/5 text-tx2'}`} data-testid="momentum-chip" data-dir={m.dir}><M size={13} strokeWidth={1.75} aria-hidden />מומנטום {m.dir === 'up' ? 'עולה' : m.dir === 'down' ? 'יורד' : 'יציב'}</span>
      {risks.map(x => <span key={x.id} className={`stat-chip border ${TONE[x.tone]}`} data-testid="risk-chip-month"><TriangleAlert size={12} strokeWidth={1.75} aria-hidden />סיכון כותרת: {x.label}</span>)}
    </div>)
}

/** "מוקד החודש": the single most useful thing to do right now. */
export function FocusCard({ onDecision }: { onDecision: () => void }) {
  const { game: g } = useGame(); const f = monthFocus(g)
  const click = () => { buzz('tap'); if (f.to === '#decision') onDecision(); else if (f.to) go(f.to) }
  return (
    <button className={`card focus-card p-3 text-start min-h-[64px] flex items-center gap-3 border ${TONE[f.tone].split(" ")[0]}`} data-testid="month-focus" data-focus={f.id} onClick={click} disabled={!f.to && f.id !== 'end'}>
      <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 border ${TONE[f.tone]}`} aria-hidden><Target size={18} strokeWidth={1.75} /></span>
      <span className="min-w-0 flex-1"><span className="block text-[11px] text-tx2 font-bold">מוקד החודש</span><b className="block text-[15px] leading-tight">{f.title}</b><span className="block text-xs text-tx2 truncate">{f.sub}</span></span>
      {f.to && <ChevronLeft size={18} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden />}
    </button>)
}

/** "יומן החודש": three slots (meeting / law / post) as one compact strip. */
export function MonthStrip() {
  const { game: g } = useGame()
  const slots = [['meet', 'פגישה', 'm-public', 'task-meet'], ['law', 'חוק או הצבעה', 'm-bills', 'task-law'], ['post', 'פוסט', 'm-public', 'task-post']] as const
  const n = slots.filter(([t]) => taskDone(g, t)).length
  return (
    <section aria-label="יומן החודש" data-testid="month-tasks" className="grid gap-2">
      <div className="flex items-center justify-between"><h2 className="font-extrabold text-lg">יומן החודש</h2><span className="text-sm text-tx2" data-testid="tasks-count"><bdi dir="ltr">{n} מתוך 3</bdi></span></div>
      <div className="grid grid-cols-3 gap-2">
        {slots.map(([t, label, to, tid]) => { const done = taskDone(g, t); return (
          <button key={t} className={`card p-2 min-h-[72px] flex flex-col items-center justify-center gap-1.5 text-center ${done ? 'border-emerald-500/50 bg-emerald-500/10' : ''}`} data-testid={tid} data-done={done} onClick={() => { buzz('tap'); go(to) }}>
            <span className={`w-8 h-8 rounded-full grid place-items-center border ${done ? 'bg-emerald-500 border-emerald-400 text-white' : 'border-line text-tx2'}`} aria-hidden>{done ? <Check size={16} strokeWidth={2.25} /> : <Circle size={14} strokeWidth={1.75} />}</span>
            <b className={`text-[12px] leading-tight ${done ? 'text-tx2' : ''}`}>{label}</b>
            <span className="text-[10px] text-tx2">{done ? 'בוצע' : 'פתוח'}</span>
          </button>) })}
      </div>
    </section>)
}

/** WhatsApp-style inbox: advisor tips and pledge reminders as chat bubbles. */
export function Inbox() {
  const { game: g } = useGame(); const [all, setAll] = useState(false)
  const msgs = inboxMessages(g); if (!msgs.length) return null
  const shown = all ? msgs : msgs.slice(0, FOCUS.messages.collapsed)
  return (
    <section aria-label="הודעות" data-testid="inbox" className="card p-3 grid gap-2">
      <h2 className="font-extrabold text-sm flex items-center gap-1.5"><MessageCircle size={16} strokeWidth={1.75} aria-hidden />הודעות <span className="stat-chip border border-line bg-white/5 text-tx2">{msgs.length}</span></h2>
      <ul className="grid gap-2">{shown.map(m => (
        <li key={m.id} className="flex items-end gap-2" data-testid="inbox-msg">
          <span className="w-8 h-8 rounded-full grid place-items-center shrink-0 bg-white/10 border border-line text-[12px] font-bold" aria-hidden>{[...m.from][0]}</span>
          <button className={`text-start rounded-2xl rounded-es-sm px-3 py-2 min-h-[44px] max-w-[85%] border ${TONE[m.tone]}`} onClick={() => m.to && go(m.to)}>
            <span className="block text-[11px] font-bold opacity-90">{m.from}</span><span className="block text-sm text-tx leading-snug">{m.text}</span></button>
        </li>))}</ul>
      {msgs.length > FOCUS.messages.collapsed && <button className="text-xs text-accent min-h-[40px] justify-self-start" data-testid="inbox-more" onClick={() => setAll(v => !v)}>{all ? 'הסתר' : `עוד ${msgs.length - FOCUS.messages.collapsed} הודעות`}</button>}
    </section>)
}
