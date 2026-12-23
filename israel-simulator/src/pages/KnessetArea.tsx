import { KnessetMap } from '../components/KnessetMap'
import { MinorityBanner } from '../components/Phase1'
import { GovBadge } from '../components/Realism2'
import { GovChangeCard } from '../components/RebelsCard'
import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, FileText, Folder, Handshake, Landmark, Lock, Pencil, ShieldCheck, Map as MapIcon, Scale, Search, TriangleAlert, Users } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { ArchitectBottomSheet, ArchitectEditCard } from '../components/ArchitectShell'
import { setCoalition, replacePrimeMinister } from '../engine/commands'
import { setPrimeMinister } from '../engine/government'
import { validateMembers } from '../engine/members'
import { KnessetShell, type KnTab } from '../components/KnessetShell'
import { MemberSeatMap, MemberSheet, orderedMembers } from '../components/MemberViews'
import { SpeechCard } from '../components/Phase73'
import { InstitutionsCard } from '../components/Phase71'
import { inCoalition, isExternal, majorityInfo, oppositionParties } from '../engine/coalition'
import { listSlot, partyChairName, partyRoster, sortMksByListPosition, mkInitials } from '../engine/members'
import { openBills } from '../engine/parliament'
import { LOB } from '../engine/lobby'
import { getPlayerCabinetRole } from '../engine/cabinet24'
import { partyAccess } from '../engine/access'
import { availableActions61 } from '../engine/career61'
import { CoalitionTalks } from '../components/CoalitionTalks'
import { canNegotiate } from '../engine/strengthen'
import { go } from '../utils/useRoute'
import type { GameState, Party } from '../types'

