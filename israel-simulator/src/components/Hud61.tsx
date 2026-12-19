import { useState } from 'react'
import { fmtMoney } from '../utils/money'
import { CalendarCheck } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Confirm, Modal } from './ui'
import { publicTrust, withYou } from '../engine/career61'
import type { MonthlyReport } from '../types'

const ICON: Record<string, string> = { headline: '📰', poll: '📊', vote: '🗳️', reaction: '💬', opportunity: '✨', threat: '⚠️', stats: '📈' }

export function ReportView({ r }: { r: MonthlyReport }) {
  return (
    <div className="grid gap-2.5" data-testid="monthly-report">
      {r.cards.map((c, i) => (
        <section key={i} className="card p-3 grid gap-1.5">
          <h3 className="font-bold text-sm flex items-center gap-1.5"><span aria-hidden>{ICON[c.kind]}</span>{c.title}</h3>
          <ul className="grid gap-1 text-sm text-tx2 list-disc ps-5">{c.lines.map((l, j) => <li key={j}>{l}</li>)}</ul>
        </section>))}
    </div>
  )
}

/** Top strip of the career HUD: trust, influence, funds, "MKs with you X/61". The end-of-month control lives in <EndMonthBar/> at the bottom. */
export function Hud61() {
  const { game: g } = useGame()
  const k = g.career61!; const c = g.career!
  const w = withYou(g)
  const chip = (label: string, value: string | number, tone = '') => <div className={`rounded-lg bg-white/5 border border-line px-2 py-1 min-w-0 ${tone}`}><div className="text-[10px] text-tx2 leading-tight truncate">{label}</div><div className="font-extrabold text-sm leading-tight">{value}</div></div>
  return (
    <div className="px-3 py-2 bg-bg2/95 border-b border-line grid gap-1.5" aria-label="מצב הקריירה" data-testid="hud61">
      <div className="grid grid-cols-4 gap-1.5">
        {chip('אמון הציבור', publicTrust(g))}
        {chip('השפעה', Math.round(c.influence))}
        {chip('כסף', fmtMoney(k.funds))}
        <div className={`rounded-lg border px-2 py-1 min-w-0 ${w.missing === 0 ? 'bg-emerald-500/15 border-emerald-500/50' : 'bg-white/5 border-line'}`}><div className="text-[10px] text-tx2 leading-tight truncate">ח"כים איתך</div><div className="font-extrabold text-sm leading-tight" data-testid="with-you"><bdi dir="ltr">{w.count} / 61</bdi></div></div>
      </div>
      <div className="text-[11px] text-tx2 truncate">{w.missing > 0 ? `חסרים ${w.missing} ל-61` : 'יש לך 61!'} · חודש {k.month + 1}</div>
    </div>
  )
}

/** Fixed bar above the bottom navigation: action dots + "end of month" (always in reach with the thumb). */
export function EndMonthBar() {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const [warn, setWarn] = useState(false); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false)
  const end = () => { setWarn(false); setBusy(true); const ok = apply({ type: 'CAREER61_END_MONTH' }); setBusy(false); if (ok) setOpen(true) }
  return (
    <div className="fixed inset-x-0 z-30 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] lg:bottom-0 lg:right-60 px-3 py-2 bg-bg2/95 backdrop-blur-lg border-t border-line flex items-center gap-3" data-testid="end-month-bar">
      <div className="text-[12px] text-tx2 flex items-center gap-2 min-w-0 flex-1">
        <span className="flex gap-1" aria-hidden>{Array.from({ length: k.actionsMax }, (_, i) => <i key={i} className={`block w-3.5 h-3.5 rounded-full ${i < k.actionsLeft ? 'bg-white' : 'bg-white/15'}`} />)}</span>
        <span className="truncate">פעולות: <b className="text-tx" data-testid="actions-left"><bdi dir="ltr">{k.actionsLeft}/{k.actionsMax}</bdi></b></span>
      </div>
      <Btn variant="primary" className="min-h-[48px] px-5 font-extrabold" disabled={busy || !!c.legacy || g.phase !== 'simulation'} title={g.phase !== 'simulation' ? 'בתקופת הבחירות מתקדמים במסך הבחירות' : undefined} onClick={() => (k.actionsLeft > 0 ? setWarn(true) : end())}><CalendarCheck size={16} />סיום החודש</Btn>
      <Confirm open={warn} text={`נשארו לך ${k.actionsLeft} פעולות החודש. לסיים את החודש בכל זאת?`} yes="סיים חודש" onNo={() => setWarn(false)} onYes={end} />
      <Modal open={open} onClose={() => setOpen(false)} title={`דוח חודשי · חודש ${k.report?.month ?? ''}`} full>
        {k.report && <ReportView r={k.report} />}
        <div className="sticky bottom-0 bg-card py-2 mt-2"><Btn variant="primary" className="w-full min-h-[48px]" onClick={() => setOpen(false)}>המשך לחודש הבא</Btn></div>
      </Modal>
    </div>
  )
}
