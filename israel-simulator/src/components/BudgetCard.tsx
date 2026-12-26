import { BudgetTable } from './BudgetTable'
import { Landmark, Vote } from 'lucide-react'
import { Btn } from './ui'
import { useGame } from '../store/gameStore'
import { budgetBill, budgetOutlook, playerRunsBudget } from '../engine/budget'
import { worldRules } from '../engine/rules'

/** Phase 98: the prominent "הגשת תקציב המדינה להצבעה" card for the PM / finance minister while the annual budget law is open. */
export function BudgetCard({ compact }: { compact?: boolean }) {
  const { game: g, apply } = useGame()
  if (g.phase !== 'simulation' || g.economy.budgetApproved || !playerRunsBudget(g)) return null
  const b = budgetBill(g); const o = budgetOutlook(g); const left = Math.max(0, worldRules(g).budgetDeadlineMonths - g.economy.budgetOverdueMonths)
  return (
    <section className="rounded-2xl border-2 border-amber-400/70 bg-amber-400/5 p-3.5 grid gap-2.5" data-testid="budget-card" aria-label="הגשת תקציב המדינה">
      <div className="flex items-start gap-2.5"><Landmark size={22} className="text-amber-300 shrink-0 mt-0.5" aria-hidden />
        <div className="min-w-0"><h3 className="font-black text-base leading-snug">{b?.title ?? 'חוק תקציב המדינה'}</h3>
          <p className="text-xs text-tx2 leading-relaxed">{left > 0 ? <>נותרו <b className="num text-amber-300">{left}</b> חודשים להעברת התקציב.</> : 'המועד האחרון הגיע.'} אם הוא ייפול בהצבעה, הכנסת תתפזר.</p></div></div>
      {!compact && <div className="grid grid-cols-3 gap-2 text-center" dir="ltr" aria-label="תחזית הצבעה">
        {([['סיעות הקואליציה', o.loyal], ['בעד (תחזית)', o.forecastFor], ['נגד (תחזית)', o.forecastAgainst]] as [string, number][]).map(([l, v]) => <div key={l} className="rounded-lg bg-[#0b1120] border border-line py-1.5"><b className="num text-lg block">{v}</b><span className="text-[10px] text-tx2" dir="rtl">{l}</span></div>)}</div>}
      <details className="rounded-xl border border-line p-2.5" open={!compact} data-testid="budget-table-wrap"><summary className="cursor-pointer font-extrabold text-sm min-h-[44px] flex items-center">שולחן התקציב</summary><div className="mt-2"><BudgetTable /></div></details>
      <p className={`text-xs ${o.passes ? 'text-emerald-300' : 'text-red-300'}`}>{o.passes ? 'יש רוב צפוי להעברת התקציב.' : 'אין רוב בטוח. שווה להידבר עם שותפות או עם האופוזיציה לפני ההצבעה.'}</p>
      <Btn variant="primary" className="!min-h-[48px]" data-testid="budget-submit" onClick={() => apply({ type: 'BUDGET_SUBMIT' })}><Vote size={16} aria-hidden />הגשת תקציב המדינה להצבעה</Btn>
    </section>)
}
