import { CoachTip } from './CoachTip'
import { useMemo, useState } from 'react'
import { Award, Briefcase, Building2, Check, ChevronLeft, Gavel, Handshake, Hourglass, Lock, Plus, ScrollText, ShieldCheck, UserCog, X, XCircle } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { EC, formTargets, getEl, electionStage, isCareer } from '../engine/dirElection'
import { offerChance, swornInNow, type FormationOffer } from '../engine/formation61'
import { NG, ST, canNegotiate, canNewCommittee, flagshipOptions, offerablePortfolios, strengthenChance, strengthenTargets, type StrengthenOffer } from '../engine/strengthen'
import { partnerChance, partnerRole, isSenior } from '../engine/negotiation'
import { recsCounts } from '../engine/recs'
import { coalitionParties, inCoalition, majorityInfo } from '../engine/coalition'
import { getPlayerCabinetRole } from '../engine/cabinet24'
import type { GameState, Party } from '../types'

export type NegMode = 'formation' | 'strengthen' | 'partner' | 'recs' | 'none'
/** which of the three perspectives the player is in right now */
export function negotiationMode(g: GameState): NegMode {
  if (!g.career61 || !g.career || g.architect?.active) return 'none'
  const e = getEl(g); if (electionStage(g) === 'formation' && e && isCareer(g) && e.recs && e.role === 'leader') return 'recs'
  if (electionStage(g) === 'formation' && e && isCareer(g) && e.mandate) return 'formation'
  if (g.phase !== 'simulation') return 'none'
  const r = getPlayerCabinetRole(g); if ((r.isPM || r.ministries.length > 0) && canNegotiate(g).ok) return 'strengthen'
  return partnerRole(g).kind === 'blocked' ? 'none' : 'partner'
}
const pct = (p: number) => Math.round(p * 100)
const tone = (p: number) => (p >= 0.7 ? { c: '#34d399', t: 'text-emerald-300' } : p >= 0.4 ? { c: '#fbbf24', t: 'text-amber-300' } : { c: '#f87171', t: 'text-red-300' })
const leadOf = (g: GameState) => g.parties.find(p => p.id === (g.politicians.find(x => x.id === g.government.primeMinisterId)?.partyId ?? getEl(g)?.partyId))
const compat = (g: GameState, p: Party) => { const l = leadOf(g); const d = l ? Math.abs(l.positions.religion - p.positions.religion) + Math.abs(l.positions.security - p.positions.security) : 100; return d < 60 ? { t: 'התאמה גבוהה', c: 'text-emerald-300 border-emerald-500/40' } : d < 120 ? { t: 'התאמה בינונית', c: 'text-amber-300 border-amber-500/40' } : { t: 'התאמה נמוכה', c: 'text-red-300 border-red-500/40' } }
const leaderName = (g: GameState, p: Party) => g.politicians.find(x => x.id === p.leaderId)?.name ?? g.members.find(x => x.id === p.leaderId)?.fullName ?? 'יו"ר המפלגה'

function Gauge({ p, label }: { p: number; label: string }) {
  const t = tone(p); const r = 22; const c = 2 * Math.PI * r
  return (<div className="rounded-xl border px-2.5 py-2 flex items-center gap-2 shrink-0" style={{ borderColor: `${t.c}66`, background: `${t.c}14` }} data-testid="neg-gauge" role="meter" aria-label={label} aria-valuenow={pct(p)} aria-valuemin={0} aria-valuemax={100}>
    <span className="text-[11px] text-tx2 leading-tight w-[52px]">{label}<b className={`num block text-2xl ${t.t}`} dir="ltr">{pct(p)}%</b></span>
    <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden><circle cx="26" cy="26" r={r} fill="none" stroke="#1e293b" strokeWidth="6" /><circle cx="26" cy="26" r={r} fill="none" stroke={t.c} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 26 26)" /></svg></div>)
}

type Sheet = 'min' | 'new' | 'dep' | 'com' | 'flag' | null
const emptyDraft = (): StrengthenOffer => ({ ministryIds: [], deputies: [] })

