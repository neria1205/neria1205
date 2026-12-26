import { useMemo, useState } from 'react'
import { useRoom } from './MeetingRoom'
import { Delta } from './Num'
import { AL, allyBenefits, allySummaryItems, allyTier, bigLeft, introLeft, trustMult } from '../engine/allies'
import { Briefcase, CalendarCheck, Check, CheckCircle2, ChevronDown, FileText, Filter, GraduationCap, Megaphone, RotateCcw, SearchX, Shield, TriangleAlert, Flag, Gavel, Handshake, HandCoins, Landmark, Lock, Mic, Phone, Radio, Search, Sparkles, Star, UserCheck, UserPlus, X, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { RivalsCard } from './Rivals'
import type { GameState } from '../types'
import { C61 as CC, P67, callsLeft, crmRel, hasMet, recruitState, type Contact } from '../engine/phase67'
import { contactsOf, MEDIA_OUTLETS, OUTLET_KIND_LABEL } from '../engine/contactsRoster'
import { OUT, canAsk, fit, relOf } from '../engine/outside'
import { nationOf } from '../engine/nation'
import { RECRUIT_TIERS, PL, recruitContactChance, recruitContactState, recruitCooldownLeft } from '../engine/partylist'

const SATIRE = 'דמות סאטירית לצורכי סימולציה בלבד · אינה מייצגת את האדם האמיתי'
const TAG_REAL = 'דמות ציבורית · סאטירה'
const CATS: { id: string; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'all', label: 'הכול', icon: Filter, color: '#38bdf8' },
  { id: 'mayor', label: 'ראשי עיר', icon: Landmark, color: '#f59e0b' },
  { id: 'journalist', label: 'עיתונאים', icon: Mic, color: '#38bdf8' },
  { id: 'union_civic', label: 'ועדים ותנועות אזרחיות', icon: Megaphone, color: '#ec4899' },
  { id: 'business', label: 'אנשי עסקים ותורמים', icon: Briefcase, color: '#6366f1' },
  { id: 'influencer', label: 'משפיענים', icon: Radio, color: '#f43f5e' },
  { id: 'former_mk', label: 'פוליטיקאים לשעבר', icon: UserCheck, color: '#a78bfa' },
  { id: 'security', label: 'בכירי ביטחון', icon: Shield, color: '#22c55e' },
  { id: 'academia', label: 'אקדמיה ומומחים', icon: GraduationCap, color: '#06b6d4' },
]
const catOf = (id: string) => CATS.find(c => c.id === id) ?? CATS[0]
const tint = (c: string) => ({ color: c, background: `${c}1a`, borderColor: `${c}55` })

