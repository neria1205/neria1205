import { useEffect, useRef, useState } from 'react'
import { Pause, Play, SkipForward, StepForward } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { advanceTurn } from '../engine/turn'
import type { GameState } from '../types'

/** Player-configurable auto-pause triggers (docs/spec/14): kept on this device. */
export interface AutoPause { event: boolean; severe: boolean; collapse: boolean; election: boolean; offer: boolean }
export const DEFAULT_AUTOPAUSE: AutoPause = { event: true, severe: true, collapse: true, election: true, offer: true }
const KEY = 'israel-sim:autopause'
export const getAutoPause = (): AutoPause => { try { return { ...DEFAULT_AUTOPAUSE, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return DEFAULT_AUTOPAUSE } }
export const setAutoPause = (a: AutoPause) => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* ignore */ } }
export const AUTOPAUSE_LABEL: Record<keyof AutoPause, string> = { event: 'אירוע הדורש החלטה', severe: 'אירוע חמור/קריטי (מלחמה, משבר)', collapse: 'קריסת ממשלה או משבר קואליציוני', election: 'פתיחת בחירות', offer: 'הצעה או איום כלפי השחקן' }

/** Returns a reason to stop after a turn, or null to keep going. Pure: used by the UI and by tests. */
export function pauseReason(before: GameState, after: GameState, ap: AutoPause): string | null {
  if (after.phase !== 'simulation') return ap.election && after.phase === 'campaign' ? 'נפתחו בחירות' : ap.collapse ? 'הממשלה נפלה / אין ממשלה פעילה' : null
  const ev = after.events.find(e => e.id === after.currentEventId)
  if (ev && ev.status === 'pending' && ap.event) return `אירוע: ${ev.title}`
  const fresh = after.events.filter(e => !before.events.some(b => b.id === e.id))
  const severe = fresh.find(e => e.severity === 'critical' || e.severity === 'high' || e.category === 'security')
  if (severe && ap.severe) return `אירוע חמור: ${severe.title}`
  if (ap.collapse && before.government.coalitionPartyIds.length > 0 && after.government.coalitionPartyIds.length === 0) return 'הקואליציה התפרקה'
  if (ap.offer && after.career && ((after.career.listOffer && !before.career?.listOffer) || (after.career.fails > (before.career?.fails ?? 0)))) return 'הצעה או איום כלפי השחקן'
  return null
}

export function TimeControls() {
  const { game, act, toast } = useGame()
  const [playing, setPlaying] = useState(false); const [until, setUntil] = useState(false)
  const ref = useRef(game); ref.current = game
  const can = game.phase === 'simulation' && !game.architect?.active && !game.settings.paused
  const stepOnce = (): string | null => {
    const g = ref.current; let reason: string | null = null
    try {
      const pend = g.events.find(e => e.id === g.currentEventId)?.status === 'pending'
      if (pend) return 'יש אירוע הממתין להחלטה'
      act(s => { const r = advanceTurn(s); reason = pauseReason(s, r.state, getAutoPause()); return { state: r.state, message: undefined } })
    } catch { return 'ההתקדמות נעצרה' }
    return reason ?? (ref.current.phase !== 'simulation' ? 'השלב השתנה' : null)
  }
  useEffect(() => {
    if (!playing && !until) return
    const id = setInterval(() => {
      if (!can) { setPlaying(false); setUntil(false); return }
      const r = stepOnce()
      if (r) { setPlaying(false); setUntil(false); toast('info', `עצירה אוטומטית: ${r}`) }
    }, until ? 150 : 1100)
    return () => clearInterval(id)
  }, [playing, until, can]) // eslint-disable-line react-hooks/exhaustive-deps
  if (game.phase !== 'simulation' || game.architect?.active) return null
  return (
    <div className="flex items-center gap-1.5 px-3 sm:px-5 py-1 bg-bg2/80 border-b border-line text-xs" role="group" aria-label="בקרת זמן">
      <Btn size="sm" aria-label={playing ? 'השהה' : 'הפעל'} aria-pressed={playing} disabled={!can} onClick={() => { setUntil(false); setPlaying(p => !p) }}>{playing ? <Pause size={14} /> : <Play size={14} />}<span>{playing ? 'השהה' : 'הפעל'}</span></Btn>
      <Btn size="sm" aria-label="תור אחד" disabled={!can || playing || until} onClick={() => { const r = stepOnce(); if (r) toast('info', r) }}><StepForward size={14} className="rotate-180" /><span className="hidden sm:inline">תור</span></Btn>
      <Btn size="sm" aria-label="עד האירוע הבא" disabled={!can || playing} onClick={() => setUntil(u => !u)}><SkipForward size={14} className="rotate-180" /><span>{until ? 'עצור' : 'עד האירוע הבא'}</span></Btn>
      <span className="ms-auto text-tx2" aria-live="polite">{playing ? 'רץ…' : until ? 'מתקדם עד אירוע…' : game.settings.paused ? 'מושהה' : ''}</span>
    </div>
  )
}
