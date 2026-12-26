import { GovBadge } from '../components/Realism2'
import { useState, type ReactNode } from 'react'
import { Award, BookOpen, Briefcase, Brain, ChevronRight, GitBranch, Info, Landmark, Lock, Plus, Scale, ShieldCheck, Sparkles, UserCheck, Users, Vote } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Modal } from '../components/ui'
import { partyAccess } from '../engine/access'
import { assignFaction, createFaction, dissolveFaction, holdInternalElection, partyMembers, partyRoster, sortMksByListPosition, setPartyRole, setPartyStrategy } from '../engine/members'
import { inCoalition } from '../engine/coalition'
import { leaderParty, mergeCandidates, mergeChance, unionReason } from '../engine/partylist'
import { LS, splitState } from '../engine/legalSplit'
import { partyPick } from '../store/partyPick'
import { go, goBack } from '../utils/useRoute'

const Back = ({ label, to }: { label: string; to: string }) => <button type="button" className="shrink-0 min-h-[44px] px-3 rounded-xl border border-line bg-white/[.04] text-xs font-bold flex items-center gap-1" onClick={() => goBack(to)} data-testid="bureau-back"><ChevronRight size={15} strokeWidth={1.75} aria-hidden />{label}</button>
const Head = ({ icon: I, title, back }: { icon: LucideIcon; title: ReactNode; back: [string, string] }) => (
  <div className="flex items-center justify-between gap-2 min-h-[44px]" data-testid="bureau-head"><h1 className="flex items-center gap-2 text-xl font-black min-w-0"><I size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="truncate">{title}</span></h1><Back label={back[0]} to={back[1]} /></div>)
const Bar = ({ v, color = '#38bdf8' }: { v: number; color?: string }) => <span className="h-2 rounded-full bg-white/10 overflow-hidden block" dir="ltr" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><span className="block h-full" style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: color }} /></span>
const Pill = ({ ok, icon: I, children }: { ok?: boolean; icon: LucideIcon; children: ReactNode }) => <span className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-line bg-black/20 text-tx2'}`}><I size={13} strokeWidth={1.75} aria-hidden />{children}</span>
const Empty = ({ children }: { children: ReactNode }) => <div className="card p-4 text-sm text-tx2 text-center">{children}</div>

const TEMPLATES = {
  electoral: ['קמפיין שטח אגרסיבי', 'מיקוד ביוקר המחיה', 'חזית ביטחונית מאוחדת', 'התמקדות במרכז הפוליטי'],
  coalition: ['שמירה על השותפויות הקיימות', 'דרישת תיקים בכירים', 'בלימת חוקי שותפים'],
  opposition: ['אופוזיציה עניינית ומדודה', 'מתקפה ישירה על הממשלה', 'חזית משותפת עם האופוזיציה'],
  messaging: ['ביטחון ויציבות', 'יוקר המחיה', 'אחדות ושותפות'],
} as const
const STRAT_LABEL = { electoral: 'אסטרטגיית בחירות', coalition: 'אסטרטגיית קואליציה', opposition: 'אסטרטגיית אופוזיציה', messaging: 'מסרים' } as const
const WING_TEMPLATES = ['אגף צעירים', 'אגף שטח וסניפים', 'אגף הסברה ודיגיטל']