const tier = (rel: number) => rel >= 70 ? { bar: 'bg-emerald-400', txt: 'text-emerald-300' } : rel >= 35 ? { bar: 'bg-sky-400', txt: 'text-sky-300' } : { bar: 'bg-amber-400', txt: 'text-amber-300' }
/** inline label for the next milestone: "היעד הבא: גיוס 45 · עוד 20 נק׳" or the top rank */
const nextLabel = (rel: number) => { const R = CC.recruit; const n = ([[R.trust, 'גיוס'], [R.support, 'תמיכה'], [R.ally, 'ברית']] as [number, string][]).find(([v]) => rel < v); return n ? `${n[1]} ${n[0]} · עוד ${Math.ceil(n[0] - rel)} נק׳` : 'בעל ברית אסטרטגי' }
function Trust({ rel, big, label }: { rel: number; big?: boolean; label?: boolean }) {
  const R = CC.recruit; const t = tier(rel)
  const bar = <div className={`relative ${label ? 'w-24 shrink-0' : 'flex-1'} ${big ? 'h-3' : 'h-2'} rounded-full bg-slate-800`} role="meter" aria-valuenow={Math.round(rel)} aria-valuemin={0} aria-valuemax={100} aria-label="אמון">
    <div className={`absolute inset-y-0 start-0 rounded-full ${t.bar}`} style={{ width: `${Math.min(100, rel)}%` }} />
    {big && <><span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-amber-400" style={{ insetInlineStart: `${R.trust}%` }} aria-hidden /><span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-emerald-400" style={{ insetInlineStart: `${R.support}%` }} aria-hidden /><span className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-violet-400" style={{ insetInlineStart: `${R.ally}%` }} aria-hidden /></>}</div>
  return (
    <div className="flex items-center gap-2" data-testid="trust-bar" data-tier={t.bar.replace('bg-', '').replace('-400', '')}>
      {label && <span className="flex-1 min-w-0 truncate text-[11px] text-tx2" data-testid="trust-next">{nextLabel(rel)}</span>}
      {bar}<b className={`num text-[12px] shrink-0 ${t.txt}`} dir="ltr">{Math.round(rel)}/100</b>
    </div>)
}
function gains(g: GameState, ct: Contact) {
  const c = g.career!; const p = g.parties.find(x => x.id === c.partyId); const f = p ? Math.max(0, 1 - Math.abs(p.spectrum - ct.lean) / 100) : 0.5
  const cb = P67.crm.callGain * (0.6 + 0.8 * f) * trustMult(ct.cat); const mb = P67.crm.meetGain * (0.6 + 0.8 * f) * trustMult(ct.cat)
  // the engine rolls x0.85..x1.15 and rounds, so the honest figure is a range
  return { call: Math.round(cb), meet: Math.round(mb), callR: [Math.round(cb * 0.85), Math.round(cb * 1.15)] as [number, number], meetR: [Math.round(mb * 0.85), Math.round(mb * 1.15)] as [number, number] }
}
const PRIORITY = { ready: 45, attention: 30 }

function ContactCard({ ct, open, onToggle, onDossier }: { ct: Contact; open: boolean; onToggle: () => void; onDossier: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!;
  const cat = catOf(ct.cat); const I = cat.icon; const rel = crmRel(g, ct.id)
  const left = callsLeft(g)
  const met = k.crm?.lastMeet[ct.id] === k.month; const called = k.crm?.hist?.[ct.id]?.[0]?.t === 'call' && k.crm.hist[ct.id][0].m === k.month
  const rs = recruitState(g, ct.id); const ready = rel >= PRIORITY.ready; const attn = rel < PRIORITY.attention; const gn = gains(g, ct)
  const pill = 'text-[11px] px-2 py-0.5 rounded-full border inline-flex items-center gap-1 whitespace-nowrap font-bold'
  const status = met ? <span className={`${pill} border-emerald-500/50 text-emerald-300`} data-testid="crm-status"><CheckCircle2 size={12} aria-hidden />נפגשתם</span>
    : called ? <span className={`${pill} border-line text-tx2`} data-testid="crm-status"><Phone size={12} aria-hidden />שוחחתם</span>
    : ready ? <span className={`${pill} border-emerald-500/50 bg-emerald-500/10 text-emerald-300`} data-testid="crm-ready"><UserPlus size={12} aria-hidden />מוכן לגיוס</span>
    : attn ? <span className={`${pill} border-amber-400/50 bg-amber-400/10 text-amber-300`} data-testid="crm-attn"><TriangleAlert size={12} aria-hidden />דורש טיפול</span> : null
  return (
    <div className={`card p-2.5 grid gap-1.5 ${open ? '!border-[#38bdf8]' : ''}`} data-testid="crm-card" data-cat={ct.cat} data-open={open} data-rel={Math.round(rel)}>
      <button type="button" className="grid gap-1.5 text-start" onClick={onToggle} aria-expanded={open} data-testid="crm-open" aria-label={`${ct.name}, ${open ? 'סגירה' : 'פרטים'}`}>
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg grid place-items-center border shrink-0" style={tint(cat.color)} aria-hidden><I size={17} strokeWidth={1.75} /></span>
          <span className="min-w-0 flex-1">
            <b className="block text-[15px] leading-snug">{ct.name}</b>
            <span className="block"><span className="inline-block text-[10px] px-1.5 rounded-full border border-line text-tx2 whitespace-nowrap" data-testid="crm-tag">{ct.real ? TAG_REAL : 'בדיוני'}</span></span>
            <span className="block text-[12px] text-tx2 truncate">{ct.cat === 'journalist' ? ct.role : `${ct.role} · ${ct.sector}`}</span>
          </span>
          {status}<ChevronDown size={18} strokeWidth={1.75} className={`text-tx2 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden />
        </div>
        <Trust rel={rel} label />
      </button>
      {open && <div className="grid gap-2" data-testid="crm-expanded">
        <div className="rounded-xl bg-[#0b1120] border border-line p-2.5 grid gap-1 text-[13px] leading-snug"><div><b className="text-tx2 font-semibold">רוצה: </b>{ct.want}</div><div><b className="text-tx2 font-semibold">מה ישכנע: </b>{ct.persuade}</div></div>
        <AllyLine ct={ct} />
        <div className="grid grid-cols-2 gap-1.5">
          <Btn className="min-h-[52px] text-[13px]" disabled={left <= 0 || called} onClick={() => apply({ type: 'CAREER61_CRM', contactId: ct.id, act: 'call' })} data-testid="crm-call">{called ? <><Check size={14} aria-hidden />שוחחתם החודש</> : <span className="grid justify-items-center leading-tight whitespace-nowrap"><span className="inline-flex items-center gap-1"><Phone size={14} aria-hidden />שיחה (חינם)</span><span className="text-[11px] opacity-80"><span className="num" dir="ltr">+{gn.call}</span> אמון</span></span>}</Btn>
          <Btn variant="primary" className="min-h-[52px] text-[13px]" disabled={met} onClick={() => useRoom.getState().open(ct.id)} data-testid="crm-meet">{met ? <><Check size={14} aria-hidden />נפגשתם החודש</> : <span className="grid justify-items-center leading-tight whitespace-nowrap"><span className="inline-flex items-center gap-1"><CalendarCheck size={14} aria-hidden />פגישה (פעולה)</span><span className="text-[11px] opacity-80"><span className="num" dir="ltr">+{gn.meet}</span> אמון</span></span>}</Btn>
        </div>
        <button type="button" className="min-h-[44px] rounded-lg text-[13px] font-bold text-sky-300 inline-flex items-center justify-center gap-1.5 border border-line" onClick={onDossier} data-testid="crm-dossier"><FileText size={14} aria-hidden />לתיק המלא{rs === 'ready' ? ' · ניתן לגייס' : ''}</button>
        {ct.real && <p className="text-[11px] text-tx2" data-testid="satire-note">{SATIRE}</p>}
      </div>}
    </div>)
}

/** loading placeholder with the collapsed card's height */
export function ContactSkeleton() {
  return <div className="grid gap-3" data-testid="crm-skeleton" aria-busy="true" aria-label="טוען אנשי קשר">{[0, 1, 2, 3].map(i => <div key={i} className="card p-3 h-[88px] grid gap-2 motion-safe:animate-pulse" aria-hidden><div className="flex items-center gap-2.5"><span className="w-9 h-9 rounded-xl bg-slate-700/60" /><span className="flex-1 grid gap-1.5"><i className="h-3 w-1/2 rounded bg-slate-700/60" /><i className="h-2.5 w-3/4 rounded bg-slate-700/40" /></span></div><i className="h-2 rounded-full bg-slate-700/50" /></div>)}</div>
}

/** one compact line inside the expanded card: what this category unlocks */
function AllyLine({ ct }: { ct: Contact }) {
  const { game: g } = useGame(); const b = allyBenefits(g, ct); if (!b) return null
  return <p className="flex items-start gap-1.5 text-[12px] text-sky-200 leading-snug" data-testid="ally-line"><Handshake size={14} className="shrink-0 mt-0.5" aria-hidden /><span><b>תועלת בברית:</b> {b.summary}</span></p>
}
const TIER_ICON = { mayor: Landmark, journalist: Mic, business: Briefcase, union_civic: Megaphone, influencer: Radio, former_mk: UserCheck, security: Shield, academia: GraduationCap } as Record<string, LucideIcon>
/** the sheet card: what the category pays at 50 / 75, plus the active ally actions (warm intro, business demand, big donation) */
function AllyCard({ ct }: { ct: Contact }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const b = allyBenefits(g, ct); if (!b) return null
  const rel = crmRel(g, ct.id); const tr = allyTier(rel); const I = TIER_ICON[ct.cat] ?? Handshake; const st = k.ally
  const introCd = introLeft(g, ct.id); const bigCd = bigLeft(g, ct.id); const dm = st?.demands[ct.id]; const [pick, setPick] = useState(false)
  return (
    <section className="rounded-xl border border-sky-500/40 bg-[#0b1120] p-3 grid gap-2" data-testid="ally-card" aria-label="תועלת בברית">
      <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-sky-200"><I size={16} aria-hidden />תועלת בברית</h4>
      <ul className="grid gap-1.5 text-[12px]">{([[AL.tiers.active, 'תמיכה פעילה', b.tiers[0], 1], [AL.tiers.strategic, 'בעל ברית אסטרטגי', b.tiers[1], 2]] as [number, string, string, number][]).map(([v, l, tx, n]) =>
        <li key={v} className={`flex items-start gap-2 ${tr >= n ? 'text-tx' : 'text-tx2'}`}>{tr >= n ? <Check size={14} className="text-emerald-300 shrink-0 mt-0.5" aria-hidden /> : <Lock size={14} className="shrink-0 mt-0.5" aria-hidden />}<span><b><span className="num" dir="ltr">{v}</span>+ {l}:</b> {tx}</span></li>)}</ul>
      {ct.cat === 'business' && <p className="text-[11px] text-amber-300" data-testid="biz-slow">אמון נבנה לאט יותר: ×<span className="num" dir="ltr">{AL.business.trustGainMultiplier}</span> מכל שיחה או פגישה.</p>}
      {ct.cat === 'business' && <div className="grid gap-1.5">
        <button type="button" className="min-h-[44px] rounded-lg border border-sky-500/50 bg-sky-500/10 text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-40" data-testid="ally-intro" disabled={rel < AL.business.intro.minTrust || introCd > 0} onClick={() => setPick(v => !v)} aria-expanded={pick}>
          <Handshake size={16} aria-hidden />בקש חיבור לתורם או ח"כ{introCd > 0 && <span className="text-[11px] rounded-full border border-line px-2 whitespace-nowrap" data-testid="intro-cd">עוד <span className="num" dir="ltr">{introCd}</span> חודשים</span>}{rel < AL.business.intro.minTrust && <span className="text-[11px] whitespace-nowrap">נפתח באמון <span className="num" dir="ltr">{AL.business.intro.minTrust}</span></span>}</button>
        {pick && introCd === 0 && rel >= AL.business.intro.minTrust && <div className="grid grid-cols-2 gap-1.5" data-testid="intro-pick">
          <Btn className="min-h-[44px] text-[13px]" data-testid="intro-donor" onClick={() => { apply({ type: 'CAREER61_ALLY', contactId: ct.id, act: 'intro', target: 'donor' }, 'החיבור נעשה: אמון עם איש עסקים אחר'); setPick(false) }}>לתורם או איש עסקים אחר<span className="num text-[11px] opacity-80 ms-1" dir="ltr">+{AL.business.intro.donorTrust}</span></Btn>
          <Btn className="min-h-[44px] text-[13px]" data-testid="intro-mk" onClick={() => { apply({ type: 'CAREER61_ALLY', contactId: ct.id, act: 'intro', target: 'mk' }, 'החיבור נעשה: אמון עם ח"כ'); setPick(false) }}>לח"כ שהוא תומך<span className="num text-[11px] opacity-80 ms-1" dir="ltr">+{AL.business.intro.mkTrust}</span></Btn></div>}</div>}
      {ct.cat === 'business' && dm && <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-2.5 grid gap-2" data-testid="biz-demand"><p className="text-[12px] flex items-start gap-1.5"><TriangleAlert size={14} className="shrink-0 mt-0.5 text-amber-300" aria-hidden /><span><b>דרישה פתוחה:</b> {dm.text}. (תוקף: עוד <span className="num" dir="ltr">{Math.max(0, AL.business.demandExpireMonths - (k.month - dm.month))}</span> חודשים)</span></p>
        <div className="grid grid-cols-2 gap-1.5"><Btn variant="primary" className="min-h-[44px] text-[13px]" data-testid="demand-accept" onClick={() => apply({ type: 'CAREER61_ALLY', contactId: ct.id, act: 'accept' }, 'נענית לדרישה')}>להיענות<span className="text-[10px] opacity-80 ms-1">סיכון קל לאמון הציבור</span></Btn>
          <Btn className="min-h-[44px] text-[13px]" data-testid="demand-refuse" onClick={() => apply({ type: 'CAREER61_ALLY', contactId: ct.id, act: 'refuse' }, 'הדרישה נדחתה')}>לדחות<span className="num text-[11px] opacity-80 ms-1" dir="ltr">{AL.business.refuseTrust}</span></Btn></div></div>}
      {ct.cat === 'business' && rel >= AL.business.big.minTrust && <Btn className="min-h-[44px] text-[13px]" data-testid="biz-big" disabled={bigCd > 0} onClick={() => apply({ type: 'CAREER61_ALLY', contactId: ct.id, act: 'big' }, `התקבלה תרומה גדולה (₪${AL.business.big.funds}K)`)}><HandCoins size={15} aria-hidden />בקש תרומה חד-פעמית גדולה{bigCd > 0 ? <span className="text-[11px] whitespace-nowrap">עוד <span className="num" dir="ltr">{bigCd}</span> חודשים</span> : <span className="num text-[11px] opacity-80" dir="ltr">₪{AL.business.big.funds}K</span>}</Btn>}
    </section>)
}
/** "תרומת הקשרים החודש": what allied contacts paid at the last month turn */
function AllySummaryRow() {
  const { game: g } = useGame(); const m = g.career61?.ally?.last; const items = m ? allySummaryItems(m) : []
  return (
    <div className="rounded-xl border border-line bg-[#131c31] p-2.5 grid gap-1.5" data-testid="ally-summary">
      <b className="text-xs flex items-center gap-1.5"><Handshake size={14} className="text-sky-300" aria-hidden />תרומת הקשרים החודש<span className="text-[11px] text-tx2 font-normal">· <span className="num" dir="ltr">{m?.allies ?? 0}</span> בעלי ברית</span></b>
      {items.length ? <ul className="flex flex-wrap gap-1.5">{items.map(([l, v]) => <li key={l} className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 min-h-[24px] inline-flex items-center gap-1 text-[11px] whitespace-nowrap">{l}<span dir="ltr" className="num font-bold">{v}</span></li>)}</ul> : <p className="text-[11px] text-tx2">עוד אין תרומה. הגיעו לאמון 50+ עם איש קשר כדי להתחיל.</p>}
    </div>)
}

/** direct recruitment of a public figure: open at ANY trust level, the odds are shown before the offer */
function RecruitPanel({ ct, onClose }: { ct: Contact; onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const st = recruitContactState(g, ct.id); const canAct = k.actionsLeft > 0 && !g.career!.legacy
  const [tier, setTier] = useState<'top' | 'realistic' | 'list'>('realistic')
  if (st === 'ineligible') return <div className="rounded-xl border border-line p-3 flex gap-2 text-xs text-tx2" data-testid="recruit-locked-real"><Lock size={14} className="shrink-0 mt-0.5" aria-hidden /><span>{ct.declineKnessetRecruitment ? 'בעולם המשחק הדמות נשארת בתפקידה ואי אפשר לגייס אותה לכנסת.' : 'אי אפשר להציע לדמות הזו מקום ברשימה.'}</span></div>
  if (st === 'done') return <div className="rounded-xl border border-emerald-500/40 p-3 text-sm text-emerald-300 flex gap-1.5" data-testid="recruit-done"><Check size={16} aria-hidden />ברשימת המפלגה</div>
  if (st === 'notLeader') return <div className="rounded-xl border border-line p-3 text-xs text-tx2 flex gap-1.5" data-testid="recruit-notleader"><Lock size={14} className="shrink-0 mt-0.5" aria-hidden />הצעת מקום ברשימה נפתחת כשתעמדו בראש מפלגה (גם מחוץ לכנסת).</div>
  const cd = recruitCooldownLeft(g, ct.id); const odds = recruitContactChance(g, ct.id, tier)
  return (
    <div className="rounded-xl border border-amber-400/60 bg-amber-400/5 p-3 grid gap-2" data-testid="recruit-box">
      <b className="text-sm flex items-center gap-1.5"><UserPlus size={16} aria-hidden />הצע הצטרפות למפלגה</b>
      <p className="text-[11px] text-tx2 leading-snug">פתוח בכל רמת אמון. אמון גבוה וקרבה אידיאולוגית מעלים את הסיכוי, ומקום בכיר יותר מושך יותר. פעולה אחת בחודש.</p>
      <div role="radiogroup" aria-label="סוג המקום" className="grid gap-1.5">{RECRUIT_TIERS.map(tr => { const pc = recruitContactChance(g, ct.id, tr).pct; return (
        <button key={tr} type="button" role="radio" aria-checked={tier === tr} data-testid={`recruit-tier-${tr}`} onClick={() => setTier(tr)} className={`min-h-[48px] rounded-lg border px-3 text-start flex items-center justify-between gap-2 text-[13px] font-bold ${tier === tr ? 'border-amber-400 bg-amber-400/15' : 'border-line bg-black/20'}`}><span>{PL.recruit.tiers[tr].label}</span><span className="num" dir="ltr">{pc}%</span></button>) })}</div>
      <details className="text-[11px] text-tx2" data-testid="recruit-factors"><summary className="min-h-[32px] flex items-center cursor-pointer">למה הסיכוי הזה?</summary><ul className="grid gap-0.5 mt-1">{odds.factors.map((f, i) => <li key={i}>{f}</li>)}</ul></details>
      {cd > 0 && <p className="text-xs text-amber-300" data-testid="recruit-cd">הדמות דחתה לאחרונה. אפשר שוב בעוד <span className="num" dir="ltr">{cd}</span> חודשים.</p>}
      <Btn variant="primary" className="min-h-[48px] !bg-amber-400 !text-slate-950 !border-amber-400" disabled={!canAct || cd > 0} data-testid="recruit-offer" onClick={() => { apply({ type: 'CAREER61_RECRUIT_CONTACT', contactId: ct.id, tier }); onClose() }}><UserPlus size={16} aria-hidden />הצע הצטרפות למפלגה ({odds.pct}%)</Btn>
      {!canAct && <p className="text-[11px] text-amber-300">אין פעולות החודש.</p>}
    </div>)
}

function Dossier({ ct, onClose }: { ct: Contact; onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!
  const cat = catOf(ct.cat); const rel = crmRel(g, ct.id); const R = CC.recruit
  const left = callsLeft(g); const canAct = k.actionsLeft > 0 && !c.legacy
  const met = k.crm?.lastMeet[ct.id] === k.month; const rs = recruitState(g, ct.id)
  const hist = k.crm?.hist?.[ct.id] ?? []
  const cap = nationOf(g).capital; const next = [[R.trust, 'גיוס לרשימה'], [R.support, 'תמיכה פעילה'], [R.ally, 'בעל ברית אסטרטגי']].find(([v]) => rel < (v as number)) as [number, string] | undefined
  const gn = gains(g, ct); const callD = gn.callR; const meetD = gn.meetR
  const fxLabel = { reputation: 'מוניטין', network: 'קשרים', localStanding: 'מעמד מקומי' } as Record<string, string>
  return (
    <Modal open onClose={onClose} title={<span className="flex items-center gap-2"><cat.icon size={18} strokeWidth={1.75} style={{ color: cat.color }} aria-hidden />{ct.name}</span>}>
      <div className="grid gap-3" data-testid="dossier"><div className="mx-auto -mt-2 w-10 h-1 rounded-full bg-slate-600" aria-hidden />
        <p className="text-sm text-tx2">{ct.cat === 'journalist' ? ct.role : `${ct.role} · ${ct.sector}`} · {ct.real ? TAG_REAL : 'בדיוני'}</p>
        {ct.ideology && <p className="text-[12px] text-tx2" data-testid="ideology"><b className="font-semibold">אידיאולוגיה ורקע: </b>{ct.ideology}{ct.age ? ` · גיל משוער ${ct.age}` : ''}{ct.statusChecked === false ? ' · מעמד לפי מידע עד אמצע 2026' : ''}</p>}
        {ct.politicalAffinity && <p className="text-[11px] text-tx2" data-testid="affinity">שיוך מפלגתי (לא מאומת): {ct.politicalAffinity}</p>}
        {ct.real && <p className="text-[11px] text-tx2 border border-line rounded-lg p-2" data-testid="satire-note">{SATIRE}. הפרטים הם שיוך מהמפרט ולא אומתו (verified:false).</p>}
        <Trust rel={rel} big />
        <ul className="grid gap-1.5 text-[12px]" aria-label="אבני דרך">{([[R.trust, 'גיוס לרשימה', 'bg-amber-400'], [R.support, 'תמיכה פעילה', 'bg-emerald-400'], [R.ally, 'בעל ברית אסטרטגי', 'bg-violet-400']] as [number, string, string][]).map(([v, l, col]) =>
          <li key={v} className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${col}`} aria-hidden /><span className="num" dir="ltr">{v}</span><span>{l}</span>{rel >= v ? <Check size={12} className="text-emerald-300" aria-hidden /> : <span className="text-tx2">· עוד {Math.ceil(v - rel)} נק׳</span>}</li>)}</ul>
        {next && <p className="text-xs text-tx2" data-testid="remaining">היעד הבא: {next[1]} (עוד {Math.ceil(next[0] - rel)} נק׳)</p>}
        <div className="grid gap-1 text-sm"><div><span className="text-tx2">רוצה: </span>{ct.want}</div><div><span className="text-tx2">מה ישכנע: </span>{ct.persuade}</div></div>
        <AllyCard ct={ct} />
        <div className="grid grid-cols-2 gap-2 text-xs" data-testid="preview"><div className="rounded-lg border border-line p-2">שיחה: <b><Delta value={callD} /></b> אמון<br /><span className="text-tx2">חינם, {left} נותרו</span></div><div className="rounded-lg border border-line p-2">פגישה: <b><Delta value={meetD} /></b> אמון<br /><span className="text-tx2">פעולה אחת, +{P67.crm.meetNetwork} קשרים</span></div></div>
        <div><h4 className="text-xs font-bold text-tx2 mb-1">היסטוריית קשר</h4>
          {hist.length === 0 ? <p className="text-xs text-tx2" data-testid="hist-empty">עוד לא היה קשר.</p> :
            <ul className="grid gap-1 text-xs" data-testid="hist">{hist.map((h, i) => <li key={i} className="flex justify-between border-b border-line/50 pb-1"><span>{h.t === 'call' ? 'שיחת טלפון' : h.t === 'meet' ? 'פגישה' : 'שוריין ברשימה'}</span><span className="text-tx2">חודש {h.m}{h.d ? ` · +${h.d} אמון` : ''}</span></li>)}</ul>}</div>
        {ct.real || ct.isRealPerson ? <RecruitPanel ct={ct} onClose={onClose} /> : <>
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
        </>}
        <div className="sticky bottom-0 grid grid-cols-2 gap-2 bg-[#131c31] pt-2 pb-1" data-testid="dossier-actions">
          <Btn className="min-h-[48px]" style={{ minHeight: 48 }} disabled={left <= 0} onClick={() => apply({ type: 'CAREER61_CRM', contactId: ct.id, act: 'call' })}><Phone size={14} aria-hidden />שיחה (חינם)</Btn>
          <Btn variant="primary" className="min-h-[48px]" style={{ minHeight: 48 }} disabled={met} onClick={() => useRoom.getState().open(ct.id)}><CalendarCheck size={14} aria-hidden />{met ? 'נפגשתם החודש' : 'פגישה (פעולה)'}</Btn>
        </div>
      </div>
    </Modal>)
}

