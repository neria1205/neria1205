import { useEffect, useMemo, useRef, useState } from 'react'
import { DRAFT } from '../engine/draftbill'
import { Btn } from './ui'
import { createPortal } from 'react-dom'
import { Check, Gavel, X } from 'lucide-react'
import { SFX, sfx } from '../utils/sfx'

/** Phase 66: 120-seat hemicycle as a dot grid. Deterministic geometry (rows of an arc). */
export function seatDots(n = 120) {
  const rows = 6; const out: { x: number; y: number; a: number }[] = []
  const radii = Array.from({ length: rows }, (_, i) => 44 + i * 14); const tot = radii.reduce((a, b) => a + b, 0)
  radii.forEach((r, ri) => {
    const cnt = ri === rows - 1 ? n - out.length : Math.round(n * r / tot)
    for (let i = 0; i < cnt; i++) { const a = Math.PI - (Math.PI * (cnt === 1 ? 0.5 : i / (cnt - 1))); out.push({ x: 110 + r * Math.cos(a) * 1.2, y: 112 - r * Math.sin(a), a }) }
  })
  return out.sort((p, q) => q.a - p.a).slice(0, n) // left → right sweep
}
export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function Hemicycle({ colors, label, mark, onSeat }: { colors: string[]; label?: string; mark?: number; onSeat?: (i: number) => void }) {
  const dots = useMemo(() => seatDots(120), [])
  const prev = useRef<string[] | null>(null); const was = prev.current; prev.current = colors // seats that just changed colour flip once (not on first paint)
  return (
    <svg viewBox="0 -12 330 142" className="w-full max-w-sm mx-auto" role="img" aria-label={label ?? 'מליאת הכנסת, 120 מושבים'} data-testid="hemicycle">
      {mark !== undefined && dots[mark] && <circle cx={dots[mark].x + 55} cy={dots[mark].y} r={7.5} fill="none" stroke="#fde047" strokeWidth={1.6} data-testid="my-seat" />}
      {dots.map((d, i) => <circle key={`${i}-${colors[i]}`} className={was && was[i] !== colors[i] && colors[i] !== '#1e293b' ? 'seat-flip' : undefined} cx={d.x + 55} cy={d.y} r={colors[i] === '#1e293b' ? 3.4 : 4.8} fill={colors[i] ?? '#334155'} style={{ transition: 'fill .18s, r .18s', cursor: onSeat ? 'pointer' : undefined }} onClick={onSeat ? () => onSeat(i) : undefined} data-seat={onSeat ? i : undefined} />)}
    </svg>)
}

const C = { for: '#10b981', against: '#ef4444', abstain: '#64748b', off: '#1e293b' }

