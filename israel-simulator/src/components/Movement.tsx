import { useState, type ReactNode } from 'react'
import { Building2, Check, ChevronLeft, Coins, Dices, Eye, FileSignature, GraduationCap, Home, Landmark, Lock, MapPin, Megaphone, Scale, Shield, Target, TrendingUp, UserPlus, Users, X, type LucideIcon } from 'lucide-react'
import { Btn, Modal } from './ui'
import { useGame } from '../store/gameStore'
import { contactById } from '../engine/contactsRoster'
import { MV, REGIONS, actBlocked, chanceTone, defaultName, foundBlocked, foundReq, goalOf, ideologyOf, knessetChance, knessetChanceParts, leaderBlurb, leaderCandidates, movementOf, offers, partyReq, partyStartPop, sizeOf, usedThisMonth, type MoveAct } from '../engine/movement'
import { go } from '../utils/useRoute'
import type { GameState } from '../types'

/** Phase 97 – תנועה אזרחית: progress card + founding sheet (field page), the "התנועה שלי" hub, and the quick-entry card on "החודש שלי". */
const GOAL_ICON: Record<string, LucideIcon> = { cost: Coins, rebuild: Home, burden: Scale, education: GraduationCap, safety: Shield, transparency: Eye }
const kfmt = (k: number) => `₪${Math.round(k * 1000).toLocaleString('en-US')}`
const kk = (k: number) => `₪${Math.round(k)}K`
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('')
const TONE = { up: 'text-emerald-300 border-emerald-500/50 bg-emerald-500/10', warn: 'text-amber-300 border-amber-500/50 bg-amber-500/10', down: 'text-red-300 border-red-500/50 bg-red-500/10' }
const BAR = { up: '#10b981', warn: '#f59e0b', down: '#ef4444' }

function Prog({ label, cur, need, text, id }: { label: string; cur: number; need: number; text: ReactNode; id: string }) {
  const ok = cur >= need
  return (
    <div className="grid gap-1" data-testid={id}>
      <div className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-1.5 font-bold">{ok ? <Check size={14} className="text-emerald-300" aria-hidden /> : <Lock size={14} className="text-tx2" aria-hidden />}{label}</span><span className="num" dir="ltr">{text}</span></div>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={Math.min(100, Math.round(cur / need * 100))} aria-valuemin={0} aria-valuemax={100} aria-label={label}><div className="h-full rounded-full" style={{ width: `${Math.min(100, cur / need * 100)}%`, background: ok ? '#10b981' : '#38bdf8' }} /></div>
    </div>)
}
const Pill = ({ ok, children }: { ok: boolean; children: ReactNode }) => <span className={`inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full border text-xs font-bold whitespace-nowrap ${ok ? TONE.up : 'border-line bg-black/20 text-tx2'}`}>{ok ? <Check size={14} aria-hidden /> : <Lock size={14} aria-hidden />}{children}</span>

