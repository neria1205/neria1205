import { Bot, Building2, Gavel, Megaphone, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { DG, DOMAINS, STANCES, STANCE_LABEL, costLine, delegationOf, stanceOf, unavailable, type DelegDomain, type Stance } from '../engine/delegation'
import { buzz } from '../utils/haptics'

const ICON: Record<DelegDomain, LucideIcon> = { field: Megaphone, committee: Gavel, desk: Building2 }
const TONE: Record<Stance, string> = { off: 'border-line text-tx2', conservative: 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300', balanced: 'border-sky-500/60 bg-sky-500/15 text-sky-300', aggressive: 'border-rose-500/60 bg-rose-500/15 text-rose-300' }
/** "האצלת סמכויות": per domain an auto-pilot stance. The staff acts at the start of the month turn without spending your actions; manual play stays available. */
export function DelegationPanel() {
  const { game: g, apply } = useGame(); if (!g.career61) return null
  const last = delegationOf(g).last
  return (
    <section aria-label="האצלת סמכויות" data-testid="delegation" className="card p-3 grid gap-2.5">
      <h2 className="font-extrabold text-sm flex items-center gap-1.5"><Bot size={16} strokeWidth={1.75} className="text-sky-300" aria-hidden />האצלת סמכויות</h2>
      <p className="text-[11px] text-tx2 leading-snug">העוזרים מבצעים את השגרה בסיום החודש, בלי לבזבז לך פעולות. אפשר להמשיך לפעול בעצמך בכל שלב.</p>
      {DOMAINS.map(d => {
        const I = ICON[d]; const cur = stanceOf(g, d); const why = unavailable(g, d)
        return (
          <div key={d} className={`rounded-xl border border-line bg-[#0b1120] p-2.5 grid gap-1.5 ${why && cur === 'off' ? 'opacity-70' : ''}`} data-testid={`deleg-${d}`} data-stance={cur}>
            <div className="flex items-center gap-2"><span className="w-8 h-8 rounded-lg grid place-items-center bg-white/5 border border-line shrink-0" aria-hidden><I size={16} strokeWidth={1.75} /></span><span className="min-w-0 flex-1"><b className="text-sm block leading-tight">{DG.domains[d].label}</b><span className="text-[11px] text-tx2 block leading-tight">{DG.domains[d].sub}</span></span></div>
            {why ? <div className="text-[11px] text-amber-300 inline-flex items-center gap-1" data-testid={`deleg-${d}-why`}><TriangleAlert size={12} aria-hidden />{why}</div> : (
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={DG.domains[d].label}>
                {STANCES.map(st => <button key={st} role="radio" aria-checked={cur === st} data-testid={`deleg-${d}-${st}`} className={`min-h-[44px] rounded-lg border text-[13px] font-bold whitespace-nowrap px-1 ${cur === st ? TONE[st] : 'border-line text-tx2 bg-white/[0.03]'}`} onClick={() => { buzz('tap'); apply({ type: 'CAREER61_DELEGATE', domain: d, stance: st }) }}>{STANCE_LABEL[st]}</button>)}
              </div>)}
            {cur !== 'off' && !why && <div className="text-[11px] text-tx2 leading-snug" data-testid={`deleg-${d}-cost`}>{costLine(g, cur)}</div>}
          </div>)
      })}
      {last && last.lines.length > 0 && <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-2.5 grid gap-1" data-testid="deleg-last"><b className="text-[11px] text-sky-300">מה עשו העוזרים (חודש {last.month})</b>{last.lines.map((l, i) => <div key={i} className="text-xs leading-snug">{l}</div>)}</div>}
    </section>
  )
}
