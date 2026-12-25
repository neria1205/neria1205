import { FactionPost } from './Extras61'
import { useEffect, useRef, useState } from 'react'
import { Handshake, Lock } from 'lucide-react'
import { partyAccess } from '../engine/access'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Empty, Modal } from './ui'
import { factionChat } from '../engine/factionchat'
import { P67, alignedMks, brewOf, brewTpl, campOf, delegatablePledge } from '../engine/phase67'
import { fmtMoney } from '../utils/money'
import { trustOf } from '../engine/career61'
import { mkInitials } from '../engine/members'

const initials = mkInitials

/** "קבוצת הסיעה": dark messaging thread. New messages (after an action) appear after a short typing-dots animation. */
export function FactionChat() {
  const { game: g } = useGame()
  const msgs = factionChat(g); const seen = useRef<Set<string> | null>(null)
  const [typing, setTyping] = useState(false); const [shown, setShown] = useState<string[]>(() => msgs.map(m => m.key))
  const keys = msgs.map(m => m.key).join('|')
  useEffect(() => {
    if (seen.current === null) { seen.current = new Set(msgs.map(m => m.key)); return }
    const fresh = msgs.filter(m => !seen.current!.has(m.key)); if (!fresh.length) return
    fresh.forEach(m => seen.current!.add(m.key)); setTyping(true)
    const t = setTimeout(() => { setTyping(false); setShown(msgs.map(m => m.key)) }, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 1100)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys])
  const party = g.parties.find(p => p.id === g.career?.partyId)
  return (
    <Card title={`קבוצת הסיעה${party ? ` · ${party.hebrewName}` : ''}`} id="faction-chat">
      <div className="rounded-xl bg-bg/60 border border-line p-2.5 grid gap-2 max-h-80 overflow-y-auto" data-testid="faction-chat" aria-live="polite">
        {msgs.filter(m => shown.includes(m.key)).map(m => (
          <div key={m.key} className="flex gap-2 items-start stagger"><span className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-extrabold text-white shrink-0" style={{ background: party?.color || '#475569' }} aria-hidden>{initials(m.who)}</span>
            <div className={`rounded-2xl rounded-ss-sm px-3 py-1.5 text-sm max-w-[85%] border ${m.tone === 'warn' ? 'bg-amber-500/10 border-amber-500/30' : m.tone === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-white/5 border-line'}`}><div className="text-[11px] font-bold text-accent">{m.who}</div>{m.text}</div></div>))}
        {typing && <div className="flex gap-1 items-center ps-10" data-testid="typing" aria-label="מקלידים"><i className="typing-dot" /><i className="typing-dot" style={{ animationDelay: '.15s' }} /><i className="typing-dot" style={{ animationDelay: '.3s' }} /></div>}
      </div>
      <div className="mt-2"><FactionPost /></div>
      <p className="text-[11px] text-tx2 mt-1.5">תגובות בדיוניות ומחושבות מהמשחק. אינן ציטוטים של אנשים אמיתיים.</p>
    </Card>)
}