/* ───────── field page: progress / founding / entry ───────── */
export function MovementEntry({ g }: { g: GameState }) {
  const [open, setOpen] = useState(false); const [partyOpen, setPartyOpen] = useState(false); const { apply } = useGame()
  const k = g.career61!; const m = movementOf(g); const r = foundReq(g); const blocked = foundBlocked(g); const pr = partyReq(g)
  if (m) return <HubEntry g={g} testid="mv-entry" />
  return (
    <>
      <section className="rounded-2xl border border-indigo-400/40 bg-indigo-500/5 p-3.5 grid gap-3" data-testid="mv-progress" aria-label="הקמת תנועה אזרחית">
        <div className="flex items-start gap-3"><span className="w-12 h-12 rounded-xl grid place-items-center border shrink-0 text-indigo-300 bg-indigo-500/10 border-indigo-500/30" aria-hidden><Megaphone size={24} /></span>
          <div className="min-w-0 flex-1"><b className="text-base leading-tight block">הקמת תנועה אזרחית</b><p className="text-xs text-tx2 leading-snug mt-0.5">תנועה מחוץ לכנסת: פעילים, סניפים וקופה משלה, ומשם מפלגה או הצטרפות למפלגה קיימת.</p></div></div>
        <Prog id="mv-bar-funds" label="תקציב" cur={r.funds} need={r.need.funds} text={`${kfmt(r.funds)} / ${kfmt(r.need.funds)}`} />
        <Prog id="mv-bar-rec" label="מוכרות ציבורית" cur={r.recognition} need={r.need.recognition} text={`מוכרות ${Math.round(r.recognition)} / ${r.need.recognition}`} />
        {blocked && !r.ok ? null : blocked ? <p className="text-[11px] text-amber-300">{blocked}</p> : null}
        <Btn variant="primary" className="!min-h-[48px]" disabled={!!blocked || k.actionsLeft < 1} data-testid="mv-found-open" onClick={() => setOpen(true)}><Megaphone size={16} aria-hidden />הקמת תנועה אזרחית</Btn>
      </section>
      <section className="rounded-2xl border border-line bg-[#11192c]/80 p-3.5 grid gap-3" data-testid="mv-party-direct" aria-label="הקמת מפלגה חדשה">
        <div className="flex items-start gap-3"><span className="w-12 h-12 rounded-xl grid place-items-center border shrink-0 text-sky-300 bg-sky-500/10 border-sky-500/30" aria-hidden><Landmark size={24} /></span>
          <div className="min-w-0 flex-1"><b className="text-base leading-tight block">הקמת מפלגה חדשה</b><p className="text-xs text-tx2 leading-snug mt-0.5">ישירות, בלי תנועה. תמיכה התחלתית נמוכה כי אין פעילים וסניפים.</p></div></div>
        <Prog id="mv-pbar-funds" label="תקציב" cur={pr.funds} need={pr.need.funds} text={`${kfmt(pr.funds)} / ${kfmt(pr.need.funds)}`} />
        <Prog id="mv-pbar-rec" label="מוכרות ציבורית" cur={pr.recognition} need={pr.need.recognition} text={`מוכרות ${Math.round(pr.recognition)} / ${pr.need.recognition}`} />
        <Btn className="min-h-[48px]" disabled={!pr.ok || !!(g.career!.partyId)} data-testid="mv-party-direct-do" onClick={() => setPartyOpen(true)}><Landmark size={16} aria-hidden />הקמת מפלגה חדשה</Btn>
      </section>
      {open && <FoundMovementModal onClose={() => setOpen(false)} />}
      <Modal open={partyOpen} onClose={() => setPartyOpen(false)} title="הקמת מפלגה חדשה"><PartyName g={g} onCancel={() => setPartyOpen(false)} onDone={name => { if (apply({ type: 'MOVEMENT_PARTY', name }, 'המפלגה הוקמה')) setPartyOpen(false) }} cost /></Modal>
    </>)
}

function PartyName({ g, onCancel, onDone, cost }: { g: GameState; onCancel: () => void; onDone: (name: string) => void; cost?: boolean }) {
  const m = movementOf(g); const [name, setName] = useState(m?.name ?? `מפלגת ${g.career!.name}`)
  return (
    <div className="grid gap-3" data-testid="party-name">
      <label className="grid gap-1 text-sm font-bold">שם המפלגה<input value={name} onChange={e => setName(e.target.value)} maxLength={30} data-testid="party-name-input" className="min-h-[48px] rounded-xl border border-line bg-[#0b1120] px-3 text-base" /></label>
      <p className="text-xs text-tx2">עלות: <b className="num" dir="ltr">{kfmt(MV.party.funds)}</b> מהכסף שלכם ומקופת התנועה{cost ? '' : ''}. תמיכה התחלתית צפויה: <b className="num" dir="ltr">{partyStartPop(g)}%</b>.</p>
      <Btn variant="primary" className="min-h-[48px]" disabled={name.trim().length < 2} data-testid="party-name-do" onClick={() => onDone(name.trim())}>הקם מפלגה ({`₪${MV.party.funds}K`})</Btn>
      <Btn className="min-h-[48px]" onClick={onCancel}>ביטול</Btn>
    </div>)
}

