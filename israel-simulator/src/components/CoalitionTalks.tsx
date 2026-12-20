import { useMemo, useState } from 'react'
import { Check, Handshake, Landmark, ShieldCheck } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { ArchitectBottomSheet } from './ArchitectShell'
import { ST, canNegotiate, offerablePortfolios, strengthenChance, strengthenTargets } from '../engine/strengthen'
import { inCoalition } from '../engine/coalition'

/** "משא ומתן לחיזוק הקואליציה": pick a party, offer cabinet portfolios, see the live deal, submit (PM keeps the final say). */
export function CoalitionTalks({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { game: g, apply } = useGame(); const [pid, setPid] = useState(''); const [picked, setPicked] = useState<string[]>([]); const [res, setRes] = useState<string | null>(null)
  const targets = useMemo(() => strengthenTargets(g), [g]); const who = canNegotiate(g)
  const party = targets.find(p => p.id === pid) ?? targets[0]; const offerable = useMemo(() => offerablePortfolios(g), [g])
  const k = g.career61; const left = k?.actionsLeft ?? 0
  if (!open) return null
  const ch = party ? strengthenChance(g, party.id, picked) : null
  const toggle = (id: string) => setPicked(picked.includes(id) ? picked.filter(x => x !== id) : picked.length >= ST.maxPortfolios ? picked : [...picked, id])
  const submit = () => {
    if (!party) return
    const before = g.career61?.actionsLeft ?? 0
    if (!apply({ type: 'CAREER61_STRENGTHEN', partyId: party.id, ministryIds: picked }, 'משא ומתן קואליציוני')) return
    const now = useGame.getState().game
    setRes(inCoalition(now, party.id) ? `${party.hebrewName} הצטרפה לקואליציה${picked.length ? ' והתיקים הועברו אליה' : ''}.` : (now.career61?.actionsLeft ?? 0) < before ? (now.log?.[now.log.length - 1]?.text ?? `${party.hebrewName} דחתה את ההצעה.`) : 'ההצעה לא הוגשה.'); setPicked([])
  }
  const bar = (p: number) => <span className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className="block h-full bg-sky-400" style={{ width: `${Math.round(p * 100)}%` }} /></span>
  return (<ArchitectBottomSheet open onClose={() => { setRes(null); onClose() }} title="משא ומתן לחיזוק הקואליציה" icon={Handshake} tone="sky" footer={targets.length ? (<div className="grid gap-1.5">{ch && party && <p className="text-xs text-center num" data-testid="talks-summary"><b className="text-emerald-300" dir="ltr">+{ch.seats}</b> מנדטים · <b>{picked.length}</b> תיקים · סיכוי <b>{Math.round(ch.p * 100)}%</b>{!who.isPM && <> · אישור רה"מ <b>{Math.round(ch.pmApproval * 100)}%</b></>}</p>}<button type="button" className="min-h-[48px] rounded-xl bg-sky-400 text-slate-950 font-extrabold disabled:opacity-40" disabled={!party || left <= 0} onClick={submit} data-testid="talks-submit">הגש הצעה · פעולה אחת</button></div>) : undefined}>
    <div data-testid="talks-sheet" className="grid gap-3">
      {res && <p className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-sm font-bold" role="status" data-testid="talks-result">{res}</p>}
      {targets.length === 0 ? <p className="text-sm text-tx2" data-testid="talks-empty">כל המפלגות בכנסת כבר בקואליציה.</p> : <>
        <div className="grid gap-1.5"><b className="text-xs text-tx2">מפלגה יעד</b>
          <div className="flex gap-1.5 flex-wrap" role="radiogroup" aria-label="מפלגה יעד">{targets.map(p => <button key={p.id} type="button" role="radio" aria-checked={party?.id === p.id} data-testid="talks-party" onClick={() => { setPid(p.id); setRes(null) }} className={`min-h-[44px] px-3 rounded-xl border text-sm font-bold flex items-center gap-1.5 ${party?.id === p.id ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-line text-tx2'}`}><i className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} aria-hidden />{p.shortName}<span className="num text-[11px]">{p.seats}</span></button>)}</div></div>
        <div className="grid gap-1.5"><div className="flex items-center justify-between"><b className="text-sm">הצעת תיקים בממשלה</b><span className="text-[11px] text-tx2 num">{picked.length} / {ST.maxPortfolios}</span></div>
          <ul className="grid gap-1.5 max-h-[34vh] overflow-y-auto" data-testid="portfolio-list">{offerable.map(m => { const on = picked.includes(m.id); return <li key={m.id}><button type="button" aria-pressed={on} data-testid="portfolio" disabled={!on && picked.length >= ST.maxPortfolios} onClick={() => toggle(m.id)} className={`w-full min-h-[48px] px-3 rounded-xl border flex items-center justify-between gap-2 text-start disabled:opacity-40 ${on ? 'border-sky-400 bg-sky-500/15' : 'border-line bg-[#131c31]'}`}>
            <span className="min-w-0"><b className="block text-sm truncate">{m.name}</b><span className="block text-[11px] text-tx2 truncate">{m.holder ? `מוחזק: ${m.holder} (יועבר)` : 'פנוי'}</span></span>
            <span className={`w-6 h-6 rounded-md border grid place-items-center shrink-0 ${on ? 'bg-sky-400 border-sky-400 text-slate-950' : 'border-line'}`} aria-hidden>{on && <Check size={14} strokeWidth={2.5} />}</span></button></li> })}</ul></div>
        {ch && party && <div className="rounded-xl border border-sky-400/40 bg-sky-500/5 p-3 grid gap-2 text-sm" data-testid="deal-preview">
          <b className="flex items-center gap-2"><Landmark size={16} strokeWidth={1.75} className="text-sky-300" aria-hidden />{party.hebrewName}</b>
          <div className="flex items-center justify-between gap-2"><span className="num font-extrabold text-emerald-300" dir="ltr">+{ch.seats} מנדטים לקואליציה</span><span className="num text-xs text-tx2">{ch.paperAfter} / 61 {ch.majorityAfter ? '· רוב' : '· מיעוט'}</span></div>
          <div className="text-xs"><span className="text-tx2">תיקים מוצעים: </span><b className="num">{picked.length}</b>{picked.length ? <span className="text-tx2"> ({ch.picked.map(m => m.name).join(', ')})</span> : null}</div>
          <div className="grid gap-1"><div className="flex justify-between text-xs"><span>סיכוי קבלה</span><b className="num">{Math.round(ch.p * 100)}% · {ch.label}</b></div>{bar(ch.p)}</div>
          <div className="grid gap-1 border-t border-line/60 pt-2"><div className="flex justify-between text-xs"><span className="flex items-center gap-1"><ShieldCheck size={13} strokeWidth={1.75} aria-hidden />{who.isPM ? 'בסמכותך כראש הממשלה' : 'באישור סופי של רה"מ'}</span>{!who.isPM && <b className="num">{Math.round(ch.pmApproval * 100)}% · {ch.pmLabel}</b>}</div>{!who.isPM && bar(ch.pmApproval)}</div></div>}
{left <= 0 && <p className="text-[11px] text-tx2">נגמרו הפעולות החודש.</p>}</>}
    </div></ArchitectBottomSheet>)
}
