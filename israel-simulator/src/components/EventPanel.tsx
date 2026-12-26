import { useState } from 'react'
import { ArrowLeft, PenLine, Scale, Shield, Sparkles } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { NarrativeText } from './NarrativeText'
import { eventContext } from '../narrative'
import { Badge, Btn, Card, PartyChip, SevBadge } from './ui'
import { CATEGORY_LABEL } from '../data/world'
import { formatDate } from '../utils/misc'
import { getPlayerCabinetRole } from '../engine/cabinet24'
import { processDecision } from '../engine/consequences'
import { advanceTurn } from '../engine/turn'
import { CUSTOM_OPTION_SUFFIX } from '../engine/eventgen'
import { OPTION_KIND_LABEL } from '../data/events'
import type { GameEvent, OptionKind } from '../types'

const ICON: Record<OptionKind, typeof Shield> = { firm: Shield, negotiate: Scale, alternative: Sparkles, custom: PenLine }

export function EventHeader({ ev }: { ev: GameEvent }) {
  const { game } = useGame()
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2"><Badge tone="info">{CATEGORY_LABEL[ev.category]}</Badge><SevBadge s={ev.severity} /><span className="text-xs text-tx2">{formatDate(ev.date)}</span>
        {ev.status === 'ongoing' && <Badge tone="warn">משבר מתמשך</Badge>}</div>
      <h2 className="text-xl font-extrabold">{ev.title}</h2>
      {ev.chain && <div className="text-xs rounded-lg border border-orange-400/40 bg-orange-400/10 p-2" data-testid="event-chain"><b>תוצאה של החלטה קודמת: </b>"{ev.chain.parentTitle}". {ev.chain.because}</div>}
      {ev.why && ev.why.length > 0 && !ev.chain && <div className="text-xs rounded-lg border border-line bg-white/5 p-2" data-testid="event-why"><b>למה זה קרה עכשיו: </b>{ev.why.join(' · ')}</div>}
      <p className="text-sm leading-relaxed"><b>רקע: </b>{ev.background}</p>
      <p className="text-sm leading-relaxed"><b>התפתחות: </b>{ev.development}</p>
      <NarrativeText kind="eventDescription" label="סיפור" ctx={eventContext(game, ev)} />
      <div className="grid sm:grid-cols-2 gap-2 text-sm">
        <p><b>אינטרסים פוליטיים: </b><span className="text-tx2">{ev.interests}</span></p>
        <p><b>השלכות ציבוריות: </b><span className="text-tx2">{ev.publicImplications}</span></p></div>
      <div className="flex flex-wrap gap-3 items-center text-sm"><b>גורמים מעורבים:</b>{ev.actors.map(a => <PartyChip key={a} party={game.parties.find(p => p.id === a)} />)}</div>
      {ev.history.length > 1 && <details className="text-xs text-tx2"><summary className="cursor-pointer">התפתחויות קודמות ({ev.history.length})</summary><ul className="mt-1 space-y-0.5">{ev.history.map((h, i) => <li key={i}><span className="num">{formatDate(h.date)}</span> – {h.text}</li>)}</ul></details>}
    </div>
  )
}

/** Government-level central events are for the PM (and the architect / sandbox); a regular MK or minister never sees them. */
export function EventPanel() {
  const { game } = useGame()
  if (game.career61 && !game.architect?.active && !getPlayerCabinetRole(game).isPM) return null
  return <EventPanelInner />
}
function EventPanelInner() {
  const { game, act, setReport, toast } = useGame()
  const ev = game.events.find(e => e.id === game.currentEventId)
  const [sel, setSel] = useState<string | null>(null)
  const [custom, setCustom] = useState('')
  const [extra, setExtra] = useState('')
  const [busy, setBusy] = useState(false)
  if (!ev) return null
  const pending = ev.status === 'pending'
  const decide = () => {
    if (!sel) return toast('error', 'יש לבחור אפשרות החלטה.')
    setBusy(true)
    const ok = act(s => { const r = processDecision(s, { optionId: sel, customText: custom, extraInstructions: extra }); return { state: r.state, report: r.report, message: 'ההחלטה עובדה. התוצאות מוצגות למטה.' } })
    setBusy(false)
    if (ok) { setSel(null); setCustom(''); setExtra('') }
  }
  const next = () => act(s => { const r = advanceTurn(s); return { state: r.state, report: null, message: `התור התקדם. ${r.summary.lines[0] ?? ''}` } })
  return (
    <Card title={pending ? 'אירוע מרכזי – נדרשת החלטה' : 'האירוע הנוכחי'} className={pending ? 'border-accent/60' : ''}>
      <EventHeader ev={ev} />
      <div className="mt-4 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="אפשרויות החלטה">
        {ev.availableDecisions.map((o, i) => { const Ic = ICON[o.kind]; const on = sel === o.id
          return (
            <button key={o.id} role="radio" aria-checked={on} disabled={!pending} onClick={() => setSel(o.id)}
              className={`text-start p-3 rounded-xl border transition ${on ? 'border-accent bg-accent/10' : 'border-line hover:border-slate-500'} ${!pending ? 'opacity-60' : ''}`}>
              <div className="flex items-center gap-2 text-xs text-tx2 mb-1"><Ic size={14} /><span>אפשרות {i + 1} · {OPTION_KIND_LABEL[o.kind]}</span></div>
              <div className="font-bold text-sm">{o.title}</div><div className="text-xs text-tx2 mt-0.5">{o.description}</div>
            </button>) })}
      </div>
      {pending && sel?.endsWith(CUSTOM_OPTION_SUFFIX) && (
        <div className="mt-3"><label className="label" htmlFor="custom">נסחו את ההחלטה בחופשיות</label>
          <textarea id="custom" className="input" rows={3} value={custom} onChange={e => setCustom(e.target.value)} placeholder="לדוגמה: להוריד מסים ולהגדיל השקעות בתשתיות, בהדרגה ובהסכמה עם השותפים" /></div>)}
      {pending && (
        <div className="mt-3"><label className="label" htmlFor="extra">הנחיות נוספות (לא חובה)</label>
          <input id="extra" className="input" value={extra} onChange={e => setExtra(e.target.value)} placeholder="הנחיה משלימה לביצוע ההחלטה" /></div>)}
      <div className="mt-4 flex flex-wrap gap-2 items-center">
        {pending ? <Btn variant="primary" disabled={!sel || busy || game.settings.paused} onClick={decide}>אישור החלטה</Btn>
          : <Btn variant="primary" disabled={game.settings.paused} onClick={next}>המשך לתור הבא <ArrowLeft size={16} /></Btn>}
        {game.settings.paused && <span className="text-xs text-orange-300">הסימולציה מושהית (בטלו בכלי הבמאי).</span>}
        <Btn variant="ghost" size="sm" onClick={() => setReport(null)} className={game.settings.paused ? 'hidden' : ''}>הסתר דוח</Btn>
      </div>
    </Card>
  )
}