export function FoundMovementModal({ onClose }: { onClose: () => void }) {
  const { game: g, apply } = useGame(); const r = foundReq(g)
  const [idx, setIdx] = useState(0); const [name, setName] = useState(defaultName(g)); const [ideo, setIdeo] = useState('civic'); const [goals, setGoals] = useState<string[]>([])
  const dice = () => { const n = (idx + 1) % MV.names.length; setIdx(n); setName(defaultName(g, n)) }
  const toggle = (id: string) => setGoals(v => (v.includes(id) ? v.filter(x => x !== id) : v.length >= 3 ? v : [...v, id]))
  const can = r.ok && name.trim().length >= 2 && goals.length >= 1
  return (
    <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><Megaphone size={18} className="text-sky-300" aria-hidden />הקמת תנועה אזרחית</span>} full>
      <div className="grid gap-4 pb-2" data-testid="mv-found-modal">
        <section className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3 grid gap-2" data-testid="mv-req"><b className="text-sm">תנאי סף להקמה</b>
          <div className="flex flex-wrap gap-2"><Pill ok={r.okFunds}>תקציב: <span className="num" dir="ltr">{kfmt(r.need.funds)}</span></Pill><Pill ok={r.okRecognition}>מוכרות ציבורית: <span className="num" dir="ltr">{r.need.recognition}+</span></Pill></div></section>
        <label className="grid gap-1.5 text-sm font-bold">שם התנועה
          <span className="relative block"><input value={name} onChange={e => setName(e.target.value)} maxLength={30} data-testid="mv-name" className="w-full min-h-[48px] rounded-xl border border-sky-500/50 bg-[#0b1120] ps-3 pe-12 text-base" />
            <button type="button" className="absolute top-1/2 -translate-y-1/2 end-1 w-11 h-11 grid place-items-center rounded-lg border border-line bg-white/5 text-sky-300" aria-label="שם אקראי" data-testid="mv-dice" onClick={dice}><Dices size={20} aria-hidden /></button></span></label>
        <div className="grid gap-1.5"><b className="text-sm">אידיאולוגיה</b>
          <div className="relative"><div className="chip-scroll pe-8" role="radiogroup" aria-label="אידיאולוגיה">{MV.ideologies.map(o => { const on = ideo === o.id; return (
            <button key={o.id} type="button" role="radio" aria-checked={on} data-testid={`mv-ideo-${o.id}`} onClick={() => setIdeo(o.id)} className={`shrink-0 min-h-[44px] px-4 rounded-full border text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${on ? 'bg-accent text-slate-950 border-accent' : 'border-line bg-white/5 text-tx2'}`}>{o.he}{on && <Check size={14} aria-hidden />}</button>) })}</div>
            <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #131c31, transparent)' }} aria-hidden data-testid="mv-fade" /></div></div>
        <div className="grid gap-1.5"><div className="flex items-baseline justify-between"><b className="text-sm">מטרות דגל · בחרו עד 3</b><span className="text-xs text-tx2 num" dir="ltr" data-testid="mv-goal-count">{goals.length} / 3</span></div>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="מטרות דגל">{MV.goals.map(o => { const on = goals.includes(o.id); const I = GOAL_ICON[o.id] ?? Target; const full = !on && goals.length >= 3; return (
            <button key={o.id} type="button" aria-pressed={on} disabled={full} data-testid={`mv-goal-${o.id}`} onClick={() => toggle(o.id)} className={`relative min-h-[64px] rounded-xl border p-2.5 text-start flex items-center gap-2.5 ${on ? 'border-sky-400 bg-sky-500/10' : 'border-line bg-white/[.03]'} ${full ? 'opacity-40' : ''}`}>
              {on && <span className="absolute -top-1.5 -start-1.5 w-5 h-5 rounded-full bg-accent text-slate-950 grid place-items-center" aria-hidden><Check size={12} /></span>}
              <I size={22} strokeWidth={1.75} className={on ? 'text-sky-300 shrink-0' : 'text-tx2 shrink-0'} aria-hidden /><span className="text-[13px] font-bold leading-tight">{o.he}</span></button>) })}</div></div>
        <p className="text-xs text-tx2 leading-snug">בהמשך אפשר להוסיף חברים, לפתוח סניפים ולהפוך את התנועה למפלגה (<span className="num" dir="ltr">{kfmt(MV.party.funds)}</span> + מוכרות <span className="num" dir="ltr">{MV.party.recognition}</span>).</p>
        <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-3 grid gap-2 border-t border-line bg-[#131c31]">
          <Btn variant="primary" className="!min-h-[48px]" disabled={!can} data-testid="mv-found-do" onClick={() => { if (apply({ type: 'MOVEMENT_FOUND', name: name.trim(), ideology: ideo, goals }, 'התנועה האזרחית הוקמה')) { onClose(); go('m-movement') } }}>הקם תנועה אזרחית (₪{MV.found.funds}K)</Btn>
          <Btn className="min-h-[48px]" data-testid="mv-found-cancel" onClick={onClose}>ביטול</Btn></div>
      </div>
    </Modal>)
}

