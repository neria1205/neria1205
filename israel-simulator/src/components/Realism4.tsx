import { Gavel, Newspaper, ShieldAlert, Snowflake } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { AG_LABEL, R4 } from '../engine/realism4'
import type { Bill } from '../types'

/** the attorney general's opinion and an interim order on a bill card */
export function AgBadge({ b }: { b: Bill }) {
  const ag = b.x?.ag; if (!ag) return null
  const tone = ag.opinion === 'opposed' ? 'text-red-300 border-red-400/40' : ag.opinion === 'reservations' ? 'text-amber-300 border-amber-400/40' : 'text-emerald-300 border-emerald-400/40'
  return (<div className="grid gap-1" data-testid="ag-badge"><span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[11px] font-bold w-fit max-w-full ${tone}`}><Gavel size={13} strokeWidth={1.75} aria-hidden /><span className="whitespace-nowrap">יועמ"שית: {AG_LABEL[ag.opinion]}</span></span>
    <p className="text-[11px] text-tx2 leading-snug">{ag.text}</p>
    {b.review?.interim && b.review.status === 'pending' && <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-xl border border-sky-400/40 text-sky-300 text-[11px] font-bold w-fit" data-testid="interim-badge"><Snowflake size={13} strokeWidth={1.75} aria-hidden />צו ביניים: מוקפא עד {b.review.rulingOn}</span>}</div>)
}
/** the 20:00 evening-news leaks; the player can respond to the ones that hit their own party */
export function LeaksCard() {
  const { game: g, apply } = useGame(); const list = (g.leaks ?? []).slice(0, 4)
  if (!list.length) return null
  const ST: Record<string, string> = { new: 'חדשה', denied: 'הוכחשה', confirmed: 'אושרה', countered: 'דליפת נגד', failed: 'ההכחשה נכשלה' }
  return (<section className="card p-3 grid gap-2" data-testid="leaks-card"><h2 className="flex items-center gap-2 font-extrabold text-sm"><Newspaper size={16} strokeWidth={1.75} className="text-sky-300" aria-hidden />חדשות 20:00: דליפות</h2>
    {list.map(l => (<div key={l.id} className="rounded-xl border border-line bg-[#0b1120] p-2.5 grid gap-1.5" data-testid="leak-row">
      <p className="text-sm leading-snug">{l.headline}</p><p className="text-[11px] text-tx2">{l.date} · {ST[l.status]}</p>
      {l.mine && l.status === 'new' && <div className="grid grid-cols-3 gap-1.5">{([['deny', 'הכחשה'], ['confirm', 'אישור'], ['counter', 'דליפת נגד']] as const).map(([c, t]) => <Btn key={c} className="!min-h-[44px] !px-1 text-xs" data-testid={`leak-${c}`} onClick={() => apply({ type: 'LEAK_RESPOND', id: l.id, choice: c })}>{t}</Btn>)}</div>}</div>))}</section>)
}
/** reserve fatigue and the rally effect */
export function FatigueCard() {
  const { game: g } = useGame(); const sec = g.nation?.security; if (!sec) return null
  const f = Math.round(sec.fatigue ?? 0); const rally = Math.round(sec.rally * 100); const hot = f >= R4.fatigue.warn
  return (<section className={`card p-3 grid gap-2 ${hot ? 'border-amber-400/50' : ''}`} data-testid="fatigue-card"><h2 className="flex items-center gap-2 font-extrabold text-sm"><ShieldAlert size={16} strokeWidth={1.75} className={hot ? 'text-amber-300' : 'text-sky-300'} aria-hidden />מילואים והתלכדות</h2>
    <div className="grid grid-cols-2 gap-2 text-center" dir="ltr">{([['שחיקת מילואים', f], ['התלכדות', rally]] as [string, number][]).map(([l, v]) => <div key={l} className="rounded-lg bg-[#0b1120] border border-line py-1.5"><b className="num text-base block">{v}</b><span className="text-[11px] text-tx2" dir="rtl">{l}</span></div>)}</div>
    <p className="text-xs text-tx2 leading-snug">{hot ? 'השחיקה גבוהה: האמון, התמיכה הציבורית ויציבות הקואליציה נפגעים. כדאי לשחרר מילואים.' : 'גיוס מילואים ממושך בונה שחיקה. התלכדות אחרי זעזוע מרגיעה את הקואליציה ומקהה האשמות, ודועכת מהר יותר כשהמילואים שחוקים.'}</p></section>)
}