export function CoalitionNegotiationScreen({ onBack }: { onBack: () => void }) {
  const { game: g, apply } = useGame(); const base = negotiationMode(g); const [tab, setTab] = useState<'holder' | 'alt'>('holder'); const [rot, setRot] = useState(false)
  const rs = getEl(g)?.recs; const holderTab = base === 'recs' && rs?.stage === 'holder' && tab === 'holder'
  const mode: NegMode = holderTab ? 'partner' : base
  const [pid, setPid] = useState(''); const [draft, setDraft] = useState<StrengthenOffer>(emptyDraft()); const [sheet, setSheet] = useState<Sheet>(null); const [confirmMin, setConfirmMin] = useState(false)
  const [res, setRes] = useState<{ ok: boolean; text: string } | null>(null); const [depMin, setDepMin] = useState(false); const [txt, setTxt] = useState('')
  const e = getEl(g); const k = g.career61!
  const role = partnerRole(g)
  const targets = useMemo(() => (mode === 'formation' ? formTargets(g, 'invite') : mode === 'strengthen' ? strengthenTargets(g) : mode === 'recs' && e && rs ? g.parties.filter(p => p.seats > 0 && p.kind !== 'faction' && p.id !== e.partyId && p.id !== rs.holder && !rs.deals[p.id] && !(rs.stage === 'holder' && g.government.coalitionPartyIds.includes(p.id))).sort((a, b) => b.seats - a.seats) : []), [g, mode])
  const party = mode === 'partner' ? role.party : targets.find(p => p.id === pid) ?? undefined
  const mi = majorityInfo(g); const rc = base === 'recs' && e && rs && !holderTab ? recsCounts(g, e) : null
  const co = (rc && rs && e ? g.parties.filter(p => p.seats > 0 && (rs.pledges[p.id] === e.partyId || p.id === e.partyId)) : coalitionParties(g).filter(p => p.seats > 0)).sort((a, b) => b.seats - a.seats)
  const signed = rc ? co.reduce((n, p) => n + p.seats, 0) : mi.paper; const gap = Math.max(0, 61 - signed)
  const daysLeft = (mode === 'formation' || base === 'recs') && e ? Math.max(0, (e.roundsMax - e.round + 1) * EC.formation.daysPerRound) : null
  const left = mode === 'formation' || base === 'recs' ? e?.actionsLeft ?? 0 : k.actionsLeft
  const freeMins = mode === 'formation' || mode === 'recs' ? g.government.ministries.filter(m => m.active && !m.ministerId) : offerablePortfolios(g).filter(m => mode !== 'partner' || m.holder !== g.career?.name)
  const cabinet = g.government.ministries.filter(m => m.active)
  const offer: StrengthenOffer = { ...draft, newMinistry: draft.newMinistry?.trim() || undefined, committee: draft.committee?.trim() || undefined }
  const chance = useMemo(() => {
    if (mode === 'partner') { const c = partnerChance(g, offer); return { p: c.p, label: 'סיכוי הסכמת רה״מ', factors: c.factors } }
    if (!party) return null
    if (mode === 'strengthen') { const c = strengthenChance(g, party.id, offer); return { p: c.p, label: 'סיכוי חתימה', factors: c.factors } }
    const fo: FormationOffer = { mode: 'join', portfolios: offer.ministryIds, rotation: mode === 'recs' && rot, commitments: [], speech: false, extra: offer }; const c = offerChance(g, party.id, fo, mode === 'recs' ? g.parties.find(x => x.id === e?.partyId) : undefined); return { p: c.p, label: 'סיכוי חתימה', factors: c.factors }
  }, [g, mode, party, draft, rot]) // eslint-disable-line react-hooks/exhaustive-deps
  const flag = useMemo(() => (party ? flagshipOptions(g, party.id) : { bills: [], templates: [] }), [g, party])
  const flagKey = (f: StrengthenOffer['flagship']) => (!f ? '' : f.billId ? `b:${f.billId}` : `t:${f.topic}/${f.template}`)
  const count = offer.ministryIds.length + (offer.newMinistry ? 1 : 0) + (offer.deputies?.length ?? 0) + (offer.committee ? 1 : 0) + (offer.flagship ? 1 : 0) + (offer.sectoral ? 1 : 0) + (mode === 'recs' && rot ? 1 : 0)
  const nm = (id: string) => g.government.ministries.find(m => m.id === id)?.name ?? id
  const flip = (id: string) => setDraft(d => ({ ...d, ministryIds: d.ministryIds.includes(id) ? d.ministryIds.filter(x => x !== id) : d.ministryIds.length >= (mode === 'partner' && role.kind === 'mk' ? 1 : ST.maxPortfolios) ? d.ministryIds : [...d.ministryIds, id] }))
  const counterText = () => { const free = freeMins.filter(m => !offer.ministryIds.includes(m.id)).sort((a, b) => Number(isSenior(b)) - Number(isSenior(a)))[0]; return free ? `הדרישה שלהם: ${free.name}.` : 'הדרישה שלהם: תיק או תפקיד נוסף.' }
  const submit = () => {
    setRes(null)
    if (mode === 'partner') {
      if (!apply({ type: 'PARTNER_TALK', op: 'request', ministryIds: offer.ministryIds, newMinistry: offer.newMinistry, deputies: offer.deputies, committee: offer.committee, sectoral: offer.sectoral, flagship: offer.flagship })) return
      const n = useGame.getState().game.career61?.neg?.last; setRes({ ok: n?.status === 'accepted', text: n?.text ?? '' }); if (n?.status === 'accepted') setDraft(emptyDraft()); return
    }
    if (!party) return
    if (mode === 'recs') {
      const fo: FormationOffer = { mode: 'join', portfolios: offer.ministryIds, rotation: rot, commitments: [], speech: false, extra: offer }
      if (!apply({ type: 'DIRECTOR_ELECTION', op: 'recsOffer', target: party.id, offer: fo })) return
      const w = useGame.getState().game; const d = getEl(w)?.done.at(-1); const ok = !!d?.ok; setRes({ ok, text: d ? `${d.text}${ok ? '' : ` ${counterText()}`}` : (ok ? '' : 'המנדט הוטל עליכם.') }); if (ok) { setDraft(emptyDraft()); setPid(''); setRot(false) }; return
    }
    if (mode === 'formation') {
      const fo: FormationOffer = { mode: 'join', portfolios: offer.ministryIds, rotation: false, commitments: [], speech: false, extra: offer }
      if (!apply({ type: 'DIRECTOR_ELECTION', op: 'offer', target: party.id, offer: fo })) return
      const w = useGame.getState().game; const d = getEl(w)?.done.at(-1); setRes({ ok: !!d?.ok, text: d ? `${d.text}${d.ok ? '' : ` ${counterText()}`}` : '' }); if (d?.ok) { setDraft(emptyDraft()); setPid('') }; return
    }
    if (!apply({ type: 'CAREER61_STRENGTHEN', partyId: party.id, ministryIds: offer.ministryIds, newMinistry: offer.newMinistry, deputies: offer.deputies, committee: offer.committee, sectoral: offer.sectoral, flagship: offer.flagship }, 'משא ומתן קואליציוני')) return
    const w = useGame.getState().game; const ok = inCoalition(w, party.id); setRes({ ok, text: ok ? `${party.hebrewName} הצטרפה לקואליציה והתמורות נרשמו.` : `${party.hebrewName} לא חתמה, או שרה"מ לא אישר. ${counterText()}` }); if (ok) { setDraft(emptyDraft()); setPid('') }
  }
  const swear = (minority: boolean) => { if (apply({ type: 'DIRECTOR_ELECTION', op: 'finalize', minority })) { const w = useGame.getState().game; const cp = w.parties.filter(x => w.government.coalitionPartyIds.includes(x.id)); const colors = cp.flatMap(x => Array.from({ length: x.seats }, () => x.color)); window.dispatchEvent(new CustomEvent('swear-in', { detail: { pm: w.politicians.find(x => x.id === w.government.primeMinisterId)?.name ?? '-', seats: colors.length, colors } })); onBack() } }
  const counter = mode === 'partner' ? k.neg?.counter : undefined
  const mandate = k.neg?.mandate
  const sw = useMemo(() => (mode === 'formation' ? swornInNow(g) : null), [g, mode])

  const chip = (label: string, onClick: () => void, key: string, senior?: boolean) => (
    <button key={key} type="button" onClick={onClick} className="min-h-[44px] px-3.5 rounded-xl bg-sky-400 text-slate-950 font-extrabold text-sm inline-flex items-center gap-1.5 whitespace-nowrap" data-testid="neg-chip" aria-label={`הסרת ${label}`}>{senior ? <ShieldCheck size={15} aria-hidden /> : <Building2 size={15} aria-hidden />}{label}<X size={13} aria-hidden /></button>)
  const add = (label: string, onClick: () => void, tid: string, done?: boolean) => (
    <button type="button" key={tid} onClick={onClick} data-testid={tid} className={`min-h-[44px] px-3.5 rounded-xl border border-dashed text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${done ? 'border-sky-400/60 text-sky-200' : 'border-slate-600 text-sky-300'}`}><Plus size={15} aria-hidden />{label}</button>)
  const picker = (title: string, children: React.ReactNode) => <Modal open onClose={() => { setSheet(null); setTxt('') }} title={title}><div className="grid gap-2 pb-2" data-testid="neg-sheet">{children}<Btn variant="primary" className="!min-h-[48px]" onClick={() => { setSheet(null); setTxt('') }} data-testid="neg-sheet-done">סיום</Btn></div></Modal>
  const row = (on: boolean, label: string, sub: string, onClick: () => void, senior?: boolean) => <button key={label} type="button" aria-pressed={on} onClick={onClick} data-testid="neg-pick" className={`min-h-[52px] rounded-xl border px-3 text-start flex items-center gap-2 ${on ? 'border-sky-400 bg-sky-500/10' : 'border-line bg-white/[.03]'}`}><span className="min-w-0 flex-1"><b className="block text-sm">{label}</b><span className="block text-[11px] text-tx2">{sub}</span></span>{senior && <span className="text-[10px] px-2 py-0.5 rounded-full border border-amber-500/40 text-amber-300">בכיר</span>}{on && <Check size={16} className="text-sky-300 shrink-0" aria-hidden />}</button>

  if (mode === 'none') return (<div className="grid gap-3 pb-28" data-testid="neg-none"><Header onBack={onBack} />
    <div className="rounded-2xl border border-line bg-[#131c31] p-4 grid gap-2 text-sm"><Lock size={20} className="text-amber-300" aria-hidden /><p>{partnerRole(g).reason ?? 'משא ומתן קואליציוני זמין בשלב הרכבת הממשלה, או בכהונה כראש ממשלה, שר, יו"ר מפלגה או ח"כ בקואליציה.'}</p></div></div>)

  return (
    <div className={`grid gap-3 ${mode === 'formation' || base === 'recs' ? 'pb-44' : 'pb-28'}`} data-testid="neg-screen" data-mode={mode}>
      <Header onBack={onBack} days={daysLeft} label={base === 'recs' && rs?.stage === 'recommend' ? 'ימים להחלטה' : 'ימים למנדט'} />
      <CoachTip id="coalition" title="משא ומתן קואליציוני">כל מפלגה דורשת תיקים ותנאים. הסכם נסגר כשהסכום מגיע ל-61 מנדטים. הסתכלו על מדד הכוח של כל שותפה לפני שאתם מוותרים.</CoachTip>
      {base === 'recs' && rs?.stage === 'holder' && <div className="grid grid-cols-2 gap-2" role="tablist" data-testid="neg-tabs">{([['holder', 'מגעים עם בעל המנדט'], ['alt', 'יוזמה לקואליציה חלופית']] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`neg-tab-${id}`} onClick={() => { setTab(id); setRes(null); setPid(''); setDraft(emptyDraft()) }} className={`min-h-[48px] rounded-xl border text-sm font-extrabold px-2 ${tab === id ? 'bg-sky-400 text-slate-950 border-sky-300' : 'border-line text-tx2 bg-[#131c31]'}`}>{l}</button>)}</div>}
      {base === 'recs' && rs?.stage === 'recommend' && <p className="text-xs rounded-xl border border-sky-400/40 bg-sky-500/10 p-2.5 text-sky-100" data-testid="neg-recs-note">הבחירות הסתיימו ולפני שהנשיא מטיל את המנדט אפשר להשיג המלצות. מי שיאסוף יותר המלצות מ{rc?.rivalParty?.hebrewName ?? 'המתחרה'} (או 61) יקבל את המנדט, גם אם איננו המפלגה הגדולה.</p>}
      {mandate && mode === 'partner' && <p className="text-xs rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-amber-200" data-testid="neg-mandate">הנשיא הטיל את המנדט על {g.parties.find(p => p.id === mandate.partyId)?.hebrewName}. אפשר לפתוח משא ומתן ולבקש תיק, או להישאר באופוזיציה.</p>}
      <section className="rounded-2xl border border-[#38bdf8]/40 bg-[#131c31] p-3.5 grid gap-3" data-testid="neg-meter">
        <div className="flex items-baseline justify-between gap-2"><span className="text-sm text-tx2">{rc ? 'המלצות לנשיא' : signed >= 61 ? 'קואליציה יציבה' : 'קואליציה מתגבשת'}</span>
          <span className="text-xl font-black" dir="ltr"><span className={`num ${signed >= 61 ? 'text-emerald-300' : 'text-emerald-300'}`} data-testid="neg-signed">{signed}</span> <span className="num text-tx2">/ 61</span> <span dir="rtl" className="text-base">{rc ? 'המלצות' : 'מנדטים'}</span></span></div>
        <div className="relative h-4 rounded-full bg-[#0b1120] border border-line overflow-hidden flex" dir="ltr" role="progressbar" aria-valuenow={signed} aria-valuemin={0} aria-valuemax={61} aria-label="מנדטים בקואליציה">
          {co.map(p => <span key={p.id} className="h-full border-e border-[#0b1120]" style={{ width: `${(p.seats / 120) * 100}%`, background: p.color }} title={`${p.shortName} ${p.seats}`} />)}
          {gap > 0 && <span className="h-full" style={{ width: `${(Math.min(gap, 61) / 120) * 100}%`, background: 'repeating-linear-gradient(45deg,#f59e0b66 0 4px,transparent 4px 8px)' }} />}
          <span className="absolute top-0 bottom-0 w-px bg-sky-300" style={{ left: `${(61 / 120) * 100}%` }} aria-hidden /></div>
        <p className={`text-xs ${gap ? 'text-amber-300' : 'text-emerald-300'}`} data-testid="neg-gap">{rc && !gap ? <span className="inline-flex items-center gap-1"><Check size={14} aria-hidden />61 המלצות: המנדט שלכם</span> : gap ? `${rc ? `${rc.rivalParty?.hebrewName ?? 'המתחרה'}: ${rc.rival} המלצות · ` : ''}חסרים ${gap} מנדטים לרוב` : <span className="inline-flex items-center gap-1"><Check size={14} aria-hidden />רוב קואליציוני הושג</span>}</p>
        <div className="relative"><div className="flex gap-2 overflow-x-auto pb-1 pe-8 [scrollbar-width:none]" data-testid="neg-chips">{co.map(p => <span key={p.id} className="shrink-0 min-h-[36px] px-3 rounded-full border border-emerald-500/50 bg-emerald-500/10 text-emerald-200 text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap">{p.shortName} <b className="num">{p.seats}</b><Check size={13} aria-hidden /></span>)}</div>
          <span className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#131c31] to-transparent" aria-hidden /></div>
      </section>

      {res && <p role="status" data-testid="neg-result" className={`rounded-xl border p-3 text-sm font-bold flex gap-2 ${res.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-red-500/40 bg-red-500/10 text-red-200'}`}>{res.ok ? <Check size={18} className="shrink-0" aria-hidden /> : <XCircle size={18} className="shrink-0" aria-hidden />}<span>{res.text}</span></p>}
      {(party || mode === 'partner') && (
        <section className="rounded-2xl border border-[#38bdf8] bg-[#131c31] p-3.5 grid gap-3 shadow-[0_0_24px_#38bdf822]" data-testid="neg-table">
          <div className="flex items-start gap-2"><div className="min-w-0 flex-1">
            {mode === 'partner' ? <><h2 className="text-lg font-black leading-snug">מו"מ מול ראש הממשלה</h2><p className="text-sm text-tx2 flex items-center gap-1.5 mt-1"><UserCog size={14} aria-hidden />{leaderName(g, leadOf(g) ?? g.parties[0])}</p><p className="text-xs text-tx2">{role.kind === 'leader' ? `יו"ר ${role.party?.hebrewName} · ${role.party?.seats} מנדטים` : `ח"כ ב${role.party?.hebrewName} · ${role.inCo ? 'בקואליציה' : ''}`}</p></>
              : <><h2 className="text-lg font-black leading-snug">מו"מ מול {party!.hebrewName} <span className="text-tx2">· <span className="num">{party!.seats}</span> מנדטים</span></h2><p className="text-sm text-tx2 flex items-center gap-1.5 mt-1"><UserCog size={14} aria-hidden />{leaderName(g, party!)} · יו"ר המפלגה</p></>}</div>
            {chance && <Gauge p={chance.p} label={chance.label} />}</div>
          <div className="grid gap-2"><span className="text-xs text-tx2 flex items-center gap-1.5 border-t border-dashed border-line pt-2"><Briefcase size={14} aria-hidden />הצעות על השולחן</span>
            <div className="flex flex-wrap gap-2" data-testid="neg-concessions">
              {offer.ministryIds.map(id => chip(nm(id), () => flip(id), `m-${id}`, isSenior(g.government.ministries.find(m => m.id === id)!)))}
              {offer.newMinistry && chip(`תיק חדש: ${offer.newMinistry}`, () => setDraft(d => ({ ...d, newMinistry: undefined })), 'nm')}
              {(offer.deputies ?? []).map(d => chip(`${d.ministerial ? 'סגן שר במעמד שר' : 'סגן שר'}: ${nm(d.ministryId)}`, () => setDraft(x => ({ ...x, deputies: (x.deputies ?? []).filter(y => y.ministryId !== d.ministryId) })), `d-${d.ministryId}`))}
              {offer.committee && chip(offer.committee, () => setDraft(d => ({ ...d, committee: undefined })), 'cm')}
              {offer.flagship && chip('חוק דגל', () => setDraft(d => ({ ...d, flagship: undefined })), 'fl')}
              {rot && mode === 'recs' && chip('רוטציה בראשות הממשלה', () => setRot(false), 'rot')}
              {offer.sectoral && chip('תקציב מגזרי', () => setDraft(d => ({ ...d, sectoral: false })), 'sc')}
              {add('תיק בממשלה', () => setSheet('min'), 'add-min')}{add('תיק חדש', () => setSheet('new'), 'add-new')}{add('סגן שר', () => setSheet('dep'), 'add-dep')}{add('ועדה', () => setSheet('com'), 'add-com')}{add('חוק דגל', () => setSheet('flag'), 'add-flag')}
              {add('תקציב מגזרי', () => setDraft(d => ({ ...d, sectoral: !d.sectoral })), 'add-sectoral', !!offer.sectoral)}{mode === 'recs' && add('רוטציה בראשות הממשלה', () => setRot(v => !v), 'add-rotation', rot)}</div></div>
          {chance && <details className="text-xs"><summary className="cursor-pointer text-sky-300 font-bold min-h-[32px]">למה זה הסיכוי?</summary><ul className="mt-1 grid gap-0.5">{chance.factors.map((f, i) => <li key={i} className="flex justify-between gap-2"><span>{f.label}</span><b className={`num ${f.d >= 0 ? 'text-emerald-300' : 'text-red-300'}`} dir="ltr">{f.d >= 0 ? '+' : '−'}{Math.abs(Math.round(f.d * 100))}%</b></li>)}</ul></details>}
          {counter && <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 grid gap-2" data-testid="neg-counter"><b className="text-sm text-amber-200 flex items-center gap-1.5"><Handshake size={16} aria-hidden />הצעה נגדית מרה"מ</b><p className="text-sm">{counter.text}</p>
            <div className="grid grid-cols-2 gap-2"><Btn variant="primary" className="!min-h-[48px]" data-testid="neg-accept" onClick={() => { if (apply({ type: 'PARTNER_TALK', op: 'accept' })) { const n = useGame.getState().game.career61?.neg?.last; setRes({ ok: true, text: n?.text ?? '' }) } }}>קבלת ההצעה</Btn><Btn className="!min-h-[48px]" data-testid="neg-walk" onClick={() => { if (apply({ type: 'PARTNER_TALK', op: 'walk' })) setRes({ ok: false, text: 'דחיתם את ההצעה.' }) }}>{role.kind === 'leader' && !role.inCo ? 'לאופוזיציה' : 'דחייה'}</Btn></div></div>}
          <div className="grid grid-cols-[1fr_auto] gap-2"><Btn variant="primary" className="!min-h-[48px]" disabled={left <= 0 || count === 0} data-testid="neg-submit" onClick={submit}><Handshake size={16} aria-hidden />{mode === 'partner' ? 'הגש דרישות לרה"מ' : 'הגש הצעה לחתימה'}</Btn>
            <Btn className="!min-h-[48px] !text-red-300 !border-red-500/40" disabled={count === 0} data-testid="neg-clear" onClick={() => { setDraft(emptyDraft()); setRot(false); setRes(null) }}>דחה דרישות</Btn></div>
          {left <= 0 && <p className="text-[11px] text-tx2">נגמרו הפעולות {mode === 'formation' ? 'בסבב. סיימו סבב כדי להמשיך.' : 'החודש.'}</p>}
        </section>)}

      {mode !== 'partner' && (<section className="grid gap-2" data-testid="neg-targets"><h3 className="text-sm font-extrabold flex items-center gap-2 text-tx2 border-t border-dashed border-line pt-3">{mode === 'recs' ? 'מפלגות לבקשת המלצה' : 'מפלגות נוספות להזמנה'} <span className="num text-[11px] px-2 py-0.5 rounded-full border border-line">{targets.length}</span></h3>
        {targets.length === 0 && <p className="text-sm text-tx2">כל המפלגות בכנסת כבר בקואליציה.</p>}
        {targets.map(p => { const cp = compat(g, p); return (<div key={p.id} className={`rounded-xl border bg-[#131c31] p-3 flex items-center gap-2.5 min-h-[56px] ${party?.id === p.id ? 'border-sky-400' : 'border-line'}`} data-testid="neg-party">
          <span className="w-3 h-8 rounded-full shrink-0" style={{ background: p.color }} aria-hidden /><span className="min-w-0 flex-1"><b className="block text-sm truncate">{p.hebrewName} <span className="num text-tx2">· {p.seats}</span></b><span className="block text-[11px] text-tx2 truncate">{leaderName(g, p)} <span className={`ms-1 px-1.5 rounded-full border ${cp.c}`}>{cp.t}</span></span></span>
          <button type="button" className="min-h-[44px] px-3.5 rounded-full border border-sky-400 text-sky-300 text-sm font-bold whitespace-nowrap" data-testid="neg-party-open" onClick={() => { setPid(p.id); setRes(null); setDraft(emptyDraft()); document.querySelector('[data-testid=neg-table]')?.scrollIntoView({ block: 'center' }) }}>פתח מו"מ</button></div>) })}</section>)}

      {base === 'recs' && e && rs && (<div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] lg:bottom-0 z-40 p-3 bg-[#0b1120]/95 border-t border-line backdrop-blur" data-testid="neg-bar"><div className="max-w-xl mx-auto grid gap-2">
        <div className={`grid gap-2 ${holderTab ? 'grid-cols-2' : ''}`}>{holderTab && <Btn className="!min-h-[48px] !text-red-300 !border-red-500/40" disabled={rs.noSit} data-testid="neg-nosit" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'recsRefuse' })}>{rs.noSit ? 'הודעתם: לא נשב' : 'לא נשב עם בעל המנדט'}</Btn>}
          <Btn variant="primary" className="!min-h-[48px]" data-testid="neg-recs-end" onClick={() => { setRes(null); apply({ type: 'DIRECTOR_ELECTION', op: 'recsEnd' }) }}>{rs.stage === 'recommend' ? `סיום סבב ${rs.rounds + 1}/${NG.recs.rounds}` : 'סיום סבב מגעים'}</Btn></div></div></div>)}
      {mode === 'formation' && sw && (<div className="fixed inset-x-0 bottom-[calc(62px+env(safe-area-inset-bottom))] lg:bottom-0 z-40 p-3 bg-[#0b1120]/95 border-t border-line backdrop-blur" data-testid="neg-bar"><div className="max-w-xl mx-auto grid gap-1.5">
        <button type="button" disabled={signed < NG.minorityMinSeats} onClick={() => (signed >= 61 ? swear(false) : setConfirmMin(true))} data-testid="neg-swear" className={`w-full min-h-[56px] rounded-2xl border px-4 flex items-center gap-3 text-start ${signed >= 61 ? 'bg-sky-400 text-slate-950 border-sky-300' : 'bg-white/5 text-tx2 border-line'} disabled:opacity-70`}>
          <span className="min-w-0 flex-1"><b className="block text-base">השבעת ממשלה (<span className="num" dir="ltr">{signed}/61</span>)</b><span className="block text-[11px]">{signed >= 61 ? 'הרוב בידיכם: להשבעה' : signed >= NG.minorityMinSeats ? 'ממשלת מיעוט, באחריותכם' : `נדרשים ${NG.minorityMinSeats}+ מנדטים או ממשלת מיעוט`}</span></span>{signed >= 61 ? <Check size={22} aria-hidden /> : <Lock size={22} aria-hidden />}</button></div></div>)}
      {confirmMin && sw && <Modal open onClose={() => setConfirmMin(false)} title="ממשלת מיעוט"><div className="grid gap-3" data-testid="neg-minority"><p className="text-sm">לקואליציה {signed} מנדטים, פחות מ-61. הממשלה תלויה בתמיכה חיצונית או באי-הצבעה של האופוזיציה, ועלולה ליפול בהצבעת אי-אמון.</p>{sw.warnings.map((w, i) => <p key={i} className="text-xs text-amber-300">{w}</p>)}<div className="grid grid-cols-2 gap-2"><Btn variant="primary" className="!min-h-[48px]" data-testid="neg-minority-yes" onClick={() => { setConfirmMin(false); swear(true) }}>להשבעה</Btn><Btn className="!min-h-[48px]" onClick={() => setConfirmMin(false)}>חזרה</Btn></div></div></Modal>}

      {sheet === 'min' && picker('תיק בממשלה', <>{freeMins.map(m => row(offer.ministryIds.includes(m.id), m.name, 'holder' in m && m.holder ? `מחזיק/ה כעת: ${m.holder as string}` : 'תיק פנוי', () => flip(m.id), isSenior(m)))}</>)}
      {sheet === 'new' && picker('תיק חדש', <><div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">{ST.newMinistry.presets.map(t => <button key={t} type="button" onClick={() => setTxt(t)} className={`shrink-0 min-h-[40px] px-3 rounded-full border text-xs whitespace-nowrap ${txt === t ? 'border-sky-400 text-sky-200' : 'border-line text-tx2'}`}>{t}</button>)}</div><input className="input min-h-[44px] w-full" aria-label="שם המשרד" placeholder="שם התיק החדש" maxLength={ST.newMinistry.nameMax} value={txt} onChange={ev => setTxt(ev.target.value)} data-testid="neg-newname" /><Btn variant="primary" className="!min-h-[44px]" disabled={txt.trim().length < 3} data-testid="neg-newok" onClick={() => { setDraft(d => ({ ...d, newMinistry: txt.trim() })); setSheet(null); setTxt('') }}>הוספת תיק חדש</Btn><p className="text-[11px] text-tx2">תיק חדש מוסיף שולחן משרד משלו בהשבעה. מחיר: אמון הציבור −{ST.newMinistry.trust}, גירעון +{ST.newMinistry.deficit}.</p></>)}
      {sheet === 'dep' && picker('סגן שר', <><div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="סוג">{[false, true].map(v => <button key={String(v)} type="button" role="radio" aria-checked={depMin === v} onClick={() => setDepMin(v)} className={`min-h-[44px] rounded-xl border text-sm font-bold ${depMin === v ? 'border-sky-400 bg-sky-500/10 text-sky-200' : 'border-line text-tx2'}`}>{v ? <span className="inline-flex items-center gap-1"><Award size={14} aria-hidden />במעמד שר</span> : 'סגן שר'}</button>)}</div>
        {cabinet.map(m => { const on = (offer.deputies ?? []).some(d => d.ministryId === m.id); return row(on, m.name, depMin ? 'סגן שר במעמד שר (אמון −' + ST.ministerialDeputy.trust + ')' : 'סגן שר', () => setDraft(d => ({ ...d, deputies: on ? (d.deputies ?? []).filter(x => x.ministryId !== m.id) : (d.deputies ?? []).length >= ST.deputy.max ? d.deputies : [...(d.deputies ?? []), { ministryId: m.id, ministerial: depMin }] })) ) })}</>)}
      {sheet === 'com' && picker('ועדה', canNewCommittee(g) ? <><div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">{ST.committee.presets.map(t => <button key={t} type="button" onClick={() => setTxt(t)} className={`shrink-0 min-h-[40px] px-3 rounded-full border text-xs whitespace-nowrap ${txt === t ? 'border-sky-400 text-sky-200' : 'border-line text-tx2'}`}>{t}</button>)}</div><input className="input min-h-[44px] w-full" aria-label="שם הוועדה" placeholder="שם הוועדה החדשה" maxLength={ST.committee.nameMax} value={txt} onChange={ev => setTxt(ev.target.value)} data-testid="neg-comname" /><Btn variant="primary" className="!min-h-[44px]" disabled={txt.trim().length < 3} data-testid="neg-comok" onClick={() => { setDraft(d => ({ ...d, committee: txt.trim() })); setSheet(null); setTxt('') }}><Gavel size={15} aria-hidden />הוספת ועדה</Btn></> : <p className="text-sm text-tx2">אי אפשר להקים ועדות מיוחדות נוספות.</p>)}
      {sheet === 'flag' && picker('חוק דגל', <>{flag.bills.map(b => row(flagKey(offer.flagship) === `b:${b.billId}`, b.title, 'הצעה פתוחה על השולחן', () => setDraft(d => ({ ...d, flagship: flagKey(d.flagship) === `b:${b.billId}` ? undefined : { billId: b.billId } }))))}{flag.templates.map(t => { const key = `t:${t.topic}/${t.template}`; return row(flagKey(offer.flagship) === key, t.title, 'הצעה חדשה בהתאם לעמדות המפלגה', () => setDraft(d => ({ ...d, flagship: flagKey(d.flagship) === key ? undefined : { topic: t.topic, template: t.template } }))) })}{!party && <p className="text-xs text-tx2"><ScrollText size={13} className="inline" aria-hidden /> בחרו מפלגה כדי לראות הצעות.</p>}</>)}
    </div>)
}

function Header({ onBack, days, label = 'ימים למנדט' }: { onBack: () => void; days?: number | null; label?: string }) {
  return (<header className="flex items-center gap-2 min-h-[56px]" data-testid="neg-head">
    <div className="text-start min-w-0 flex-1"><h1 className="text-[17px] font-black leading-tight flex items-center gap-2"><Handshake size={24} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden /><span>משא ומתן קואליציוני</span></h1><p className="text-[11px] text-tx2">סימולטור פוליטי · מסך ניהול ממשלה</p></div>
    {days != null && <span className="min-h-[36px] px-2.5 rounded-full border border-amber-500/50 bg-amber-500/10 text-amber-300 text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap" data-testid="neg-days"><span className="num">{days}</span> {label}<Hourglass size={14} aria-hidden /></span>}
    <button type="button" onClick={onBack} aria-label="חזרה" data-testid="neg-back" className="w-11 h-11 rounded-xl border border-line grid place-items-center text-tx2 shrink-0"><ChevronLeft size={20} aria-hidden /></button>
  </header>)
}

