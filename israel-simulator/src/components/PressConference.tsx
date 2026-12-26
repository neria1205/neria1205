import { useState } from 'react'
import { Check, Mic, TrendingUp } from 'lucide-react'
import { Btn, Modal } from './ui'
import { useGame } from '../store/gameStore'
import { PC, pressQuestions, pressUsed } from '../engine/pressconf'

/** Phase 98: the press-conference flow (PM / minister / party leader). Topic → tone → answer 2 outlet questions → result + headline. */
const sg = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`
export function PressConferenceModal({ onClose }: { onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!
  const [topic, setTopic] = useState<string>(''); const [tone, setTone] = useState<string>('statesmanlike'); const [ans, setAns] = useState<Record<string, string>>({})
  const qs = topic ? pressQuestions(g, topic) : []; const done = pressUsed(g) && k.pressLast?.month === k.month; const res = done ? k.pressLast : undefined
  const can = !!topic && qs.length > 0 && qs.every(q => ans[q.id]) && k.actionsLeft > 0 && !pressUsed(g)
  const submit = () => { apply({ type: 'PRESS_CONF', topic, tone, answers: qs.map(q => ans[q.id]) }) }
  return (
    <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><Mic size={18} className="text-sky-300" aria-hidden />מסיבת עיתונאים</span>} full>
      <div className="grid gap-4 pb-2" data-testid="press-modal">
        {res ? (
          <section className="grid gap-3" data-testid="press-result">
            <h3 className="text-base font-black">{res.headline}</h3>
            <div className="grid grid-cols-3 gap-2 text-center">{([['אמון הציבור', res.trust], ['אמון בתקשורת', res.media], ['סקר המפלגה', res.poll]] as [string, number][]).map(([l, v]) => (
              <div key={l} className="rounded-xl border border-line bg-[#0b1120] p-2.5 grid gap-1"><span className="text-[11px] text-tx2">{l}</span><b className={`num text-lg ${v > 0 ? 'text-emerald-300' : v < 0 ? 'text-red-300' : ''}`} dir="ltr">{sg(v)}</b></div>))}</div>
            {res.gaffe && <p className="text-xs text-amber-300">פליטת פה: חלק מהנזק נגרם בשאלות הקשות.</p>}
            <p className="text-xs text-tx2 flex items-center gap-1.5"><TrendingUp size={14} aria-hidden />הכותרת נוספה ל"חדשות".</p>
            <Btn variant="primary" className="!min-h-[48px]" data-testid="press-close" onClick={onClose}>סגירה</Btn>
          </section>
        ) : (<>
          <div className="grid gap-1.5"><b className="text-sm">נושא ההכרזה</b>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="נושא">{PC.topics.map(t => <button key={t.id} type="button" role="radio" aria-checked={topic === t.id} data-testid={`press-topic-${t.id}`} onClick={() => { setTopic(t.id); setAns({}) }} className={`min-h-[44px] px-4 rounded-full border text-sm font-bold whitespace-nowrap ${topic === t.id ? 'bg-accent text-slate-950 border-accent' : 'border-line bg-white/5 text-tx2'}`}>{t.he}</button>)}</div></div>
          <div className="grid gap-1.5"><b className="text-sm">סגנון</b>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="סגנון">{PC.tones.map(t => <button key={t.id} type="button" role="radio" aria-checked={tone === t.id} data-testid={`press-tone-${t.id}`} onClick={() => setTone(t.id)} className={`min-h-[48px] rounded-xl border text-sm font-bold ${tone === t.id ? 'border-sky-400 bg-sky-500/10 text-sky-200' : 'border-line bg-white/[.03] text-tx2'}`}>{t.he}</button>)}</div></div>
          {qs.map(q => (
            <section key={q.id} className="rounded-xl border border-line bg-[#0b1120] p-3 grid gap-2" data-testid={`press-q-${q.id}`}>
              <span className="text-[11px] font-bold text-sky-300">{q.outletName} · כתב/ת פוליטי/ת</span><p className="text-sm leading-snug">{q.text}</p>
              <div className="grid gap-1.5">{PC.answers.map(a => { const on = ans[q.id] === a.id; return <button key={a.id} type="button" aria-pressed={on} data-testid={`press-a-${q.id}-${a.id}`} onClick={() => setAns({ ...ans, [q.id]: a.id })} className={`min-h-[44px] rounded-lg border px-3 text-start text-[13px] font-bold flex items-center justify-between gap-2 ${on ? 'border-sky-400 bg-sky-500/10' : 'border-line bg-white/[.03]'}`}>{a.he}{on && <Check size={14} className="text-sky-300 shrink-0" aria-hidden />}</button> })}</div></section>))}
          {pressUsed(g) && <p className="text-xs text-amber-300">כבר קיימתם מסיבת עיתונאים החודש.</p>}
          <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-3 grid gap-2 border-t border-line bg-[#131c31]">
            <Btn variant="primary" className="!min-h-[48px]" disabled={!can} data-testid="press-do" onClick={submit}><Mic size={16} aria-hidden />קיימו מסיבת עיתונאים (פעולה 1)</Btn>
            <Btn className="!min-h-[48px]" onClick={onClose}>ביטול</Btn></div>
        </>)}
      </div>
    </Modal>)
}
