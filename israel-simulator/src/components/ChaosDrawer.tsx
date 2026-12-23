import { Bird, Dices, Flame, Shuffle, Swords, UserCog, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'

/** "מה אם?" Chaos Drawer (Phase 94): one-tap chaos for Architect Mode. Every button runs a deterministic `chaos` op (seeded from the world). */
const BTNS: { kind: 'crisis' | 'polls' | 'leader' | 'nemesis' | 'swan'; label: string; sub: string; Icon: LucideIcon; needsCareer?: boolean }[] = [
  { kind: 'crisis', label: 'הזרק משבר פתאומי', sub: 'העולם מכריע את התוצאה', Icon: Flame },
  { kind: 'polls', label: 'טלטלת סקרים', sub: 'כל המפלגות זזות', Icon: Shuffle },
  { kind: 'leader', label: 'החלף ראש מפלגה אקראי', sub: 'ח"כ אחר עולה להנהגה', Icon: UserCog },
  { kind: 'nemesis', label: 'צור יריב מושבע', sub: 'דורש קריירה פעילה', Icon: Swords, needsCareer: true },
  { kind: 'swan', label: 'ברבור שחור עכשיו', sub: 'הפתעה נדירה', Icon: Bird },
]
export default function ChaosDrawer() {
  const { game: g, architectOp } = useGame()
  return (<details className="card p-3 border-amber-500/40" data-testid="chaos-drawer"><summary className="min-h-[44px] flex items-center gap-2 font-extrabold text-sm cursor-pointer"><Dices size={18} className="text-amber-400" aria-hidden />מגירת "מה אם?"<span className="text-[11px] text-tx2 font-normal">לחיצה אחת - כאוס מיידי</span></summary>
    <div className="grid grid-cols-2 gap-2 mt-3">{BTNS.map(({ kind, label, sub, Icon, needsCareer }) => { const off = !!needsCareer && !g.career61
      return <button key={kind} type="button" disabled={off} data-testid={`chaos-${kind}`} onClick={() => architectOp({ op: 'chaos', kind }, label)} className="min-h-[56px] rounded-xl border border-amber-500/40 bg-[#0b1120] p-2 text-start flex items-center gap-2 disabled:opacity-40"><Icon size={20} className="text-amber-400 shrink-0" aria-hidden /><span className="grid min-w-0"><b className="text-xs leading-tight">{label}</b><span className="text-[10px] text-tx2 leading-tight">{off ? 'אין קריירה פעילה' : sub}</span></span></button> })}</div></details>)
}
