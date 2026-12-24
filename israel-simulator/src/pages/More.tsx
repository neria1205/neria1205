import { type ReactNode } from 'react'
import { BarChart3, ChevronLeft, Database, Flag, Landmark, Scale, SlidersHorizontal, Users, Wrench } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { go } from '../utils/useRoute'
import { settingsPick } from '../store/partyPick'

/** "עוד": the career-mode menu. Two groups only; world editors live behind Architect mode. */
const Tile = ({ icon: I, title, sub, to, id, wide, span }: { icon: LucideIcon; title: string; sub: ReactNode; to: string; id: string; wide?: boolean; span?: boolean }) => (
  <button type="button" onClick={() => go(to)} data-testid={id} className={`card min-h-[76px] p-3 flex items-center gap-3 text-start active:scale-[.98] transition ${wide ? 'col-span-2 border-accent/50 bg-accent/10' : span ? 'col-span-2' : ''}`}>
    <I size={26} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="min-w-0 grid gap-0.5"><b className="text-[15px] leading-tight">{title}</b><span className="text-[11px] text-tx2 leading-snug">{sub}</span></span></button>)
const Row = ({ icon: I, title, onClick, id }: { icon: LucideIcon; title: string; onClick: () => void; id: string }) => (
  <button type="button" onClick={onClick} data-testid={id} className="card min-h-[56px] px-3 flex items-center gap-3 text-start"><I size={20} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><b className="flex-1 text-sm">{title}</b><ChevronLeft size={16} strokeWidth={1.75} className="text-tx2" aria-hidden /></button>)

export default function More() {
  const { game: g, enterArchitect, exitArchitect } = useGame(); const arch = !!g.architect?.active
  const seats = g.parties.reduce((a, p) => a + p.seats, 0); const blocs = g.parties.filter(p => p.seats > 0).length
  return (<div className="grid gap-4 pb-36" data-testid="more-page">
    <h1 className="flex items-center gap-2 text-2xl font-black min-h-[44px]"><SlidersHorizontal size={24} strokeWidth={1.75} className="text-accent" aria-hidden />עוד</h1>
    <section className="grid gap-2" aria-labelledby="g1"><h2 id="g1" className="flex items-center gap-2 text-sm font-extrabold"><span className="w-1 h-5 rounded bg-accent" aria-hidden />עיון ומוסדות</h2>
      <div className="grid grid-cols-2 gap-2">
        <Tile icon={Landmark} title="הממשלה" sub="קבינט, שותפות וחוץ" to="government" id="more-government" />
        <Tile icon={Scale} title="הכנסת" sub="חקיקה, הצבעות וועדות" to="knesset" id="more-knesset" />
        {(!g.career61 || !!g.career?.partyId || arch) && <Tile icon={Flag} title="המפלגה" sub="לשכה, התפלגות ומיזוג" to="m-party" id="more-party" />}
        <Tile icon={Users} title={'מפלגות וח"כים'} sub={<span>{seats} ח"כים · <span className="num">{blocs}</span> סיעות</span>} to="parties" id="more-parties" span={!!g.career61 && !g.career?.partyId && !arch} />
        <Tile icon={BarChart3} title="מצב המדינה" sub="דוח עיון מאוחד: כלכלה, ביטחון, חברה וחוץ" to="state" id="more-state" wide />
      </div></section>
    <section className="grid gap-2" aria-labelledby="g2"><h2 id="g2" className="flex items-center gap-2 text-sm font-extrabold"><span className="w-1 h-5 rounded bg-accent" aria-hidden />מערכת ושמירות</h2>
      <Row icon={Database} title="שמירות וטעינה" id="more-saves" onClick={() => { settingsPick.target = 'saves'; go('settings') }} />
      <Row icon={SlidersHorizontal} title="הגדרות" id="more-settings" onClick={() => { settingsPick.target = null; go('settings') }} />
      <button type="button" role="switch" aria-checked={arch} onClick={() => { if (arch) { exitArchitect(true); go('more') } else { enterArchitect(); go('architect') } }} data-testid="arch-toggle" className="card min-h-[72px] p-3 flex items-center gap-3 text-start border-amber-500/50 bg-amber-500/10">
        <span className={`w-12 h-7 rounded-full p-0.5 flex shrink-0 ${arch ? 'bg-amber-500 justify-end' : 'bg-white/15 justify-start'}`} dir="ltr" aria-hidden><span className="w-6 h-6 rounded-full bg-white" /></span>
        <span className="min-w-0 grid gap-0.5 flex-1"><b className="text-[15px] text-amber-200">מצב ארכיטקט (עריכת עולם)</b><span className="text-[11px] text-amber-200/80 leading-snug">עריכת מפלגות, פוליטיקאים, עלילות, חקיקה וכלכלה</span></span><Wrench size={22} strokeWidth={1.75} className="text-amber-300 shrink-0" aria-hidden /></button>
    </section>
  </div>)
}