/** Live vote-counting overlay: dots light up, counters climb, the 61 line is marked, the result pulses. `דילוג` finishes at once. */
export interface VoteBreakdown { parties: { name: string; color: string; f: number; a: number; ab: number }[]; rebels: string[] }
export function VoteOverlay({ title, tally, passed, onDone, mine, declared, forecast, breakdown, breaks, paired, roll }: { title: string; tally: { for: number; against: number; abstain: number }; passed: boolean; onDone: () => void; mine?: 'for' | 'against' | 'abstain'; declared?: boolean; forecast?: boolean; breakdown?: VoteBreakdown; breaks?: boolean; paired?: boolean; roll?: boolean }) {
  const [who, setWho] = useState(false); const [pick, setPick] = useState<number | null>(null)
  const total = tally.for + tally.against + tally.abstain
  // Final colour per seat (against on the left, abstain in the middle, for on the right) and a fixed pseudo-random reveal order (no Math.random: pure function of the tally).
  const finalColors = useMemo(() => [...Array(tally.against).fill(C.against), ...Array(tally.abstain).fill(C.abstain), ...Array(tally.for).fill(C.for)] as string[], [tally.for, tally.against, tally.abstain])
  const reveal = useMemo(() => { const idx = Array.from({ length: total }, (_, i) => i); let x = (total * 2654435761 + tally.for * 40503) >>> 0 || 1; for (let i = idx.length - 1; i > 0; i--) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const j = x % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]] } return idx }, [total, tally.for])
  const [n, setN] = useState(reducedMotion() ? total : 0)
  const done = n >= total
  const doneRef = useRef(onDone); doneRef.current = onDone
  useEffect(() => {
    if (done) return
    const step = Math.max(DRAFT.voteOverlay.dotMs, Math.min(60, DRAFT.voteOverlay.maxMs / Math.max(1, total)))
    const t = setInterval(() => setN(v => Math.min(total, v + 1)), step); return () => clearInterval(t)
  }, [done, total])
  useEffect(() => { if (Math.abs(tally.for - 61) <= SFX.closeMargin) sfx('drumroll') }, [tally.for])
  useEffect(() => { if (n > 0 && !done && n % SFX.tickEvery === 0) sfx('tick') }, [n, done])
  useEffect(() => { if (done && total > 0) sfx(passed ? 'gavel' : 'bad') }, [done])
  const lit = new Set(reveal.slice(0, n)); let f = 0, a = 0, ab = 0
  const colors = Array.from({ length: 120 }, (_, i) => { if (!lit.has(i)) return C.off; const c = finalColors[i]; if (c === C.for) f++; else if (c === C.against) a++; else ab++; return c })
  return createPortal(
    <div className="fixed inset-0 z-[70] bg-bg/95 backdrop-blur grid place-items-center p-4 fade-in" role="dialog" aria-modal="true" aria-label="ספירת קולות במליאה" data-testid="vote-overlay">
      <div className="card p-4 w-full max-w-md grid gap-3 border-line">
        <div className="text-center"><div className="text-[11px] text-tx2">{forecast ? 'הצבעתך נרשמה · תחזית לפי המצב כיום' : 'הצבעה במליאה'}</div><h2 className="font-extrabold text-base">{title}</h2></div>
        <Hemicycle onSeat={done ? setPick : undefined} colors={colors} mark={mine ? (mine === 'against' ? Math.floor(tally.against / 2) : mine === 'abstain' ? tally.against + Math.floor(tally.abstain / 2) : tally.against + tally.abstain + Math.floor(tally.for / 2)) : undefined} />
        {done && pick !== null && finalColors[pick] && <p className="text-center text-xs text-tx2" data-testid="seat-info" role="status">מושב {pick + 1}: {finalColors[pick] === C.for ? 'בעד' : finalColors[pick] === C.against ? 'נגד' : 'נמנע'}</p>}
        <div className="text-center text-sm text-tx2 min-h-5" aria-live="polite">{done ? (mine ? <span data-testid="vo-mine">{paired ? 'קיזוז מוסכם: ' : declared ? 'הצבעתך: ' : 'לפי קו הסיעה: '}<b className="text-tx">{mine === 'for' ? 'בעד' : mine === 'against' ? 'נגד' : 'נמנעת'}</b>{breaks !== undefined && !paired && <span className={breaks ? 'text-amber-300' : 'text-emerald-300'} data-testid="vo-line"> · {breaks ? 'בניגוד לקו הסיעה' : 'לפי קו הסיעה'}</span>}{roll && <span className="text-amber-300"> · הצבעה שמית</span>}<span className="text-yellow-300"> · המושב המסומן שלך</span></span> : null) : <span className="inline-flex items-center gap-2">סופרים קולות<span className="inline-flex gap-1" aria-hidden><i className="w-1.5 h-1.5 rounded-full bg-tx2 animate-pulse" /><i className="w-1.5 h-1.5 rounded-full bg-tx2 animate-pulse [animation-delay:.2s]" /><i className="w-1.5 h-1.5 rounded-full bg-tx2 animate-pulse [animation-delay:.4s]" /></span></span>}</div>
        <div className="grid grid-cols-3 gap-2 text-center" aria-live="polite">
          <div><div className="text-[11px] text-tx2">בעד</div><b className="text-2xl text-emerald-400" data-testid="vo-for"><bdi dir="ltr">{f}</bdi></b></div>
          <div><div className="text-[11px] text-tx2">נגד</div><b className="text-2xl text-red-400" data-testid="vo-against"><bdi dir="ltr">{a}</bdi></b></div>
          <div><div className="text-[11px] text-tx2">נמנעו</div><b className="text-2xl text-tx2"><bdi dir="ltr">{ab}</bdi></b></div>
        </div>
        <div className="relative h-3 rounded-full bg-white/10 overflow-hidden" dir="ltr" aria-hidden>
          <div className="absolute inset-y-0 right-0 bg-emerald-500" style={{ width: `${f / 120 * 100}%`, transition: 'width .12s' }} />
          <div className="absolute inset-y-0 left-0 bg-red-500" style={{ width: `${a / 120 * 100}%`, transition: 'width .12s' }} />
          <div className="absolute inset-y-[-2px] w-0.5 bg-yellow-300" style={{ right: `${61 / 120 * 100}%` }} />
        </div>
        <div className="text-[11px] text-yellow-300 text-center">קו 61 מסומן בצהוב</div>
        {done ? (
          <div className={`rounded-xl p-3 text-center font-extrabold flex items-center justify-center gap-2 vote-pulse ${passed ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/50 vote-pass' : 'bg-red-500/15 text-red-300 border border-red-500/50 vote-fail'}`} data-testid="vo-result">
            {passed ? <Check size={20} /> : <X size={20} />}<Gavel size={18} aria-hidden />{forecast ? (passed ? 'צפויה לעבור' : 'צפויה להידחות') : passed ? 'ההצעה אושרה' : 'ההצעה נדחתה'}
          </div>) : null}
        {done && breakdown && <div className="grid gap-1.5"><Btn size="sm" className="min-h-[44px]" onClick={() => setWho(v => !v)} aria-expanded={who} data-testid="vo-who">מי הצביע מה?</Btn>
          {who && <div className="card p-2 grid gap-1 text-[11px] max-h-48 overflow-auto" data-testid="vo-who-list">
            {breakdown.parties.map(r => <div key={r.name} className="flex items-center gap-2"><i className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: r.color }} /><span className="flex-1 truncate">{r.name}</span><b dir="ltr"><span className="text-emerald-300">{r.f}</span> / <span className="text-red-300">{r.a}</span> / <span className="text-tx2">{r.ab}</span></b></div>)}
            <div className="text-tx2 pt-1 border-t border-line">{breakdown.rebels.length ? <>מורדים וסוטים מהקו: <b className="text-tx">{breakdown.rebels.join(', ')}</b></> : 'אף ח"כ לא פרץ את קו הסיעה במובהק.'}</div></div>}</div>}
        <Btn variant="primary" className="min-h-[48px]" onClick={() => (done ? onDone() : setN(total))} data-testid="vo-skip">{done ? 'המשך' : 'דילוג'}</Btn>
      </div>
    </div>, document.body)
}
