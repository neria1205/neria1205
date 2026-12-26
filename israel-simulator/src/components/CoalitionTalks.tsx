import { useMemo, useState, type ReactNode } from 'react'
import { Award, Building2, Check, ChevronDown, FilePlus2, Gavel, Handshake, Landmark, ScrollText, ShieldCheck, UserCog, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { ArchitectBottomSheet } from './ArchitectShell'
import { ST, canNegotiate, canNewCommittee, flagshipOptions, offerablePortfolios, strengthenChance, strengthenTargets, type StrengthenOffer } from '../engine/strengthen'
import { inCoalition } from '../engine/coalition'
import { TOPIC_LABEL } from '../engine/parliament'

type Sec = 'ministry' | 'newMin' | 'deputy' | 'mdeputy' | 'committee' | 'flagship'
const pct = (d: number) => `+${Math.round(d * 100)}%`
const tonePill = { ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', warn: 'border-amber-500/40 bg-amber-500/10 text-amber-300', bad: 'border-red-500/40 bg-red-500/10 text-red-300' }

/** "משא ומתן לחיזוק הקואליציה": pick a party, assemble the concessions, watch the live odds, submit (the PM keeps the final say). */
export function CoalitionTalks({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { game: g, apply } = useGame(); const [pid, setPid] = useState(''); const [res, setRes] = useState<string | null>(null); const [sec, setSec] = useState<Sec | null>('ministry')
  const [picked, setPicked] = useState<string[]>([]); const [newMin, setNewMin] = useState(''); const [dep, setDep] = useState<string[]>([]); const [mdep, setMdep] = useState<string[]>([])
  const [cm, setCm] = useState(''); const [fl, setFl] = useState<string>('')
  const targets = useMemo(() => strengthenTargets(g), [g]); const who = canNegotiate(g)
  const party = targets.find(p => p.id === pid) ?? targets[0]; const offerable = useMemo(() => offerablePortfolios(g), [g])
  const fo = useMemo(() => (party ? flagshipOptions(g, party.id) : { bills: [], templates: [] }), [g, party])
  const cabinet = g.government.ministries.filter(m => m.active)
  const left = g.career61?.actionsLeft ?? 0
  if (!open) return null
  const flagship: StrengthenOffer['flagship'] = fl.startsWith('b:') ? { billId: fl.slice(2) } : fl.startsWith('t:') ? (() => { const [t, i] = fl.slice(2).split('/'); return { topic: t as never, template: Number(i) } })() : undefined
  const offer: StrengthenOffer = { ministryIds: picked, newMinistry: newMin.trim().length >= 3 ? newMin.trim() : undefined, deputies: [...dep.map(m => ({ ministryId: m, ministerial: false })), ...mdep.map(m => ({ ministryId: m, ministerial: true }))], committee: cm.trim().length >= 3 ? cm.trim() : undefined, flagship }
  const ch = party ? strengthenChance(g, party.id, offer) : null
  const depCount = dep.length + mdep.length
  const flip = <T,>(list: T[], v: T, set: (x: T[]) => void, max: number) => set(list.includes(v) ? list.filter(x => x !== v) : list.length >= max ? list : [...list, v])
  const submit = () => {
    if (!party) return; const before = g.career61?.actionsLeft ?? 0
    if (!apply({ type: 'CAREER61_STRENGTHEN', partyId: party.id, ministryIds: picked, newMinistry: offer.newMinistry, deputies: offer.deputies, committee: offer.committee, flagship }, 'משא ומתן קואליציוני')) return
    const now = useGame.getState().game
    setRes(inCoalition(now, party.id) ? `${party.hebrewName} הצטרפה לקואליציה והתמורות נרשמו.` : (now.career61?.actionsLeft ?? 0) < before ? (now.log?.[now.log.length - 1]?.text ?? `${party.hebrewName} דחתה את ההצעה.`) : 'ההצעה לא הוגשה.')
    setPicked([]); setNewMin(''); setDep([]); setMdep([]); setCm(''); setFl('')
  }
  const bar = (p: number) => <span className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden block" dir="ltr" aria-hidden><span className="block h-full bg-sky-400" style={{ width: `${Math.round(p * 100)}%` }} /></span>
  const row = (on: boolean, label: ReactNode, sub: string, onClick: () => void, off = false, tid = 'pick-row') => <li><button type="button" aria-pressed={on} disabled={off && !on} data-testid={tid} onClick={onClick} className={`w-full min-h-[48px] px-3 rounded-xl border flex items-center justify-between gap-2 text-start disabled:opacity-40 ${on ? 'border-sky-400 bg-sky-500/15' : 'border-line bg-[#131c31]'}`}><span className="min-w-0"><b className="block text-sm truncate">{label}</b><span className="block text-[11px] text-tx2 truncate">{sub}</span></span><span className={`w-6 h-6 rounded-md border grid place-items-center shrink-0 ${on ? 'bg-sky-400 border-sky-400 text-slate-950' : 'border-line'}`} aria-hidden>{on && <Check size={14} strokeWidth={2.5} />}</span></button></li>
  const chips = (list: string[], v: string, set: (x: string) => void) => <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">{list.map(t => <button key={t} type="button" aria-pressed={v === t} onClick={() => set(v === t ? '' : t)} className={`shrink-0 min-h-[44px] px-3 rounded-xl border text-xs font-bold ${v === t ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-line text-tx2'}`}>{t}</button>)}</div>
  const section = (id: Sec, I: LucideIcon, title: string, boost: string, count: number, body: ReactNode, note?: string) => (
    <section className="rounded-xl border border-line bg-[#101827] overflow-hidden" data-testid={`sec-${id}`}>
      <button type="button" className="w-full min-h-[52px] px-3 flex items-center gap-2 text-start" aria-expanded={sec === id} onClick={() => setSec(sec === id ? null : id)}>
        <I size={18} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden /><span className="min-w-0 flex-1"><b className="block text-sm truncate">{title}</b>{note && <span className="block text-[11px] text-tx2 truncate">{note}</span>}</span>
        {count > 0 && <span className="num text-[11px] px-2 py-0.5 rounded-full bg-sky-400 text-slate-950 font-extrabold">{count}</span>}
        <span className="num text-[11px] px-2 py-0.5 rounded-full border border-emerald-500/40 text-emerald-300 whitespace-nowrap" dir="ltr">{boost}</span>
        <ChevronDown size={16} strokeWidth={1.75} className={`text-tx2 shrink-0 ${sec === id ? 'rotate-180' : ''}`} aria-hidden /></button>
      {sec === id && <div className="px-3 pb-3 grid gap-2 border-t border-line/60 pt-2">{body}</div>}</section>)
  const txt = 'input min-h-[44px] w-full'
  const list: string[] = ch ? [...(ch.picked.length ? [`${ch.picked.length} תיקים`] : []), ...(offer.newMinistry ? ['משרד חדש'] : []), ...(dep.length ? [`${dep.length} סגני שרים`] : []), ...(mdep.length ? [`${mdep.length} סגני שר במעמד שר`] : []), ...(offer.committee ? ['ועדה חדשה'] : []), ...(flagship ? ['חוק דגל'] : [])] : []
  return (<ArchitectBottomSheet open onClose={() => { setRes(null); onClose() }} title="משא ומתן לחיזוק הקואליציה" icon={Handshake} tone="sky"
    footer={targets.length ? (<div className="grid gap-1.5">{ch && party && <p className="text-xs text-center num" data-testid="talks-summary"><b className="text-emerald-300" dir="ltr">+{ch.seats}</b> מנדטים · <b>{list.length}</b> תמורות · סיכוי <b>{Math.round(ch.p * 100)}%</b>{!who.isPM && <> · אישור רה"מ <b>{Math.round(ch.pmApproval * 100)}%</b></>}</p>}
      <button type="button" className="min-h-[48px] rounded-xl bg-sky-400 text-slate-950 font-extrabold disabled:opacity-40" disabled={!party || left <= 0} onClick={submit} data-testid="talks-submit">הגש הצעה · פעולה אחת</button></div>) : undefined}>
    <div data-testid="talks-sheet" className="grid gap-3">
      {res && <p className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-sm font-bold" role="status" data-testid="talks-result">{res}</p>}
      {targets.length === 0 ? <p className="text-sm text-tx2" data-testid="talks-empty">כל המפלגות בכנסת כבר בקואליציה.</p> : <>
        <div className="grid gap-1.5"><b className="text-xs text-tx2">מפלגה יעד</b>
          <div className="flex gap-1.5 flex-wrap" role="radiogroup" aria-label="מפלגה יעד">{targets.map(p => <button key={p.id} type="button" role="radio" aria-checked={party?.id === p.id} data-testid="talks-party" onClick={() => { setPid(p.id); setRes(null); setFl('') }} className={`min-h-[44px] px-3 rounded-xl border text-sm font-bold flex items-center gap-1.5 ${party?.id === p.id ? 'border-sky-400 bg-sky-500/15 text-sky-200' : 'border-line text-tx2'}`}><i className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} aria-hidden />{p.shortName}<span className="num text-[11px]">{p.seats}</span></button>)}</div></div>
        <h3 className="text-sm font-extrabold flex items-center gap-2"><span className="w-1 h-5 rounded bg-sky-400" aria-hidden />תמורות קואליציוניות מוצעות</h3>
        {section('ministry', Building2, 'תיק קיים בממשלה', pct(ST.portfolioBonus), picked.length, <ul className="grid gap-1.5 max-h-[30vh] overflow-y-auto" data-testid="portfolio-list">{offerable.map(m => row(picked.includes(m.id), m.name, m.holder ? `מוחזק: ${m.holder} (יועבר)` : 'פנוי', () => flip(picked, m.id, setPicked, ST.maxPortfolios), picked.length >= ST.maxPortfolios, 'portfolio'))}</ul>, 'פנוי או ניתן להעברה · עד 3')}
        {section('newMin', FilePlus2, '+ יצירת תיק חדש', pct(ST.newMinistry.bonus), newMin.trim().length >= 3 ? 1 : 0, <>{chips(ST.newMinistry.presets, newMin, setNewMin)}<input className={txt} aria-label="שם המשרד החדש" maxLength={ST.newMinistry.nameMax} placeholder="שם המשרד החדש" value={newMin} onChange={e => setNewMin(e.target.value)} data-testid="new-ministry" /><p className="text-[11px] text-amber-300">ניפוח הממשלה: גירעון +{ST.newMinistry.deficit}, אמון ציבורי −{ST.newMinistry.trust}.</p></>, 'ניפוח הממשלה · תמורה חזקה')}
        {section('deputy', UserCog, '+ סגן שר', pct(ST.deputy.bonus), dep.length, <ul className="grid gap-1.5 max-h-[30vh] overflow-y-auto">{cabinet.map(m => row(dep.includes(m.id), m.name, 'סגן שר מהמפלגה, בלי לדחוק שר מכהן', () => flip(dep, m.id, setDep, ST.deputy.max - mdep.length), depCount >= ST.deputy.max))}</ul>, `עד ${ST.deputy.max} סגנים בסך הכול`)}
        {section('mdeputy', Award, '+ סגן שר במעמד שר', pct(ST.ministerialDeputy.bonus), mdep.length, <><ul className="grid gap-1.5 max-h-[30vh] overflow-y-auto">{cabinet.map(m => row(mdep.includes(m.id), m.name, 'סמכות שר ללא מינוי שר מלא', () => flip(mdep, m.id, setMdep, ST.deputy.max - dep.length), depCount >= ST.deputy.max))}</ul><p className="text-[11px] text-amber-300">מעמד שר: אמון ציבורי −{ST.ministerialDeputy.trust}, מתח קלוש אצל שותפות הקואליציה.</p></>, 'השפעה גבוהה בקבינט')}
        {section('committee', Gavel, '+ ועדה חדשה', pct(ST.committee.bonus), cm.trim().length >= 3 ? 1 : 0, canNewCommittee(g) ? <>{chips(ST.committee.presets, cm, setCm)}<input className={txt} aria-label="שם הוועדה החדשה" maxLength={ST.committee.nameMax} placeholder="שם הוועדה" value={cm} onChange={e => setCm(e.target.value)} data-testid="new-committee" /><p className="text-[11px] text-tx2">הוועדה תוקם בראשות המפלגה. ללא אובדן תיק בממשלה.</p></> : <p className="text-xs text-tx2">הגעתם למספר הוועדות המיוחדות המרבי.</p>, 'ללא אובדן תיק')}
        {section('flagship', ScrollText, '+ העברת חוק דגל', pct(ST.flagship.bonus), flagship ? 1 : 0, <ul className="grid gap-1.5">{fo.bills.map(b => row(fl === `b:${b.billId}`, b.title, 'הצעה פתוחה על השולחן', () => setFl(fl === `b:${b.billId}` ? '' : `b:${b.billId}`)))}{fo.templates.map(t => { const key = `t:${t.topic}/${t.template}`; return row(fl === key, t.title, `הצעה חדשה · ${TOPIC_LABEL[t.topic]}`, () => setFl(fl === key ? '' : key)) })}</ul>, 'התחייבות מחייבת של הקואליציה')}
        {ch && party && <div className="rounded-xl border border-sky-400/40 bg-sky-500/5 p-3 grid gap-2 text-sm" data-testid="deal-preview">
          <b className="flex items-center gap-2"><Landmark size={16} strokeWidth={1.75} className="text-sky-300" aria-hidden />{party.hebrewName}</b>
          <div className="flex items-center justify-between gap-2"><span className="num font-extrabold text-emerald-300" dir="ltr">+{ch.seats} מנדטים לקואליציה</span><span className="num text-xs text-tx2">{ch.paperAfter} / 61 {ch.majorityAfter ? '· רוב' : '· מיעוט'}</span></div>
          <div className="text-xs" data-testid="deal-list"><span className="text-tx2">תמורות: </span>{list.length ? list.map(x => <span key={x} className="inline-block me-1 mb-1 px-2 py-0.5 rounded-full border border-sky-400/40 text-sky-200">{x}</span>) : <span className="text-tx2">אין</span>}</div>
          {ch.tradeoffs.length > 0 && <div className="flex gap-1.5 flex-wrap" data-testid="tradeoffs">{ch.tradeoffs.map(t => <span key={t.label} className={`px-2 py-0.5 rounded-full border text-[11px] ${tonePill[t.tone]}`}>{t.label}</span>)}</div>}
          <div className="grid gap-1"><div className="flex justify-between text-xs"><span>סיכוי קבלה</span><b className="num">{Math.round(ch.p * 100)}% · {ch.label}</b></div>{bar(ch.p)}</div>
          <div className="grid gap-1 border-t border-line/60 pt-2"><div className="flex justify-between text-xs"><span className="flex items-center gap-1"><ShieldCheck size={13} strokeWidth={1.75} aria-hidden />{who.isPM ? 'בסמכותך כראש הממשלה' : 'באישור סופי של ראש הממשלה'}</span>{!who.isPM && <b className="num">{Math.round(ch.pmApproval * 100)}% · {ch.pmLabel}</b>}</div>{!who.isPM && bar(ch.pmApproval)}</div></div>}
        {left <= 0 && <p className="text-[11px] text-tx2">נגמרו הפעולות החודש.</p>}</>}
    </div></ArchitectBottomSheet>)
}
