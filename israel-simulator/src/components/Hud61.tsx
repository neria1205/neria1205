import { STRATEGIC_MOVES } from '../engine/pools61'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { fmtMoney } from '../utils/money'
import { Handshake, Landmark, Minus, TrendingDown, BarChart3, CalendarCheck, Coins, Crown, ShieldCheck, Users, Zap, Hourglass, MessageCircle, Newspaper, Sparkles, TrendingUp, TriangleAlert, Vote, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Confirm, Modal } from './ui'
import { publicTrust, withYou } from '../engine/career61'
import { headlineRisks, momentum } from '../engine/focus61'
import { buzz } from '../utils/haptics'
import type { MonthlyReport } from '../types'
import { followersOf, NETS } from '../engine/social'
import { gnd } from '../utils/gender'
import { Hemicycle, reducedMotion } from './Hemicycle'
import { playerRealRole, realMkHistory } from '../engine/realmk'
import { getPlayerCabinetRole } from '../engine/cabinet24'
import { STAGE_LABEL } from '../engine/career'
import { DISCLAIMER } from '../utils/disclaimer'

const ICON: Record<string, LucideIcon> = { headline: Newspaper, poll: BarChart3, vote: Vote, reaction: MessageCircle, opportunity: Sparkles, threat: TriangleAlert, stats: TrendingUp, delayed: Hourglass, delegation: Users, allies: Handshake }

