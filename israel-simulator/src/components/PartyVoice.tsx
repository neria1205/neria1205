import { useState } from 'react'
import { Mic, UserPlus, Video, Newspaper, Send, Lock, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { SPEECH, speechBlocked, speechDone, type Kind } from '../engine/speech61'

/** "הסברה": compact party PR cards (one engine action each, shared speech61 outcome). */
const chip = 'inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap'
const UP = `${chip} text-emerald-300 bg-emerald-500/10 border-emerald-500/40`; const DOWN = `${chip} text-red-300 bg-red-500/10 border-red-500/40`; const MUTE = `${chip} text-tx2 bg-white/5 border-line`
interface Def { kind: Kind; Icon: LucideIcon; tone: string; sub?: string; chips: [string, string][]; topic?: boolean; free?: boolean }
const DEFS: Def[] = [
  { kind: 'convention', Icon: Mic, tone: 'text-sky-300 bg-sky-500/10 border-sky-500/30', chips: [[UP, 'קרבה ליו"ר +'], [UP, 'מחנה +']], topic: true },
  { kind: 'recruit', Icon: UserPlus, tone: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', sub: 'גיוס מתפקדים חדשים לפריימריז', chips: [[UP, 'מתפקדים ++'], [UP, 'כוח פנימי +']] },
  { kind: 'video', Icon: Video, tone: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', sub: 'סרטון ממומן לרשתות ולבוחרים צעירים', chips: [[UP, 'הכרות +4'], [DOWN, '₪3K−']] },
  { kind: 'article', Icon: Newspaper, tone: 'text-amber-300 bg-amber-500/10 border-amber-500/30', sub: 'קידום פרופיל אישי בעיתונות ובאתרים', chips: [[UP, 'מוניטין +2.5'], [MUTE, 'סיכון קל']] },
  { kind: 'message', Icon: Send, tone: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30', sub: 'עדכון ישיר לרשימת התפוצה של המטה', chips: [[UP, 'נאמנות פעילים +'], [MUTE, 'חינם · פעם בחודש']], free: true },
]
export function PartyVoice() {
  const { game: g, apply } = useGame(); const [topic, setTopic] = useState('economy')
  return (
    <div className="grid gap-2.5" data-testid="party-voice">
      {DEFS.map(d => {
        const why = speechBlocked(g, d.kind); const done = speechDone(g, d.kind); const label = SPEECH.kinds[d.kind].label
        return (
          <section key={d.kind} className="card p-3 grid gap-2" data-testid={`speech-${d.kind}`}>
            <div className="flex items-start gap-3"><span className={`w-11 h-11 rounded-xl grid place-items-center border shrink-0 ${d.tone}`} aria-hidden><d.Icon size={22} strokeWidth={1.75} /></span>
              <div className="min-w-0 flex-1"><b className="text-base leading-tight block">{label}</b>{d.sub && <p className="text-xs text-tx2 leading-snug mt-0.5">{d.sub}</p>}
                {d.topic && <label className="flex items-center gap-2 mt-1 text-[11px] text-tx2">נושא<select aria-label="נושא הנאום" className="input !min-h-[36px] !py-1 flex-1" value={topic} onChange={e => setTopic(e.target.value)}>{Object.entries(SPEECH.topics).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>}</div></div>
            <div className="flex items-end justify-between gap-2"><div className="flex flex-wrap gap-1.5 min-w-0">{d.chips.map(([c, t]) => <span key={t} className={c}>{t}</span>)}</div>
              <Btn variant={d.free ? 'default' : 'primary'} className={`min-h-[44px] shrink-0 px-4 ${d.free ? '!border-emerald-500/60 !text-emerald-300' : ''}`} disabled={!!why} data-testid={`speech-go-${d.kind}`} onClick={() => apply({ type: 'CAREER61_SPEECH', kind: d.kind, topic: d.topic ? topic : undefined })}>{done ? 'נעשה החודש' : d.free ? 'חינם' : 'פעולה 1'}</Btn></div>
            {why && !done && <p className="text-[11px] text-amber-300 flex items-center gap-1"><Lock size={11} aria-hidden />{why}</p>}
          </section>)
      })}
    </div>)
}
