import { SECTORS, sectorOf } from '../engine/extras61'
import { useState } from 'react'
import { Gavel, Activity, Anchor, Briefcase, Cpu, Factory, GraduationCap, Handshake, Heart, Lock, MapPin, MessageCircle, MessageSquare, Mic, Music2, Camera, PlayCircle, Flame, Shield, Sprout, Store, TrainFront, Users, AlertTriangle, Landmark, Tv, Globe, Newspaper, Check, Rss, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { netFeed } from '../engine/netfeed'
import { SOC, NETS, canPostOn, followersOf, hotness, regionSupport, siteLock, socialFreeLeft } from '../engine/social'
import { REG, battleOf } from '../engine/regions'
import { tourPick } from '../store/tourPick'
import { SEGMENTS } from '../engine/electorate'
import { FEED, groupSupport } from '../engine/feed'
import { TOUR } from '../engine/missions61'
import { P67, crmRel } from '../engine/phase67'
import { OUTLETS } from '../data/world'
import { ORIENTATION_LABEL, REAL_OUTLETS } from '../data/realMedia'
import { ATTITUDE_LABEL, attitudeTo } from '../engine/media'
import { clamp } from '../utils/misc'

const chip = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap'
const TONE: Record<string, string> = { rose: 'text-rose-300 bg-rose-500/10 border-rose-500/30', emerald: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', sky: 'text-sky-300 bg-sky-500/10 border-sky-500/30', amber: 'text-amber-300 bg-amber-500/10 border-amber-500/30', indigo: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', teal: 'text-teal-300 bg-teal-500/10 border-teal-500/30' }
const badge = (t: string) => `${chip} ${TONE[t]}`
const Ico = ({ I, tone, size = 18 }: { I: LucideIcon; tone: string; size?: number }) => <span className={`w-10 h-10 rounded-xl grid place-items-center border shrink-0 ${TONE[tone]}`} aria-hidden><I size={size} strokeWidth={1.75} /></span>
export const NET_ICON: Record<string, LucideIcon> = { tiktok: Music2, instagram: Camera, youtube: PlayCircle, x: Users }
const KIND_ICON: Record<string, LucideIcon> = { Shield, Anchor, Factory, Store, Activity, Cpu, GraduationCap, TrainFront }
const SEG_ICON: Record<string, [LucideIcon, string]> = { 'sg-secular-urban': [Landmark, 'sky'], 'sg-traditional': [Flame, 'amber'], 'sg-religious-zionist': [Shield, 'indigo'], 'sg-haredi': [Users, 'indigo'], 'sg-arab': [Sprout, 'teal'], 'sg-periphery': [MapPin, 'amber'], 'sg-hightech': [Cpu, 'sky'], 'sg-young': [GraduationCap, 'emerald'] }
const MISSION_ICON: Record<string, LucideIcon> = { AlertTriangle, Handshake, MessageSquare, Briefcase }
const FXL: Record<string, string> = { recognition: 'הכרות', reputation: 'מוניטין', integrity: 'יושרה', localStanding: 'מעמד מקומי', network: 'קשרים', influence: 'השפעה' }

/** "ברשת · פיד פוליטי": deduplicated satirical posts with party-colored avatars and a monthly quick reply. */
export function NetFeed() {
  const { game: g, apply } = useGame(); const k = g.career61!
  const done = k.feedReply === k.month; const [sec, setSec] = useState<string>('הכול')
  const posts = netFeed(g, 8).map((p, i) => ({ ...p, sec: sectorOf(p.text, i) })).filter(p => sec === 'הכול' || p.sec === sec).slice(0, 5)
  return (
    <section aria-label="ברשת" data-testid="net-feed" className="grid gap-2 mt-1">
      <div className="flex items-center justify-between gap-2"><h3 className="font-extrabold text-sm flex items-center gap-1.5"><Rss size={16} strokeWidth={1.75} className="text-accent" aria-hidden />ברשת · פיד פוליטי</h3><span className={`${chip} border-line text-tx2 bg-white/5`}>סאטירי ובדיוני</span></div>
      <div className="flex gap-1.5 overflow-x-auto" role="tablist" aria-label="מגזרי הפיד" data-testid="feed-sectors">{['הכול', ...SECTORS].map(x => <button key={x} type="button" role="tab" aria-selected={sec === x} onClick={() => setSec(x)} className={`min-h-[44px] px-3 rounded-xl border text-xs whitespace-nowrap ${sec === x ? 'border-accent bg-accent/15 font-bold' : 'border-line text-tx2'}`}>{x}</button>)}</div>
      {posts.length === 0 && <p className="text-xs text-tx2">אין פוסטים במגזר הזה החודש.</p>}
      {posts.map((p, i) => (
        <article key={p.id} className="card p-3 grid gap-1.5 stagger" style={{ animationDelay: `${i * 80}ms` }} data-testid="net-post">
          <div className="flex items-center gap-2 min-w-0"><span className="w-9 h-9 rounded-full grid place-items-center font-extrabold text-sm shrink-0 border" style={{ background: `${p.color}26`, borderColor: `${p.color}88`, color: p.color }} aria-hidden>{p.who.trim()[0]}</span>
            <div className="min-w-0 flex-1"><b className="block text-sm truncate">{p.who}</b><span className="block text-[11px] text-tx2 truncate" dir="auto">{p.handle} · {p.party}</span></div><span className="text-tx2 font-black text-sm" aria-hidden>X</span></div>
          <p className="text-sm">{p.text}</p>
          <div className="flex items-center justify-between text-[11px] text-tx2"><span className="flex gap-3"><span className="inline-flex items-center gap-1"><Heart size={12} strokeWidth={1.75} aria-hidden /><bdi dir="ltr">{FOLLOW(p.likes)}</bdi></span><span className="inline-flex items-center gap-1"><MessageCircle size={12} strokeWidth={1.75} aria-hidden /><bdi dir="ltr">{p.replies}</bdi></span></span>
            {i === 0 && <button type="button" className="min-h-[44px] px-3 rounded-full border border-line bg-white/5 text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1" disabled={done} onClick={() => apply({ type: 'CAREER61_FEED_REPLY' })} data-testid="feed-reply"><MessageCircle size={13} aria-hidden />{done ? 'הגבת החודש ✓' : 'הגב'}</button>}</div>
        </article>))}
    </section>)
}
const FOLLOW = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`)

const dockCls = 'fixed inset-x-0 z-30 px-3 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] lg:bottom-0'
const Dock = ({ children }: { children: React.ReactNode }) => <div data-dock className={dockCls}><div className="mx-auto max-w-2xl rounded-2xl border border-line bg-[#0e1526] shadow-[0_-8px_24px_rgba(0,0,0,.45)] p-2.5 grid gap-2">{children}</div></div>

/** סיור בשטח: 4 tabs, a shared modifier and one docked CTA naming the selected target. */
export function TourPage({ onClose }: { onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const canAct = k.actionsLeft > 0 && !c.legacy
  const [tab, setTab] = useState<'region' | 'segment' | 'site' | 'mission'>('region'); const [sel, setSel] = useState<Record<string, string>>(() => { const r = tourPick.region; tourPick.region = ''; return (r ? { region: r } : {}) as Record<string, string> }); const [media, setMedia] = useState(false); const [mayors, setMayors] = useState(false)
  const pick = (id: string) => setSel(s => ({ ...s, [tab]: id }))
  const cur = sel[tab]
  const regs = REG.regions.map(r => ({ r, s: regionSupport(g, r.id) })); const sorted = [...regs].sort((a, b) => b.s.party - a.s.party)
  const badgeOf = (id: string) => { const i = sorted.findIndex(x => x.r.id === id); const n = sorted.length; return i < n / 3 ? ['מעוז', 'sky'] : i >= n * 2 / 3 ? ['פוטנציאל גבוה', 'amber'] : ['מתנדנד', 'emerald'] }
  const tabs = [['region', 'אזורים'], ['segment', 'אוכלוסיות'], ['site', 'אתרים'], ['mission', 'מבצעי שטח']] as const
  let label = 'בחרו יעד לסיור'; let fire: (() => void) | null = null
  if (tab === 'region' && cur) { const r = REG.regions.find(x => x.id === cur)!; label = `יציאה לסיור ב${r.name} (פעולה אחת)`; fire = () => apply({ type: 'CAREER61_VISIT', kind: 'region', id: cur, media }) && onClose() }
  if (tab === 'segment' && cur) { const sg = cur === '_all' ? null : SEGMENTS.find(x => x.id === cur)!; label = sg ? `יציאה למפגש עם ${sg.name} (פעולה אחת)` : 'יציאה לסיור כללי (פעולה אחת)'; fire = () => apply({ type: 'CAREER61_PUBLIC', kind: 'tour', segmentId: sg?.id, media }) && onClose() }
  if (tab === 'site' && cur) { const st = SOC.visit.sites.find(x => x.id === cur)!; label = `יציאה לסיור ב${st.name} (פעולה אחת)`; fire = () => apply({ type: 'CAREER61_VISIT', kind: 'site', id: cur, media }) && onClose() }
  if (tab === 'mission' && cur) { const m = TOUR.missions.find(x => x.id === cur)!; label = 'הפעלת מבצע שטח (פעולה אחת)'; fire = () => (m.mayor ? setMayors(true) : apply({ type: 'CAREER61_MISSION', id: cur }) && onClose()) }
  const seg = (on: boolean) => `min-h-[44px] rounded-xl border text-xs font-bold px-2 ${on ? 'border-accent bg-accent/20 text-tx' : 'border-line text-tx2'}`
  const card = (id: string, on: boolean, children: React.ReactNode, tid?: string, disabled?: boolean) => <button key={id} type="button" disabled={disabled} aria-pressed={on} data-testid={tid} onClick={() => pick(id)} className={`card p-3 text-start flex items-start gap-3 w-full disabled:opacity-55 ${on ? 'border-accent shadow-[0_0_0_1px_rgba(56,189,248,.5)]' : ''}`}>{children}</button>
  return (
    <div className="grid gap-3 pb-56" data-testid="tour-sheet">
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-line p-1" role="tablist" aria-label="סוג סיור">{tabs.map(([id, l]) => <button key={id} role="tab" type="button" aria-selected={tab === id} data-testid={`tour-tab-${id}`} onClick={() => setTab(id)} className={`min-h-[40px] rounded-lg text-[12px] font-bold whitespace-nowrap px-0.5 ${tab === id ? 'bg-accent text-slate-950' : 'text-tx2'}`}>{l}</button>)}</div>
      {tab === 'region' && <div className="grid gap-2" data-testid="tour-regions">{regs.map(({ r, s }) => { const [bl, bt] = badgeOf(r.id); return card(r.id, cur === r.id, <>
        <Ico I={MapPin} tone="amber" /><span className="flex-1 min-w-0 grid gap-1"><span className="flex items-center justify-between gap-2"><b className="text-[15px]">{r.name}</b><b className="text-lg" dir="ltr">{s.party < 0.1 ? '<0.1' : s.party}%</b></span>
          <span className="h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><span className="block h-full bg-accent" style={{ width: `${clamp(s.party * 3, 2, 100)}%` }} /></span>
          <span className="flex items-center gap-1.5 flex-wrap text-[11px] text-tx2">המפלגה שלך באזור: {s.party < 0.1 ? '<0.1' : s.party}%{s.bonus > 0 && <span> · תמיכה אישית +{s.bonus}</span>}<span className={badge(bt)}>{bl}</span>{battleOf(g, r.id).multiplier > 1 && <span className={badge('amber')} data-testid={`tour-mult-${r.id}`}>מכפיל ×{battleOf(g, r.id).multiplier}</span>}</span></span></>, `tour-${r.id}`) })}</div>}
      {tab === 'segment' && <div className="grid gap-2" data-testid="tour-groups">
        {card('_all', cur === '_all', <><Ico I={Users} tone="sky" /><span className="flex-1"><b className="text-[15px] block">סיור כללי</b><span className="text-xs text-tx2">בלי קבוצת יעד</span></span></>, 'tour-general')}
        {SEGMENTS.map(sg => { const gs = groupSupport(g, sg.id); const [I, t] = SEG_ICON[sg.id] ?? [Users, 'sky']; const hot = (FEED.topics[sg.id] ?? '').split(',')[0]; return card(sg.id, cur === sg.id, <>
          <Ico I={I} tone={t} /><span className="flex-1 min-w-0 grid gap-1"><span className="flex items-center justify-between gap-2"><b className="text-[15px]">{sg.name}</b><b className="text-lg" dir="ltr">{gs.total}%</b></span>
            <span className="h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><span className="block h-full bg-accent" style={{ width: `${clamp(gs.total * 2, 2, 100)}%` }} /></span>
            <span className="flex items-center gap-1.5 flex-wrap text-[11px] text-tx2">משקל: {sg.size}%{gs.bonus > 0 && <span>· כולל +{gs.bonus} מסיורים</span>}{hot && <span className={badge('amber')}>נושא חם: {hot}</span>}</span></span></>, `tour-${sg.id}`) })}</div>}
      {tab === 'site' && <div className="grid gap-2" data-testid="tour-sites">{SOC.visit.sites.map(x => { const lock = siteLock(g, x); const kl = SOC.visit.kinds[x.kind]; const I = KIND_ICON[kl.icon] ?? Shield; return card(x.id, cur === x.id, <>
        <Ico I={I} tone="sky" /><span className="flex-1 min-w-0 grid gap-1"><span className="flex items-center justify-between gap-2"><b className="text-[15px]">{x.name}</b><span className={`${chip} border-line text-tx2 bg-white/5`}>{kl.label}</span></span><span className="text-xs text-tx2">{x.blurb}</span>
          <span className="flex gap-1.5 flex-wrap">{Object.entries(x.fx).map(([f, v]) => <span key={f} className={badge('emerald')}>{FXL[f] ?? f} +{v}</span>)}{lock && <span className={badge('rose')}><Lock size={11} aria-hidden />{lock}</span>}</span></span></>, `site-${x.id}`, !!lock) })}
        <p className="text-[11px] text-tx2">הביקורים הם מודל משחקי. המשחק אינו טוען דבר עובדתי על המקומות האלה.</p></div>}
      {tab === 'mission' && <div className="grid gap-2" data-testid="tour-missions">{TOUR.missions.map(m => { const I = MISSION_ICON[m.icon] ?? Briefcase; const poor = !!m.cost && k.funds < m.cost; return card(m.id, cur === m.id, <>
        <Ico I={I} tone={m.tone} /><span className="flex-1 min-w-0 grid gap-1"><b className="text-[15px]">{m.name}</b><span className="text-xs text-tx2">{m.blurb}</span>
          <span className="flex gap-1.5 flex-wrap">{(['reputation', 'recognition', 'integrity', 'localStanding', 'influence', 'network'] as const).map(f => m[f] ? <span key={f} className={badge('emerald')}>{FXL[f]} +{m[f]}</span> : null)}
            {m.crm && <span className={badge('emerald')}>קשר CRM +{m.crm}</span>}{m.regionBonus && <span className={badge('emerald')}>תמיכה אזורית ++</span>}{m.headline && <span className={badge('sky')}>כותרת בחדשות</span>}
            {m.cost && <span className={badge('rose')}>₪{m.cost}K</span>}{m.risk && <span className={badge('amber')}>{m.riskLabel ?? 'סיכון'}</span>}</span></span></>, `mission-${m.id}`, poor) })}</div>}
      <Dock>
        {tab !== 'mission' && <div className="grid grid-cols-2 gap-1.5" data-testid="tour-modifier"><button type="button" className={seg(!media)} aria-pressed={!media} onClick={() => setMedia(false)} data-testid="mod-quiet">מפגש שקט (אמון +)</button><button type="button" className={seg(media)} aria-pressed={media} onClick={() => setMedia(true)} data-testid="mod-media">עם צוות תקשורת (חשיפה ++ · סיכון)</button></div>}
        <Btn variant="primary" className="min-h-[48px] font-extrabold" disabled={!canAct || !fire} onClick={() => fire?.()} data-testid="tour-go"><MapPin size={16} aria-hidden />{label}</Btn>
      </Dock>
      {mayors && <Modal open onClose={() => setMayors(false)} title="סיור משותף עם ראש עיר"><div className="grid gap-2" data-testid="mayor-sheet">{P67.contacts.filter(x => x.cat === 'mayor').map(m => <button key={m.id} type="button" className="card p-3 text-start min-h-[56px]" onClick={() => { if (apply({ type: 'CAREER61_MISSION', id: 'mayor', mayorId: m.id })) { setMayors(false); onClose() } }}><b className="block text-sm">{m.name}</b><span className="text-[11px] text-tx2">{m.role} · יחסים {crmRel(g, m.id)}</span></button>)}</div></Modal>}
    </div>)
}

/** רשתות חברתיות: 2×2 platform grid, composer, live forecast and the last post. */
export function SocialPage({ onClose }: { onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const canAct = k.actionsLeft > 0 && !c.legacy
  const [net, setNet] = useState('x'); const [fmtId, setFmtId] = useState(''); const [topic, setTopic] = useState(Object.keys(SOC.topics)[0])
  const n = SOC.networks[net]; const can = canPostOn(g, net); const fmt = fmtId && n.formats[fmtId] ? fmtId : Object.keys(n.formats)[0]; const f = n.formats[fmt]
  const m0 = f.mult * (1 + hotness(g, topic) * n.hotBonus); const exp = Math.round(n.recognition * m0 * 10) / 10; const fol = Math.round(n.followers * 0.06 * m0); const risk = n.backfire * f.risk
  const riskL = risk < 0.1 ? 'נמוך' : risk < 0.2 ? 'בינוני' : 'גבוה'; const free = socialFreeLeft(g)
  const last = (k.posts ?? [])[0]; const NI = (id: string) => NET_ICON[id] ?? Users
  return (
    <div className="grid gap-3 pb-28" data-testid="social-sheet">
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="רשת">{NETS.map(id => { const nn = SOC.networks[id]; const cp = canPostOn(g, id); const I = NI(id); const locked = !cp.ok && /הכרות/.test(cp.why)
        return <button key={id} role="tab" type="button" aria-selected={net === id} data-testid={`net-${id}`} onClick={() => { setNet(id); setFmtId('') }} className={`card p-2.5 text-start min-h-[64px] flex items-center gap-2.5 ${net === id ? 'border-accent shadow-[0_0_0_1px_rgba(56,189,248,.5)]' : ''} ${locked ? 'opacity-60' : ''}`}>
          <span className="w-9 h-9 rounded-xl grid place-items-center border border-line bg-white/5 shrink-0 font-black" aria-hidden>{id === 'x' ? 'X' : <I size={18} strokeWidth={1.75} />}</span>
          <span className="min-w-0"><b className="block text-sm">{nn.label}</b><span className="block text-[11px] text-tx2 truncate">{locked ? <><Lock size={10} className="inline" aria-hidden /> דורש הכרות {nn.needRecognition}+</> : `${followersOf(g, id).toLocaleString('he-IL')} עוקבים${!cp.ok && cp.why ? ' · ' + cp.why : ''}`}</span></span></button> })}</div>
      <div className="card p-3 grid gap-2.5">
        <p className="text-xs text-tx2">{n.blurb}</p>
        <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="פורמט">{Object.entries(n.formats).map(([id, ff]) => <button key={id} type="button" role="radio" aria-checked={fmt === id} data-testid={`fmt-${id}`} onClick={() => setFmtId(id)} className={`min-h-[44px] rounded-xl border text-[12px] font-bold px-1 leading-tight ${fmt === id ? 'border-accent bg-accent text-slate-950' : 'border-line text-tx2'}`}>{ff.label}</button>)}</div>
        <label className="grid gap-1 text-xs text-tx2">נושא<select aria-label="נושא" className="input min-h-[44px]" value={topic} onChange={e => setTopic(e.target.value)}>{Object.entries(SOC.topics).map(([id, l]) => <option key={id} value={id}>{l}{hotness(g, id) > 0.5 ? ' · נושא חם' : ''}</option>)}</select></label>
        <div className="flex gap-1.5 flex-wrap" data-testid="forecast-chips"><span className={badge('emerald')}>חשיפה +{exp}</span><span className={badge('sky')}>עוקבים +{fol}</span><span className={badge(risk < 0.1 ? 'emerald' : risk < 0.2 ? 'amber' : 'rose')}>סיכון סערה: {riskL}</span></div>
        <Btn variant="primary" className="min-h-[48px] font-extrabold" data-testid="social-post" disabled={(!canAct && !free) || !can.ok} onClick={() => { if (apply({ type: 'CAREER61_SOCIAL', net, format: fmt, topic })) onClose() }}>{can.ok ? (free ? 'פרסום (חינם החודש)' : 'פרסום (פעולה אחת)') : can.why}</Btn>
      </div>
      <section className="card p-3 grid gap-1.5" data-testid="last-post"><div className="flex items-center justify-between"><b className="text-sm">הפוסט האחרון שלך</b>{last?.net && (() => { const I = NI(last.net); return <I size={16} strokeWidth={1.75} className="text-tx2" aria-hidden /> })()}</div>
        {last ? <><p className="text-sm">{last.text}</p><div className="flex items-center gap-3 text-[11px] text-tx2"><span className="inline-flex items-center gap-1"><Heart size={12} aria-hidden /><bdi dir="ltr">{FOLLOW(last.likes)}</bdi></span><span className={badge('emerald')}>עוקבים +</span></div></> : <p className="text-xs text-tx2">עדיין לא פרסמת החודש · הפוסט הראשון בחינם</p>}</section>
    </div>)
}

/** ראיון בתקשורת: filters, outlet cards with exposure bars and stance pills, docked style + launch panel. */
export function InterviewPage({ onClose, initial }: { onClose: () => void; initial?: string }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const canAct = k.actionsLeft > 0 && !c.legacy
  const list = OUTLETS.filter(o => o.reach >= SOC.interview.bigReach)
  const [out, setOut] = useState(initial ?? ''); const [tone, setTone] = useState('calm'); const [flt, setFlt] = useState<'all' | 'tv' | 'site' | 'paper'>('all')
  const kindOf = (m: string) => (/טלוויז/.test(m) ? 'tv' : /אתר|דיגיטל/.test(m) ? 'site' : /עיתון|דפוס/.test(m) ? 'paper' : 'site')
  const shown = list.filter(o => flt === 'all' || kindOf(o.medium) === flt)
  const stance = (o: typeof list[number]) => { const a = attitudeTo(g, REAL_OUTLETS.find(x => x.id === o.id)!); return a === 'hostile' ? ['rose', ATTITUDE_LABEL[a]] : a === 'friendly' ? ['emerald', ATTITUDE_LABEL[a]] : ['sky', ATTITUDE_LABEL[a]] }
  const sel = list.find(o => o.id === out); const st = sel ? attitudeTo(g, REAL_OUTLETS.find(x => x.id === sel.id)!) : null
  const T = SOC.interview.tones[tone]; const gaffe = sel ? (st === 'hostile' ? 0.35 : 0.15) * T.gaffeMult : 0
  return (
    <div className="grid gap-3 pb-64" data-testid="interview-sheet">
      <div className="flex gap-1.5 overflow-x-auto" role="tablist" aria-label="סוג כלי">{([['all', 'הכול'], ['tv', 'טלוויזיה'], ['site', 'אתרים'], ['paper', 'עיתונות']] as const).map(([id, l]) => <button key={id} type="button" role="tab" aria-selected={flt === id} onClick={() => setFlt(id)} className={`min-h-[40px] px-4 rounded-full border text-xs font-bold whitespace-nowrap ${flt === id ? 'bg-accent text-slate-950 border-accent' : 'border-line text-tx2'}`}>{l}</button>)}</div>
      <div className="grid gap-2" role="radiogroup" aria-label="ערוץ">{shown.map(o => { const I = kindOf(o.medium) === 'tv' ? Tv : kindOf(o.medium) === 'paper' ? Newspaper : Globe; const [tn, tl] = stance(o); const on = out === o.id
        return <button key={o.id} type="button" role="radio" aria-checked={on} data-testid={`iv-${o.id}`} onClick={() => setOut(o.id)} className={`card p-3 text-start grid gap-1.5 ${on ? 'border-accent shadow-[0_0_0_1px_rgba(56,189,248,.5)]' : ''}`}>
          <span className="flex items-center gap-2.5"><span className="w-9 h-9 rounded-xl grid place-items-center border border-line bg-white/5 shrink-0" aria-hidden><I size={18} strokeWidth={1.75} /></span><span className="flex-1 min-w-0"><b className="block text-[15px]">{o.name}</b><span className="block text-[11px] text-tx2">{o.medium} · {ORIENTATION_LABEL[o.orientation]}</span></span>{on && <Check size={18} className="text-accent shrink-0" aria-hidden />}<span className={badge(tn)}>{tl}</span></span>
          <span className="flex items-center gap-2 text-[11px] text-tx2"><span className="w-14 shrink-0">חשיפה: {o.reach}</span><span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><span className="block h-full bg-accent" style={{ width: `${o.reach}%` }} /></span></span></button> })}</div>
      <Dock>
        <div className="flex items-center justify-between gap-2"><b className="text-sm truncate">סגנון הראיון{sel ? ` · ${sel.name}` : ''}</b><span className="flex gap-1 shrink-0"><span className={badge('emerald')}>אמון +</span><span className={badge(gaffe < 0.15 ? 'sky' : gaffe < 0.3 ? 'amber' : 'rose')}>סיכון {gaffe < 0.15 ? 'נמוך' : gaffe < 0.3 ? 'בינוני' : 'גבוה'}</span></span></div>
        <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="סגנון">{Object.entries(SOC.interview.tones).map(([id, t]) => <button key={id} type="button" role="radio" aria-checked={tone === id} data-testid={`tone-${id}`} onClick={() => setTone(id)} className={`min-h-[44px] rounded-xl border text-[12px] font-bold px-1 leading-tight ${tone === id ? 'border-accent bg-accent text-slate-950' : 'border-line text-tx2'}`}>{t.label}</button>)}</div>
        <Btn variant="primary" className="min-h-[48px] font-extrabold" data-testid="interview-go" disabled={!canAct || !out} onClick={() => { if (apply({ type: 'CAREER61_PUBLIC', kind: 'interview', outletId: out, tone })) onClose() }}><Mic size={16} aria-hidden />יציאה לראיון (פעולה אחת)</Btn>
      </Dock>
    </div>)
}


const GOALS = [['bill', 'קידום חוק שלך', Gavel, 'sky'], ['pressure', 'הפעלת לחץ על יריב/קואליציה', Flame, 'amber'], ['image', 'חיזוק תדמית מאחורי הקלעים', Heart, 'emerald']] as const
/** background briefing / leak to a journalist: bottom sheet (goal + real outlet + trade-offs). One action. */
export function BriefSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const canAct = k.actionsLeft > 0 && !g.career!.legacy
  const [goal, setGoal] = useState<'bill' | 'pressure' | 'image'>('bill'); const [out, setOut] = useState('')
  return (
    <Modal open={open} onClose={onClose} title="תדרוך / הדלפה לעיתונאי">
      <div className="grid gap-3" data-testid="brief-sheet">
        <p className="text-xs text-tx2">שיחה "שלא לייחוס" עם עיתונאי. פעולה אחת בחודש.</p>
        <div className="grid gap-1.5" role="radiogroup" aria-label="מטרה">{GOALS.map(([id, l, I, t]) => <button key={id} type="button" role="radio" aria-checked={goal === id} data-testid={`brief-${id}`} onClick={() => setGoal(id)} className={`card p-2.5 flex items-center gap-2.5 min-h-[48px] text-start ${goal === id ? 'border-accent shadow-[0_0_0_1px_rgba(56,189,248,.5)]' : ''}`}><Ico I={I} tone={t} size={16} /><b className="text-sm flex-1">{l}</b></button>)}</div>
        <div className="grid gap-1.5 max-h-[34vh] overflow-y-auto" role="radiogroup" aria-label="ערוץ">{REAL_OUTLETS.slice(0, 12).map(o => <button key={o.id} type="button" role="radio" aria-checked={out === o.id} data-testid={`brief-o-${o.id}`} onClick={() => setOut(o.id)} className={`card p-2.5 min-h-[44px] text-start text-sm font-bold ${out === o.id ? 'border-accent shadow-[0_0_0_1px_rgba(56,189,248,.5)]' : ''}`}>{o.name}</button>)}</div>
        <div className="flex flex-wrap gap-1.5" data-testid="brief-chips"><span className={badge('emerald')}>השפעה +{TOUR.brief.influence}</span><span className={badge('sky')}>כותרת בחדשות</span><span className={badge('amber')}><AlertTriangle size={12} aria-hidden />סיכון חשיפת מקור</span></div>
        <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || !out} data-testid="brief-go" onClick={() => { if (apply({ type: 'CAREER61_BRIEF', goal, outletId: out })) onClose() }}>בצע תדרוך · פעולה 1</Btn>
      </div>
    </Modal>)
}
