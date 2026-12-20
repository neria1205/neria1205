import { useMemo, useState } from 'react'
import { Briefcase, CalendarCheck, Check, Filter, Flag, Gavel, Handshake, HandCoins, Landmark, Lock, Mic, Phone, Radio, Search, Sparkles, Star, UserPlus, X, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { ALL_CONTACTS, C61 as CC, P67, callsLeft, crmRel, hasMet, recommendedId, recruitState, type Contact } from '../engine/phase67'
import { OUT, canAsk, fit, relOf } from '../engine/outside'
import { nationOf } from '../engine/nation'

const SATIRE = 'המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים.'
const CATS: { id: string; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'all', label: 'הכול', icon: Filter, color: '#38bdf8' },
  { id: 'mayor', label: 'ראשי עיר', icon: Landmark, color: '#f59e0b' },
  { id: 'journalist', label: 'עיתונאים', icon: Mic, color: '#38bdf8' },
  { id: 'donor', label: 'תורמים', icon: HandCoins, color: '#10b981' },
  { id: 'orgLeader', label: 'מנהיגי ארגונים', icon: Flag, color: '#a855f7' },
  { id: 'chair', label: 'יו"ר ועדים', icon: Gavel, color: '#ec4899' },
  { id: 'business', label: 'אנשי עסקים', icon: Briefcase, color: '#6366f1' },
  { id: 'influencer', label: 'משפיענים', icon: Radio, color: '#f43f5e' },
]
const catOf = (id: string) => CATS.find(c => c.id === id) ?? CATS[0]
const tint = (c: string) => ({ color: c, background: `${c}1a`, borderColor: `${c}55` })

