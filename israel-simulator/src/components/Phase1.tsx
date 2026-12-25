import { useEffect, useState } from 'react'
import { Bell, Check, ChevronDown, ChevronLeft, ChevronUp, Circle, Compass, Handshake, Hourglass, Landmark, ShieldAlert, Target, TriangleAlert, Users, Vote, Wallet, X, Zap, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { go } from '../utils/useRoute'
import { majorityInfo } from '../engine/coalition'
import { P1, minorityCovered, minorityCrisis, missionsVisible, recommendations, starterMissions, type Rec, type RecId } from '../engine/phase1'
import { clocksOf } from '../engine/clocks'
import { headlineRisks } from '../engine/focus61'
import { buzz } from '../utils/haptics'

const LS_INTRO = 'israel-intro-seen'; const LS_MISSIONS = 'israel-missions-hidden'
const seen = (k: string) => { try { return localStorage.getItem(k) === '1' } catch { return false } }
const mark = (k: string, v: boolean) => { try { v ? localStorage.setItem(k, '1') : localStorage.removeItem(k) } catch { /* private mode: ignore */ } }
/** Settings: bring the first-play intro and the starter missions back */
export const resetOnboarding = () => { mark(LS_INTRO, false); mark(LS_MISSIONS, false) }

const TONE = { ok: 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300', warn: 'border-amber-500/50 bg-amber-500/10 text-amber-300', bad: 'border-rose-500/50 bg-rose-500/10 text-rose-300', info: 'border-sky-500/40 bg-sky-500/10 text-sky-300' }
const BAD_UP = ['אינפלציה', 'אבטלה', 'יוקר המחיה']

/** "תוצאות ההחלטה": a non-blocking sheet with the deltas of the last major decision and one line of why. */
export function ResultsSheet() {
  const { lastResult: r, dismissResult } = useGame()
  const [open, setOpen] = useState(true)
  useEffect(() => { if (!r) return; setOpen(true); const t = setTimeout(dismissResult, P1.results.autoHideMs); return () => clearTimeout(t) }, [r?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null
  return (
    <div className="fixed inset-x-3 z-[65] pointer-events-none" style={{ bottom: 'calc(8.2rem + env(safe-area-inset-bottom))' }} data-testid="results-wrap">
      <section className="pointer-events-auto card p-3 grid gap-2 border-accent/50 shadow-xl fade-in" role="status" aria-live="polite" data-testid="results-sheet" style={{ background: '#131c31' }}>
        <div className="flex items-center justify-between gap-2"><b className="flex items-center gap-1.5 text-sm"><Compass size={16} strokeWidth={1.75} className="text-accent" aria-hidden />תוצאות ההחלטה</b>
          <span className="flex items-center gap-1"><button type="button" className="w-11 h-11 grid place-items-center rounded-xl text-tx2" aria-label={open ? 'כווץ' : 'הרחב'} onClick={() => setOpen(!open)}>{open ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}</button>
            <button type="button" className="w-11 h-11 grid place-items-center rounded-xl text-tx2" aria-label="סגור" onClick={dismissResult} data-testid="results-close"><X size={18} aria-hidden /></button></span></div>
        {open && <>
          <div className="flex flex-wrap gap-1.5" data-testid="results-rows">{r.rows.map(x => { const good = BAD_UP.includes(x.label) ? x.delta < 0 : x.delta > 0
            return <span key={x.label} className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${good ? TONE.ok : TONE.bad}`}>{x.label}<span className="num" dir="ltr">{x.delta > 0 ? '+' : ''}{x.delta}{x.unit === '₪K' ? 'K₪' : x.unit === '%' ? '%' : ''}</span></span> })}</div>
          {r.why && <p className="text-xs text-tx2 leading-snug"><b className="text-tx1">למה? </b>{r.why}</p>}
          {(r.causes?.length ?? 0) > 1 && <details className="text-xs text-tx2" data-testid="results-causes"><summary className="cursor-pointer text-accent font-bold min-h-[36px] flex items-center">פירוט הגורמים</summary><ul className="grid gap-1 list-disc ps-4 pb-1">{r.causes!.map(c => <li key={c}>{c}</li>)}</ul></details>}
        </>}
      </section>
    </div>)
}

const CARDS = [
  { t: 'פעולות בכל חודש', d: 'בכל חודש יש לך מספר מוגבל של פעולות: פגישות, נאומים, הצעות חוק. תבחר איפה להשקיע, ואז תסיים את החודש.' },
  { t: 'בריתות וקואליציה', d: 'שום דבר לא עובד לבד. בנה קשרים עם ח"כים ואנשי מפתח, הבטח והחזק הבטחות, וצבור רוב של 61 מנדטים.' },
  { t: 'אמון הציבור ובחירות', d: 'כל מהלך משפיע על אמון הציבור והסקרים. בסוף הקדנציה מחכות הבחירות, שם נקבע כמה כוח באמת הרווחת.' },
]
/** First-play intro: 3 cards, skippable, remembered in localStorage. */
export function OnboardingIntro() {
  const { game: g } = useGame(); const [i, setI] = useState(0); const [done, setDone] = useState(() => seen(LS_INTRO)); const ck = `ceremony:${g.id}`
  const [cer, setCer] = useState(() => seen(ck))
  useEffect(() => { const f = () => setCer(true); window.addEventListener('ceremony-done', f); return () => window.removeEventListener('ceremony-done', f) }, [])
  if (!cer || done || !g.career61 || g.career61.month > 2) return null
  const finish = () => { mark(LS_INTRO, true); setDone(true) }
  const last = i === CARDS.length - 1
  return (
    <div className="fixed inset-0 z-[90] grid place-items-end sm:place-items-center bg-black/70 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]" role="dialog" aria-modal="true" aria-label="הכרות עם המשחק" data-testid="intro" data-overlay="onboarding">
      <div className="card w-full max-w-md p-4 grid gap-3" style={{ background: '#131c31' }}>
        <div className="flex items-center justify-between"><span className="text-[11px] text-tx2 font-bold">איך זה עובד <span className="num" dir="ltr">{i + 1} / {CARDS.length}</span></span>
          <button type="button" className="min-h-[44px] px-3 text-sm text-tx2" onClick={finish} data-testid="intro-skip">דלג</button></div>
        <h2 className="text-xl font-black">{CARDS[i].t}</h2><p className="text-sm text-tx2 leading-relaxed">{CARDS[i].d}</p>
        <div className="flex items-center justify-center gap-1.5" aria-hidden>{CARDS.map((_, j) => <i key={j} className={`w-2 h-2 rounded-full ${j === i ? 'bg-accent' : 'bg-white/20'}`} />)}</div>
        <button type="button" className="btn btn-primary w-full min-h-[48px]" data-testid="intro-next" onClick={() => (last ? finish() : setI(i + 1))}>{last ? 'התחל' : 'הבא'}</button>
      </div>
    </div>)
}

/** "משימות התחלה": a slim one-row tracker (collapsed by default); tap to open the 4 goals. Ticks itself off from the live state. */
export function StarterMissions() {
  const { game: g } = useGame(); const [open, setOpen] = useState(false); const [hidden, setHidden] = useState(() => seen(LS_MISSIONS))
  if (hidden || !missionsVisible(g)) return null
  const ms = starterMissions(g); const n = ms.filter(m => m.done).length
  return (
    <section className="card px-3 py-1 grid gap-1" aria-label="משימות התחלה" data-testid="starter-missions">
      <div className="flex items-center gap-1"><button type="button" className="flex items-center gap-2 min-h-[44px] text-start flex-1 min-w-0" aria-expanded={open} onClick={() => setOpen(!open)} data-testid="missions-toggle"><Target size={15} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><b className="text-sm whitespace-nowrap">משימות התחלה</b><bdi dir="ltr" className="num text-xs text-tx2">{n}/{ms.length}</bdi>
        <span className="flex-1 h-[3px] rounded-full bg-white/10 overflow-hidden mx-1" dir="ltr" role="progressbar" aria-valuemin={0} aria-valuemax={ms.length} aria-valuenow={n}><i className="block h-full bg-sky-400 rounded-full" style={{ width: `${(n / ms.length) * 100}%` }} /></span>
        {open ? <ChevronUp size={16} className="text-tx2 shrink-0" aria-hidden /> : <ChevronDown size={16} className="text-tx2 shrink-0" aria-hidden />}</button>
        <button type="button" className="w-11 h-11 grid place-items-center text-tx2 shrink-0" aria-label="הסתר משימות" data-testid="missions-dismiss" onClick={() => { mark(LS_MISSIONS, true); setHidden(true) }}><X size={16} aria-hidden /></button></div>
      {open && <ul className="grid gap-0.5 pb-1">{ms.map(m => <li key={m.id}><button type="button" disabled={m.done || !m.to} onClick={() => m.to && go(m.to)} data-testid={`mission-${m.id}`} data-done={m.done} className={`w-full min-h-[44px] flex items-center gap-2 text-sm text-start rounded-lg px-1 ${m.done ? 'text-tx2 line-through' : ''}`}>{m.done ? <Check size={16} className="text-emerald-300 shrink-0" aria-hidden /> : <Circle size={16} className="text-tx2 shrink-0" aria-hidden />}<span className="flex-1">{m.label}</span>{!m.done && m.to && <ChevronLeft size={16} className="text-tx2" aria-hidden />}</button></li>)}</ul>}
    </section>)
}

const REC_ICON: Record<RecId, LucideIcon> = { decision: Bell, coalition: ShieldAlert, pledge: Handshake, election: Vote, unity: Users, funds: Wallet, actions: Zap }
/** "מה עכשיו?": at most 2 state-driven recommendations, each one tap away from the right screen. */
export function WhatNowCard({ onDecision }: { onDecision: () => void }) {
  const { game: g } = useGame(); const recs = recommendations(g)
  if (!recs.length) return null
  const tap = (r: Rec) => { buzz('tap'); if (r.to === '#decision') onDecision(); else if (r.to) go(r.to) }
  return (
    <section className="card p-3 grid gap-1.5 border-accent/40" aria-label="מה עכשיו" data-testid="what-now">
      <b className="flex items-center gap-1.5 text-sm"><Compass size={16} strokeWidth={1.75} className="text-accent" aria-hidden />מה עכשיו?</b>
      {recs.map(r => { const I = REC_ICON[r.id]; return <button key={r.id} type="button" className="min-h-[56px] flex items-center gap-3 text-start rounded-xl border border-line bg-white/[.03] px-3" onClick={() => tap(r)} data-testid={`rec-${r.id}`} data-icon={r.id}>
        <span className={`w-9 h-9 rounded-xl grid place-items-center border shrink-0 ${TONE[r.tone]}`} aria-hidden><I size={16} strokeWidth={1.75} /></span>
        <span className="min-w-0 flex-1"><b className="block text-[14px] leading-tight">{r.title}</b><span className="block text-[11px] text-tx2 leading-snug">{r.reason}</span></span><ChevronLeft size={16} className="text-tx2 shrink-0" aria-hidden /></button> })}
    </section>)
}

/** Prime-minister-only coalition crisis (fewer than 61 even with outside support), or a calm note when outside support covers the gap. A regular MK never sees it. */
export function MinorityBanner() {
  const { game: g } = useGame(); const crisis = minorityCrisis(g); const covered = minorityCovered(g)
  if (g.career61?.ending) return null
  if (covered) { const m = majorityInfo(g); return <p className="card px-3 py-2 text-[12px] text-tx2 flex items-center gap-2 min-h-[44px]" data-testid="minority-note"><Landmark size={15} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden />קואליציית מיעוט עם רשת ביטחון מבחוץ <bdi dir="ltr" className="num">{m.paper}+{m.externalSeats}</bdi></p> }
  if (!crisis) return null
  return (
    <section className="card p-3 grid gap-2 border-amber-500/50 bg-amber-500/5" role="alert" data-testid="minority-banner">
      <p className="flex items-start gap-2 text-sm"><ShieldAlert size={18} strokeWidth={1.75} className="text-amber-300 shrink-0 mt-0.5" aria-hidden /><span><b>ממשלת מיעוט - חשופה להצבעות אי-אמון</b><span className="block text-[11px] text-tx2">לקואליציה <bdi dir="ltr" className="num inline-block">{crisis.paper}/61</bdi> מנדטים{crisis.external ? <> · תמיכה מבחוץ <bdi dir="ltr" className="num">{crisis.external}</bdi></> : null}</span></span></p>
      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" className="min-h-[44px] rounded-xl border border-amber-500/50 text-amber-200 text-[11px] font-bold px-1 leading-tight" onClick={() => go('coalition')} data-testid="minority-partner">חפש שותפה נוספת</button>
        <button type="button" className="min-h-[44px] rounded-xl border border-amber-500/50 text-amber-200 text-[11px] font-bold px-1 leading-tight" onClick={() => go('coalition')} data-testid="minority-external">הסכם תמיכה מבחוץ</button>
        <button type="button" className="min-h-[44px] rounded-xl border border-rose-500/50 text-rose-200 text-[11px] font-bold px-1 leading-tight flex items-center justify-center gap-1" onClick={() => go('opposition')} data-testid="minority-dissolve"><Landmark size={13} aria-hidden />פזר את הכנסת</button></div>
    </section>)
}

/** One scrollable chip row: ticking clocks + headline risks. Renders nothing when there is nothing to warn about. */
export function StatusStrip() {
  const { game: g } = useGame(); const k = g.career61
  if (!k || k.ending) return null
  const clocks = clocksOf(g).slice(0, 3); const risks = headlineRisks(g)
  if (!clocks.length && !risks.length) return null
  const CT = { urgent: TONE.bad, soon: TONE.warn, calm: TONE.info } as Record<string, string>
  return (
    <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1" data-testid="status-strip" role="list" aria-label="מצב החודש">
      {clocks.map(c => <button key={c.id} type="button" role="listitem" data-testid="clock-chip" onClick={() => go('month')} className={`shrink-0 min-h-[44px] px-3 rounded-full border text-[12px] font-bold whitespace-nowrap inline-flex items-center gap-1.5 ${CT[c.tone] ?? TONE.info}`}><Hourglass size={13} strokeWidth={1.75} aria-hidden />{c.label}</button>)}
      {risks.map(x => <span key={x.id} role="listitem" data-testid="risk-chip-month" className={`shrink-0 min-h-[44px] px-3 rounded-full border text-[12px] font-bold whitespace-nowrap inline-flex items-center gap-1.5 ${x.tone === 'bad' ? TONE.bad : TONE.warn}`}><TriangleAlert size={13} strokeWidth={1.75} aria-hidden />{x.label}</span>)}
    </div>)
}
