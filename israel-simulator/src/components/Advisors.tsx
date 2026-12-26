import { useState } from 'react'
import { ArrowDownWideNarrow, Info, UserMinus, Users } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { advisorSlots, ROLE_LABEL, nationOf, ncfg } from '../engine/nation'
import type { Advisor } from '../types'
import { DelegationPanel } from './Delegation'

/** Advisors: compact slot strip, hired rows, role filter + sort, 2-column candidate comparison grid. Slots: MK 3, minister 5. */
const SORTS = [['skill', 'כישורים'], ['integrity', 'יושרה'], ['ambition', 'שאפתנות']] as const
type SortKey = typeof SORTS[number][0]
const clean = (n: string) => n.replace(/-בדיוני$/, '')
const Bar = ({ label, v, color }: { label: string; v: number; color: string }) => <div className="flex items-center gap-1.5 text-[11px]"><span className="w-[52px] text-tx2 shrink-0">{label}</span><span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, v)}%`, background: color }} /></span><b className="w-6 text-end tabular-nums">{Math.round(v)}</b></div>
export default function Advisors() {
  const { game: g, apply } = useGame(); const n = nationOf(g); const [role, setRole] = useState('all'); const [sort, setSort] = useState<SortKey>('skill'); const [info, setInfo] = useState(false)
  const active = n.advisors.filter(a => a.status === 'active'); const slots = advisorSlots(g); const full = active.length >= slots; const cost = ncfg.actions.costs.hire
  const cands = n.advisors.filter(a => a.status === 'candidate' && !active.some(x => x.role === a.role))
  const roles = Array.from(new Set(cands.map(a => a.role)))
  const shown = cands.filter(a => role === 'all' || a.role === role).sort((a, b) => b[sort] - a[sort])
  const hire = (a: Advisor) => { const why = full ? 'אין משבצת פנויה' : n.capital < cost ? 'חסר הון פוליטי' : ''
    return <div key={a.id} className="card p-2.5 grid gap-2" data-testid={`adv-cand-${a.id}`}>
      <div className="min-w-0"><b className="text-[15px] leading-tight block truncate">{clean(a.name)}</b><span className="text-[11px] text-tx2">{ROLE_LABEL[a.role]}</span></div>
      <div className="grid gap-1"><Bar label="כישורים" v={a.skill} color="#38bdf8" /><Bar label="יושרה" v={a.integrity} color="#10b981" /><Bar label="שאפתנות" v={a.ambition} color="#f59e0b" /></div>
      <Btn variant={why ? 'default' : 'primary'} className={`min-h-[44px] w-full text-[13px] ${why ? '!border-amber-500/50 !text-amber-300' : ''}`} disabled={!!why} onClick={() => apply({ type: 'NATION_ACT', act: 'hire', target: a.id }, 'העסקת יועץ/ת')}>{why || `העסק/י (${cost})`}</Btn>
    </div> }
  return (
    <div className="grid gap-2.5" data-testid="advisors">
      <DelegationPanel />
      <div className="rounded-xl border border-line bg-black/20 px-3 min-h-[48px] flex items-center gap-3 text-sm" data-testid="adv-strip">
        <span className="flex items-center gap-1.5 whitespace-nowrap">משבצות: <b dir="ltr" data-testid="adv-slots">{active.length} / {slots}</b><span className="flex gap-1" aria-hidden>{Array.from({ length: slots }, (_, i) => <i key={i} className={`w-2.5 h-2.5 rounded-full border ${i < active.length ? 'bg-accent border-accent' : 'border-slate-500'}`} />)}</span></span>
        <span className="text-tx2 text-xs flex-1 text-end whitespace-nowrap">הון: <b className="text-tx1 tabular-nums" dir="ltr">{n.capital}/{ncfg.organization.capitalMax}</b></span>
        <button type="button" className="w-11 h-11 -me-2 grid place-items-center text-tx2 focus-visible:outline-none" aria-label="חוקי יועצים" data-testid="adv-info" onClick={() => setInfo(true)}><Info size={18} aria-hidden /></button></div>
      {active.length === 0
        ? <div className="rounded-xl border border-line bg-white/[0.03] px-3 min-h-[48px] flex items-center gap-2 text-xs text-tx2" data-testid="adv-empty"><Users size={16} aria-hidden /><span><b className="text-tx1">מועסקים (0)</b> · עדיין לא הועסקו יועצים · לחצו להעסיק מועמד</span></div>
        : <div className="grid gap-2"><h3 className="text-xs font-bold text-tx2">מועסקים ({active.length})</h3>{active.map(a => (
          <div key={a.id} className="rounded-xl border border-accent/40 bg-accent/5 p-2.5 grid gap-1.5" data-testid={`adv-${a.id}`}>
            <div className="flex items-center gap-2"><div className="min-w-0 flex-1"><b className="text-sm block truncate">{clean(a.name)}</b><span className="text-[11px] text-tx2">{ROLE_LABEL[a.role]} · כישורים {Math.round(a.skill)} · נאמנות {Math.round(a.loyalty)}{a.loyalty < 40 ? ' (נמוכה)' : ''}</span></div>
              <Btn size="sm" className="min-h-[44px] shrink-0 !border-rose-500/50 !text-rose-300" onClick={() => apply({ type: 'NATION_ACT', act: 'fire', target: a.id }, 'פיטורין')}><UserMinus size={14} aria-hidden />פטר</Btn></div>
            <p className="text-xs text-tx2">{a.advice ? <>המלצה: {a.advice.text} (סיבה: {a.advice.reason})</> : 'אין המלצה כרגע.'}</p>
          </div>))}</div>}
      <h3 className="text-xs font-bold text-tx2">מועמדים ({shown.length})</h3>
      <div className="flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="סינון לפי תפקיד" data-testid="adv-filter">
        {([['all', 'הכול'], ...roles.map(r => [r, ROLE_LABEL[r].replace('/ת', '').replace('/ית', '').replace('יועץ ', '')])] as [string, string][]).map(([id, l]) => <button key={id} role="tab" aria-selected={role === id} onClick={() => setRole(id)} className={`shrink-0 min-h-[44px] px-3 rounded-full border text-xs font-bold ${role === id ? 'bg-accent text-black border-accent' : 'border-line text-tx2'}`}>{l}</button>)}
        <button type="button" className="shrink-0 min-h-[44px] px-3 rounded-full border border-line text-xs text-tx2 inline-flex items-center gap-1" data-testid="adv-sort" onClick={() => setSort(SORTS[(SORTS.findIndex(x => x[0] === sort) + 1) % SORTS.length][0])}><ArrowDownWideNarrow size={14} aria-hidden />מיון: {SORTS.find(x => x[0] === sort)![1]}</button></div>
      {shown.length === 0 ? <p className="text-sm text-tx2">אין מועמדים זמינים.</p> : <div className="grid grid-cols-2 gap-2.5" data-testid="adv-grid">{shown.map(hire)}</div>}
      <p className="text-[11px] text-tx2">כל שמות היועצים בדיוניים. יועץ/ת עם נאמנות או יושרה נמוכות עלול/ה להתפטר או להדליף.</p>
      <Modal open={info} onClose={() => setInfo(false)} title="חוקי היועצים"><p className="text-sm leading-relaxed">חבר/ת כנסת: עד {ncfg.advisor.slotsByTier['2']} יועצים. שר/ה: עד {ncfg.advisor.slotsMinister}. כל יועץ/ת מטפל/ת בנושא אחר, ולכן לא ניתן להעסיק שניים באותו תפקיד. להחלפה: פטרו ואז העסיקו. העסקה עולה {cost} הון פוליטי.</p></Modal>
    </div>)
}