function PeopleTab({ outlet, onOutlet }: { outlet: string | null; onOutlet: (o: string | null) => void }) {
  const { game: g } = useGame(); const k = g.career61!
  const [cat, setCat] = useState('all'); const [q, setQ] = useState(''); const [open, setOpen] = useState<string | null>(null); const [exp, setExp] = useState<string | null>(null); const [pr, setPr] = useState<'ready' | 'attention' | null>(null)
  const ready = useGame(s => s.ready)
  const left = callsLeft(g); const total = P67.crm.callsPerMonth
  const all = useMemo(() => contactsOf(g), [g])
  const counts = useMemo(() => { const m: Record<string, number> = { all: all.length }; for (const x of all) m[x.cat] = (m[x.cat] ?? 0) + 1; return m }, [all])
  const nq = q.trim()
  const relOfC = (id: string) => crmRel(g, id)
  const base = all.filter(x => (cat === 'all' || x.cat === cat) && (!outlet || x.outletId === outlet) && (!nq || `${x.name} ${x.role} ${x.sector} ${x.subGroup ?? ''} ${x.ideology ?? ''} ${x.city ?? ''} ${x.outletName ?? ''} ${x.beat ?? ''}`.includes(nq)))
  const nReady = base.filter(x => relOfC(x.id) >= PRIORITY.ready).length; const nAttn = base.filter(x => relOfC(x.id) < PRIORITY.attention).length
  const list = base.filter(x => pr === 'ready' ? relOfC(x.id) >= PRIORITY.ready : pr === 'attention' ? relOfC(x.id) < PRIORITY.attention : true)
    .map((x, i) => ({ x, i })).sort((a, b) => relOfC(b.x.id) - relOfC(a.x.id) || a.i - b.i).map(o => o.x) // ready-to-recruit / highest trust first, stable
  const meetsDone = Object.values(k.crm?.lastMeet ?? {}).filter(m => m === k.month).length
  const ct = all.find(x => x.id === open)
  return (
    <div className="grid gap-3 pb-28" data-testid="crm">
      <div className="flex items-center justify-between gap-2 text-xs" data-testid="crm-strip">
        <span className="flex items-center gap-2"><span className="text-tx2">שיחות חינם:</span><b className="num" dir="ltr" data-testid="calls-left">{left}/{total}</b>
          <span className="flex gap-1" aria-hidden>{Array.from({ length: total }, (_, i) => <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < left ? 'bg-sky-400' : 'bg-slate-700'}`} />)}</span></span>
        <span className="stat-chip" data-testid="meets-done">פגישות: {meetsDone} פעולות</span>
      </div>
      <AllySummaryRow />
      <label className="relative block"><Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2" aria-hidden />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="חיפוש לפי שם, תפקיד, תחום או אידיאולוגיה..." aria-label="חיפוש אנשי קשר" data-testid="crm-search" className="w-full min-h-[44px] rounded-xl border border-line bg-black/20 ps-9 pe-10 text-sm" />
        {q && <button type="button" className="absolute top-1/2 -translate-y-1/2 end-1 w-10 h-10 grid place-items-center text-tx2" aria-label="נקה חיפוש" data-testid="crm-search-clear" onClick={() => setQ('')}><X size={16} aria-hidden /></button>}</label>
      <div className="relative">
        <div className="chip-scroll pe-8" role="tablist" aria-label="סוג איש קשר" data-testid="crm-cats">{CATS.map(cc => { const I = cc.icon; const on = cat === cc.id; return (
          <button key={cc.id} type="button" role="tab" aria-selected={on} data-testid={`crm-cat-${cc.id}`} onClick={() => setCat(cc.id)} className={`shrink-0 min-h-[40px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 ${on ? 'text-slate-950' : 'bg-black/20 border-line text-tx'}`} style={on ? { background: cc.color, borderColor: cc.color } : undefined}>
            <I size={14} strokeWidth={1.75} style={on ? undefined : { color: cc.color }} aria-hidden />{cc.label}<span className="num opacity-80">{counts[cc.id] ?? 0}</span></button>) })}</div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden data-testid="crm-fade" />
      </div>
      {outlet && <button type="button" className="min-h-[44px] px-3 rounded-full border border-sky-500/50 bg-sky-500/10 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 justify-self-start" data-testid="outlet-filter" onClick={() => onOutlet(null)}><X size={14} aria-hidden />{MEDIA_OUTLETS.find(o => o.id === outlet)?.name}</button>}
      <div className="flex flex-wrap gap-2" data-testid="crm-priority">
        <button type="button" aria-pressed={pr === 'ready'} data-testid="pr-ready" onClick={() => setPr(pr === 'ready' ? null : 'ready')} className={`min-h-[44px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${pr === 'ready' ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200' : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'}`}><i className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden />מוכנים לגיוס · <span className="num">{nReady}</span></button>
        <button type="button" aria-pressed={pr === 'attention'} data-testid="pr-attn" onClick={() => setPr(pr === 'attention' ? null : 'attention')} className={`min-h-[44px] px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${pr === 'attention' ? 'bg-amber-400/25 border-amber-300 text-amber-200' : 'bg-amber-400/10 border-amber-400/40 text-amber-300'}`}><i className="w-2 h-2 rounded-full bg-amber-400" aria-hidden />דורשים טיפול · <span className="num">{nAttn}</span></button>
      </div>
      <RivalsCard />
      {!ready && <ContactSkeleton />}
      {ready && list.length === 0 && <div className="card p-5 grid gap-3 justify-items-center text-center" data-testid="crm-empty">
        <span className="w-14 h-14 rounded-full grid place-items-center border border-sky-500/40 bg-sky-500/10 text-sky-300" aria-hidden><SearchX size={26} strokeWidth={1.75} /></span>
        <b className="text-base">{nq ? `לא נמצאו אנשי קשר עבור "${nq}"` : 'לא נמצאו אנשי קשר'}</b>
        <p className="text-sm text-tx2">נסו לחפש לפי תפקיד, עיר או גוף, או אפסו את הסינון.</p>
        <Btn className="min-h-[44px]" data-testid="crm-reset" onClick={() => { setQ(''); setCat('all'); setPr(null); onOutlet(null) }}><RotateCcw size={14} aria-hidden />נקה חיפוש</Btn></div>}
      {ready && list.map(x => <ContactCard key={x.id} ct={x} open={exp === x.id} onToggle={() => setExp(exp === x.id ? null : x.id)} onDossier={() => setOpen(x.id)} />)}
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

function OrgTab({ onOutlet }: { onOutlet: (o: string) => void }) {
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
    <div className="grid gap-3 pb-28" data-testid="org-tab">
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
      <section className="grid gap-2 mt-2" data-testid="outlets" aria-label="כלי תקשורת">
        <h3 className="font-extrabold text-sm inline-flex items-center gap-1.5"><Radio size={16} strokeWidth={1.75} className="text-sky-300" aria-hidden />כלי תקשורת <span className="num text-tx2 font-normal">{MEDIA_OUTLETS.length}</span></h3>
        {(['tv', 'paper', 'radio', 'sectoral'] as const).map(kind => <div key={kind} className="grid gap-1.5"><span className="text-[11px] text-tx2">{OUTLET_KIND_LABEL[kind]}</span>
          {MEDIA_OUTLETS.filter(o => o.kind === kind).map(o => { const n = contactsOf(g).filter(c => c.outletId === o.id).length
            return <div key={o.id} className="card p-2.5 flex items-center gap-2" data-testid="outlet-card"><span className="w-8 h-8 rounded-lg grid place-items-center border border-sky-500/30 bg-sky-500/10 text-sky-300 shrink-0" aria-hidden><Mic size={16} strokeWidth={1.75} /></span>
              <span className="min-w-0 flex-1"><b className="block text-[14px] truncate">{o.name}</b><span className="block text-[11px] text-tx2"><span className="num">{n}</span> עיתונאים ברשימה</span></span>
              <Btn size="sm" className="min-h-[44px] shrink-0" disabled={!n} data-testid="outlet-show" onClick={() => onOutlet(o.id)}>הצג</Btn></div> })}</div>)}
      </section>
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
  const [tab, setTab] = useState<'people' | 'orgs'>('people'); const [outlet, setOutlet] = useState<string | null>(null)
  return (
    <div className="grid gap-3" data-testid="outside-list">
      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="ctab-rail">{([['people', 'אנשי קשר'], ['orgs', 'גופים וארגונים']] as const).map(([id, l]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`ctab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-sm font-bold ${tab === id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{l}</button>)}</div>
      {tab === 'people' ? <PeopleTab outlet={outlet} onOutlet={setOutlet} /> : <OrgTab onOutlet={o => { setOutlet(o); setTab('people') }} />}
    </div>)
}
