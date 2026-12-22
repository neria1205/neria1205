import { CalendarRange, Check, Scissors, X } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { R3, planDeficit } from '../engine/realism3'
import type { BudgetDemand } from '../types'

const ST: Record<BudgetDemand['status'], string> = { open: 'ממתינה', granted: 'אושרה', trimmed: 'קוצצה', rejected: 'נדחתה' }
/** Realism phase 3: the budget negotiating table: coalition funds per partner, arrangements-law reforms, one or two-year budget. */
export function BudgetTable() {
  const { game: g, apply } = useGame(); const p = g.economy.budgetPlan
  if (!p) return null
  const nm = (id: string) => g.parties.find(x => x.id === id)?.shortName ?? id
  const act = (a: Record<string, unknown>) => apply({ type: 'BUDGET_TABLE', ...a } as never)
  return (<div className="grid gap-3" data-testid="budget-table">
    <div className="grid gap-1.5"><h4 className="font-extrabold text-sm">כספים קואליציוניים</h4>
      {p.demands.length === 0 && <p className="text-xs text-tx2">אין שותפות עם דרישות כספיות.</p>}
      {p.demands.map(d => (<div key={d.partyId} className="rounded-xl border border-line bg-[#0b1120] p-2.5 grid gap-1.5" data-testid="demand-row">
        <div className="flex items-center justify-between gap-2"><span className="font-bold text-sm truncate">{nm(d.partyId)}</span><span className="text-xs text-tx2 whitespace-nowrap">{ST[d.status]} · <b className="num" dir="ltr">{d.deficit.toFixed(2)}%</b> תוצר</span></div>
        <div className="grid grid-cols-3 gap-1.5">
          <Btn className="!min-h-[44px] !px-1 text-xs" data-testid={`demand-grant-${d.partyId}`} onClick={() => act({ act: 'demand', partyId: d.partyId, choice: 'grant' })}><Check size={14} aria-hidden />אישור</Btn>
          <Btn className="!min-h-[44px] !px-1 text-xs" data-testid={`demand-trim-${d.partyId}`} onClick={() => act({ act: 'demand', partyId: d.partyId, choice: 'trim' })}><Scissors size={14} aria-hidden />קיצוץ</Btn>
          <Btn className="!min-h-[44px] !px-1 text-xs" data-testid={`demand-reject-${d.partyId}`} onClick={() => act({ act: 'demand', partyId: d.partyId, choice: 'reject' })}><X size={14} aria-hidden />דחייה</Btn></div></div>))}</div>
    <div className="grid gap-1.5"><h4 className="font-extrabold text-sm">חוק ההסדרים</h4>
      {R3.reforms.map(r => { const on = p.reforms.includes(r.id); return (<label key={r.id} className="flex items-start gap-2.5 rounded-xl border border-line bg-[#0b1120] p-2.5 min-h-[44px] cursor-pointer"><input type="checkbox" className="mt-1 accent-sky-400" checked={on} data-testid={`reform-${r.id}`} onChange={e => act({ act: 'reform', id: r.id, on: e.target.checked })} /><span className="min-w-0"><b className="text-sm block">{r.label}</b><span className="text-xs text-tx2">{r.hint}</span></span></label>) })}</div>
    <div className="grid gap-1.5"><h4 className="font-extrabold text-sm flex items-center gap-1.5"><CalendarRange size={15} aria-hidden />מחזור התקציב</h4>
      <div className="grid grid-cols-2 gap-2">{(['one', 'two'] as const).map(c => <Btn key={c} variant={p.cycle === c ? 'primary' : undefined} className="!min-h-[44px] text-xs" data-testid={`cycle-${c}`} onClick={() => act({ act: 'cycle', cycle: c })}>{c === 'one' ? 'תקציב חד-שנתי' : 'תקציב דו-שנתי'}</Btn>)}</div>
      {p.cycle === 'two' && <p className="text-xs text-amber-300">תקציב דו-שנתי חוסך מחזור, אבל מכביד על הדירוג וההשקעות.</p>}</div>
    <p className="text-xs text-tx2" data-testid="plan-deficit">תוספת גירעון צפויה: <b className="num" dir="ltr">{planDeficit(p) >= 0 ? '+' : ''}{planDeficit(p).toFixed(2)}%</b> תוצר</p></div>)
}
