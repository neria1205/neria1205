import { Hourglass, Scale, TriangleAlert } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { CK, clocksOf, dilemmaOf, dilemmaText, priceOf, type DilemmaResult } from '../engine/clocks'
import { go } from '../utils/useRoute'
import { buzz } from '../utils/haptics'

const TONE = { urgent: 'border-rose-500/60 bg-rose-500/10 text-rose-300', warn: 'border-amber-500/60 bg-amber-500/10 text-amber-300', info: 'border-sky-500/40 bg-sky-500/10 text-sky-300' } as const
/** "שעונים מתקתקים": what runs out soon (the briefing's top strip). Amber at 2 months, red + pulse at 1. */
export function ClocksStrip() {
  const { game: g } = useGame(); if (!g.career61 || g.career61.ending) return null
  const all = clocksOf(g); if (!all.length) return null
  const shown = all.slice(0, CK.maxShown)
  return (
    <section aria-label="שעונים מתקתקים" data-testid="clocks" className="card p-3 grid gap-2 border-line">
      <h2 className="font-extrabold text-sm flex items-center gap-1.5"><Hourglass size={16} strokeWidth={1.75} className="text-amber-300" aria-hidden />שעונים מתקתקים{all.length > shown.length && <span className="stat-chip border border-line bg-white/5 text-tx2 num">+{all.length - shown.length}</span>}</h2>
      {shown.map(c => (
        <button key={c.id} className={`min-h-[44px] rounded-xl border px-2.5 py-1.5 text-start flex items-center gap-2 ${TONE[c.tone]} ${c.tone === 'urgent' ? 'motion-safe:animate-pulse alert-in' : ''}`} data-testid="clock" data-tone={c.tone} data-remaining={c.remaining} data-kind={c.kind} onClick={() => { buzz('tap'); if (c.to) go(c.to) }}>
          {c.tone === 'urgent' ? <TriangleAlert size={16} strokeWidth={1.75} aria-hidden className="shrink-0" /> : <Hourglass size={16} strokeWidth={1.75} aria-hidden className="shrink-0" />}
          <span className="text-[13px] leading-snug flex-1 min-w-0">{c.label}</span>
        </button>
      ))}
    </section>
  )
}

/** The no-win dilemma sheet: each option prints its full price (negative lines first, in rose). */
export function DilemmaPanel({ onDone, onClose }: { onDone: (r: DilemmaResult) => void; onClose: () => void }) {
  const { game: g, apply } = useGame(); const d = dilemmaOf(g.career61?.decision?.id ?? ''); if (!d) return null
  return (
    <div className="grid gap-3" data-testid="dilemma-modal">
      <p className="text-sm leading-relaxed">{dilemmaText(g, d)}</p>
      <div className="text-[11px] text-amber-300 inline-flex items-center gap-1"><Scale size={13} strokeWidth={1.75} aria-hidden />אין כאן בחירה בלי מחיר. כל אפשרות פוגעת במשהו.</div>
      <div className="grid gap-2">
        {d.options.map(o => (
          <button key={o.id} className="card p-2.5 text-start min-h-[56px] grid gap-1 border-line" data-testid="dilemma-option" onClick={() => { buzz('tap'); if (apply({ type: 'CAREER61_DILEMMA', optionId: o.id })) { const r = useGame.getState().game.career61?.dilemmaLog?.[0]; if (r) onDone(r) } }}>
            <b className="text-[15px] leading-tight">{o.label}</b>
            <span className="flex flex-wrap gap-1">{priceOf(g, o).map(l => <span key={l.text} className={`text-[11px] rounded-md border px-1.5 py-0.5 whitespace-nowrap ${l.bad ? 'border-rose-500/40 bg-rose-500/10 text-rose-300' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'}`}>{l.text}</span>)}</span>
          </button>
        ))}
      </div>
      <Btn className="min-h-[44px]" onClick={onClose}>לא עכשיו</Btn>
    </div>
  )
}
export function DilemmaResultView({ r, onClose }: { r: DilemmaResult; onClose: () => void }) {
  const d = dilemmaOf(r.id); const o = d?.options.find(x => x.id === r.optionId)
  return (<div className="grid gap-2" data-testid="dilemma-result"><p className="text-sm">בחרת: <b>{o?.label}</b></p><p className="text-xs text-tx2">{r.lines.join(' · ')}</p><Btn variant="primary" className="min-h-[48px]" onClick={onClose}>סגירה</Btn></div>)
}