/** "לשכת המפלגה" inside the player's own party area: locked ("הדרך ללשכה") for a regular MK, tabs for the chair. */
export function Bureau() {
  const { game: g, mutate } = useGame()
  const p = g.parties.find(x => x.id === g.career?.partyId)
  const [tab, setTab] = useState<'over' | 'lead' | 'wings' | 'strat'>('over'); const [pick, setPick] = useState<null | 'deputy' | 'secretaryGeneral'>(null)
  const [wname, setWname] = useState(''); const [elect, setElect] = useState<string | null>(null)
  if (!p) return <div className="grid gap-3 pb-32"><Head icon={Landmark} title="לשכת המפלגה" back={['המפלגה', 'm-party']} /><Empty>אינכם משויכים למפלגה.</Empty></div>
  const acc = partyAccess(g, p.id); const need = acc.need.structure; const st = splitState(g)
  const mine = sortMksByListPosition(partyMembers(g, p.id), p.id) // seated MKs only: roles and internal elections need status 'active'
  const candidates = partyRoster(g, p.id).length - mine.length
  const nameOf = (id?: string | null) => mine.find(m => m.id === id)?.fullName ?? g.politicians.find(x => x.id === id)?.name
  if (!acc.open) {
    const pct = Math.min(100, Math.round((acc.power / need) * 100))
    return (<div className="grid gap-3 pb-32" data-testid="bureau-locked">
      <Head icon={Landmark} title="לשכת המפלגה" back={['המפלגה', 'm-party']} />
      <div className="card p-4 grid gap-2 text-center border-amber-500/40 bg-amber-500/5"><span className="mx-auto w-14 h-14 rounded-full grid place-items-center border-2 border-amber-400/60 text-amber-300 bg-amber-500/10" aria-hidden><Lock size={26} strokeWidth={1.75} /></span>
        <span className="mx-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-500/40 text-[11px] font-extrabold text-amber-300">הדרך ללשכה · נעול לח"כ רגיל</span>
        <h2 className="text-lg font-black">לשכת המפלגה פתוחה ליו"ר המפלגה</h2><p className="text-sm text-tx2 leading-snug">כאן מנהלים מינויי הנהגה, אגפים ואסטרטגיה.</p></div>
      <div className="card p-3 grid gap-2" data-testid="power-box"><div className="flex items-center justify-between text-sm font-extrabold"><span>כוח פנימי לקראת ראשות המפלגה</span><span className="num" dir="ltr" data-testid="power-val"><bdi dir="ltr" className="num inline-block">{Math.round(acc.power)}/{need}</bdi></span></div><Bar v={pct} />
        <div className="flex flex-wrap gap-1.5"><Pill ok={acc.power >= acc.need.roles} icon={Briefcase}>תפקידים {acc.need.roles}</Pill><Pill ok={acc.power >= acc.need.ideology} icon={Brain}>אידיאולוגיה {acc.need.ideology}</Pill><Pill ok={acc.power >= need} icon={Landmark}>מבנה {need}</Pill></div></div>
      <div className="rounded-2xl border border-sky-500/40 bg-sky-500/10 p-3 grid gap-2 text-sm" data-testid="law-callout"><div className="flex items-start gap-2"><Scale size={20} strokeWidth={1.75} className="text-accent shrink-0 mt-0.5" aria-hidden /><p className="leading-snug"><b>שימו לב:</b> התפלגות מהסיעה (סעיף 59 לחוק הכנסת) זמינה גם לח"כ רגיל, ברגע שתאספו שליש מחברי הסיעה (מינימום {LS.minMks} ח"כים). כרגע: <b className="num" dir="ltr"><bdi dir="ltr" className="num inline-block">{st.aligned}/{st.required}</bdi></b>.</p></div>
        <button type="button" className="min-h-[44px] rounded-xl border border-accent/50 text-accent font-bold text-sm flex items-center justify-center gap-2" onClick={() => go('m-split')} data-testid="to-split"><GitBranch size={16} strokeWidth={1.75} aria-hidden />לפתיחת התפלגות ומיזוג</button></div>
      <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2" onClick={() => { partyPick.tab = 'camp'; go('m-party') }} data-testid="to-camp"><Sparkles size={16} strokeWidth={1.75} aria-hidden />לחזק מחנה ופריימריז</button>
      <button type="button" className="min-h-[48px] rounded-xl border border-line text-sm font-bold flex items-center justify-center gap-2" onClick={() => go('parties')} data-testid="to-mks"><Users size={16} strokeWidth={1.75} aria-hidden />לעיין בח"כים בסיעה</button>
    </div>)
  }
  const hint = acc.free ? 'מצב ארכיטקט: כל הסמכויות פתוחות.' : acc.power >= need ? 'כל הסמכויות פתוחות.' : `עוד ${Math.ceil(need - acc.power)} ${need - acc.power <= 1 ? 'נקודה' : 'נקודות'} לפתיחת מבנה ומיזוג סיעה.`
  const lock = (n: number, what: string) => <p className="text-xs text-amber-300 border border-amber-500/30 rounded-xl p-2 flex items-center gap-1.5" data-testid="power-lock"><Lock size={13} strokeWidth={1.75} aria-hidden />{what} דורש כוח כיו"ר {n} (כרגע {Math.round(acc.power)}).</p>
  const role = (label: string, key: 'deputy' | 'secretaryGeneral', id: string | null | undefined, icon: LucideIcon) => { const I = icon; return (
    <div className="flex items-center gap-2 min-h-[44px]"><I size={17} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /><span className="flex-1 min-w-0 text-sm">{label}: {id ? <b>{nameOf(id)}</b> : <span className="text-tx2">לא מונה</span>}</span>
      <button type="button" className="shrink-0 min-h-[44px] px-3 rounded-xl border border-accent/50 bg-accent/10 text-accent text-xs font-bold whitespace-nowrap flex items-center gap-1 disabled:opacity-40" disabled={!acc.can.roles} onClick={() => setPick(key)} data-testid={`appoint-${key}`}>{id ? 'החלף' : <><Plus size={14} strokeWidth={1.75} aria-hidden />מנה</>}</button></div>) }
  const strat = p.strategy ?? { electoral: '', coalition: '', opposition: '', messaging: '' }
  const TABS = [['over', 'סקירה'], ['lead', 'הנהגה'], ['wings', 'אגפים'], ['strat', 'אסטרטגיה']] as const
  const wings = g.factions.filter(f => f.partyId === p.id)
  const addWing = (n: string) => { if (n.trim().length < 2) return; if (mutate(s => { createFaction(s, p.id, n.trim()); return 'האגף נוצר' })) setWname('') }
  return (<div className="grid gap-3 pb-32" data-testid="bureau">
    <Head icon={Landmark} title={`לשכת המפלגה · ${p.hebrewName}`} back={['המפלגה', 'm-party']} />
    <div className="card p-3 grid gap-2" data-testid="chair-power"><div className="flex items-center justify-between text-sm font-extrabold"><span className="flex items-center gap-1.5"><ShieldCheck size={16} strokeWidth={1.75} className="text-accent" aria-hidden />כוח כיו"ר</span><bdi dir="ltr" className="num inline-block">{acc.free ? '∞' : `${Math.round(acc.power)}/${need}`}</bdi></div>{!acc.free && <Bar v={(acc.power / need) * 100} />}<p className="text-xs text-accent flex items-center gap-1.5"><Info size={13} strokeWidth={1.75} aria-hidden />{hint}</p>
      {!acc.free && <div className="flex flex-wrap gap-1.5"><Pill ok={acc.can.roles} icon={Briefcase}>תפקידים {acc.need.roles}</Pill><Pill ok={acc.can.ideology} icon={Brain}>אידיאולוגיה {acc.need.ideology}</Pill><Pill ok={acc.can.structure} icon={Landmark}>מבנה {need}</Pill></div>}</div>
    <div role="tablist" aria-label="לשכת המפלגה" className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="bureau-tabs">{TABS.map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`btab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap ${tab === id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{l}</button>)}</div>

    {tab === 'over' && <div className="card p-3 grid gap-1" data-testid="governance"><h2 className="font-extrabold text-sm">מבנה המפלגה</h2><GovBadge party={p} withHint /></div>}
    {(tab === 'over' || tab === 'lead') && <div className="card p-3 grid gap-1" data-testid="leadership"><h2 className="flex items-center gap-1.5 font-extrabold text-sm"><Users size={16} strokeWidth={1.75} className="text-accent" aria-hidden />הנהגת המפלגה</h2>
      <div className="flex items-center gap-2 min-h-[44px] text-sm"><Award size={17} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /><span className="flex-1 min-w-0">יו"ר המפלגה: <b>{nameOf(p.leaderId) ?? '-'}</b></span><Badge tone="info">{p.leaderId === g.career?.personId ? 'אתם' : (g.members.find(x => x.id === p.leaderId)?.gender === 'female' ? 'מכהנת' : 'מכהן')}</Badge></div>
      {!acc.can.roles && lock(acc.need.roles, 'מינוי תפקידים')}{role('משנה ליו"ר', 'deputy', p.deputyId, UserCheck)}{role('מזכ"ל', 'secretaryGeneral', p.secretaryGeneralId, BookOpen)}</div>}
    {tab === 'over' && <>
      <div className="grid grid-cols-2 gap-2"><div className="card p-3 grid gap-1.5"><span className="text-xs text-tx2">אחדות פנימית</span><b className="num text-lg" dir="ltr">{Math.round(p.unity)}</b><Bar v={p.unity} color="#22c55e" /></div><div className="card p-3 grid gap-1.5"><span className="text-xs text-tx2">נאמנות</span><b className="num text-lg" dir="ltr">{Math.round(p.loyalty)}</b><Bar v={p.loyalty} /></div></div>
      <div className="card p-3 flex items-center justify-between gap-2 text-sm"><span>חברי כנסת: <b className="num">{mine.length}</b>{candidates > 0 && <span className="text-tx2"> · <span className="num" dir="ltr">+{candidates}</span> מועמדים</span>}</span>{inCoalition(g, p.id) ? <Badge tone="ok">קואליציה</Badge> : <Badge tone="mute">אופוזיציה</Badge>}</div>
      <button type="button" className="card min-h-[56px] px-3 flex items-center gap-2 text-start border-sky-500/40 text-accent" onClick={() => go('m-split')} data-testid="to-split"><GitBranch size={18} strokeWidth={1.75} aria-hidden /><span className="flex-1 text-sm font-bold">התפלגות ומיזוג סיעה (חוק הכנסת)</span><ChevronRight size={16} strokeWidth={1.75} aria-hidden /></button></>}
    {tab === 'lead' && <div className="card p-3 grid gap-2"><h2 className="flex items-center gap-1.5 font-extrabold text-sm"><Vote size={16} strokeWidth={1.75} className="text-accent" aria-hidden />בחירות פנימיות</h2><p className="text-xs text-tx2">הכרעת ההנהגה בקלפי המפלגה. התוצאה נקבעת לפי נאמנות ושאפתנות חברי הסיעה.</p>
      <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm disabled:opacity-40" disabled={!acc.can.roles || mine.length < 2} onClick={() => mutate(s => { const r = holdInternalElection(s, p.id); setElect(`${r.winner.fullName} ${r.changed ? (r.winner.gender === 'female' ? 'נבחרה ליו"ר' : 'נבחר ליו"ר') : (r.winner.gender === 'female' ? 'נשארה יו"ר' : 'נשאר יו"ר')}`); return 'התקיימו בחירות פנימיות' })} data-testid="internal-election">קיום בחירות פנימיות</button>
      {elect && <p role="status" className="text-sm border border-line rounded-lg p-2">{elect}</p>}<p className="text-[11px] text-tx2">החלפת יו"ר ישירה (ללא בחירות) זמינה במצב ארכיטקט בלבד.</p></div>}

    {tab === 'wings' && <div className="grid gap-3" data-testid="wings">{!acc.can.roles && lock(acc.need.roles, 'ניהול אגפים')}
      <div className="flex gap-2"><input aria-label="שם אגף חדש" className="input flex-1 min-h-[44px]" placeholder="שם אגף חדש..." value={wname} onChange={e => setWname(e.target.value)} disabled={!acc.can.roles} data-testid="wing-name" /><button type="button" className="shrink-0 min-h-[44px] px-4 rounded-xl bg-accent text-slate-950 font-extrabold text-sm whitespace-nowrap flex items-center gap-1 disabled:opacity-40" disabled={!acc.can.roles || wname.trim().length < 2} onClick={() => addWing(wname)} data-testid="wing-create"><Plus size={16} strokeWidth={1.75} aria-hidden />צור אגף</button></div>
      <div className="flex flex-wrap gap-1.5" data-testid="wing-templates">{WING_TEMPLATES.filter(t => !wings.some(f => f.name === t)).map(t => <button key={t} type="button" className="min-h-[44px] px-3 rounded-full border border-line bg-black/20 text-xs font-bold disabled:opacity-40" disabled={!acc.can.roles} onClick={() => addWing(t)}>{t}</button>)}</div>
      {wings.length === 0 ? <Empty>אין אגפים פנימיים. הקימו אגף בלחיצה אחת ושייכו אליו חברים.</Empty> : wings.map(f => (
        <div key={f.id} className="card p-3 grid gap-2" data-testid="wing"><div className="flex items-center justify-between gap-2"><b className="text-sm">{f.name}</b><span className="text-xs text-tx2"><span className="num">{mine.filter(m => m.internalFactionId === f.id).length}</span> חברים</span></div>
          <button type="button" className="self-start min-h-[44px] px-3 rounded-xl border border-red-500/40 text-red-300 text-xs font-bold disabled:opacity-40" disabled={!acc.can.roles} onClick={() => mutate(s => { dissolveFaction(s, f.id); return 'האגף פורק' })}>פירוק האגף</button></div>))}
      {wings.length > 0 && <div className="card p-3"><h3 className="text-xs text-tx2 mb-1">שיוך חברים לאגפים</h3><ul className="divide-y divide-line/60">{mine.slice(0, 40).map(m => <li key={m.id} className="flex items-center justify-between gap-2 py-1.5 text-sm"><span className="truncate">{m.fullName}</span><select aria-label={`אגף של ${m.fullName}`} className="input !w-36 min-h-[44px]" disabled={!acc.can.roles} value={m.internalFactionId ?? ''} onChange={e => mutate(s => { assignFaction(s, m.id, e.target.value || null) }, { silent: true })}><option value="">ללא</option>{wings.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></li>)}</ul></div>}</div>}

    {tab === 'strat' && <div className="grid gap-3" data-testid="strategy">{!acc.can.ideology && lock(acc.need.ideology, 'שינוי אסטרטגיה')}
      {(Object.keys(STRAT_LABEL) as (keyof typeof STRAT_LABEL)[]).map(k => (
        <div key={k} className="card p-3 grid gap-2"><h2 className="font-extrabold text-sm">{STRAT_LABEL[k]}</h2>
          <div className="flex flex-wrap gap-1.5">{TEMPLATES[k].map(t => <button key={t} type="button" aria-pressed={strat[k] === t} className={`min-h-[44px] px-3 rounded-full border text-xs font-bold disabled:opacity-40 ${strat[k] === t ? 'border-accent bg-accent/20 text-white' : 'border-line bg-black/20'}`} disabled={!acc.can.ideology} onClick={() => mutate(s => { setPartyStrategy(s, p.id, { [k]: t }) }, { silent: true })} data-testid="strat-chip">{t}</button>)}</div>
          <textarea key={`${k}-${strat[k]}`} aria-label={STRAT_LABEL[k]} className="input" rows={2} maxLength={400} placeholder="או נסחו בעצמכם..." disabled={!acc.can.ideology} defaultValue={strat[k]} onBlur={e => e.target.value !== strat[k] && mutate(s => { setPartyStrategy(s, p.id, { [k]: e.target.value }) }, { silent: true })} /></div>))}
      <p className="text-[11px] text-tx2">שינוי שם, צבע ועמדות המפלגה: במצב ארכיטקט בלבד.</p></div>}

    <Modal open={!!pick} onClose={() => setPick(null)} title={pick === 'deputy' ? 'מינוי משנה ליו"ר' : 'מינוי מזכ"ל'}>
      <ul className="grid gap-1.5 max-h-[60vh] overflow-y-auto" data-testid="mk-picker">{mine.filter(m => m.id !== p.leaderId).map(m => <li key={m.id}><button type="button" className="card w-full min-h-[48px] px-3 text-start text-sm font-semibold" onClick={() => { const k = pick!; if (mutate(s => { setPartyRole(s, p.id, k, m.id); return `${m.fullName} ${m.gender === 'female' ? 'מונתה' : 'מונה'}` })) setPick(null) }}>{m.fullName}</button></li>)}</ul></Modal>
  </div>)
}

/** "התפלגות ומיזוג": Knesset Law section 59 (split) and 60 (merger). The split is a bounded legal player move; free merging is Architect-only. */
export function SplitMerge() {
  const { game: g, apply } = useGame()
  const p = g.parties.find(x => x.id === g.career?.partyId); const [tab, setTab] = useState<'split' | 'merge'>('split'); const [name, setName] = useState('המחנה החדש'); const [step, setStep] = useState<1 | 2>(1); const [done, setDone] = useState<string | null>(null)
  if (!p) return <div className="grid gap-3 pb-32"><Head icon={GitBranch} title="התפלגות ומיזוג" back={['המפלגה', 'm-party']} /><Empty>אינכם משויכים לסיעה.</Empty></div>
  const st = splitState(g); const canAct = (g.career61?.actionsLeft ?? 0) > 0 && !g.career?.legacy; const arch = !!g.architect?.active
  const chair = !!leaderParty(g) && partyAccess(g, p.id).open && !arch; const share = st.seats ? st.newSeats / st.seats : 0; const nameOk = name.trim().length >= LS.nameMin
  return (<div className="grid gap-3 pb-32" data-testid="split-page">
    <Head icon={GitBranch} title="התפלגות ומיזוג" back={['המפלגה', 'm-party']} />
    <div role="tablist" aria-label="סוג מהלך" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-black/20 p-1">{([['split', 'התפלגות (סעיף 59)'], ['merge', 'מיזוג סיעות (סעיף 60)']] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`stab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-xs font-bold whitespace-nowrap ${tab === id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{l}</button>)}</div>
    {tab === 'split' && (done ? <div className="card p-4 grid gap-2 text-center border-emerald-500/40" data-testid="split-done"><ShieldCheck size={28} className="mx-auto text-emerald-300" strokeWidth={1.75} aria-hidden /><b>{done}</b><p className="text-sm text-tx2">ההודעה אושרה בוועדת הכנסת והסיעה החדשה פועלת.</p><button type="button" className="min-h-[48px] rounded-xl border border-line font-bold text-sm" onClick={() => go('m-party')}>חזרה למפלגה</button></div> : <>
      {p.seats === 0 && <p className="card p-3 text-sm text-amber-300 border-amber-500/30 flex items-center gap-1.5" data-testid="split-no-seats"><Lock size={14} strokeWidth={1.75} aria-hidden />זמין לאחר כניסת המפלגה לכנסת</p>}
      <div className="card p-3 grid gap-2" data-testid="threshold"><div className="flex items-start justify-between gap-2"><span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-extrabold ${st.met ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/40 bg-amber-500/10 text-amber-300'}`} data-testid="threshold-badge">{st.met ? 'עומד בתנאי השליש' : st.missing > 0 ? `חסרים ${st.missing} ח"כים לסף השליש` : 'כל הסיעה במחנה שלך, אין ממי להתפלג'}</span><Scale size={18} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /></div>
        <p className="text-sm">ח"כים במחנה שלך: <b className="num" dir="ltr" data-testid="aligned">{st.aligned} / {st.required}</b> נדרשים <span className="text-tx2">· מתוך <span className="num">{st.seats}</span> בסיעה</span></p>
        <span className="h-2.5 rounded-full bg-white/10 overflow-hidden block" dir="ltr"><span className="block h-full bg-accent" style={{ width: `${Math.min(100, (st.aligned / Math.max(1, st.required)) * 100)}%` }} /></span>
        <p className="text-[11px] text-tx2 flex items-start gap-1.5"><Info size={13} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />חוק הכנסת, התשנ"ד-1994, סעיפים 59 ו-60(א): התפלגות מחייבת לפחות {LS.minMks} ח"כים ושליש מהסיעה, והודעה בכתב לוועדת הכנסת. תיאור המשחק של החוק, לא ייעוץ משפטי.</p>
        <ul className="grid gap-1 text-[11px] text-tx2"><li>סעיף 59(1): התפלגות רגילה, שליש הסיעה (פעיל).</li><li data-testid="s59-2">סעיף 59(2): פיצול רשימה משותפת לפי הסכם מוקדם. לא רלוונטי לסיעה זו.</li><li data-testid="s59-3">סעיף 59(3): פרישה בעת מיזוג. לא רלוונטי כרגע.</li></ul></div>
      <div className="card p-3 grid gap-2" data-testid="impact"><h2 className="flex items-center gap-1.5 font-extrabold text-sm"><Sparkles size={16} strokeWidth={1.75} className="text-accent" aria-hidden />תצוגת השפעה</h2>
        <div className="grid grid-cols-2 gap-2"><div className="rounded-xl border border-accent/40 bg-accent/10 p-2.5"><span className="text-[11px] text-tx2 block">סיעה חדשה</span><b className="num text-lg" dir="ltr">{st.newSeats}</b><span className="text-xs"> מנדטים</span></div><div className="rounded-xl border border-line bg-black/20 p-2.5"><span className="text-[11px] text-tx2 block">סיעת האם ({p.shortName})</span><b className="num text-lg" dir="ltr">{st.motherSeats}</b><span className="text-xs"> מנדטים</span></div></div>
        <p className="text-xs text-tx2">הקואליציה: {st.inCoalition ? 'הסיעה החדשה נשארת בקואליציה, הרוב ללא שינוי.' : 'ללא שינוי (אופוזיציה).'}</p><p className="text-xs text-tx2">חיבור וגיבוש: אחדות סיעת האם יורדת בכ-<span className="num">{Math.round(12 + share * 40)}</span> נקודות, ושביעות הרצון מההסכם ב-8.</p></div>
      <label className="grid gap-1 text-xs text-tx2">שם הסיעה החדשה<input className="input min-h-[44px] text-tx" maxLength={LS.nameMax} value={name} onChange={e => { setName(e.target.value); setStep(1) }} data-testid="split-name" /></label>
      {step === 1 ? <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-40" disabled={!st.met || !nameOk || !canAct || p.seats === 0} onClick={() => setStep(2)} data-testid="split-step1"><Landmark size={16} strokeWidth={1.75} aria-hidden />הגש הודעה לוועדת הכנסת (שלב 1/2)</button>
        : <div className="grid gap-3" data-testid="split-step2"><div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">ההודעה מוכנה. הגשה סופית תפצל את הסיעה, תעלה פעולה אחת ואי אפשר לבטלה.</div>
          <button type="button" className="min-h-[48px] rounded-xl bg-red-600 text-white font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-40" disabled={!canAct} onClick={() => { if (apply({ type: 'CAREER61_LEGAL_SPLIT', name: name.trim() })) setDone(`${name.trim()} נפרדה מ${p.hebrewName}`); else setStep(1) }} data-testid="split-step2-confirm"><ShieldCheck size={16} strokeWidth={1.75} aria-hidden />אשר הגשה סופית לוועדת הכנסת (שלב 2/2)</button>
          <div className="pt-2 border-t border-line"><button type="button" className="w-full min-h-[44px] rounded-xl border border-line text-sm font-bold text-tx2" onClick={() => setStep(1)} data-testid="split-cancel">ביטול</button></div></div>}
      {!st.met && <p className="text-xs text-tx2">כדי לצבור ח"כים במחנה: חזקו מחנה ופריימריז באזור "המפלגה".</p>}</>)}
    {tab === 'merge' && <div className="grid gap-3" data-testid="merge-tab"><div className="card p-3 grid gap-2 text-sm"><h2 className="font-extrabold flex items-center gap-1.5"><GitBranch size={16} strokeWidth={1.75} className="text-accent" aria-hidden />מיזוג סיעות (סעיף 60)</h2><p className="text-tx2 leading-snug">מיזוג סיעות מחייב החלטה משותפת והודעה לוועדת הכנסת. יו״ר מפלגה יכול להציע איחוד למפלגה קטנה, והיא תחליט לפי הקרבה האידיאולוגית וההשפעה שלו.</p></div>
      {chair && <div className="grid gap-2" data-testid="merge-live">
        {mergeCandidates(g).length === 0 && <div className="card p-3 text-sm text-tx2" data-testid="merge-none">אין כרגע מפלגה שקרובה אליכם אידיאולוגית (עד 22 נקודות) או שיו"ר שלה סומך עליכם מאוד (אמון 65 ומעלה).</div>}
        {mergeCandidates(g).map(o => { const ch = mergeChance(g, o.id); return (
          <div key={o.id} className="card p-3 grid gap-2" data-testid={`merge-${o.id}`}>
            <div className="flex items-start justify-between gap-2"><b className="text-[15px] leading-tight min-w-0">{o.hebrewName}</b><span className="shrink-0 px-2 py-0.5 rounded-full border border-line text-[11px] font-bold whitespace-nowrap"><span className="num" dir="ltr">{o.seats}</span> מנדטים</span></div>
            <div className="flex flex-wrap gap-1.5 text-[11px]"><span className="px-2 py-0.5 rounded-full border border-emerald-500/40 text-emerald-300" data-testid={`reason-${o.id}`}>{unionReason(g, o) === 'trust' ? 'קשר אישי עם היו"ר' : 'התאמה אידיאולוגית'}</span><span className="px-2 py-0.5 rounded-full border border-line text-tx2">קרבה אידיאולוגית: <span className="num" dir="ltr">{Math.round(Math.abs(p.spectrum - o.spectrum))}</span> מרחק</span><span className="px-2 py-0.5 rounded-full border border-accent/40 text-accent">סיכוי להסכמה: <span className="num" dir="ltr">{Math.round(ch.p)}%</span></span></div>
            <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm disabled:opacity-40" disabled={!canAct} onClick={() => apply({ type: 'CAREER61_LIST', act: 'merge', partyId: o.id })} data-testid={`merge-offer-${o.id}`}>מיזוג מלא (סעיף 60)</button>
            <button type="button" className="min-h-[48px] rounded-xl border border-accent/50 text-accent font-extrabold text-sm disabled:opacity-40" disabled={!canAct} onClick={() => apply({ type: 'CAREER61_LIST', act: 'bloc', partyId: o.id })} data-testid={`bloc-offer-${o.id}`}>בלוק טכני לבחירות (ריצה משותפת, אפשר להיפרד אחריה)</button>
          </div>) })}</div>}
      {!chair && !arch && <p className="card p-3 text-sm text-amber-300 border-amber-500/30 flex items-center gap-1.5" data-testid="merge-locked"><Lock size={14} strokeWidth={1.75} aria-hidden />מיזוג סיעות (סעיף 60) פתוח ליו״ר המפלגה בלבד.</p>}
      {arch && <button type="button" className="min-h-[48px] rounded-xl border border-accent/50 text-accent font-extrabold text-sm" onClick={() => go('parties')} data-testid="merge-arch">לכלי איחוד ופיצול (ספריית המפלגות)</button>}</div>}
  </div>)
}