/* ───────── quick-entry card (field page + month screen) ───────── */
export function HubEntry({ g, testid = 'mv-quick' }: { g: GameState; testid?: string }) {
  const m = movementOf(g); if (!m) return null; const p = knessetChance(g, m)
  return (
    <button type="button" className="rounded-2xl border border-indigo-400/50 bg-indigo-500/5 p-3 min-h-[64px] flex items-center gap-3 text-start w-full" data-testid={testid} onClick={() => go('m-movement')}>
      <span className="w-11 h-11 rounded-xl grid place-items-center border shrink-0 text-indigo-300 bg-indigo-500/10 border-indigo-500/30" aria-hidden><Megaphone size={22} /></span>
      <span className="min-w-0 flex-1"><b className="block text-sm leading-tight truncate">התנועה שלי · {m.name}</b>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-tx2"><span><b className="num text-tx" dir="ltr">{m.members.toLocaleString('en-US')}</b> פעילים</span><span className="num" dir="ltr">{m.branches.length}/{MV.maxBranches}</span><span>סיכוי כניסה <b className="num" dir="ltr" style={{ color: BAR[chanceTone(p)] }}>{p}%</b></span></span></span>
      <ChevronLeft size={18} className="text-tx2 shrink-0" aria-hidden /></button>)
}

