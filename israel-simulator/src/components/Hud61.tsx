import { useEffect, useRef, useState } from 'react'
import { fmtMoney } from '../utils/money'
import { CalendarCheck } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Confirm, Modal } from './ui'
import { publicTrust, withYou } from '../engine/career61'
import type { MonthlyReport } from '../types'
import { followersOf, NETS } from '../engine/social'
import { gnd } from '../utils/gender'
import { viewOfEntry } from './voteView'
import { Hemicycle, VoteOverlay, reducedMotion } from './Hemicycle'
import { playerRealRole, realMkHistory } from '../engine/realmk'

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

const fmtFollowers = (n: number) => Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`

/** Floating "+3 אמון" / "-₪15K" / "+1.2K עוקבים" pills after every state change. */
function DeltaPills() {
  const { game: g } = useGame()
  const snap = () => ({ trust: publicTrust(g), funds: g.career61?.funds ?? 0, fol: NETS.reduce((t, n) => t + followersOf(g, n), 0), id: g.id })
  const prev = useRef(snap()); const [pills, setPills] = useState<{ id: number; text: string; tone: string }[]>([]); const seq = useRef(0)
  const cur = snap()
  useEffect(() => {
    const p = prev.current; prev.current = cur; if (p.id !== cur.id) return
    const add: { text: string; tone: string }[] = []
    const dt = Math.round(cur.trust - p.trust); if (dt) add.push({ text: `${dt > 0 ? '+' : ''}${dt} אמון`, tone: dt > 0 ? 'ok' : 'bad' })
    const df = cur.funds - p.funds; if (Math.abs(df) >= 1) add.push({ text: `${df > 0 ? '+' : '-'}${fmtMoney(Math.abs(df))}`, tone: df > 0 ? 'ok' : 'bad' })
    const dl = cur.fol - p.fol; if (Math.abs(dl) >= 50) add.push({ text: `${dl > 0 ? '+' : '-'}${fmtFollowers(Math.abs(dl))} עוקבים`, tone: dl > 0 ? 'ok' : 'bad' })
    if (!add.length) return
    const items = add.map(a => ({ ...a, id: ++seq.current })); setPills(x => [...x, ...items].slice(-5))
    const t = setTimeout(() => setPills(x => x.filter(y => !items.some(i => i.id === y.id))), 2000); return () => clearTimeout(t)
  })
  if (!pills.length) return null
  return <div className="fixed z-[60] inset-x-0 top-24 flex flex-wrap justify-center gap-1.5 pointer-events-none" aria-hidden data-testid="delta-pills">{pills.map(p => <span key={p.id} className={`delta-pill px-2.5 py-1 rounded-full text-xs font-extrabold border ${p.tone === 'ok' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' : 'bg-red-500/20 text-red-300 border-red-500/50'}`}>{p.text}</span>)}</div>
}

/** Skippable swearing-in / career-launch ceremony, shown once per career. */
function Ceremony() {
  const { game: g } = useGame()
  const k = g.career61!; const c = g.career!
  const key = `ceremony:${g.id}`
  const [open, setOpen] = useState(() => { try { return k.month === 0 && !!c.personId && localStorage.getItem(key) == null } catch { return false } })
  const party = g.parties.find(p => p.id === c.partyId)
  const mine = party?.seats ?? 0
  const [lit, setLit] = useState(reducedMotion() ? mine : 0)
  useEffect(() => { if (!open || lit >= mine) return; const t = setInterval(() => setLit(v => Math.min(mine, v + 1)), 40); return () => clearInterval(t) }, [open, lit, mine])
  if (!open) return null
  const close = () => { try { localStorage.setItem(key, '1') } catch { /* ignore */ } setOpen(false); window.dispatchEvent(new Event('ceremony-done')) }
  const colors = Array.from({ length: 120 }, (_, i) => (i < lit ? (party?.color || '#3b82f6') : '#1e293b'))
  const conf = Array.from({ length: 24 }, (_, i) => ({ left: `${(i * 37) % 100}%`, delay: `${(i % 8) * 0.18}s`, bg: i % 2 ? '#3b82f6' : '#f8fafc' }))
  return (
    <div className="fixed inset-0 z-[80] bg-bg/95 backdrop-blur grid place-items-center p-4 overflow-hidden fade-in" role="dialog" aria-modal="true" aria-label="טקס השבעה" data-testid="ceremony">
      {conf.map((x, i) => <i key={i} className="confetti" style={{ left: x.left, animationDelay: x.delay, background: x.bg }} aria-hidden />)}
      <div className="card p-5 w-full max-w-md grid gap-3 text-center relative">
        <div className="text-5xl" aria-hidden>🇮🇱</div>
        <h2 className="font-extrabold text-xl">{c.name}</h2>
        <p className="text-sm text-tx2" data-testid="ceremony-line">{k.opening === 'realMk' ? realMkHistory(g, playerRealRole(g), c.name, party?.hebrewName ?? '') : <>{party ? `${gnd('מצטרף/ת', k.gender)} לכנסת מטעם ${party.hebrewName}` : 'הקריירה מתחילה'}.</>} {mine ? `${mine} מושבים בסיעה.` : ''}</p>
        <Hemicycle colors={colors} label="מושבי הסיעה במליאה" />
        <Btn variant="primary" className="min-h-[48px]" onClick={close} data-testid="ceremony-skip">{lit >= mine ? 'מתחילים' : 'דילוג'}</Btn>
      </div>
    </div>)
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
      <div className="text-[11px] text-tx2 truncate">{w.missing > 0 ? `חסרים ${w.missing} ל-61` : 'יש לך 61!'} · חודש <span key={k.month} className="month-flip" data-testid="hud-month">{k.month + 1}</span></div>
      <DeltaPills /><Ceremony />
    </div>
  )
}

