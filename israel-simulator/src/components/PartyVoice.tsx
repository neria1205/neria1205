import { useState } from 'react'
import { Mic, UserPlus, Video, Newspaper, Send, Lock, ArrowUp, ChevronsUp, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { SPEECH, speechBlocked, speechDone, type Kind } from '../engine/speech61'

/** "הסברה": compact party PR cards (one engine action each, shared speech61 outcome). */
const chip = 'inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap'
const UP = `${chip} text-emerald-300 bg-emerald-500/10 border-emerald-500/40`; const DOWN = `${chip} text-red-300 bg-red-500/10 border-red-500/40`; const MUTE = `${chip} text-tx2 bg-white/5 border-line`
/** a result chip: a label plus an optional signed value (always LTR) or a direction arrow for qualitative boosts */
interface Chip { label: string; delta?: string; arrow?: 'up' | 'double'; tone: 'up' | 'down' | 'mute' }
const TONE = { up: UP, down: DOWN, mute: MUTE }
interface Def { kind: Kind; Icon: LucideIcon; tone: string; sub?: string; chips: Chip[]; topic?: boolean; free?: boolean }
const DEFS: Def[] = [
  { kind: 'convention', Icon: Mic, tone: 'text-sky-300 bg-sky-500/10 border-sky-500/30', chips: [{ label: 'קרבה ליו"ר', arrow: 'up', tone: 'up' }, { label: 'מחנה', arrow: 'up', tone: 'up' }], topic: true },
  { kind: 'recruit', Icon: UserPlus, tone: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', sub: 'גיוס מתפקדים חדשים לפריימריז', chips: [{ label: 'מתפקדים', arrow: 'double', tone: 'up' }, { label: 'כוח פנימי', arrow: 'up', tone: 'up' }] },
  { kind: 'video', Icon: Video, tone: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', sub: 'סרטון ממומן לרשתות ולבוחרים צעירים', chips: [{ label: 'הכרות', delta: '+4', tone: 'up' }, { label: 'עלות', delta: '-₪3K', tone: 'down' }] },
  { kind: 'article', Icon: Newspaper, tone: 'text-amber-300 bg-amber-500/10 border-amber-500/30', sub: 'קידום פרופיל אישי בעיתונות ובאתרים', chips: [{ label: 'מוניטין', delta: '+2.5', tone: 'up' }, { label: 'סיכון קל', tone: 'mute' }] },
  { kind: 'message', Icon: Send, tone: 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30', sub: 'עדכון ישיר לרשימת התפוצה של המטה', chips: [{ label: 'נאמנות פעילים', arrow: 'up', tone: 'up' }, { label: 'חינם · פעם בחודש', tone: 'mute' }], free: true },
]
const ChipView = ({ c }: { c: Chip }) => <span className={`${TONE[c.tone]} gap-1`}>{c.label}{c.delta && <span className="num" dir="ltr">{c.delta}</span>}{c.arrow && (c.arrow === 'double' ? <ChevronsUp size={13} strokeWidth={2} aria-label="עלייה גדולה" /> : <ArrowUp size={13} strokeWidth={2} aria-label="עלייה" />)}</span>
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
            <div className="flex items-end justify-between gap-2"><div className="flex flex-wrap gap-1.5 min-w-0">{d.chips.map(c => <ChipView key={c.label} c={c} />)}</div>
              <Btn variant={d.free ? 'default' : 'primary'} className={`min-h-[44px] shrink-0 px-4 ${d.free ? '!border-emerald-500/60 !text-emerald-300' : ''}`} disabled={!!why} data-testid={`speech-go-${d.kind}`} onClick={() => apply({ type: 'CAREER61_SPEECH', kind: d.kind, topic: d.topic ? topic : undefined })}>{done ? 'נעשה החודש' : d.free ? 'חינם' : <>פעולה <span className="num" dir="ltr">1</span></>}</Btn></div>
            {why && !done && <p className="text-[11px] text-amber-300 flex items-center gap-1"><Lock size={11} aria-hidden />{why}</p>}
          </section>)
      })}
    </div>)
}
