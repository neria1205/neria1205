import { useState } from 'react'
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

/** Always-visible career HUD (spec 16, Part B): trust, influence, funds, "MKs with you X/61", actions left + end of month. */
export function Hud61() {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const [warn, setWarn] = useState(false); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false)
  const w = withYou(g)
  const end = () => { setWarn(false); setBusy(true); const ok = apply({ type: 'CAREER61_END_MONTH' }); setBusy(false); if (ok) setOpen(true) }
  const chip = (label: string, value: string | number, tone = '') => <div className={`rounded-lg bg-white/5 border border-line px-2 py-1 min-w-0 ${tone}`}><div className="text-[10px] text-tx2 leading-tight truncate">{label}</div><div className="font-extrabold text-sm leading-tight">{value}</div></div>
  return (
    <div className="px-3 py-2 bg-bg2/95 border-b border-line grid gap-1.5" aria-label="מצב הקריירה" data-testid="hud61">
      <div className="grid grid-cols-4 gap-1.5">
        {chip('אמון הציבור', publicTrust(g))}
        {chip('השפעה', Math.round(c.influence))}
        {chip('כסף', k.funds)}
        <div className={`rounded-lg border px-2 py-1 min-w-0 ${w.missing === 0 ? 'bg-emerald-500/15 border-emerald-500/50' : 'bg-white/5 border-line'}`}><div className="text-[10px] text-tx2 leading-tight truncate">ח"כים איתך</div><div className="font-extrabold text-sm leading-tight" data-testid="with-you"><bdi dir="ltr">{w.count} / 61</bdi></div></div>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-[11px] text-tx2 flex-1 min-w-0 truncate">{w.missing > 0 ? `חסרים ${w.missing} ל-61` : 'יש לך 61!'} · חודש {k.month + 1} · פעולות: <b className="text-tx" data-testid="actions-left"><bdi dir="ltr">{k.actionsLeft}/{k.actionsMax}</bdi></b></div>
        <Btn variant="primary" className="min-h-[44px] px-4 font-extrabold" disabled={busy || !!c.legacy || g.phase !== 'simulation'} title={g.phase !== 'simulation' ? 'בתקופת הבחירות מתקדמים במסך הבחירות' : undefined} onClick={() => (k.actionsLeft > 0 ? setWarn(true) : end())}><CalendarCheck size={16} />סיום החודש</Btn>
      </div>
      <Confirm open={warn} text={`נשארו לך ${k.actionsLeft} פעולות החודש. לסיים את החודש בכל זאת?`} yes="סיים חודש" onNo={() => setWarn(false)} onYes={end} />
      <Modal open={open} onClose={() => setOpen(false)} title={`דוח חודשי · חודש ${k.report?.month ?? ''}`} full>
        {k.report && <ReportView r={k.report} />}
        <div className="sticky bottom-0 bg-card py-2 mt-2"><Btn variant="primary" className="w-full min-h-[48px]" onClick={() => setOpen(false)}>המשך לחודש הבא</Btn></div>
      </Modal>
    </div>
  )
}
