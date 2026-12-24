import { SEVERITY_LABEL } from '../engine/eventgen'
import { useEffect, useState } from 'react'
import { Newspaper as PaperIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Modal } from './ui'
import { P3, frontPage } from '../engine/frontpage'
import { outletNameFor } from '../engine/media'

const key = (id: string) => `front-seen:${id}`
const seen = (gid: string) => { try { return localStorage.getItem(key(gid)) } catch { return null } }
const mark = (gid: string, nid: string) => { try { localStorage.setItem(key(gid), nid) } catch { /* private mode */ } }
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']

/** "כותרת ראשית": a newspaper front page for the big story of the moment. Opens once per story (never over another overlay) and can be reopened. */
const CAT_LABEL: Record<string, string> = { politics: 'פוליטיקה', security: 'ביטחון', economy: 'כלכלה', society: 'חברה', foreign: 'חוץ' }
export const ImpactPill = ({ n }: { n: { category: string; severity: string } }) => <span className="inline-block align-middle whitespace-nowrap text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300 ms-2" data-testid="impact-pill">{CAT_LABEL[n.category] ?? 'כללי'} · {SEVERITY_LABEL[n.severity as keyof typeof SEVERITY_LABEL] ?? n.severity}</span>
export function FrontPageModal() {
  const { game: g } = useGame(); const fp = frontPage(g); const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!fp || seen(g.id) === fp.lead.id || (g.career61?.month ?? 0) < 2) return // not over the first month: the scenario's opening news is not breaking news
    const t = setTimeout(() => { if (!document.querySelector('[data-overlay],[data-testid=month-edition],[role=dialog]')) setOpen(true) }, P3.front.openDelayMs)
    return () => clearTimeout(t)
  }, [fp?.lead.id, g.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!fp) return null
  const close = () => { mark(g.id, fp.lead.id); setOpen(false) }
  const d = new Date(g.currentDate + 'T00:00:00Z')
  return (<>
    <button type="button" className="card p-3 min-h-[56px] flex items-center gap-3 text-start border-amber-500/40" onClick={() => setOpen(true)} data-testid="front-open"><span className="w-10 h-10 rounded-xl border border-amber-500/40 bg-amber-500/10 grid place-items-center shrink-0" aria-hidden><PaperIcon size={18} strokeWidth={1.75} className="text-amber-300" /></span>
      <span className="min-w-0 flex-1"><b className="block text-sm">כותרת ראשית</b><span className="block text-[11px] text-tx2 truncate">{fp.lead.headline}</span></span></button>
    <Modal open={open} onClose={close} title="כותרת ראשית" full>
      <article className="grid gap-3" data-testid="front-page">
        <header className="text-center border-y-2 border-double border-tx2/40 py-2">
          <div className="text-[10px] tracking-[.3em] text-tx2 font-bold">THE POLITICAL SIMULATOR</div>
          <h2 className="font-black text-2xl font-serif leading-tight" data-testid="front-masthead">הדיווח היומי</h2>
          <div className="text-[11px] text-tx2">מהדורה בדיונית וסאטירית · {d.getUTCDate()} ב{MONTHS[d.getUTCMonth()]} {d.getUTCFullYear()}</div>
        </header>
        <section className="grid gap-1.5 border-b border-line pb-3">
          <span className="justify-self-start px-2 py-0.5 rounded-full text-[11px] font-bold border border-rose-500/50 bg-rose-500/10 text-rose-300">{fp.kicker}</span>
          <h3 className="font-black font-serif text-[26px] leading-tight" data-testid="front-headline">{fp.lead.headline}<ImpactPill n={fp.lead} /></h3>
          <p className="text-sm text-tx2 leading-relaxed">{fp.lead.summary}</p>
          <span className="text-[11px] text-tx2">{outletNameFor(fp.lead)}</span>
        </section>
        {fp.subs.length > 0 && <section className="grid gap-2" aria-label="עוד בעיתון">{fp.subs.map(n => <div key={n.id} className="border-b border-line pb-2"><b className="font-serif text-[15px] leading-snug block">{n.headline}</b><span className="text-[11px] text-tx2 line-clamp-2">{n.summary}</span></div>)}</section>}
        <button type="button" className="btn btn-primary w-full min-h-[48px]" onClick={close} data-testid="front-close">סגור</button>
      </article>
    </Modal>
  </>)
}
