import { Swords } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { nemesisView } from '../engine/nemesis'
import { realNames } from '../engine/roster'

const TONE = ['border-amber-500/50 bg-amber-500/10 text-amber-300', 'border-orange-500/50 bg-orange-500/10 text-orange-300', 'border-rose-500/50 bg-rose-500/10 text-rose-300']
/** "יריבים פעילים": who holds a grudge against the player, why (exact remembered grievances) and how dangerous they are. */
export function RivalsCard() {
  const { game: g } = useGame(); if (!g.career61) return null
  const rivals = nemesisView(g, realNames(g)); if (!rivals.length) return null
  return (
    <section aria-label="יריבים פעילים" data-testid="rivals" className="card p-3 grid gap-2 border-rose-500/30">
      <h2 className="font-extrabold text-sm flex items-center gap-1.5"><Swords size={16} strokeWidth={1.75} className="text-rose-300" aria-hidden />יריבים פעילים <span className="stat-chip border border-line bg-white/5 text-tx2 num">{rivals.length}/2</span></h2>
      {rivals.map(r => (
        <div key={r.id} className="rounded-xl bg-[#0b1120] border border-line p-2.5 grid gap-1" data-testid="rival" data-level={r.level}>
          <div className="flex items-center gap-2">
            <b className="text-[15px] leading-tight min-w-0 flex-1 truncate">{r.name}</b>
            <span className={`stat-chip border whitespace-nowrap ${TONE[r.level - 1]}`} data-testid="rival-level">רמת איום: {r.label}</span>
          </div>
          {r.party && <div className="text-[11px] text-tx2">{r.party}</div>}
          <ul className="grid gap-0.5 text-xs text-tx" data-testid="rival-grudges">{r.grudges.map(t => <li key={t} className="leading-snug">• {t}</li>)}</ul>
          {r.last && <div className="text-[11px] text-amber-300 leading-snug alert-in" data-testid="rival-last">מהלך אחרון: {r.last}</div>}
          {r.real && <div className="text-[10px] text-tx2" data-testid="rival-satire">דמות סאטירית לצורכי סימולציה בלבד · אינה מייצגת את האדם האמיתי</div>}
        </div>
      ))}
    </section>
  )
}