function Trust({ rel, big }: { rel: number; big?: boolean }) {
  const R = CC.recruit
  return (
    <div className="grid gap-1" data-testid="trust-bar">
      <div className="flex items-center justify-between text-[11px]"><span className="text-tx2">אמון</span><b className="num" dir="ltr">{Math.round(rel)}/100</b></div>
      <div className={`relative ${big ? 'h-3' : 'h-2'} rounded-full bg-slate-800`} role="meter" aria-valuenow={Math.round(rel)} aria-valuemin={0} aria-valuemax={100} aria-label="אמון">
        <div className="absolute inset-y-0 start-0 rounded-full bg-sky-400" style={{ width: `${Math.min(100, rel)}%` }} />
        <span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-400" style={{ insetInlineStart: `${R.trust}%` }} aria-hidden />
        <span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-emerald-400" style={{ insetInlineStart: `${R.support}%` }} aria-hidden />
        {big && <span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-violet-400" style={{ insetInlineStart: `${R.ally}%` }} aria-hidden />}
      </div>
    </div>)
}

function ContactCard({ ct, onOpen }: { ct: Contact; onOpen: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!
  const cat = catOf(ct.cat); const I = cat.icon; const rel = crmRel(g, ct.id)
  const left = callsLeft(g); const canAct = k.actionsLeft > 0 && !c.legacy
  const met = k.crm?.lastMeet[ct.id] === k.month; const called = k.crm?.hist?.[ct.id]?.[0]?.t === 'call' && k.crm.hist[ct.id][0].m === k.month
  const rs = recruitState(g, ct.id); const rec = recommendedId(g) === ct.id
  return (
    <div className="card p-3 grid gap-2" data-testid="crm-card" data-cat={ct.cat}>
      <button type="button" className="grid gap-2 text-start" onClick={onOpen} data-testid="crm-open" aria-label={`תיק של ${ct.name}`}>
        <div className="flex items-start gap-2.5">
          <span className="w-10 h-10 rounded-xl grid place-items-center border shrink-0" style={tint(cat.color)} aria-hidden><I size={20} strokeWidth={1.75} /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 flex-wrap"><b className="text-[15px]">{ct.name}</b>{!ct.real && <span className="text-[10px] px-1.5 rounded-full border border-line text-tx2">בדיוני</span>}
              {rec && <span className="text-[10px] px-1.5 rounded-full bg-amber-400 text-slate-950 font-extrabold inline-flex items-center gap-0.5" data-testid="crm-recommended"><Star size={10} aria-hidden />מומלץ השבוע</span>}
              {rs === 'ready' && <span className="text-[10px] px-1.5 rounded-full border border-amber-400/60 text-amber-300 inline-flex items-center gap-0.5" data-testid="crm-recruit-open"><UserPlus size={10} aria-hidden />ניתן לגייס</span>}
              {rs === 'done' && <span className="text-[10px] px-1.5 rounded-full border border-emerald-500/50 text-emerald-300 inline-flex items-center gap-0.5"><Check size={10} aria-hidden />שוריין ברשימה</span>}
              {(rs === 'needMeet' || rs === 'needTrust') && rel >= 30 && <span className="text-[10px] px-1.5 rounded-full border border-line text-tx2 inline-flex items-center gap-0.5" data-testid="crm-lock"><Lock size={10} aria-hidden />גיוס ב-{CC.recruit.trust}+</span>}
            </span>
            <span className="block text-[12px] text-tx2 truncate">{ct.role} · {ct.sector}</span>
          </span>
        </div>
        <Trust rel={rel} />
        <div className="flex gap-1.5 overflow-hidden text-[11px]">
          <span className="truncate max-w-[50%] px-2 py-0.5 rounded-full bg-slate-800/70 border border-line"><span className="text-tx2">רוצה: </span>{ct.want}</span>
          <span className="truncate max-w-[50%] px-2 py-0.5 rounded-full bg-slate-800/70 border border-line"><span className="text-tx2">ישכנע: </span>{ct.persuade}</span>
        </div>
      </button>
      {ct.real && <p className="text-[10px] text-tx2" data-testid="satire-note">{SATIRE}</p>}
      <div className="grid grid-cols-2 gap-1.5">
        <Btn className="min-h-[44px] text-[13px]" disabled={left <= 0 || called} onClick={() => apply({ type: 'CAREER61_CRM', contactId: ct.id, act: 'call' })} data-testid="crm-call">{called ? <><Check size={14} aria-hidden />שוחחתם החודש</> : <><Phone size={14} aria-hidden />שיחה (חינם)</>}</Btn>
        <Btn variant="primary" className="min-h-[44px] text-[13px]" disabled={!canAct || met} onClick={() => apply({ type: 'CAREER61_CRM', contactId: ct.id, act: 'meet' })} data-testid="crm-meet">{met ? <><Check size={14} aria-hidden />נפגשתם החודש</> : <><CalendarCheck size={14} aria-hidden />פגישה (פעולה)</>}</Btn>
      </div>
    </div>)
}

function Dossier({ ct, onClose }: { ct: Contact; onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!
  const cat = catOf(ct.cat); const rel = crmRel(g, ct.id); const R = CC.recruit
  const left = callsLeft(g); const canAct = k.actionsLeft > 0 && !c.legacy
  const met = k.crm?.lastMeet[ct.id] === k.month; const rs = recruitState(g, ct.id)
  const hist = k.crm?.hist?.[ct.id] ?? []
  const cap = nationOf(g).capital; const next = [[R.trust, 'גיוס לרשימה'], [R.support, 'תמיכה פעילה'], [R.ally, 'בעל ברית אסטרטגי']].find(([v]) => rel < (v as number)) as [number, string] | undefined
  const p = g.parties.find(x => x.id === c.partyId); const f = p ? Math.max(0, 1 - Math.abs(p.spectrum - ct.lean) / 100) : 0.5
  const callD = Math.round(P67.crm.callGain * (0.6 + 0.8 * f)); const meetD = Math.round(P67.crm.meetGain * (0.6 + 0.8 * f))
  const fxLabel = { reputation: 'מוניטין', network: 'קשרים', localStanding: 'מעמד מקומי' } as Record<string, string>
  return (
    <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><cat.icon size={18} strokeWidth={1.75} style={{ color: cat.color }} aria-hidden />{ct.name}</span>}>
      <div className="grid gap-3" data-testid="dossier">
        <p className="text-sm text-tx2">{ct.role} · {ct.sector}{!ct.real && ' · בדיוני'}</p>
        {ct.real && <p className="text-[11px] text-tx2 border border-line rounded-lg p-2" data-testid="satire-note">{SATIRE} השיוך לגוף התקשורת נלקח מהמפרט ולא אומת (verified:false).</p>}
        <Trust rel={rel} big />
        <ul className="grid gap-1 text-[11px]" aria-label="אבני דרך">{([[R.trust, 'גיוס לרשימה', 'bg-amber-400'], [R.support, 'תמיכה פעילה', 'bg-emerald-400'], [R.ally, 'בעל ברית אסטרטגי', 'bg-violet-400']] as [number, string, string][]).map(([v, l, col]) =>
          <li key={v} className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${col}`} aria-hidden /><span className="num" dir="ltr">{v}</span><span>{l}</span>{rel >= v ? <Check size={12} className="text-emerald-300" aria-hidden /> : <span className="text-tx2">· עוד {Math.ceil(v - rel)} נק׳</span>}</li>)}</ul>
        {next && <p className="text-xs text-tx2" data-testid="remaining">היעד הבא: {next[1]} (עוד {Math.ceil(next[0] - rel)} נק׳)</p>}
        <div className="grid gap-1 text-sm"><div><span className="text-tx2">רוצה: </span>{ct.want}</div><div><span className="text-tx2">מה ישכנע: </span>{ct.persuade}</div></div>
        <div className="grid grid-cols-2 gap-2 text-xs" data-testid="preview"><div className="rounded-lg border border-line p-2">שיחה: <b className="num" dir="ltr">+{callD}</b> אמון<br /><span className="text-tx2">חינם, {left} נותרו</span></div><div className="rounded-lg border border-line p-2">פגישה: <b className="num" dir="ltr">+{meetD}</b> אמון<br /><span className="text-tx2">פעולה אחת, +{P67.crm.meetNetwork} קשרים</span></div></div>
        <div><h4 className="text-xs font-bold text-tx2 mb-1">היסטוריית קשר</h4>
          {hist.length === 0 ? <p className="text-xs text-tx2" data-testid="hist-empty">עוד לא היה קשר.</p> :
            <ul className="grid gap-1 text-xs" data-testid="hist">{hist.map((h, i) => <li key={i} className="flex justify-between border-b border-line/50 pb-1"><span>{h.t === 'call' ? 'שיחת טלפון' : h.t === 'meet' ? 'פגישה' : 'שוריין ברשימה'}</span><span className="text-tx2">חודש {h.m}{h.d ? ` · +${h.d} אמון` : ''}</span></li>)}</ul>}</div>
        {rs !== 'real' && (
          <div className={`rounded-xl border p-3 grid gap-2 ${rs === 'ready' ? 'border-amber-400/70 bg-amber-400/5' : 'border-line'}`} data-testid="recruit-box">
            {rs === 'notLeader' && <p className="text-xs text-tx2 flex gap-1.5"><Lock size={14} className="shrink-0" aria-hidden />גיוס לרשימה או לארגון נפתח כשתעמוד בראש מפלגה או ארגון.</p>}
            {rs === 'done' && <p className="text-sm text-emerald-300 flex gap-1.5"><Check size={16} aria-hidden />שוריין ברשימת המפלגה</p>}
            {(rs === 'needMeet' || rs === 'needTrust') && <p className="text-xs text-tx2 flex gap-1.5"><Lock size={14} className="shrink-0" aria-hidden />נדרשת פגישה אישית ואמון {R.trust}+ לגיוס. {hasMet(g, ct.id) ? 'פגישה כבר הייתה.' : 'עוד לא נפגשתם.'}</p>}
            {rs === 'ready' && <>
              <p className="text-sm font-bold text-emerald-300 flex gap-1.5"><UserPlus size={16} aria-hidden />נפתח! (נפגשתם + אמון {R.trust}+)</p>
              <p className="text-xs text-tx2" data-testid="recruit-cost">עלות: {R.capital} הון פוליטי + פעולה · תקבלו: {Object.entries(R.fx).map(([a, b]) => `+${b} ${fxLabel[a] ?? a}`).join(' · ')}</p>
              <Btn variant="primary" className="min-h-[48px] !bg-amber-400 !text-slate-950 !border-amber-400" disabled={!canAct || cap < R.capital} data-testid="recruit-cta" onClick={() => { apply({ type: 'CAREER61_RECRUIT', contactId: ct.id }); onClose() }}><UserPlus size={16} aria-hidden />שריין ברשימת המפלגה</Btn>
              {cap < R.capital && <p className="text-[11px] text-amber-300">אין מספיק הון פוליטי ({Math.round(cap * 10) / 10}/{R.capital}).</p>}</>}
          </div>)}
        <div className="sticky bottom-0 grid grid-cols-2 gap-2 bg-card pt-2" data-testid="dossier-actions">
          <Btn className="min-h-[44px]" disabled={left <= 0} onClick={() => apply({ type: 'CAREER61_CRM', contactId: ct.id, act: 'call' })}><Phone size={14} aria-hidden />שיחה (חינם)</Btn>
          <Btn variant="primary" className="min-h-[44px]" disabled={!canAct || met} onClick={() => apply({ type: 'CAREER61_CRM', contactId: ct.id, act: 'meet' })}><CalendarCheck size={14} aria-hidden />{met ? 'נפגשתם החודש' : 'פגישה (פעולה)'}</Btn>
        </div>
      </div>
    </Modal>)
}

function PeopleTab() {
  const { game: g } = useGame(); const k = g.career61!
  const [cat, setCat] = useState('all'); const [q, setQ] = useState(''); const [open, setOpen] = useState<string | null>(null)
  const left = callsLeft(g); const total = P67.crm.callsPerMonth
  const counts = useMemo(() => { const m: Record<string, number> = { all: ALL_CONTACTS.length }; for (const x of ALL_CONTACTS) m[x.cat] = (m[x.cat] ?? 0) + 1; return m }, [])
  const nq = q.trim()
  const list = ALL_CONTACTS.filter(x => (cat === 'all' || x.cat === cat) && (!nq || `${x.name} ${x.role} ${x.sector}`.includes(nq)))
  const meetsDone = Object.values(k.crm?.lastMeet ?? {}).filter(m => m === k.month).length
  const ct = ALL_CONTACTS.find(x => x.id === open)
  return (
    <div className="grid gap-3" data-testid="crm">
      <div className="flex items-center justify-between gap-2 text-xs" data-testid="crm-strip">
        <span className="flex items-center gap-2"><span className="text-tx2">שיחות חינם:</span><b className="num" dir="ltr" data-testid="calls-left">{left}/{total}</b>
          <span className="flex gap-1" aria-hidden>{Array.from({ length: total }, (_, i) => <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < left ? 'bg-sky-400' : 'bg-slate-700'}`} />)}</span></span>
        <span className="stat-chip" data-testid="meets-done">פגישות: {meetsDone} פעולות</span>
      </div>
      <label className="relative block"><Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2" aria-hidden />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="חיפוש לפי שם, תפקיד או גוף..." aria-label="חיפוש אנשי קשר" data-testid="crm-search" className="w-full min-h-[44px] rounded-xl border border-line bg-black/20 ps-9 pe-10 text-sm" />
        {q && <button type="button" className="absolute top-1/2 -translate-y-1/2 end-1 w-10 h-10 grid place-items-center text-tx2" aria-label="נקה חיפוש" data-testid="crm-search-clear" onClick={() => setQ('')}><X size={16} aria-hidden /></button>}</label>
      <div className="relative">
        <div className="chip-scroll pe-8" role="tablist" aria-label="סוג איש קשר" data-testid="crm-cats">{CATS.map(cc => { const I = cc.icon; const on = cat === cc.id; return (
          <button key={cc.id} type="button" role="tab" aria-selected={on} data-testid={`crm-cat-${cc.id}`} onClick={() => setCat(cc.id)} className={`shrink-0 min-h-[40px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 ${on ? 'text-slate-950' : 'bg-black/20 border-line text-tx'}`} style={on ? { background: cc.color, borderColor: cc.color } : undefined}>
            <I size={14} strokeWidth={1.75} style={on ? undefined : { color: cc.color }} aria-hidden />{cc.label}<span className="num opacity-80">{counts[cc.id] ?? 0}</span></button>) })}</div>
        <div className="pointer-events-none absolute inset-y-0 start-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden data-testid="crm-fade" />
      </div>
      {list.length === 0 && <p className="text-sm text-tx2 text-center py-6" data-testid="crm-empty">לא נמצאו אנשי קשר.</p>}
      {list.map(x => <ContactCard key={x.id} ct={x} onOpen={() => setOpen(x.id)} />)}
      {cat === 'journalist' || cat === 'all' ? <p className="text-[11px] text-tx2 text-center" data-testid="media-disclaimer">דמויות תקשורתיות משולבות לצורכי סימולציה סאטירית בלבד.</p> : null}
      {ct && <Dossier ct={ct} onClose={() => setOpen(null)} />}
    </div>)
}

const GROUPS: { id: string; label: string; kinds: string[] }[] = [
  { id: 'all', label: 'הכול', kinds: [] },
  { id: 'econ', label: 'כלכלה וועדים', kinds: ['business', 'labor'] },
  { id: 'soc', label: 'חברה ואזרחות', kinds: ['civil', 'academia', 'diaspora', 'media'] },
  { id: 'sec', label: 'ביטחון ומילואים', kinds: ['veterans'] },
  { id: 'local', label: 'שלטון מקומי', kinds: ['community'] },
]
const stance = (rel: number) => rel >= 55 ? { t: 'אוהד', c: 'text-emerald-300 border-emerald-500/50 bg-emerald-500/10' } : rel >= 35 ? { t: 'נייטרלי', c: 'text-slate-300 border-line bg-slate-500/10' } : { t: 'מתוח', c: 'text-amber-300 border-amber-500/50 bg-amber-500/10' }
const KIND_ICON: Record<string, LucideIcon> = { business: Briefcase, media: Radio, labor: Gavel, community: Landmark, civil: Flag, academia: Sparkles, veterans: Star, diaspora: Handshake }

function OrgTab() {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const canAct = k.actionsLeft > 0 && !c.legacy
  const [grp, setGrp] = useState('all'); const [open, setOpen] = useState<string | null>(null)
  const kinds = GROUPS.find(x => x.id === grp)!.kinds
  const list = OUT.entities.filter(e => grp === 'all' || kinds.includes(e.kind))
  const ent = OUT.entities.find(e => e.id === open)
  const act = (e: { id: string }, a: 'meet' | 'ask') => apply({ type: 'CAREER61_OUTSIDE', entityId: e.id, act: a })
  const Btns = ({ e }: { e: typeof OUT.entities[number] }) => { const met = k.outside?.lastMeet[e.id] === k.month; const ask = canAsk(g, e.id); return (
    <div className="grid grid-cols-2 gap-1.5">
      <Btn className="min-h-[44px] text-[13px]" disabled={!canAct || met} data-testid="org-meet" onClick={() => act(e, 'meet')}>{met ? <><Check size={14} aria-hidden />נפגשתם החודש</> : <><CalendarCheck size={14} aria-hidden />פגישת הנהלה</>}</Btn>
      <Btn variant="primary" className="min-h-[44px] text-[13px]" disabled={!canAct || !ask.ok} data-testid="org-ask" onClick={() => act(e, 'ask')}>{ask.ok ? <><Handshake size={14} aria-hidden />בקשת תמיכה</> : <><Lock size={14} aria-hidden />תמיכה ב-{OUT.askNeed}+</>}</Btn>
    </div>) }
  return (
    <div className="grid gap-3" data-testid="org-tab">
      <div className="chip-scroll" role="tablist" aria-label="תחום גוף" data-testid="org-groups">{GROUPS.map(x => <button key={x.id} type="button" role="tab" aria-selected={grp === x.id} data-testid={`org-grp-${x.id}`} onClick={() => setGrp(x.id)} className={`shrink-0 min-h-[40px] px-3 rounded-full border text-xs font-bold ${grp === x.id ? 'bg-accent text-slate-950 border-accent' : 'bg-black/20 border-line'}`}>{x.label}</button>)}</div>
      {list.length === 0 && <p className="text-sm text-tx2 text-center py-6">אין גופים בתחום הזה.</p>}
      {list.map(e => { const rel = relOf(g, e.id); const s = stance(rel); const I = KIND_ICON[e.kind] ?? Briefcase; return (
        <div key={e.id} className="card p-3 grid gap-2" data-testid={`out-${e.id}`}>
          <button type="button" className="grid gap-2 text-start" onClick={() => setOpen(e.id)} data-testid="org-open" aria-label={`תיק של ${e.name}`}>
            <div className="flex items-start gap-2.5"><span className="w-10 h-10 rounded-xl grid place-items-center border border-accent/40 bg-accent/10 text-accent shrink-0" aria-hidden><I size={20} strokeWidth={1.75} /></span>
              <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 flex-wrap"><b className="text-[15px]">{e.name}</b><span className={`text-[10px] px-1.5 rounded-full border ${s.c}`} data-testid="org-stance">{s.t}</span></span><span className="block text-[12px] text-tx2 truncate">{OUT.kindLabel[e.kind]} · {e.blurb}</span></span></div>
            <div className="grid gap-1"><div className="flex justify-between text-[11px]"><span className="text-tx2">התאמה ליחסים</span><b className="num" dir="ltr">{Math.round(rel)}/100</b></div>
              <div className="relative h-2 rounded-full bg-slate-800" role="meter" aria-valuenow={Math.round(rel)} aria-valuemin={0} aria-valuemax={100} aria-label="יחסים"><div className="absolute inset-y-0 start-0 rounded-full bg-sky-400" style={{ width: `${Math.min(100, rel)}%` }} /><span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-400" style={{ insetInlineStart: `${OUT.askNeed}%` }} aria-hidden /></div></div>
          </button>
          <Btns e={e} />
        </div>) })}
      {ent && <Modal open onClose={() => setOpen(null)} title={ent.name}>
        <div className="grid gap-3" data-testid="org-sheet">
          <p className="text-sm text-tx2">{OUT.kindLabel[ent.kind]} · {ent.blurb} · בדיוני</p>
          <div className="grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg border border-line p-2">יחסים: <b className="num" dir="ltr">{Math.round(relOf(g, ent.id))}/100</b></div><div className="rounded-lg border border-line p-2">התאמה למפלגה: <b className="num" dir="ltr">{Math.round(fit(g, ent.id) * 100)}%</b></div></div>
          <p className="text-xs"><span className="text-tx2">תמיכה מביאה: </span>{Object.keys(OUT.gain[ent.kind] ?? {}).map(x => OUT.gainLabel[x]).join(', ')}</p>
          <div className="text-xs text-tx2" data-testid="org-hist"><div>פגישה אחרונה: {k.outside?.lastMeet[ent.id] !== undefined ? `חודש ${k.outside.lastMeet[ent.id]}` : 'עוד לא'}</div><div>בקשת תמיכה אחרונה: {k.outside?.lastAsk[ent.id] !== undefined ? `חודש ${k.outside.lastAsk[ent.id]}` : 'עוד לא'}</div>{!canAsk(g, ent.id).ok && <div>{canAsk(g, ent.id).why}</div>}</div>
          <Btns e={ent} />
        </div></Modal>}
    </div>)
}

export function ContactsScreen() {
  const [tab, setTab] = useState<'people' | 'orgs'>('people')
  return (
    <div className="grid gap-3" data-testid="outside-list">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="ctab-rail">{([['people', 'אנשי קשר'], ['orgs', 'גופים וארגונים']] as const).map(([id, l]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`ctab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-sm font-bold ${tab === id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{l}</button>)}</div>
      {tab === 'people' ? <PeopleTab /> : <OrgTab />}
    </div>)
}
