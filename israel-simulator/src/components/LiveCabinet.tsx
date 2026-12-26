import { useState } from 'react'
import { Gavel, Users } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Card } from './ui'
import { liveCount, liveOf, liveSeats, liveWouldPass, type Move, type Stance } from '../engine/live61'
import { cabOf, isPM } from '../engine/cabinet24'
import cfgRaw from '../../config/extras61.json'

const LV = (cfgRaw as unknown as { live: { rounds: number; dealFunds: number } }).live
const TONE: Record<Stance, string> = { for: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200', against: 'border-rose-500/60 bg-rose-500/10 text-rose-200', abstain: 'border-amber-500/50 bg-amber-500/10 text-amber-200' }
const LABEL: Record<Stance, string> = { for: 'בעד', against: 'נגד', abstain: 'נמנע' }

/** "ישיבת קבינט חיה": a multi-round deliberation on one agenda item. The PM works the table minister by minister (one move per round) and then decides. */
export function LiveCabinetCard() {
  const { game: g, apply } = useGame(); const [sel, setSel] = useState<string | null>(null)
  if (!isPM(g)) return null
  const live = liveOf(g); const pending = cabOf(g).proposals.filter(p => p.status === 'pending' && (p.ai || p.month < cabOf(g).month))
  if (!live) {
    if (!pending.length) return null
    return (<Card title="ישיבת קבינט חיה"><div className="grid gap-2" data-testid="live-open"><p className="text-xs text-tx2">פתחו דיון בן {LV.rounds} סבבים על הצעה: בכל סבב אתם מזיזים שר אחד (שכנוע, עסקה או לחץ), ואז מכריעים. עולה פעולה אחת.</p>
      {pending.map(p => <Btn key={p.id} className="min-h-[48px] text-start" data-testid="live-start" onClick={() => apply({ type: 'CAB_LIVE', act: 'open', propId: p.id })}><Users size={14} className="inline me-1.5" aria-hidden />{p.title}</Btn>)}</div></Card>)
  }
  const prop = cabOf(g).proposals.find(p => p.id === live.propId)!; const seats = liveSeats(g); const cnt = liveCount(g); const pass = liveWouldPass(g)
  const cur = seats.find(x => x.ministryId === sel); const moves: [Move, string, string][] = [['persuade', 'שכנוע', 'סיכוי לפי השפעה'], ['deal', 'עסקה', `${LV.dealFunds}K, בטוח`], ['pressure', 'לחץ', 'בטוח, פוגע במפלגה']]
  return (<Card title={`ישיבת קבינט חיה · סבב ${live.round} מתוך ${LV.rounds}`}><div className="grid gap-2.5" data-testid="live-cabinet">
    <b className="text-sm">{prop.title}</b>
    <div className={`text-xs font-bold ${pass ? 'text-emerald-300' : 'text-rose-300'}`} data-testid="live-count" role="status">בעד {cnt.for} · נגד {cnt.against} · נמנעים {cnt.abstain} · {pass ? 'כרגע תאושר' : 'כרגע תידחה'}</div>
    {[...new Set(seats.map(x => x.party))].map(party => <div key={party} className="grid gap-1.5"><b className="text-[11px] text-tx2 flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: seats.find(x => x.party === party)!.color }} aria-hidden />{party}</b>
      <ul className="grid grid-cols-2 gap-1.5" aria-label={`שרי ${party}`}>{seats.filter(x => x.party === party).map(x => <li key={x.ministryId}><button type="button" aria-pressed={sel === x.ministryId} data-testid="live-seat" onClick={() => setSel(x.ministryId)} className={`w-full min-h-[64px] rounded-xl border px-2 py-1.5 text-start grid gap-0.5 ${TONE[x.stance]} ${sel === x.ministryId ? 'ring-2 ring-accent' : ''}`}><b className="text-[12px] truncate">{x.name}</b><span className="text-[10px] opacity-80 truncate">{x.ministryName}</span><span className="text-[11px] font-bold">{LABEL[x.stance]}</span></button></li>)}</ul></div>)}
    {cur && cur.stance !== 'for' ? <div className="rounded-xl border border-line p-2 grid gap-1.5" data-testid="live-moves"><span className="text-xs"><b>{cur.name}</b> · {LABEL[cur.stance]}: &quot;{cur.line}&quot;</span>
      <div className="grid grid-cols-3 gap-1.5">{moves.map(([m, l, h]) => <Btn key={m} size="sm" className="min-h-[52px] grid gap-0 text-xs" disabled={live.moved} data-testid={`live-${m}`} onClick={() => { apply({ type: 'CAB_LIVE', act: 'move', ministryId: cur.ministryId, how: m }); setSel(null) }}><b>{l}</b><span className="text-[10px] opacity-70 font-normal">{h}</span></Btn>)}</div>
      {live.moved && <p className="text-[11px] text-tx2">הזזתם שר בסבב הזה. עברו לסבב הבא.</p>}</div> : <p className="text-[11px] text-tx2">בחרו שר שאינו תומך כדי להזיז אותו. במעבר סבב המתנגדים עלולים לגייס נמנעים.</p>}
    <p className="text-[10px] text-tx2">הדברים שמוצגים לכל שר בדיוניים ומחושבים מהמשחק לפי עמדתו. אינם ציטוטים של אנשים אמיתיים.</p>
    <ul className="text-[11px] text-tx2 grid gap-0.5 max-h-24 overflow-y-auto" data-testid="live-notes">{live.notes.slice(0, 5).map((n, i) => <li key={i}>{n}</li>)}</ul>
    <div className="grid grid-cols-2 gap-1.5"><Btn className="min-h-[48px]" disabled={live.round >= LV.rounds} data-testid="live-next" onClick={() => { apply({ type: 'CAB_LIVE', act: 'next' }); setSel(null) }}>לסבב הבא</Btn>
      <Btn variant="primary" className="min-h-[48px]" data-testid="live-close" onClick={() => apply({ type: 'CAB_LIVE', act: 'close' })}><Gavel size={14} className="inline me-1.5" aria-hidden />להכריע</Btn></div>
  </div></Card>)
}