/** "המחנה שלך": bargaining power + aligned MKs + rally / ultimatum / list-method campaign. */
export function CampCard() {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!; const camp = campOf(g); const al = alignedMks(g)
  const canAct = k.actionsLeft > 0 && !c.legacy; const canMoney = k.funds >= P67.camp.rallyCostFunds
  const method = camp.listMethod ?? 'committee'; const [more, setMore] = useState(false)
  const chair = !!c.partyId && partyAccess(g, c.partyId).open
  const name = (id: string) => g.members.find(m => m.id === id)?.fullName ?? id
  return (
    <>
    <Card title="המחנה שלך" id="camp-card">
      <div className="grid gap-2.5" data-testid="camp-card">
        <div className="flex items-center justify-between gap-2 text-sm"><Badge tone={al.length >= P67.camp.ultimatumAligned ? 'ok' : 'mute'}>{al.length} ח"כים במחנה</Badge><b dir="ltr" data-testid="camp-power" className="text-lg">{Math.round(camp.power)} / 100</b></div>
        <div className="relative pt-4">
          <span className="absolute top-0 text-[11px] font-bold text-amber-300 whitespace-nowrap" style={{ insetInlineStart: `${P67.camp.ministerPower}%`, transform: 'translateX(50%)' }}>{camp.power >= P67.camp.ministerPower ? 'תיק שר מובטח' : `תיק שר מובטח \u2066(${P67.camp.ministerPower})\u2069`}</span>
          <Bar value={camp.power} label="כוח מיקוח פנימי" showNum={false} />
          <i className="absolute bottom-0 w-0.5 h-3 bg-amber-300" style={{ insetInlineStart: `${P67.camp.ministerPower}%` }} aria-hidden />
        </div>
        {al.length > 0 && <div className="flex flex-wrap gap-1.5" data-testid="camp-mks">{al.slice(0, 3).map(id => <span key={id} className="stat-chip border border-line bg-white/5 text-xs">{name(id)} <span className="text-tx2">אמון</span> <b className="tabular-nums">{trustOf(g, id)}</b></span>)}{al.length > 3 && <button type="button" className="stat-chip border border-accent/50 text-accent text-xs min-h-[32px]" onClick={() => setMore(true)} data-testid="camp-more"><span className="num" dir="ltr">+{al.length - 3}</span> נוספים</button>}</div>}
        <div className="grid grid-cols-2 gap-2">
          <Btn variant="primary" className="min-h-[48px] text-sm" disabled={!canAct || !canMoney} onClick={() => apply({ type: 'CAREER61_CAMP', act: 'rally' })} data-testid="camp-rally">כנס מחנה <span className="num" dir="ltr">{fmtMoney(P67.camp.rallyCostFunds)}</span></Btn>
          <Btn className="min-h-[48px] text-sm" disabled={!canAct || al.length < P67.camp.ultimatumAligned} onClick={() => apply({ type: 'CAREER61_CAMP', act: 'ultimatum' })} data-testid="camp-ultimatum">אולטימטום פנימי</Btn>
        </div>
        {al.length < P67.camp.ultimatumAligned && <p className="text-[11px] text-tx2">אולטימטום דורש {P67.camp.ultimatumAligned} ח"כים במחנה. כל מהלך עולה פעולה.</p>}
      </div>
    </Card>
    <Card title="שיטת בחירת הרשימה" id="camp-list">
      <div className="grid gap-2">
        <div className="seg !mb-0" role="radiogroup" aria-label="שיטת בחירת הרשימה">{(['committee', 'primaries'] as const).map(m => <button key={m} role="radio" aria-checked={m === method} aria-selected={m === method} disabled={!chair || (!canAct && m !== method)} data-testid={`camp-list-${m}`} onClick={() => { if (m !== method) apply({ type: 'CAREER61_CAMP', act: 'listCampaign', method: m }) }}>{m === 'primaries' ? 'לפריימריז' : 'לוועדה מסדרת'}</button>)}</div>
        <p className="text-xs text-tx2">היום: {method === 'primaries' ? 'פריימריז (מעדיפים מוכרות)' : 'ועדה מסדרת (מעדיפה קשרים)'}.{camp.listProgress ? <> קמפיין בעיצומו: <span className="num" dir="ltr">{Math.round(camp.listProgress)}%</span>.</> : ''}</p>
        {!chair && <p className="text-[11px] text-amber-300 flex items-center gap-1.5" data-testid="camp-list-locked"><Lock size={12} strokeWidth={1.75} aria-hidden />שינוי שיטת בחירת הרשימה פתוח ליו״ר המפלגה בלבד.</p>}
      </div>
    </Card>
    <Modal open={more} onClose={() => setMore(false)} title="ח&quot;כים במחנה"><ul className="grid gap-1.5" data-testid="camp-list-all">{al.map(id => <li key={id} className="card p-2.5 flex justify-between min-h-[44px] items-center"><b>{name(id)}</b><span className="tabular-nums text-tx2">נאמנות {trustOf(g, id)}</span></li>)}</ul></Modal>
    </>)
}

/** "מה מתבשל": 1-3 storylines that erupt in 2-4 months unless you intervene. */
export function BrewCard() {
  const { game: g, apply } = useGame(); const k = g.career61!; const list = brewOf(g)
  const active = list.filter(b => !b.done); const recent = list.filter(b => b.done).slice(-2)
  return (
    <Card title="מה מתבשל" id="brewing">
      <div className="grid gap-2" data-testid="brewing">
        {active.length === 0 && <Empty>כרגע שקט. סיפורים חדשים מתחילים להתבשל מדי חודש.</Empty>}
        {active.map(b => { const left = Math.max(0, b.eruptMonth - k.month); const tpl = brewTpl(b.tplId); return (
          <div key={b.id} className="border border-line rounded-lg p-2.5 grid gap-1.5" data-testid="brew-item">
            <div className="flex items-center gap-1.5 flex-wrap"><b className="text-sm">{b.title}</b><Badge tone={b.kind === 'crisis' ? 'bad' : 'ok'}>{b.kind === 'crisis' ? 'משבר' : 'הזדמנות'}</Badge><Badge tone="warn">{left === 0 ? 'מתפרץ החודש' : (left === 1 ? "חודש אחד להתפרצות" : left === 2 ? "חודשיים להתפרצות" : `${left} חודשים להתפרצות`)}</Badge></div>
            <p className="text-xs text-tx2">{b.blurb}</p>
            <Btn size="sm" className="min-h-[44px]" disabled={b.intervened || k.actionsLeft <= 0} onClick={() => apply({ type: 'CAREER61_BREW', id: b.id })}>{b.intervened ? 'התערבתם. הצוות מטפל' : `${tpl?.act ?? 'להתערב'} (פעולה)`}</Btn></div>) })}
        {recent.map(b => <div key={b.id} className="text-[11px] text-tx2">{b.done === 'defused' ? '✓ נוטרל' : b.kind === 'chance' ? '• התממש' : '✗ התפרץ'}: {b.title}</div>)}
      </div>
    </Card>)
}

/** Promises split in two: yours / made to you. Deadlines in months, breach penalty, delegation to staff. */
export function PledgesTwoSided() {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const canAct = k.actionsLeft > 0 && !c.legacy
  const nameOf = (id: string) => g.members.find(m => m.id === id)?.fullName ?? ''
  const months = (d: string) => Math.max(0, Math.round((Date.parse(d) - Date.parse(g.currentDate)) / (30.4 * 864e5)))
  const staff = delegatablePledge(g)
  const open = (dir: 'mine' | 'theirs') => k.pledges.filter(p => p.dir === dir).slice(0, 8)
  const row = (p: typeof k.pledges[number]) => (
    <li key={p.id} className="border border-line rounded-lg p-2.5 grid gap-1" data-testid="pledge-row">
      <div className="flex items-center gap-1.5 flex-wrap"><b className="text-sm">{nameOf(p.memberId)}</b><Badge tone={p.status === 'kept' ? 'ok' : p.status === 'broken' ? 'bad' : p.status === 'void' ? 'mute' : 'info'}>{{ open: 'פתוחה', kept: 'קויימה', broken: 'הופרה', void: 'פקעה' }[p.status]}</Badge>{p.delegated && <Badge tone="info">הצוות עוקב</Badge>}</div>
      <div className="text-xs text-tx2">{p.text}</div>
      {p.status === 'open' && <div className="text-[11px] text-tx2">מועד: עוד <b className="text-tx">{months(p.dueDate)}</b> חודשים ({p.dueDate}) · {p.dir === 'mine' ? `אם תפרו: -${p.delegated ? Math.round(22 * P67.pledge.delegatePenaltyFactor) : 22} אמון אצלו/ה` : 'אם יפרו: -10 אמון בהם'}</div>}
      {p.status === 'open' && p.dir === 'mine' && <div className="flex gap-1.5 flex-wrap"><Btn size="sm" variant="primary" className="min-h-[44px]" disabled={!canAct} onClick={() => apply({ type: 'CAREER61_PLEDGE', id: p.id, keep: true })}>קיים (פעולה)</Btn>
        <Btn size="sm" className="min-h-[44px]" disabled={!!p.delegated || !staff} title={staff ? '' : 'צריך דובר, אסטרטג או יועץ קמפיין מגויס'} onClick={() => apply({ type: 'CAREER61_PLEDGE_DELEGATE', id: p.id })} data-testid="delegate">{p.delegated ? 'הועבר לצוות' : staff ? 'העבר לצוות' : 'אין צוות מגויס'}</Btn></div>}
    </li>)
  return (
    <div className="grid gap-3" data-testid="pledges-two">
      {([['mine', 'ההבטחות שלך', 'לא הבטחתם כלום. פגישה מוצלחת יוצרת הבטחה.'], ['theirs', 'מה הבטיחו לך', 'אף אחד עוד לא הבטיח לכם דבר.']] as const).map(([dir, title, empty]) => {
        const list = open(dir); const n = list.filter(p => p.status === 'open').length
        return list.length === 0
          ? <div key={dir} className="rounded-xl border border-line bg-white/[0.03] px-3 min-h-[48px] flex items-center gap-2 text-sm" data-testid={`pledges-empty-${dir}`}><Handshake size={18} className="text-tx2 shrink-0" aria-hidden /><b>{title} ({n} פתוחות)</b><span className="text-xs text-tx2 truncate">· {empty}</span></div>
          : <Card key={dir} title={`${title} (${n} פתוחות)`}><ul className="grid gap-1.5">{list.map(row)}</ul></Card> })}
    </div>)
}

/** Month-1 spotlight onboarding: 4 steps tied to the monthly checklist, soft cobalt ring around each target. */
/** Waits while any other dialog (ceremony, end-month confirm, sheets) is open; never renders under one. */
export function Spotlight({ onDone }: { onDone: () => void }) {
  const [blocked, setBlocked] = useState(true)
  useEffect(() => { const chk = () => setBlocked(!!document.querySelector('[role="dialog"]:not([data-testid="spotlight"])')); chk(); const t = setInterval(chk, 150); return () => clearInterval(t) }, [])
  return blocked ? null : <SpotlightInner onDone={onDone} />
}
function SpotlightInner({ onDone }: { onDone: () => void }) {
  const STEPS = [
    { t: 'people-media', h: '1. פגישה עם חבר כנסת', b: 'פתחו "אנשים ותקשורת" ובחרו עם מי להיפגש. פגישה בונה אמון ויוצרת הבטחות.' },
    { t: 'knesset', h: '2. חוק או הצבעה', b: 'ב"בכנסת" אפשר לנסח הצעת חוק או להצביע על הצעות של אחרים. ההצבעה חינמית.' },
    { t: 'people-media', h: '3. פוסט חינמי', b: 'ברשתות חברתיות הפוסט החודשי לא עולה פעולה. הוא מגדיל את ההכרות והעוקבים.' },
    { t: 'end-month', h: '4. סיום החודש', b: 'כשסיימתם את הפעולות, לחצו "סיום החודש" כדי לקבל דוח ולהתקדם.' },
  ]
  const [i, setI] = useState(0); const [r, setR] = useState<{ top: number; left: number; width: number; height: number } | null>(null); const st = STEPS[i]
  useEffect(() => {
    const find = () => document.querySelector<HTMLElement>(`[data-tour-id="${st.t}"]`)
    const pad = 6
    const measure = () => { const e = find(); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top - pad, left: b.left - pad, width: b.width + pad * 2, height: b.height + pad * 2 } }
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setR(null)
    find()?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
    // wait for layout to settle: re-measure each frame until the rect is unchanged for several frames, then keep it live on scroll/resize
    let raf = 0; let last = ''; let stable = 0; let live = false
    const tick = () => { const m = measure(); const k = m ? `${Math.round(m.top)}|${Math.round(m.left)}|${Math.round(m.width)}|${Math.round(m.height)}` : ''; if (k === last) stable++; else { stable = 0; last = k }; if (stable >= 6) { live = true; setR(m) } else raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    const upd = () => { if (live) setR(measure()) }
    window.addEventListener('resize', upd); window.addEventListener('scroll', upd, true)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(upd) : null; const el = find(); if (el && ro) ro.observe(el)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', upd); window.removeEventListener('scroll', upd, true); ro?.disconnect() }
  }, [st.t, i])
  const low = r ? r.top > window.innerHeight / 2 : false
  const arrowX = r ? Math.min(Math.max(r.left + r.width / 2, 28), window.innerWidth - 28) : 0
  return (
    <div className="fixed inset-0 z-[75]" role="dialog" aria-label="הדרכה" data-testid="spotlight" data-overlay="onboarding">
      {r ? <div className="absolute rounded-xl pointer-events-none spot-ring" data-testid="spot-ring" style={{ top: r.top, left: r.left, width: r.width, height: r.height, boxShadow: '0 0 0 3px #38bdf8, 0 0 0 9999px rgba(7,12,24,.78)' }} /> : <div className="absolute inset-0 bg-[#070c18]/78" />}
      <div className="absolute inset-x-3 rounded-2xl p-3 grid gap-2 bg-[#131c31] border-2 border-[#38bdf8] shadow-2xl shadow-black/60" data-testid="spot-card" style={low ? { top: 'max(12px, env(safe-area-inset-top))' } : { bottom: 'calc(8rem + env(safe-area-inset-bottom))' }}>
        {r && <span aria-hidden className="absolute w-3 h-3 rotate-45 bg-[#131c31] border-[#38bdf8]" style={low ? { bottom: -8, left: arrowX - 12 - 6, borderRightWidth: 2, borderBottomWidth: 2 } : { top: -8, left: arrowX - 12 - 6, borderLeftWidth: 2, borderTopWidth: 2 }} />}
        <div className="flex items-center justify-between gap-2"><span className="text-[11px] text-tx2" data-testid="spot-progress">הדרכה <span className="num">{i + 1}</span> מתוך <span className="num">{STEPS.length}</span></span>
          <span className="flex gap-1" aria-hidden>{STEPS.map((_, j) => <i key={j} className={`w-2 h-2 rounded-full ${j === i ? 'bg-[#38bdf8]' : 'bg-white/20'}`} />)}</span></div>
        <b>{st.h}</b><p className="text-sm text-tx2">{st.b}</p>
        <div className="flex gap-2 justify-end"><Btn size="sm" className="min-h-[44px]" onClick={onDone} data-testid="spot-dismiss">סגירה</Btn>
          <Btn size="sm" variant="primary" className="min-h-[44px]" onClick={() => (i + 1 >= STEPS.length ? onDone() : setI(i + 1))} data-testid="spot-next">{i + 1 >= STEPS.length ? 'סיום' : 'הבא'}</Btn></div>
      </div>
    </div>)
}