const Pill = ({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'info' | 'mute'; children: React.ReactNode }) => {
  const c = { ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', warn: 'bg-amber-500/15 text-amber-300 border-amber-500/40', bad: 'bg-red-500/15 text-red-300 border-red-500/40', info: 'bg-sky-500/15 text-sky-300 border-sky-500/40', mute: 'bg-white/5 text-tx2 border-line' }[tone]
  return <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap ${c}`}>{children}</span>
}
const leaderName = (g: GameState, p: Party) => partyChairName(g, p)

/** Compact seat bar with the dashed 61 line (LTR so the fill grows from the left). */
function MajBar({ seats, label }: { seats: number; label: string }) {
  return (<div className="grid gap-1"><div className="relative h-3 rounded-full bg-red-500/60 overflow-hidden" dir="ltr" role="img" aria-label={label}><div className="h-full bg-sky-400" style={{ width: `${Math.min(100, seats / 120 * 100)}%` }} /><span className="absolute inset-y-0 border-l-2 border-dashed border-white" style={{ left: `${61 / 120 * 100}%` }} /></div>
    <div className="relative h-4" dir="ltr" aria-hidden><span className="absolute -translate-x-1/2 text-[11px] text-tx2 num" style={{ left: `${61 / 120 * 100}%` }}>61 (רוב)</span></div></div>)
}

export function PlenumBody() {
  const { game: g, apply } = useGame(); const m = majorityInfo(g); const me = g.career?.personId
  const bills = openBills(g).length; const cms = g.committees.filter(x => me && x.memberIds.includes(me)).length; const joined = g.career61?.lobby?.joined.length ?? 0
  const tile = (I: typeof Scale, t: string, badge: string, to: string, id: string) => <button type="button" onClick={() => go(to)} data-testid={id} className="card min-h-[76px] p-3 flex items-center justify-between gap-2 text-start active:scale-[.98] transition"><span className="grid gap-1.5 min-w-0"><b className="text-[15px] leading-tight">{t}</b><span className="self-start px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-400/20 text-sky-200 num whitespace-nowrap">{badge}</span></span><I size={26} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /></button>
  return (<>
    <KnessetMap compact />
    <div className="card p-3 flex items-center justify-between gap-2 flex-wrap" data-testid="plenum-strip"><span className="flex items-center gap-2 font-extrabold"><Landmark size={20} strokeWidth={1.75} className="text-accent" aria-hidden />קואליציה <span className="num" dir="ltr">{m.paper} / 61</span></span>
      <span className="flex items-center gap-1.5">{!m.hasMajority && <Pill tone="warn">ממשלת מיעוט</Pill>}<Pill tone="bad">מורדים: <span className="num">{m.rebels}</span></Pill></span></div>
    <div className="grid grid-cols-2 gap-2" data-testid="plenum-tiles">
      {tile(Scale, 'חוקים והצבעות', `${bills} פתוחות`, 'm-bills', 'task-bills')}{tile(Users, 'ועדות הכנסת', `${cms} חברות`, 'm-committees', 'grp-committees')}
      {tile(Handshake, 'שדולות', `${joined}/${LOB.maxJoined}`, 'm-lobby', 'grp-lobby')}{tile(Landmark, 'קואליציה ואופוזיציה', `${m.paper} מול ${m.opposition}`, 'coalition', 'knesset-coalition')}</div>
    <SpeechCard kind="plenum" compact hint="נאום קצר במליאה בנושא שתבחרו: מעלה הכרות והשפעה. פעם בחודש." />
    {g.career61 && (() => { const q = availableActions61(g).find(x => x.id === 'question'); if (!q) return null; const k = g.career61!; const off = !!q.blocked || k.actionsLeft < 1 || !!g.career?.legacy
      return <section className="card p-3 grid gap-2" data-testid="question-card"><div className="flex items-center gap-3"><span className="w-11 h-11 rounded-xl grid place-items-center border text-amber-300 bg-amber-500/10 border-amber-500/30 shrink-0" aria-hidden><Search size={22} strokeWidth={1.75} /></span><div className="min-w-0 flex-1"><b className="text-base leading-tight block">שאילתה לשר</b><p className="text-xs text-tx2 leading-snug">פעילות פרלמנטרית מול הממשלה.</p></div>
        <button type="button" className="min-h-[44px] shrink-0 px-4 rounded-xl bg-accent text-slate-950 font-extrabold text-sm disabled:opacity-40" disabled={off} onClick={() => apply({ type: 'CAREER61_ACT', act: 'question' })} data-testid="question-go">פעולה <span className="num" dir="ltr">1</span></button></div>
        {q.blocked && <p className="text-[11px] text-amber-300 flex items-center gap-1"><Lock size={11} aria-hidden />{q.blocked}</p>}</section> })()}
    <InstitutionsCard />
  </>)
}

function ListBody({ arch }: { arch?: boolean }) {
  const { game: g } = useGame(); const [vrep, setVrep] = useState(false); const [q, setQ] = useState(''); const [party, setParty] = useState(''); const [view, setView] = useState<'list' | 'map'>('list')
  const [open, setOpen] = useState<Record<string, boolean>>({}); const [more, setMore] = useState<Record<string, boolean>>({}); const [sel, setSel] = useState<string | null>(null)
  const m = majorityInfo(g); const live = useMemo(() => g.parties.filter(p => p.seats > 0).slice().sort((a, b) => b.seats - a.seats), [g.parties])
  const needle = q.trim(); const match = (x: { fullName: string }) => !needle || x.fullName.includes(needle)
  const groups = live.filter(p => !party || p.id === party).map(p => ({ p, all: sortMksByListPosition(partyRoster(g, p.id), p.id) })).map(x => ({ ...x, shown: x.all.filter(match) })).filter(x => !needle || x.shown.length > 0)
  const mapMembers = orderedMembers(g, x => match(x) && (!party || x.currentPartyId === party), 'spectrum')
  const LIMIT = 5
  return (<>
    <div className="card p-3 grid gap-2" data-testid="list-bar"><div className="flex items-center justify-between gap-2 text-sm font-extrabold flex-wrap"><span className="text-sky-300">קואליציה: <span className="num">{m.paper}</span></span>{!m.hasMajority && <Pill tone="warn">ממשלת מיעוט</Pill>}<span className="text-red-300">אופוזיציה: <span className="num">{m.opposition}</span></span></div><MajBar seats={m.paper} label={`קואליציה ${m.paper} מתוך 120`} /></div>
    <div className="sticky top-[var(--chrome-h,3.5rem)] z-10 -mx-1 px-1 py-1.5 bg-[#0b1120]/95 backdrop-blur grid gap-2" data-testid="list-filters">
      <label className="relative block"><span className="sr-only">חיפוש ח"כ</span><Search size={16} strokeWidth={1.75} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2 pointer-events-none" aria-hidden /><input className="input w-full min-h-[44px]" style={{ paddingInlineStart: '2.25rem' }} type="search" placeholder={'חיפוש ח"כ...'} value={q} onChange={e => setQ(e.target.value)} data-testid="mk-search" /></label>
      <div className="grid grid-cols-[1fr_auto] gap-2"><select aria-label="סינון לפי סיעה" className="input min-h-[44px]" value={party} onChange={e => setParty(e.target.value)} data-testid="party-filter"><option value="">כל הסיעות</option>{live.map(p => <option key={p.id} value={p.id}>{p.hebrewName}</option>)}</select>
        <div role="tablist" aria-label="תצוגה" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-black/20 p-1">{([['list', 'רשימה'], ['map', 'מפה']] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={view === id} data-testid={`view-${id}`} onClick={() => setView(id)} className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1 ${view === id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{id === 'map' && <MapIcon size={13} strokeWidth={1.75} aria-hidden />}{l}</button>)}</div></div></div>
    {view === 'map' ? <div className="card p-2" data-testid="seat-map"><MemberSeatMap g={g} members={mapMembers} selectedId={sel} onSelect={setSel} /></div> : <ul className="grid gap-2" data-testid="party-groups">
      {groups.length === 0 && <li className="card p-4 text-sm text-tx2 text-center">לא נמצאו ח"כים.</li>}
      {groups.map(({ p, all, shown }) => { const isOpen = needle ? true : !!open[p.id]; const rows = isOpen ? (needle || more[p.id] ? shown : shown.slice(0, LIMIT)) : []; return (
        <li key={p.id} className="card overflow-hidden" data-testid="party-group" style={{ borderInlineStartWidth: 4, borderInlineStartColor: p.color }}>
          <button type="button" className="w-full min-h-[56px] px-3 py-2 flex items-center gap-2 text-start" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [p.id]: !open[p.id] })} data-testid="group-head">
            <span className="min-w-0 flex-1"><b className="block text-[15px] truncate">{p.hebrewName} · <span className="num">{p.seats}</span></b><span className="block text-[11px] text-tx2 truncate">יו"ר: {leaderName(g, p)}</span></span>
            {isOpen ? <ChevronUp size={18} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /> : <ChevronDown size={18} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden />}</button>
          {isOpen && <><ul className="divide-y divide-line/60 border-t border-line/60">{rows.map(x => <li key={x.id}><button type="button" className="w-full min-h-[48px] px-3 py-1.5 flex items-center gap-2.5 text-start" onClick={() => setSel(x.id)} data-testid="mk-row">
            <span className="num shrink-0 min-w-[30px] text-center text-[11px] px-1.5 py-0.5 rounded-md bg-white/5 text-tx2" dir="ltr" title="מקום ברשימה" data-testid="slot">#{listSlot(x)}</span>
            <span className="w-8 h-8 rounded-lg grid place-items-center text-[11px] font-black text-white shrink-0" style={{ background: p.color }} aria-hidden>{mkInitials(x.fullName)}</span>
            <span className="min-w-0 flex-1 text-sm truncate">{x.fullName}{x.id === p.leaderId && <span className="text-tx2"> · יו"ר</span>}{x.isMinister && <span className="text-tx2"> · {x.governmentRole ?? 'שר/ה'}</span>}</span></button></li>)}</ul>
            {!needle && shown.length > LIMIT && <button type="button" className="w-full min-h-[44px] border-t border-line/60 text-xs font-bold text-tx2 flex items-center justify-center gap-1" onClick={() => setMore({ ...more, [p.id]: !more[p.id] })} data-testid="group-more">{more[p.id] ? 'הצג פחות' : `הצג עוד (${shown.length - LIMIT} ח"כים)`}<ChevronDown size={14} strokeWidth={1.75} aria-hidden className={more[p.id] ? 'rotate-180' : ''} /></button>}</>}
          <span className="sr-only">{all.length}</span></li>) })}
    </ul>}
    {arch ? <button type="button" className="min-h-[44px] rounded-xl border border-amber-500/50 text-amber-300 text-sm font-bold flex items-center justify-center gap-2" onClick={() => setVrep(true)} data-testid="verify-db"><ShieldCheck size={16} strokeWidth={1.75} aria-hidden />אימות מאגר</button> : <p className="text-[11px] text-tx2">הרשימה לקריאה בלבד. עריכת סגלים וסיעות זמינה במצב ארכיטקט.</p>}
    {arch && <ArchitectBottomSheet open={vrep} onClose={() => setVrep(false)} title="אימות מאגר ח&quot;כים" icon={ShieldCheck}>{(() => { const v = validateMembers(g); return <div className="grid gap-2 text-xs" data-testid="verify-report"><b className={v.ok ? 'text-emerald-300' : 'text-red-300'}>{v.ok ? 'המאגר תקין' : `${v.errors.length} שגיאות`}</b>{[...v.errors, ...v.warnings, ...v.info].slice(0, 30).map((t, i) => <p key={i} className="text-tx2">{t}</p>)}</div> })()}</ArchitectBottomSheet>}
    <MemberSheet id={sel} onClose={() => setSel(null)} />
  </>)
}