export function ReportView({ r }: { r: MonthlyReport }) {
  return (
    <div className="grid gap-2.5" data-testid="monthly-report">
      {r.summary && (
        <section className="card p-3 grid gap-1.5 border-cobalt/50" data-testid="month-summary" aria-label="סיכום קצר">
          <h3 className="font-bold text-sm">בקצרה · חודש {r.month}</h3>
          <ul className="grid gap-1 text-sm list-disc ps-5" data-testid="summary-headlines">{r.summary.headlines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          <div className="text-sm text-tx2" data-testid="summary-poll">{r.summary.poll}</div>
          {r.summary.next.length > 0 && <div className="text-sm" data-testid="summary-next"><b>בחודש הבא:</b><ul className="grid gap-0.5 text-tx2 list-disc ps-5">{r.summary.next.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
          <div className="text-[11px] text-tx2">הפירוט המלא מתחת.</div>
        </section>)}
      {r.cards.map((c, i) => (
        <section key={i} className="card p-3 grid gap-1.5">
          <h3 className="font-bold text-sm flex items-center gap-1.5">{(() => { const I = ICON[c.kind] ?? Newspaper; return <I size={16} strokeWidth={1.75} aria-hidden /> })()}{c.title}</h3>
          <ul className="grid gap-1 text-sm text-tx2 list-disc ps-5">{c.lines.map((l, j) => <li key={j}>{l}</li>)}</ul>
        </section>))}
    </div>
  )
}

/** Phase 3: the month-end report as a newspaper edition: masthead, lead headline, secondary headlines, poll, momentum + headline-risk chips, then the full detail folded below. */
export function MonthEdition({ r, onClose }: { r: MonthlyReport; onClose: () => void }) {
  const { game: g } = useGame(); const m = momentum(g); const risks = headlineRisks(g)
  const [lead, ...rest] = r.summary?.headlines ?? []
  const M = m.dir === 'up' ? TrendingUp : m.dir === 'down' ? TrendingDown : Minus
  const tone = m.dir === 'up' ? 'text-emerald-300 border-emerald-500/50 bg-emerald-500/10' : m.dir === 'down' ? 'text-rose-300 border-rose-500/50 bg-rose-500/10' : 'text-tx2 border-line bg-white/5'
  useEffect(() => { buzz('edition') }, [])
  return (
    <div className="grid gap-3" data-testid="month-edition">
      <header className="text-center border-y-2 border-double border-tx2/40 py-2">
        <div className="text-[10px] tracking-[.3em] text-tx2 font-bold">THE POLITICAL SIMULATOR</div>
        <h2 className="font-black text-2xl leading-tight font-serif">מהדורת סיכום חודש</h2>
        <div className="text-[11px] text-tx2">חודש {r.month} · {r.date}</div>
      </header>
      <div className="flex flex-wrap gap-1.5" data-testid="edition-chips">
        <span className={`stat-chip border ${tone}`} data-testid="momentum-badge" data-dir={m.dir}><M size={13} strokeWidth={1.75} aria-hidden />מומנטום {m.dir === 'up' ? 'עולה' : m.dir === 'down' ? 'יורד' : 'יציב'}{m.delta ? <bdi dir="ltr"> {m.delta > 0 ? '+' : ''}{m.delta}</bdi> : null}</span>
        {risks.map(x => <span key={x.id} className={`stat-chip border ${x.tone === 'bad' ? 'text-rose-300 border-rose-500/50 bg-rose-500/10' : 'text-amber-300 border-amber-500/50 bg-amber-500/10'}`} data-testid="risk-chip"><TriangleAlert size={12} strokeWidth={1.75} aria-hidden />סיכון כותרת: {x.label}</span>)}
      </div>
      {lead && <section className="card p-3 border-cobalt/50" data-testid="month-summary" aria-label="כותרת ראשית">
        <h3 className="font-black text-xl leading-snug">{lead}</h3>
        {rest.length > 0 && <ul className="grid gap-1.5 text-sm mt-2 border-t border-line pt-2" data-testid="summary-headlines">{rest.map((l, i) => <li key={i} className="flex gap-2"><span className="text-accent" aria-hidden>▪</span>{l}</li>)}</ul>}
      </section>}
      {r.summary && <div className="text-sm text-tx2 flex items-start gap-2" data-testid="summary-poll"><BarChart3 size={16} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />{r.summary.poll}</div>}
      {r.summary && r.summary.next.length > 0 && <div className="text-sm" data-testid="summary-next"><b>בחודש הבא:</b><ul className="grid gap-0.5 text-tx2 list-disc ps-5">{r.summary.next.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
      <details className="card p-3" data-testid="edition-details"><summary className="font-bold text-sm cursor-pointer min-h-[40px] flex items-center">הפירוט המלא</summary><div className="mt-2"><ReportView r={{ ...r, summary: undefined }} /></div></details>
      <div className="sticky bottom-0 bg-card py-2"><Btn variant="primary" className="w-full min-h-[48px]" onClick={onClose} data-testid="edition-continue">המשך לחודש הבא</Btn></div>
    </div>)
}

const PILL_STATS: [string, string][] = [['influence', 'השפעה'], ['recognition', 'הכרות'], ['network', 'קשרים'], ['reputation', 'מוניטין'], ['integrity', 'יושרה'], ['localStanding', 'מעמד מקומי'], ['closeness', 'קרבה ליו"ר']]
const fmtFollowers = (n: number) => Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`

type Slot = 'trust' | 'influence' | 'funds' | 'withYou' | 'other'
interface Pill { id: number; text: string; tone: 'ok' | 'bad'; slot: Slot }
/** "what changed" after every state change: pills anchored under the HUD stat that moved + a 400ms colour flash on its number. */
function useDeltas() {
  const { game: g } = useGame()
  const c = g.career
  const snap = () => ({ trust: publicTrust(g), funds: g.career61?.funds ?? 0, fol: NETS.reduce((t, n) => t + followersOf(g, n), 0), id: g.id, wy: g.career61 ? withYou(g).count : 0, st: Object.fromEntries(PILL_STATS.map(([k]) => [k, (c as unknown as Record<string, number> | null)?.[k] ?? 0])) as Record<string, number> })
  const prev = useRef(snap()); const [pills, setPills] = useState<Pill[]>([]); const [flash, setFlash] = useState<Partial<Record<Slot, { dir: 'up' | 'dn'; n: number }>>>({}); const seq = useRef(0)
  const cur = snap()
  useEffect(() => {
    const p = prev.current; prev.current = cur; if (p.id !== cur.id) return
    const add: { text: string; tone: 'ok' | 'bad'; w: number; slot: Slot }[] = []
    const arrow = (d: number) => (d > 0 ? '↑' : '↓')
    const dt = Math.round(cur.trust - p.trust); if (dt) add.push({ text: `${arrow(dt)} אמון ${dt > 0 ? '+' : ''}${dt}`, tone: dt > 0 ? 'ok' : 'bad', w: Math.abs(dt) / 3, slot: 'trust' })
    const df = cur.funds - p.funds; if (Math.abs(df) >= 1) add.push({ text: `${arrow(df)} ${df > 0 ? '+' : '-'}${fmtMoney(Math.abs(df))}`, tone: df > 0 ? 'ok' : 'bad', w: Math.abs(df) / 5, slot: 'funds' })
    const dl = cur.fol - p.fol; if (Math.abs(dl) >= 50) add.push({ text: `${arrow(dl)} ${dl > 0 ? '+' : '-'}${fmtFollowers(Math.abs(dl))} עוקבים`, tone: dl > 0 ? 'ok' : 'bad', w: Math.abs(dl) / 500, slot: 'other' })
    const dw = cur.wy - p.wy; if (dw) add.push({ text: `${arrow(dw)} ${dw > 0 ? '+' : ''}${dw}`, tone: dw > 0 ? 'ok' : 'bad', w: Math.abs(dw), slot: 'withYou' })
    for (const [k, label] of PILL_STATS) { const d = Math.round((cur.st[k] - p.st[k]) * 10) / 10; if (Math.abs(d) >= 0.5) add.push({ text: `${arrow(d)} ${label} ${d > 0 ? '+' : ''}${d}`, tone: d > 0 ? 'ok' : 'bad', w: Math.abs(d) / 2, slot: k === 'influence' ? 'influence' : 'other' }) }
    if (!add.length) return
    const items = add.sort((x, y) => y.w - x.w).slice(0, 4).map(a => ({ text: a.text, tone: a.tone, slot: a.slot, id: ++seq.current })); setPills(x => [...x, ...items].slice(-6))
    buzz(items.some(i => i.tone === 'bad') ? 'bad' : 'good')
    setFlash(f => { const nf = { ...f }; for (const i of items) if (i.slot !== 'other') nf[i.slot] = { dir: i.tone === 'ok' ? 'up' : 'dn', n: (f[i.slot]?.n ?? 0) + 1 }; return nf })
    const t = setTimeout(() => setPills(x => x.filter(y => !items.some(i => i.id === y.id))), 2300); return () => clearTimeout(t)
  })
  return { pills, flash }
}
const PILL_TONE = { ok: 'bg-emerald-500/25 text-emerald-200 border-emerald-500/60', bad: 'bg-red-500/25 text-red-200 border-red-500/60' } as const
const PillStack = ({ pills, slot }: { pills: Pill[]; slot: Slot }) => { const mine = pills.filter(p => p.slot === slot); return mine.length ? <div className="absolute top-full inset-x-0 z-[60] flex flex-col items-center gap-1 pointer-events-none mt-0.5" aria-hidden data-testid={`delta-pills-${slot}`}>{mine.map(p => <span key={p.id} className={`hud-pill px-2 py-0.5 rounded-full text-[11px] font-extrabold border whitespace-nowrap ${PILL_TONE[p.tone]}`}>{p.text}</span>)}</div> : null }

/** Skippable two-step opening ceremony, shown once per career. True full-screen: nothing underneath (nav, floating buttons, toasts) shows through. */
function Ceremony() {
  const { game: g } = useGame()
  const k = g.career61!; const c = g.career!
  const key = `ceremony:${g.id}`
  const [open, setOpen] = useState(() => { try { return k.month === 0 && !!c.personId && localStorage.getItem(key) == null } catch { return false } })
  const [step, setStep] = useState(1)
  const party = g.parties.find(p => p.id === c.partyId)
  const mine = party?.seats ?? 0
  const [lit, setLit] = useState(reducedMotion() ? mine : 0)
  useEffect(() => { if (!open || lit >= mine) return; const t = setInterval(() => setLit(v => Math.min(mine, v + 1)), 40); return () => clearInterval(t) }, [open, lit, mine])
  if (!open) return null
  const close = () => { try { localStorage.setItem(key, '1') } catch { /* ignore */ } setOpen(false); window.dispatchEvent(new Event('ceremony-done')) }
  const colors = Array.from({ length: 120 }, (_, i) => (i < lit ? (party?.color || '#3b82f6') : '#1e293b'))
  const role = playerRealRole(g)
  const roleLabel = k.opening !== 'realMk' ? gnd(STAGE_LABEL[c.subStage], k.gender) : role === 'pm' ? `ראש הממשלה · הכנסת ה-${g.currentKnesset}` : role === 'minister' ? `${gnd(getPlayerCabinetRole(g).roleTitle, k.gender)} · הכנסת ה-${g.currentKnesset}` : `${gnd('חבר/ת כנסת', k.gender)} · הכנסת ה-${g.currentKnesset}`
  const line = k.opening === 'realMk' ? realMkHistory(g, role, c.name, party?.hebrewName ?? '', k.gender) : `${party ? `${gnd('מצטרף/ת', k.gender)} לכנסת מטעם ${party.hebrewName}` : 'הקריירה מתחילה'}.`
  return createPortal(
    <div className="fixed inset-0 z-[80] bg-[#0b1120] flex flex-col overflow-hidden fade-in" role="dialog" aria-modal="true" aria-label="טקס פתיחה" data-testid="ceremony" data-overlay="onboarding">
      <div className="flex items-center justify-between gap-2 px-4 pt-[max(.75rem,env(safe-area-inset-top))] pb-2">
        <span className="text-[12px] font-bold text-tx2" data-testid="ceremony-step">שלב <span className="num">{step}</span> מתוך <span className="num">2</span></span>
        <button className="min-h-[44px] min-w-[44px] px-3 rounded-lg text-sm font-bold text-tx2 border border-line active:scale-[.97]" onClick={close} data-testid="ceremony-skip">דילוג</button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto grid place-items-center p-4">
        <div className="card p-5 w-full max-w-md grid gap-3 text-center">
          <div aria-hidden className="w-14 h-14 mx-auto rounded-2xl grid place-items-center bg-sky-500/10 border border-sky-500/40 text-sky-300"><Landmark size={30} strokeWidth={1.75} /></div>
          <span className="justify-self-center rounded-full border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 text-[12px] font-bold px-3 py-1 whitespace-nowrap" data-testid="ceremony-role">{roleLabel}</span>
          <h2 className="font-extrabold text-xl">{c.name}</h2>
          {step === 1 ? <>
            <p className="text-sm text-tx2" data-testid="ceremony-line">{line}</p>
            <Hemicycle colors={colors} label="מושבי הסיעה במליאה" />
            <div className="num text-2xl font-black" dir="ltr" data-testid="ceremony-seats">{mine} / 120</div>
            <Btn variant="primary" className="min-h-[48px]" onClick={() => setStep(2)} data-testid="ceremony-next">המשך לשלב הבא</Btn>
          </> : <>
            <p className="text-sm text-tx2" data-testid="ceremony-line2">{party ? `${party.hebrewName} · ${mine} מושבים בכנסת.` : ''} המטרה: לאסוף 61 ח"כים ולבנות קריירה חודש אחרי חודש.</p>
            <Btn variant="primary" className="min-h-[48px]" onClick={close} data-testid="ceremony-enter">{k.opening === 'realMk' && (role === 'pm' || role === 'minister') ? 'כניסה ללשכה' : 'כניסה למשחק'}</Btn>
          </>}
        </div>
      </div>
      <p className="text-[11px] text-tx2 text-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{DISCLAIMER}</p>
    </div>, document.body)
}

/** Slim HUD: collapses to a 36px strip when the page scrolls down, expands on scroll up / at the top (hysteresis). */
function useSlimHud() {
  const [slim, setSlim] = useState(false)
  useEffect(() => {
    const y = () => window.scrollY || document.documentElement.scrollTop || 0
    let last = y(), lock = 0, cur = false
    const set = (v: boolean) => { if (v === cur) return; cur = v; lock = Date.now() + 450; setSlim(v) } // the layout shrink itself moves scrollY: ignore it
    const on = () => {
      const t = y(), d = t - last
      if (Date.now() < lock) { last = t; return }
      if (t < 24) set(false)
      else if (d > 10 && t > 90) set(true)
      else if (d < -14) set(false)
      if (Math.abs(d) > 10 || t < 24) last = t
    }
    window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on)
  }, [])
  return slim
}

/** Action dots + "n/m" for the compact top bar. */
export function ActionDots() {
  const { game: g } = useGame(); const k = g.career61!
  return (
    <div className="flex items-center gap-1.5 shrink-0 rounded-full bg-white/5 border border-line px-2 py-1" aria-label="פעולות החודש">
      <span className="flex gap-1" aria-hidden>{Array.from({ length: k.actionsMax }, (_, i) => <i key={i} className={`act-dot block w-2.5 h-2.5 rounded-full ${i < k.actionsLeft ? 'bg-white' : 'bg-white/15 used'}`} />)}</span>
      <Zap size={12} strokeWidth={1.75} className="text-tx2" aria-hidden /><b className="text-[12px]" data-testid="actions-left"><bdi dir="ltr">{k.actionsLeft}/{k.actionsMax}</bdi></b>
      <span className="text-[10px] text-amber-300 whitespace-nowrap border-s border-line ps-1.5" data-testid="strategic-left" title="מהלכים אסטרטגיים: חקיקה, פיצול, כינוס מחנה, קמפיין גדול"><bdi dir="ltr" className="num">{Math.min(k.pools?.strategic ?? STRATEGIC_MOVES, k.actionsLeft)}</bdi> אסטרטגיים</span>
    </div>)
}

/** Top strip of the career HUD: trust, influence, funds, "MKs with you X/61". The end-of-month control lives in <EndMonthBar/> at the bottom. */
export function Hud61() {
  const { game: g } = useGame()
  const k = g.career61!; const c = g.career!
  const w = withYou(g); const { pills, flash } = useDeltas(); const slim = useSlimHud()
  const val = (slot: Slot, node: ReactNode) => <div key={`${slot}${flash[slot]?.n ?? 0}`} className={`font-extrabold text-sm leading-tight whitespace-nowrap ${flash[slot] ? `flash-${flash[slot]!.dir}` : ''}`}>{node}</div>
  const ICO: Record<string, LucideIcon> = { trust: ShieldCheck, influence: Crown, funds: Coins, withYou: Users }
  const chip = (slot: Slot, label: string, value: string | number) => { const I = ICO[slot]; return <div className={`relative rounded-lg bg-white/5 border border-line px-2 min-w-0 ${slim ? 'py-0.5 flex items-center gap-2' : 'py-1'}`} data-hud={slot} aria-label={label}>{slim ? <I size={14} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /> : <div className="text-[10px] text-tx2 leading-tight truncate flex items-center gap-1"><I size={11} strokeWidth={1.75} className="shrink-0" aria-hidden />{label}</div>}{val(slot, value)}<PillStack pills={pills} slot={slot} /></div> }
  return (
    <div className={`relative px-3 ${slim ? 'py-1' : 'py-2'} bg-bg2/95 border-b border-line grid gap-1.5 hud-wrap`} aria-label="מצב הקריירה" data-testid="hud61" data-slim={slim ? 1 : 0}>
      <div className="grid grid-cols-4 gap-1.5">
        {chip('trust', 'אמון הציבור', publicTrust(g))}
        {chip('influence', 'השפעה', Math.round(c.influence))}
        {chip('funds', 'כסף', fmtMoney(k.funds))}
        <div className={`relative rounded-lg border px-2 py-1 min-w-0 ${slim ? 'flex items-center gap-1.5 ' : ''}${w.missing === 0 ? 'bg-emerald-500/15 border-emerald-500/50' : 'bg-white/5 border-line'}`} data-hud="withYou">{slim ? <Users size={14} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /> : <div className="text-[10px] text-tx2 leading-tight truncate flex items-center gap-1"><Users size={11} strokeWidth={1.75} className="shrink-0" aria-hidden />ח"כים איתך</div>}{val('withYou', <span data-testid="with-you"><bdi dir="ltr">{w.count} / 61</bdi></span>)}<PillStack pills={pills} slot="withYou" /></div>
      </div>
      <div className={`grid gap-1 ${slim ? 'hidden' : ''}`} data-testid="mk-bar">
        <div className="grid gap-px" style={{ gridTemplateColumns: 'repeat(61, minmax(0, 1fr))' }} role="progressbar" aria-valuemin={0} aria-valuemax={61} aria-valuenow={w.count} aria-label="ח&quot;כים איתך מתוך 61">{Array.from({ length: 61 }, (_, i) => <i key={i} className={`block h-2 rounded-[1px] ${i < w.count ? 'bg-sky-400' : i === 60 ? 'bg-amber-400/70' : 'bg-white/10'}`} />)}</div>
        <div className={`relative text-[11px] text-tx2 truncate ${slim ? 'hidden' : ''}`}>{w.missing > 0 ? `חסרים ${w.missing} ל-61` : 'יש לך 61!'} · חודש <span key={k.month} className="month-flip" data-testid="hud-month">{k.month + 1}</span><PillStack pills={pills} slot="other" /></div>
      </div>
      <Ceremony />
    </div>
  )
}

/** Fixed bar above the bottom navigation: action dots + "end of month" (always in reach with the thumb). */
export function EndMonthBar() {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const [warn, setWarn] = useState(false); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false)
  const end = () => {
    setWarn(false); setBusy(true)
    const ok = apply({ type: 'CAREER61_END_MONTH' }); setBusy(false)
    if (ok) setOpen(true) // bills resolved at month end appear quietly in the report, the news and the bills list (no overlay)
  }
  return (
    <div>
      <Btn data-testid="end-month-bar" data-tour-id="end-month" variant={k.actionsLeft > 0 ? 'default' : 'primary'} className={`fixed z-30 left-1/2 -translate-x-1/2 bottom-[calc(3.6rem+env(safe-area-inset-bottom)+.7rem)] lg:bottom-4 min-h-[44px] px-6 rounded-full font-extrabold shadow-lg shadow-black/40 ${k.actionsLeft > 0 ? 'bg-bg2/95 backdrop-blur border-sky-400/50 shadow-[0_0_14px_rgba(56,189,248,.25)]' : 'end-pulse'}`} disabled={busy || !!c.legacy || g.phase !== 'simulation'} title={g.phase !== 'simulation' ? 'בתקופת הבחירות מתקדמים במסך הבחירות' : undefined} onClick={() => (k.actionsLeft > 0 ? setWarn(true) : end())}><CalendarCheck size={16} strokeWidth={1.75} />סיום החודש</Btn>
      <Confirm open={warn} text={`נשארו לך ${k.actionsLeft} פעולות החודש. לסיים את החודש בכל זאת?`} yes="סיים חודש" onNo={() => setWarn(false)} onYes={end} />
      <Modal open={open} onClose={() => setOpen(false)} title={`מהדורה · חודש ${k.report?.month ?? ''}`} full>
        {k.report && <MonthEdition r={k.report} onClose={() => setOpen(false)} />}
      </Modal>
    </div>
  )
}