/* ───────── the hub ───────── */
function Kpi({ label, icon: I, children, sub, id }: { label: string; icon: LucideIcon; children: ReactNode; sub?: ReactNode; id: string }) {
  return <div className="rounded-xl border border-line bg-[#131c31] p-3 grid gap-1.5 content-start min-h-[104px]" data-testid={id}><div className="flex items-center justify-between gap-2 text-xs text-tx2"><span>{label}</span><I size={16} className="text-sky-300 shrink-0" aria-hidden /></div><div className="text-2xl font-black num leading-none" dir="ltr">{children}</div>{sub}</div>
}
export function MyMovementPage() {
  const { game: g, apply } = useGame(); const k = g.career61!; const m = movementOf(g)
  const [picker, setPicker] = useState(false); const [sheet, setSheet] = useState<null | 'petition' | 'rally' | 'branch'>(null); const [join, setJoin] = useState(false); const [party, setParty] = useState(false)
  if (!m) return <div className="card p-4 text-sm text-tx2" data-testid="mv-none">אין תנועה פעילה. אפשר להקים אחת תחת "שטח ופעילות ציבורית" ← "חוץ-פרלמנטרי".<Btn className="min-h-[44px] mt-3" onClick={() => go('m-field')}>לשטח ופעילות ציבורית</Btn></div>
  const ide = ideologyOf(m.ideology); const p = knessetChance(g, m); const tone = chanceTone(p); const pr = partyReq(g); const left = k.actionsLeft; const size = sizeOf(g, m)
  const run = (act: MoveAct, extra: { region?: string; goal?: string } = {}) => { if (apply({ type: 'MOVEMENT_ACT', act, ...extra }, act === 'crowd' ? 'גיוס המונים הושלם' : act === 'petition' ? 'העצומה התקדמה' : act === 'rally' ? 'כנס השטח התקיים' : 'הסניף נפתח')) setSheet(null) }
  const pet = m.goals.reduce((n, id) => n + (m.petition[id] ?? 0), 0)
  const ACTS: { id: MoveAct; title: string; sub: ReactNode; Icon: LucideIcon }[] = [
    { id: 'crowd', title: 'גיוס המונים', sub: 'מתרומות קטנות לקופה', Icon: Coins },
    { id: 'petition', title: 'עצומה ציבורית', sub: <>חתימות: <span className="num" dir="ltr">{pet.toLocaleString('en-US')}</span></>, Icon: FileSignature },
    { id: 'rally', title: 'כנס שטח אזורי', sub: 'פעילים ותמיכה באזור', Icon: MapPin },
    { id: 'branch', title: 'פתיחת סניף אזורי', sub: <>עולה <span className="num" dir="ltr">₪{MV.branchCost}K</span> מהקופה</>, Icon: Building2 },
  ]
  const exits = offers(g)
  return (
    <div className="grid gap-4 pb-28" data-testid="mv-hub">
      <div className="flex items-center gap-3"><span className="w-12 h-12 rounded-xl grid place-items-center bg-sky-500/20 border border-sky-500/50 text-sky-300 shrink-0" aria-hidden><Megaphone size={24} /></span>
        <div className="min-w-0"><b className="text-lg font-black leading-tight block truncate" data-testid="mv-title">{m.name}</b><span className="text-xs text-sky-300">תנועה אזרחית · {ide?.he}</span></div></div>
      <section className="grid grid-cols-2 gap-2.5" aria-label="מדדי התנועה" data-testid="mv-kpis">
        <Kpi id="mv-kpi-members" label="פעילים וחברים" icon={Users} sub={<span className="stat-chip self-start bg-emerald-500/10 text-emerald-300 border-emerald-500/40 num" dir="ltr">{m.delta >= 0 ? '+' : '−'}{Math.abs(m.delta)} החודש</span>}>{m.members.toLocaleString('en-US')}</Kpi>
        <Kpi id="mv-kpi-treasury" label="קופת התנועה" icon={Coins} sub={<span className="text-[11px] text-tx2">יעד מפלגה: <span className="num" dir="ltr">₪{MV.party.funds}K</span></span>}>{kk(m.treasury)}</Kpi>
        <Kpi id="mv-kpi-branches" label="סניפים אזוריים" icon={MapPin} sub={<span className="flex gap-1" aria-hidden>{Array.from({ length: MV.maxBranches }, (_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i < m.branches.length ? 'bg-sky-400' : 'bg-slate-700'}`} />)}</span>}>{m.branches.length} / {MV.maxBranches}</Kpi>
        <Kpi id="mv-kpi-chance" label="סיכוי כניסה לכנסת" icon={TrendingUp} sub={<div className="h-2 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label="סיכוי כניסה לכנסת"><div className="h-full rounded-full" style={{ width: `${p}%`, background: BAR[tone] }} /></div>}><span style={{ color: BAR[tone] }}>{p}%</span></Kpi>
      </section>
      <details className="text-xs card p-2.5" data-testid="mv-chance-why"><summary className="cursor-pointer text-accent font-bold min-h-[36px] flex items-center">למה זה הסיכוי?</summary><ul className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-tx2">{knessetChanceParts(g, m).map(x => <li key={x.label} className="flex justify-between"><span>{x.label}</span><b className="num" dir="ltr">{x.value > 0 ? '+' : ''}{x.value}</b></li>)}</ul></details>
      <section className="grid gap-2" aria-label="מובילי התנועה" data-testid="mv-leaders">
        <h2 className="text-sm font-extrabold flex items-center gap-1.5"><Users size={16} className="text-sky-300" aria-hidden />מובילי התנועה (<span className="num" dir="ltr">{m.leaders.length}</span>)</h2>
        <div className="relative"><div className="chip-scroll gap-3 pe-8 items-start">{m.leaders.map(id => { const ct = contactById(g, id); if (!ct) return null; return (
          <button key={id} type="button" className="shrink-0 w-[76px] grid justify-items-center gap-1 min-h-[88px]" data-testid={`mv-leader-${id}`} onClick={() => setPicker(true)} aria-label={`${ct.name}, ${ct.role}`}>
            <span className="w-14 h-14 rounded-full grid place-items-center bg-sky-500/15 border-2 border-sky-400 text-sky-200 font-black text-lg" aria-hidden>{initials(ct.name)}</span><b className="text-[12px] leading-tight text-center line-clamp-2">{ct.name}</b></button>) })}
          {m.leaders.length < MV.maxLeaders && <button type="button" className="shrink-0 w-[76px] grid justify-items-center gap-1 min-h-[88px]" data-testid="mv-leader-add" onClick={() => setPicker(true)}><span className="w-14 h-14 rounded-full grid place-items-center border-2 border-dashed border-sky-400/70 text-sky-300 bg-sky-500/5" aria-hidden><UserPlus size={22} /></span><b className="text-[12px] leading-tight">+ הוסף חבר</b></button>}</div>
          <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden data-testid="mv-leaders-fade" /></div>
      </section>
      <section className="grid gap-2" aria-label="פעולות התנועה" data-testid="mv-acts">
        <h2 className="text-sm font-extrabold flex items-center gap-1.5"><Target size={16} className="text-sky-300" aria-hidden />פעולות התנועה</h2>
        <div className="grid grid-cols-2 gap-2.5">{ACTS.map(a => { const why = actBlocked(g, a.id) || (left < 1 ? 'אין פעולות החודש' : ''); const done = usedThisMonth(g, a.id); return (
          <button key={a.id} type="button" disabled={!!why} data-testid={`mv-act-${a.id}`} onClick={() => (a.id === 'crowd' ? run('crowd') : a.id === 'petition' && m.goals.length === 1 ? run('petition', { goal: m.goals[0] }) : setSheet(a.id as 'petition' | 'rally' | 'branch'))}
            className="rounded-xl border border-line bg-[#131c31] p-3 min-h-[92px] text-start grid gap-1 content-start disabled:opacity-50"><span className="flex items-center justify-between gap-2"><b className="text-sm leading-tight">{a.title}</b><a.Icon size={20} className="text-sky-300 shrink-0" aria-hidden /></span>
            <span className="text-[11px] text-tx2 leading-snug">{a.sub}</span>{done ? <span className="text-[11px] text-emerald-300 font-bold">בוצע החודש</span> : why ? <span className="text-[11px] text-amber-300">{why}</span> : null}</button>) })}</div>
        <p className="text-[11px] text-tx2">כל פעולה עולה פעולה חודשית אחת ואפשר לבצע אותה פעם בחודש. פעולות פנויות: <b className="num" dir="ltr">{left}</b></p>
      </section>
      <section className="relative rounded-xl border-2 border-sky-400/60 bg-sky-500/[.04] p-3.5 grid gap-3 shadow-[0_0_18px_-6px_rgba(56,189,248,.45)]" aria-label="הצעד הבא לכנסת" data-testid="mv-exit">
        <h2 className="text-base font-black flex items-center gap-2"><Landmark size={18} className="text-sky-300" aria-hidden />הצעד הבא לכנסת</h2>
        <div className="rounded-xl border border-line bg-[#0b1120] p-3 grid gap-2" data-testid="mv-exit-party"><b className="text-sm">הפיכה למפלגה עצמאית</b>
          <div className="flex flex-wrap gap-2"><Pill ok={pr.okFunds}><span className="num" dir="ltr">{kk(pr.funds)} / ₪{MV.party.funds}K</span></Pill><Pill ok={pr.okRecognition}>מוכרות <span className="num" dir="ltr">{Math.round(pr.recognition)} / {MV.party.recognition}</span></Pill></div>
          <p className="text-[11px] text-tx2 leading-snug">הפעילים, הסניפים והקופה עוברים למפלגה. תמיכה התחלתית צפויה <b className="num" dir="ltr">{partyStartPop(g, m)}%</b> לפי גודל התנועה (<span className="num" dir="ltr">{size}</span>).</p>
          <Btn variant="primary" className="min-h-[48px]" disabled={!pr.ok} data-testid="mv-party" onClick={() => setParty(true)}><Landmark size={16} aria-hidden />הפיכה למפלגה עצמאית</Btn></div>
        <Btn className="min-h-[56px] justify-between !border-sky-400/60 !bg-sky-500/10" data-testid="mv-join" disabled={!exits.length} onClick={() => setJoin(true)}><span className="flex items-center gap-2 font-bold"><Users size={18} aria-hidden />הצטרפות למפלגה קיימת</span>{exits[0] && <span className="stat-chip bg-emerald-500/10 text-emerald-300 border-emerald-500/40 num whitespace-nowrap" dir="ltr">#{exits[0].lo}–#{exits[0].hi}</span>}</Btn>
      </section>

      <Modal open={picker} onClose={() => setPicker(false)} title="מובילי התנועה">
        <div className="grid gap-3" data-testid="mv-picker">
          {m.leaders.length > 0 && <div className="grid gap-1.5"><b className="text-xs text-tx2">בהנהגה כעת</b>{m.leaders.map(id => { const ct = contactById(g, id); if (!ct) return null; return (
            <div key={id} className="rounded-xl border border-line bg-[#0b1120] p-2.5 flex items-center gap-2.5"><span className="w-10 h-10 rounded-full grid place-items-center bg-sky-500/15 border border-sky-400 text-sky-200 font-black shrink-0" aria-hidden>{initials(ct.name)}</span>
              <span className="min-w-0 flex-1"><b className="text-sm block truncate">{ct.name}</b><span className="text-[11px] text-tx2 block">{leaderBlurb(ct.cat)}</span></span>
              <button type="button" className="w-11 h-11 grid place-items-center rounded-lg border border-line text-tx2" aria-label={`הסר את ${ct.name}`} data-testid={`mv-leader-remove-${id}`} onClick={() => apply({ type: 'MOVEMENT_LEADER', contactId: id, op: 'remove' })}><X size={16} aria-hidden /></button></div>) })}</div>}
          <div className="grid gap-1.5"><b className="text-xs text-tx2">אנשי קשר בעלי אמון <span className="num" dir="ltr">{MV.minTrustLeader}+</span></b>
            {m.leaders.length >= MV.maxLeaders ? <p className="text-xs text-amber-300">מלא: עד {MV.maxLeaders} מובילים.</p> : leaderCandidates(g).slice(0, 12).map(ct => (
              <button key={ct.id} type="button" className="rounded-xl border border-line bg-[#0b1120] p-2.5 flex items-center gap-2.5 text-start min-h-[56px]" data-testid={`mv-leader-pick-${ct.id}`} onClick={() => apply({ type: 'MOVEMENT_LEADER', contactId: ct.id, op: 'add' }, `${ct.name} הצטרף/ה להנהגה`)}>
                <span className="w-10 h-10 rounded-full grid place-items-center bg-white/5 border border-line font-black shrink-0" aria-hidden>{initials(ct.name)}</span>
                <span className="min-w-0 flex-1"><b className="text-sm block truncate">{ct.name}</b><span className="text-[11px] text-tx2 block truncate">{ct.role}</span><span className="text-[11px] text-sky-300 block">{leaderBlurb(ct.cat)}</span></span><UserPlus size={16} className="text-sky-300 shrink-0" aria-hidden /></button>))}
            {leaderCandidates(g).length === 0 && m.leaders.length < MV.maxLeaders && <p className="text-xs text-tx2" data-testid="mv-picker-empty">אין עדיין אנשי קשר באמון {MV.minTrustLeader}+. בנו אמון במסך "קשרים".</p>}</div>
        </div>
      </Modal>
      <Modal open={sheet === 'petition'} onClose={() => setSheet(null)} title="עצומה סביב איזו מטרה?"><div className="grid gap-1.5" data-testid="mv-goal-sheet">{m.goals.map(id => <button key={id} type="button" className="card p-2.5 text-start min-h-[52px] flex items-center justify-between gap-2" data-testid={`mv-goalpick-${id}`} onClick={() => run('petition', { goal: id })}><b>{goalOf(id)?.he}</b><span className="num text-xs text-tx2" dir="ltr">{(m.petition[id] ?? 0).toLocaleString('en-US')}</span></button>)}</div></Modal>
      <Modal open={sheet === 'rally' || sheet === 'branch'} onClose={() => setSheet(null)} title={sheet === 'branch' ? 'באיזה אזור לפתוח סניף?' : 'באיזה אזור לקיים כנס?'}><div className="grid gap-1.5" data-testid="mv-region-sheet">{REGIONS.map(r => { const has = m.branches.includes(r.id); const dis = sheet === 'branch' && has; return (
        <button key={r.id} type="button" disabled={dis} className="card p-2.5 text-start min-h-[52px] flex items-center justify-between gap-2 disabled:opacity-40" data-testid={`mv-region-${r.id}`} onClick={() => run(sheet as MoveAct, { region: r.id })}><b>{r.name}</b>{has && <span className="stat-chip bg-sky-500/10 text-sky-300 border-sky-500/40">יש סניף</span>}</button>) })}</div></Modal>
      <Modal open={party} onClose={() => setParty(false)} title="הפיכה למפלגה עצמאית"><PartyName g={g} onCancel={() => setParty(false)} onDone={name => { if (apply({ type: 'MOVEMENT_PARTY', name }, 'המפלגה הוקמה')) { setParty(false); go('m-party') } }} /></Modal>
      <Modal open={join} onClose={() => setJoin(false)} title="הצטרפות למפלגה קיימת" full>
        <div className="grid gap-2.5 pb-4" data-testid="mv-offers"><p className="text-xs text-tx2 leading-snug">המפלגות המתאימות אידיאולוגית. השריון מחושב מגודל התנועה ({m.members.toLocaleString('en-US')} פעילים, {m.branches.length} סניפים, {m.leaders.length} מובילים).</p>
          {exits.map(o => (
            <div key={o.partyId} className="rounded-xl border border-line bg-[#0b1120] p-3 grid gap-2" data-testid={`mv-offer-${o.partyId}`}>
              <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 min-w-0"><span className="w-3 h-3 rounded-full shrink-0" style={{ background: o.color }} aria-hidden /><b className="truncate">{o.name}</b></span><span className="text-[11px] text-tx2 whitespace-nowrap">התאמה <b className="num" dir="ltr">{o.compat}%</b></span></div>
              <div className="flex flex-wrap items-center gap-2"><span className="stat-chip num whitespace-nowrap" dir="ltr">שריון משוער #{o.lo}–#{o.hi}</span><span className={`stat-chip whitespace-nowrap ${TONE[o.real]}`}>{o.real === 'up' ? 'מקום ריאלי' : o.real === 'warn' ? 'מקום גבולי' : 'מקום לא ריאלי'}</span><span className="text-[11px] text-tx2"><span className="num" dir="ltr">{o.seats}</span> מנדטים</span></div>
              <Btn variant="primary" className="!min-h-[48px]" data-testid={`mv-offer-join-${o.partyId}`} onClick={() => { if (apply({ type: 'MOVEMENT_JOIN', partyId: o.partyId }, `הצטרפתם ל${o.name}`)) { setJoin(false); go('m-party') } }}>הצטרף ושריין מקום <span className="num" dir="ltr">#{o.slot}</span></Btn></div>))}
          {!exits.length && <p className="text-sm text-tx2">אין מפלגות מתאימות כרגע.</p>}</div>
      </Modal>
    </div>)
}