function CoalitionBody({ arch }: { arch?: boolean }) {
  const { game: g, act, mutate, architectOp } = useGame(); const [edit, setEdit] = useState<string | null>(null); const [talks, setTalks] = useState(false); const m = majorityInfo(g); const pm = g.politicians.find(x => x.id === g.government.primeMinisterId); const pmParty = g.parties.find(x => x.id === pm?.partyId)
  const role = getPlayerCabinetRole(g); const mine = g.career?.partyId ? g.parties.find(x => x.id === g.career!.partyId) : undefined
  const chair = !!mine && partyAccess(g, mine.id).leader && inCoalition(g, mine.id)
  const eligible = canNegotiate(g).ok; void chair
  const rows = g.parties.filter(p => p.seats > 0).slice().sort((a, b) => Number(inCoalition(g, b.id)) - Number(inCoalition(g, a.id)) || Number(isExternal(g, b.id)) - Number(isExternal(g, a.id)) || b.seats - a.seats)
  const missing = Math.max(0, 61 - m.paper)
  return (<>
    {!arch && <MinorityBanner />}
    {!arch && <KnessetMap compact />}
    <section className="card p-3 grid gap-3" data-testid="pm-card"><div className="flex items-center justify-between gap-2"><b className="text-sm">ראש הממשלה: {pm?.name ?? 'טרם נבחר'}{pmParty ? ` (${pmParty.shortName})` : ''}</b>{m.minority ? <Pill tone="bad">מיעוט (חסרים {missing})</Pill> : <Pill tone="ok">רוב (+{m.margin})</Pill>}</div>
      <MajBar seats={m.paper} label={`קואליציה ${m.paper} מתוך 120`} />
      <div className="grid grid-cols-3 gap-1.5 text-center" data-testid="maj-metrics">{([['על הנייר', m.paper], ['אמינה', m.reliable], ['מורדים', m.rebels]] as const).map(([l, v]) => <div key={l} className="rounded-lg border border-line bg-black/20 py-1.5"><span className="block text-[11px] text-tx2">{l}</span><b className="num text-lg">{v}</b></div>)}</div>
      {m.externalSeats > 0 && <p className="text-xs text-tx2">תמיכה חיצונית מותנית: <b className="num">{m.externalConditional}</b> מתוך <b className="num">{m.externalSeats}</b></p>}</section>
    {arch && <section className="card p-3 grid gap-2 border-amber-500/40" data-testid="arch-pm-card"><label className="grid gap-1 text-xs text-tx2">בחירת ראש ממשלה<select className="input min-h-[44px]" aria-label="ראש הממשלה" value={g.government.primeMinisterId ?? ''} onChange={e => e.target.value && (g.phase === 'simulation' ? act(s => replacePrimeMinister(s, e.target.value)) : mutate(s => { setPrimeMinister(s, e.target.value); return 'ראש הממשלה נבחר' }))}><option value="">בחרו…</option>{g.politicians.filter(p => !p.partyId || p.id === g.parties.find(x => x.id === p.partyId)?.leaderId || p.id === g.government.primeMinisterId).map(p => <option key={p.id} value={p.id}>{p.name}{p.partyId ? ` – ${g.parties.find(x => x.id === p.partyId)?.shortName}` : ' – עצמאי'}</option>)}</select></label></section>}
    {!arch && <section className="card p-3 grid gap-2" data-testid="negotiation-card"><h2 className="flex items-center gap-2 font-extrabold text-sm"><Handshake size={17} strokeWidth={1.75} className="text-accent" aria-hidden />משא ומתן לחיזוק הקואליציה</h2>
      {!eligible ? <p className="text-xs text-tx2 flex items-start gap-2 rounded-xl border border-line bg-black/20 p-2.5" data-testid="neg-locked"><Lock size={14} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />פתוח לרה"מ, שר בכיר או יו"ר מפלגה · באישור סופי של רה"מ</p>
        : <><button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2" onClick={() => go('negotiation')} data-testid="neg-open"><Handshake size={16} strokeWidth={1.75} aria-hidden />פתח מו"מ לחיזוק הקואליציה</button>
          {!role.isPM && <p className="text-xs text-amber-300 flex items-center gap-1.5" data-testid="neg-approval"><TriangleAlert size={13} strokeWidth={1.75} aria-hidden />ממתין לאישור סופי של ראש הממשלה לפני כל הצטרפות או עזיבה.</p>}</>}</section>}
    <ul className="grid gap-2" data-testid="party-cards">{rows.map(p => { const co = inCoalition(g, p.id); const ex = isExternal(g, p.id); return (
      <li key={p.id} className="card p-3 grid gap-1.5" data-testid="party-card"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 min-w-0"><i className="w-3 h-3 rounded-full shrink-0" style={{ background: p.color }} aria-hidden /><b className="text-[15px] truncate">{p.hebrewName}</b><span className="num text-sm text-tx2 shrink-0">{p.seats}</span></span>
        <span className="shrink-0 flex items-center gap-1.5">{arch && <button type="button" className="min-h-[44px] min-w-[44px] grid place-items-center rounded-xl border border-amber-500/50 text-amber-300" aria-label={`עריכת ${p.hebrewName}`} onClick={() => setEdit(p.id)} data-testid="party-edit"><Pencil size={15} strokeWidth={1.75} aria-hidden /></button>}{co ? <Pill tone="ok">בקואליציה</Pill> : ex ? <Pill tone="info">תמיכה חיצונית</Pill> : <Pill tone="mute">באופוזיציה</Pill>}</span></div>
        <p className="text-xs text-tx2 truncate">יו"ר: {leaderName(g, p)} · אחדות <span className="num">{Math.round(p.unity)}</span> · נאמנות <span className="num">{Math.round(p.loyalty)}</span></p><GovBadge party={p} /></li>) })}</ul>
    {!arch && <CoalitionTalks open={talks} onClose={() => setTalks(false)} />}
    {arch && <PartyEditSheet id={edit} onClose={() => setEdit(null)} act={act} architectOp={architectOp} />}
  </>)
}

function PartyEditSheet({ id, onClose, act, architectOp }: { id: string | null; onClose: () => void; act: ReturnType<typeof useGame.getState>['act']; architectOp: ReturnType<typeof useGame.getState>['architectOp'] }) {
  const { game: g } = useGame(); const p = g.parties.find(x => x.id === id); const [seats, setSeats] = useState<number | null>(null); const [role, setRole] = useState<string | null>(null)
  if (!p) return null
  const curRole = inCoalition(g, p.id) ? 'co' : isExternal(g, p.id) ? 'ext' : 'opp'; const n = seats ?? p.seats; const r = role ?? curRole
  const save = () => { if (n !== p.seats) architectOp({ op: 'setPartySeats', partyId: p.id, n }, `${p.hebrewName}: ${n} מנדטים`); if (r !== curRole) act(s => (r === 'opp' ? setCoalition(s, p.id, false) : setCoalition(s, p.id, true, { external: r === 'ext' }))); setSeats(null); setRole(null); onClose() }
  const seg = (on: boolean) => `min-h-[44px] rounded-xl border text-xs font-bold px-1 ${on ? 'bg-amber-500 text-slate-950 border-amber-500' : 'border-line text-tx2'}`
  return (<ArchitectBottomSheet open onClose={() => { setSeats(null); setRole(null); onClose() }} title={`עריכת סיעה · ${p.hebrewName}`} footer={<div className="grid grid-cols-2 gap-2"><button type="button" className="min-h-[48px] rounded-xl bg-amber-500 text-slate-950 font-extrabold" onClick={save} data-testid="sheet-save">שמור שינוי</button><button type="button" className="min-h-[48px] rounded-xl border border-line font-bold" onClick={onClose}>ביטול</button></div>}>
    <ArchitectEditCard label="מספר מנדטים" value={n} base={p.seats} min={0} max={120} onChange={setSeats} />
    <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="מעמד">{([['co', 'בקואליציה'], ['ext', 'תמיכה חיצונית'], ['opp', 'באופוזיציה']] as const).map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={r === v} className={seg(r === v)} onClick={() => setRole(v)}>{l}</button>)}</div>
    <p className="text-[11px] text-tx2">יו"ר הסיעה: {leaderName(g, p)}. שינוי מנדטים נרשם כפעולת ארכיטקט וניתן לביטול.</p></ArchitectBottomSheet>)
}

function OppositionBody() {
  const { game: g } = useGame(); const opp = oppositionParties(g).slice().sort((a, b) => b.seats - a.seats); const tot = opp.reduce((a, p) => a + p.seats, 0)
  return (<>
    <section className="card p-3 grid gap-2" data-testid="opp-bar"><h2 className="font-extrabold text-sm">כוחות האופוזיציה ({tot} מנדטים)</h2>
      <div className="relative h-7 rounded-lg bg-black/30 overflow-hidden flex" dir="ltr" role="img" aria-label={`אופוזיציה ${tot} מנדטים`}>{opp.map(p => <span key={p.id} className="h-full grid place-items-center text-[10px] font-black text-white num" style={{ width: `${p.seats / 120 * 100}%`, background: p.color }}>{p.seats >= 4 ? p.seats : ''}</span>)}<span className="absolute inset-y-0 border-l-2 border-dashed border-white" style={{ left: `${61 / 120 * 100}%` }} /></div>
      <div className="flex justify-between text-[11px] text-tx2 num" dir="ltr"><span>0</span><span>61 (רוב)</span><span>120</span></div></section>
    <section className="card p-3" data-testid="gov-change-section"><h2 className="font-extrabold text-sm">הפלת הממשלה</h2><GovChangeCard /></section>
    <ul className="grid gap-2" data-testid="opp-cards">{opp.map(p => <li key={p.id} className="card p-3 grid gap-1.5" data-testid="opp-card"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 min-w-0"><i className="w-3 h-3 rounded-full shrink-0" style={{ background: p.color }} aria-hidden /><b className="text-[15px] truncate">{p.hebrewName}</b></span><span className="shrink-0 num text-xs font-bold px-2.5 py-1 rounded-full border border-line bg-white/5">{p.seats} מנדטים</span></div>
      <div className="flex items-center justify-between gap-3 text-xs"><span className="truncate text-tx2 min-w-0">יו"ר: {leaderName(g, p)}</span><span className="flex items-center gap-2 shrink-0"><span className="h-1.5 w-16 rounded-full bg-white/10 overflow-hidden block" dir="ltr"><span className="block h-full" style={{ width: `${Math.min(100, p.popularity / 40 * 100)}%`, background: p.color }} /></span><b className="num" dir="ltr">{p.popularity.toFixed(1)}%</b></span></div><GovBadge party={p} /></li>)}</ul>
    <p className="text-[11px] text-tx2 flex items-center gap-1.5"><FileText size={12} strokeWidth={1.75} aria-hidden /><Folder size={12} strokeWidth={1.75} aria-hidden />פופולריות לפי הסקרים הנוכחיים.</p>
  </>)
}

/** Architect-mode Knesset: same bodies as the career shell, plus the world-editing controls. */
export function ArchitectKnesset({ tab }: { tab: 'list' | 'coalition' | 'opposition' }) {
  const t: [typeof tab, string, string][] = [['list', 'רשימה', 'knesset'], ['coalition', 'קואליציה', 'coalition'], ['opposition', 'אופוזיציה', 'opposition']]
  return (<div className="grid gap-3 pb-24 pt-2" data-testid="arch-knesset"><div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1">{t.map(([id, l, r]) => <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`ak-${id}`} onClick={() => go(r)} className={`min-h-[44px] rounded-lg text-sm font-bold ${tab === id ? 'bg-amber-500 text-slate-950' : 'text-tx2'}`}>{l}</button>)}</div>
    {tab === 'list' ? <ListBody arch /> : tab === 'coalition' ? <CoalitionBody arch /> : <OppositionBody />}</div>)
}

export default function KnessetArea({ tab }: { tab: KnTab }) {
  return <KnessetShell tab={tab}>{tab === 'plenum' ? <PlenumBody /> : tab === 'list' ? <ListBody /> : tab === 'coalition' ? <CoalitionBody /> : <OppositionBody />}</KnessetShell>
}