/** Fixed bar above the bottom navigation: action dots + "end of month" (always in reach with the thumb). */
export function EndMonthBar() {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const [warn, setWarn] = useState(false); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false)
  const [queue, setQueue] = useState<(ReturnType<typeof viewOfEntry> & { declared?: boolean })[]>([])
  const end = () => {
    setWarn(false); setBusy(true)
    const prev = g.currentDate
    const ok = apply({ type: 'CAREER61_END_MONTH' }); setBusy(false)
    if (ok) {
      // every plenum vote that happened this month is replayed as a live count, then the report opens
      const ng = useGame.getState().game; const nk = ng.career61
      const q = ng.bills.flatMap(b => b.votes.filter(v => v.date > prev).map(v => {
        const lg = nk?.voteLog.find(x => x.billId === b.id && x.date === v.date)
        return { ...viewOfEntry(ng, b, v), mine: v.mine ?? lg?.vote, declared: lg?.declared, date: v.date }
      })).sort((a, b) => a.date.localeCompare(b.date)).slice(-4)
      if (q.length && !reducedMotion()) setQueue(q); else setOpen(true)
    }
  }
  const nextVote = () => { const rest = queue.slice(1); setQueue(rest); if (!rest.length) setOpen(true) }
  return (
    <div className="fixed inset-x-0 z-30 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] lg:bottom-0 lg:right-60 px-3 py-2 bg-bg2/95 backdrop-blur-lg border-t border-line flex items-center gap-3" data-testid="end-month-bar">
      <div className="text-[12px] text-tx2 flex items-center gap-2 min-w-0 flex-1">
        <span className="flex gap-1" aria-hidden>{Array.from({ length: k.actionsMax }, (_, i) => <i key={i} className={`act-dot block w-3.5 h-3.5 rounded-full ${i < k.actionsLeft ? 'bg-white' : 'bg-white/15 used'}`} />)}</span>
        <span className="truncate">פעולות: <b className="text-tx" data-testid="actions-left"><bdi dir="ltr">{k.actionsLeft}/{k.actionsMax}</bdi></b></span>
      </div>
      <Btn variant="primary" className="min-h-[48px] px-5 font-extrabold" disabled={busy || !!c.legacy || g.phase !== 'simulation'} title={g.phase !== 'simulation' ? 'בתקופת הבחירות מתקדמים במסך הבחירות' : undefined} onClick={() => (k.actionsLeft > 0 ? setWarn(true) : end())}><CalendarCheck size={16} />סיום החודש</Btn>
      {queue[0] && <VoteOverlay key={queue[0].title + queue.length} title={queue[0].title} tally={queue[0]} passed={queue[0].passed} mine={queue[0].mine} declared={queue[0].declared} breaks={queue[0].breaks} paired={queue[0].paired} roll={queue[0].roll} breakdown={queue[0].breakdown} onDone={nextVote} />}
      <Confirm open={warn} text={`נשארו לך ${k.actionsLeft} פעולות החודש. לסיים את החודש בכל זאת?`} yes="סיים חודש" onNo={() => setWarn(false)} onYes={end} />
      <Modal open={open} onClose={() => setOpen(false)} title={`דוח חודשי · חודש ${k.report?.month ?? ''}`} full>
        {k.report && <ReportView r={k.report} />}
        <div className="sticky bottom-0 bg-card py-2 mt-2"><Btn variant="primary" className="w-full min-h-[48px]" onClick={() => setOpen(false)}>המשך לחודש הבא</Btn></div>
      </Modal>
    </div>
  )
}
