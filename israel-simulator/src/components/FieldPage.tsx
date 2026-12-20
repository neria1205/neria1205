import { useState, type ReactNode } from 'react'
import { Briefcase, ChevronDown, Clock, Coins, FileText, Flag, Flame, Gavel, GraduationCap, Handshake, Heart, HeartHandshake, Home, Landmark, Megaphone, MapPin, Mic, Scale, ScrollText, Shield, TrendingUp, UserPlus, Users, type LucideIcon } from 'lucide-react'
import { Badge, Btn, Modal } from './ui'
import { C61, type Act61 } from '../engine/career61'
import { DLY, FX_HE, splitFx } from '../engine/delayed'
import { FLD, activeCrisis, fieldBlocked, isMkNow, petitionPace, type FieldId } from '../engine/field61'
import { REG } from '../engine/regions'
import { useGame } from '../store/gameStore'
import { BioHintPills } from './BioTraits'
import type { GameState } from '../types'

/** "שטח ופעילות ציבורית": its own category on the month screen. Flagship (background) action + three segmented tabs. */
type Tone = 'up' | 'down' | 'warn' | 'mute'
const Tag = ({ tone, children, dashed }: { tone: Tone; children: ReactNode; dashed?: boolean }) => <span className={`stat-chip ${dashed ? 'border-dashed' : ''} ${tone === 'up' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40' : tone === 'down' ? 'bg-red-500/10 text-red-300 border-red-500/40' : tone === 'warn' ? 'bg-amber-500/10 text-amber-300 border-amber-500/40' : 'bg-white/5 text-tx2 border-line'}`}>{children}</span>
const fxTags = (m: Record<string, number>, money?: number, delayed?: boolean) => <>{Object.entries(m).map(([key, v]) => <Tag key={key} tone={v >= 0 ? 'up' : 'down'} dashed={delayed}>{FX_HE[key] ?? key} {v >= 0 ? '+' : '−'}{Math.abs(v)}</Tag>)}{!!money && <Tag tone={money > 0 ? 'up' : 'down'} dashed={delayed}>כסף {money > 0 ? '+' : '−'}{Math.abs(money)}</Tag>}</>
const COLORS = { orange: 'text-orange-300 bg-orange-500/10 border-orange-500/30', green: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', sky: 'text-sky-300 bg-sky-500/10 border-sky-500/30', indigo: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30' }
const IconBox = ({ Icon, tone }: { Icon: LucideIcon; tone: keyof typeof COLORS }) => <span className={`w-12 h-12 rounded-xl grid place-items-center border shrink-0 ${COLORS[tone]}`} aria-hidden><Icon size={24} /></span>
const BG_ICON: Record<string, LucideIcon> = { law: Scale, military: Shield, economist: TrendingUp, media: Mic, activism: Megaphone, business: Briefcase, local: Landmark, academia: GraduationCap }
const BG_DESC: Record<string, string> = {
  bgSecurityBriefing: 'תדריך לתקשורת שמציג את הניסיון הביטחוני שלכם.', bgLocalTour: 'סבב ברשויות ובקהילות שמחזק מעמד מקומי.', bgColumn: 'טור בולט בעיתון שמעלה הכרות ומוניטין.', bgPolicyPaper: 'נייר מדיניות מקצועי שמגדיל השפעה ומוניטין.',
  bgFundraiser: 'ערב תרומות שמרחיב את רשת הקשרים ומכניס כסף.', bgCampaign: 'מהלך דגל רחב היקף שמעלה הכרות ומוניטין עכשיו ובעוד חודשיים.', bgLegalOpinion: 'חוות דעת משפטית שמחזקת השפעה ומוניטין.', bgEconBrief: 'ניתוח תקציב לתקשורת שמחזק מוניטין והכרות.',
}
interface Def { id: FieldId; title: string; desc: string; Icon: LucideIcon; tone: keyof typeof COLORS; tags: [Tone, string][]; cta: string; pick?: 'region' | 'topic' | 'conf'; tab: 'field' | 'money' | 'out'; badge?: string; mk?: boolean; risk?: string }
const T = (key: string, v: number): [Tone, string] => [v >= 0 ? 'up' : 'down', `${FX_HE[key] ?? key} ${v >= 0 ? '+' : '−'}${Math.abs(v)}`]
const A = FLD.acts
const DEFS: Def[] = [
  { id: 'demo', tab: 'field', title: 'הפגנה ומחאה ציבורית', desc: 'התייצבות בשטח מול התקשורת להובלת סדר יום.', Icon: Flame, tone: 'orange', tags: [['up', 'חשיפה גבוהה'], ['warn', 'סיכון קל'], T('recognition', A.demo.fx.recognition), ['mute', 'מיידי']], cta: 'פעולה 1' },
  { id: 'ngo', tab: 'field', title: 'פעילות בעמותה', desc: 'עשייה קהילתית שבונה קשרים ומוניטין ציבורי, בבטחה.', Icon: Heart, tone: 'green', tags: [T('network', A.ngo.fx.network), T('reputation', A.ngo.fx.reputation), ['mute', 'מיידי']], cta: 'פעולה 1' },
  { id: 'houseMeeting', tab: 'field', title: 'חוג בית / מפגש סלון', desc: 'מפגש אינטימי עם תושבי אזור שתבחרו. זול ובטוח.', Icon: Home, tone: 'green', tags: [T('localStanding', A.houseMeeting.fx.localStanding), ['up', 'אמון +2'], ['mute', 'ללא סיכון'], ['down', `כסף −${-A.houseMeeting.funds}`]], cta: 'בחר אזור ›', pick: 'region' },
  { id: 'petition', tab: 'field', title: 'עצומה ציבורית ארצית', desc: `החתמת אזרחים סביב נושא בוער. נאסף לאורך ${A.petition.months} חודשים. הצלחה מביאה כותרת ובונוס להצעת חוק.`, Icon: ScrollText, tone: 'sky', tags: [['up', 'כותרת בחדשות'], ['up', 'בונוס להצעת חוק'], ['mute', `${A.petition.months} חודשים`]], cta: 'בחר נושא ›', pick: 'topic' },
  { id: 'solidarity', tab: 'field', title: 'ביקור הזדהות באזור משבר', desc: 'בונוס מוגדל כשיש אירוע חם או משבר פעיל. אחרת השפעה מתונה.', Icon: HeartHandshake, tone: 'orange', tags: [T('recognition', A.solidarity.crisis.recognition), T('reputation', A.solidarity.crisis.reputation), ['mute', 'תלוי במשבר']], cta: 'פעולה 1' },
  { id: 'court', tab: 'field', title: 'עתירה לבג"ץ / פנייה למבקר המדינה', desc: 'חשיפה ומוניטין של שמירה על טוהר המידות.', Icon: Gavel, tone: 'sky', tags: [['up', 'חשיפה גבוהה'], T('reputation', A.court.fx.reputation), ['warn', 'פוגע ביחסים בקואליציה']], cta: 'פעולה 1' },
  { id: 'fundraiser', tab: 'money', title: 'ערב התרמה וגיוס תרומות', desc: 'מוסיף כסף לפעילות ולקמפיינים.', Icon: Coins, tone: 'green', tags: [['up', `כסף +${A.fundraiser.funds}`], ['warn', 'סיכון לביקורת']], cta: 'פעולה 1' },
  { id: 'conference', tab: 'money', title: 'ועידה מקצועית', desc: 'פאנל בכנס מרכזי: קשרים עם בכירים ותדמית ממלכתית שמעלה סיכוי להתמנות לשר.', Icon: Landmark, tone: 'sky', tags: [T('network', A.conference.fx.network), T('reputation', A.conference.fx.reputation), ['up', 'תדמית ממלכתית']], cta: 'בחר ועידה ›', pick: 'conf' },
  { id: 'movement', tab: 'out', title: 'הקמת תנועה אזרחית', desc: 'צוברת מומנטום ציבורי לאורך חודשים ונותנת בונוס לשיבוץ כשמצטרפים למפלגה.', Icon: Users, tone: 'indigo', tags: [['up', 'מומנטום חודשי'], ['up', 'בונוס שיבוץ'], ['down', `כסף −${-A.movement.funds}`]], cta: 'הקם תנועה', badge: 'חוץ-פרלמנטרי' },
  { id: 'digital', tab: 'field', title: 'קמפיין דיגיטל ושלטי חוצות', desc: 'חשיפה רחבה ברשת וברחוב. עולה כסף, מעלה הכרות.', Icon: Megaphone, tone: 'sky', tags: [T('recognition', A.digital.fx.recognition), ['down', `כסף −${-A.digital.funds}`]], cta: 'פעולה 1' },
  { id: 'crowdfund', tab: 'money', title: 'מימון המונים ציבורי', desc: 'גיוס כסף מקטן מתומכים ברחבי הארץ. משדר אמון ציבורי.', Icon: Users, tone: 'green', tags: [['up', `כסף +${A.crowdfund.funds}`], T('reputation', A.crowdfund.fx.reputation)], cta: 'פעולה 1' },
  { id: 'policyForum', tab: 'money', title: 'השקת פורום מדיניות', desc: 'במה מקצועית סביב נושא שלכם. בונה תדמית ממלכתית והשפעה.', Icon: Landmark, tone: 'sky', tags: [T('reputation', A.policyForum.fx.reputation), T('influence', A.policyForum.fx.influence), ['up', 'תדמית ממלכתית'], ['down', `כסף −${-A.policyForum.funds}`]], cta: 'פעולה 1' },
  { id: 'movementLink', tab: 'out', mk: true, title: 'חיבור לתנועת שטח', desc: 'שיתוף פעולה עם תנועה אזרחית סביב נושא משותף.', Icon: Users, tone: 'indigo', tags: [T('recognition', A.movementLink.fx.recognition), T('network', A.movementLink.fx.network)], risk: 'מתיחות בסיעה', cta: 'פעולה 1' },
  { id: 'students', tab: 'out', mk: true, title: 'שיתוף פעולה עם אגודת סטודנטים', desc: 'מפגשים בקמפוסים שמחזקים את הקהל הצעיר.', Icon: GraduationCap, tone: 'sky', tags: [['up', 'צעירים +4'], T('recognition', A.students.fx.recognition)], cta: 'פעולה 1' },
  { id: 'volunteers', tab: 'out', mk: true, title: 'גיוס מתנדבים למטה האישי', desc: 'מתנדבים מחוץ לכנסת שמחזקים את כוח המחנה שלכם.', Icon: UserPlus, tone: 'green', tags: [T('network', A.volunteers.fx.network), ['up', 'כוח מחנה +2']], cta: 'פעולה 1' },
]

export function FieldPage({ g, acts, canAct, onPickParty, onTour }: { g: GameState; acts: Act61[]; canAct: boolean; onPickParty: () => void; onTour: () => void }) {
  const { apply } = useGame()
  const k = g.career61!; const c = g.career!; const f = k.field ?? {}; const left = k.actionsLeft
  const isMk = isMkNow(g); const outside = !isMk && !c.partyId && !c.legacy
  const [tab, setTab] = useState<'field' | 'money' | 'out'>('field'); const [sheet, setSheet] = useState<Def | null>(null)
  const bgAct = C61.backgrounds[k.background].action; const bg = acts.find(a => a.kind === 'background')
  const { now, later } = splitFx(bgAct.stats as Record<string, number>, DLY.background.share)
  const join = acts.find(a => a.id === 'joinParty'); const party = g.parties.find(p => p.id === c.partyId)
  const crisis = activeCrisis(g); const [fOpen, setFOpen] = useState(false)
  const BgIcon = BG_ICON[k.background] ?? Megaphone
  const go = (d: Def, extra: { region?: string; topic?: string } = {}) => { if (apply({ type: 'CAREER61_FIELD', act: d.id, ...extra })) setSheet(null) }
  const card = (d: Def) => {
    const blocked = fieldBlocked(g, d.id); const dis = !canAct || left < 1 || !!blocked
    return (
      <div key={d.id} data-testid={`field-${d.id}`} className="rounded-2xl border border-line bg-[#11192c]/80 p-3.5 grid gap-2.5">
        <div className="flex items-start gap-3"><IconBox Icon={d.Icon} tone={d.tone} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-base leading-tight">{d.title}</b>{d.badge && <Badge tone="info">{d.badge}</Badge>}</div><p className="text-xs text-tx2 leading-snug mt-0.5">{d.desc}</p></div></div>
        {d.id === 'solidarity' && <p className="text-[11px] font-bold text-amber-300" data-testid="crisis-line">{crisis ? `משבר פעיל כרגע: ${crisis}` : 'אין משבר פעיל החודש. השפעה רגילה'}</p>}
        {blocked && <p className="text-[11px] text-amber-300">{blocked}</p>}
        <div className="flex items-end justify-between gap-2"><div className="flex flex-wrap gap-1.5 min-w-0">{d.tags.map(([tn, tx], i) => <Tag key={i} tone={tn}>{tx}</Tag>)}{d.risk && <Tag tone="warn">{d.risk}</Tag>}</div>
          <Btn variant="primary" className="min-h-[44px] shrink-0 px-4" disabled={dis} data-testid={`do-${d.id}`} onClick={() => (d.pick ? setSheet(d) : go(d))}>{d.cta}</Btn></div>
      </div>)
  }
  const pet = f.petition ? FLD.topics.find(t => t.id === f.petition!.topic) : undefined
  const tabs: ['field' | 'money' | 'out', string][] = [['field', 'שטח וציבור'], ['money', 'מימון ומעמד'], ['out', 'חוץ-פרלמנטרי']]
  return (
    <div className="grid gap-3" data-testid="field-page">
      <p className="text-xs text-tx2 -mt-1">קמפיינים, מחאה, חוגי בית ופעילות מחוץ לכנסת</p>
      <BioHintPills ctx={{ kind: 'field' }} />
      {c.legacy && <p className="text-sm text-tx2">הקריירה הסתיימה: {c.legacy.text}</p>}
      {bg && tab !== 'field' && !fOpen && <button type="button" onClick={() => setFOpen(true)} className="rounded-xl border border-accent/40 bg-accent/5 px-3 min-h-[44px] flex items-center gap-2 text-sm text-start" data-testid="bg-flagship-bar" aria-expanded="false"><BgIcon size={16} className="text-accent shrink-0" aria-hidden /><span className="flex-1 min-w-0 truncate"><b>ייחודי לרקע:</b> {bgAct.label}</span><ChevronDown size={16} aria-hidden /></button>}
      {bg && (tab === 'field' || fOpen) && <div className={`relative overflow-hidden rounded-2xl border border-accent/50 bg-gradient-to-b from-accent/10 to-transparent p-3 pt-4 grid gap-2.5 shadow-[0_0_18px_-6px_rgba(56,189,248,.45)] ${canAct ? '' : 'opacity-[.72]'}`} data-testid="bg-flagship">
        <i className="absolute inset-x-0 top-0 h-[3px]" style={{ background: 'linear-gradient(90deg,#38bdf8,#2563eb)' }} aria-hidden />
        <div className="flex items-start gap-3"><IconBox Icon={BgIcon} tone="sky" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-lg leading-tight">{bgAct.label}</b><Badge tone="info">ייחודי לרקע</Badge></div><p className="text-xs text-tx2 leading-snug mt-1">{BG_DESC[bgAct.id] ?? ''}</p></div></div>
        <div className="grid gap-2" data-testid="flagship-chips">
          <div className="flex items-start gap-2"><span className="text-[11px] font-bold text-tx2 w-[88px] shrink-0 leading-[26px]">עכשיו</span><div className="flex flex-wrap gap-1.5 flex-1 min-w-0">{fxTags(now, bgAct.funds)}</div></div>
          {Object.keys(later).length > 0 && <div className="flex items-start gap-2"><span className="text-[11px] font-bold text-tx2 w-[88px] shrink-0 inline-flex items-center gap-1 leading-[26px]"><Clock size={12} aria-hidden />בעוד {DLY.background.months === 2 ? 'חודשיים' : `${DLY.background.months} חודשים`}</span><div className="flex flex-wrap gap-1.5 flex-1 min-w-0">{fxTags(later, 0, true)}</div></div>}
        </div>
        <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || !!bg.blocked} onClick={() => apply({ type: 'CAREER61_ACT', act: bg.id })} data-testid="bg-act">פעולה 1</Btn></div>}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1" role="tablist" aria-label="קטגוריות">
        {tabs.map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} data-testid={`ftab-${id}`} onClick={() => setTab(id)} className={`min-h-[44px] rounded-lg text-[13px] font-bold px-1 relative ${tab === id ? 'bg-accent/20 text-white border border-accent/60' : 'text-tx2'}`}>{l}{id === 'out' && outside && <i className="absolute top-1.5 end-1.5 w-2 h-2 rounded-full bg-indigo-400" aria-hidden />}</button>)}
      </div>
      {tab === 'field' && <>
        {f.petition && <div className="rounded-2xl border border-sky-500/40 bg-sky-500/5 p-3 grid gap-2" data-testid="petition-status"><b className="text-sm">עצומה פעילה: {pet?.he}</b>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-sky-400" style={{ width: `${Math.min(100, Math.round(f.petition.signatures / f.petition.target * 100))}%` }} /></div>
          <span className="text-xs text-tx2">{f.petition.signatures}/{f.petition.target} חתימות · קצב משוער +{petitionPace(g)} בחודש · מסתיימת בחודש {f.petition.due + 1}</span></div>}
        <div className="relative overflow-hidden rounded-2xl border border-amber-400/50 bg-gradient-to-b from-amber-500/10 to-transparent p-3.5 grid gap-2.5" data-testid="field-tour-card">
          <div className="flex items-start gap-3"><span className="w-12 h-12 rounded-xl grid place-items-center border shrink-0 text-amber-300 bg-amber-500/10 border-amber-400/40" aria-hidden><MapPin size={24} /></span><div className="min-w-0 flex-1"><b className="text-base leading-tight block">סיור בשטח</b><p className="text-xs text-tx2 leading-snug mt-0.5">אזורים, אוכלוסיות, אתרים ומבצעי שטח</p></div></div>
          <div className="flex items-end justify-between gap-2"><div className="flex flex-wrap gap-1.5 min-w-0"><Tag tone="up">תמיכה אזורית +</Tag><Tag tone="up">הכרות +</Tag></div>
            <Btn variant="primary" className="min-h-[44px] shrink-0 px-4" onClick={onTour} data-testid="tour-open">פתח סיורים ›</Btn></div></div>
        {DEFS.filter(d => d.tab === 'field').map(card)}</>}
      {tab === 'money' && <>
        {!!f.statesman && <p className="text-xs text-tx2" data-testid="statesman-line">תדמית ממלכתית: {f.statesman} ועידות. מוסיפה למוניטין הנחשב בבחירת שרים.</p>}
        {DEFS.filter(d => d.tab === 'money').map(card)}</>}
      {tab === 'out' && <>
        {isMk && <div className="grid gap-2.5" data-testid="mk-out">
          <div><b className="text-base">קשרים חוץ-פרלמנטריים</b><p className="text-xs text-tx2">את/ה ח"כ מכהן/ת — ניתן לרתום גופים אזרחיים מחוץ לכנסת</p></div>
          {DEFS.filter(d => d.tab === 'out' && d.mk).map(card)}</div>}
        {!outside && !isMk && <div className="rounded-2xl border border-line bg-white/[0.03] p-3 text-sm text-tx2" data-testid="out-note">{isMk ? 'המסלול החוץ-פרלמנטרי זמין רק למי שאינו חבר/ת כנסת מכהן/ת.' : party ? `אתם כבר משויכים ל${party.hebrewName}.` : 'המסלול זמין רק מחוץ לכנסת.'}</div>}
        {outside && <>
          {f.movement && <div className="rounded-2xl border border-indigo-400/40 bg-indigo-500/5 p-3 grid gap-1" data-testid="movement-status"><b className="text-sm">התנועה האזרחית שלכם</b><span className="text-xs text-tx2">מומנטום {f.movement.momentum}/{A.movement.momentumCap}. הוא יהפוך לבונוס שיבוץ בהצטרפות למפלגה.</span></div>}
          {DEFS.filter(d => d.tab === 'out' && !d.mk).map(card)}
          <div className="rounded-2xl border border-indigo-400/40 bg-indigo-500/5 p-3.5 grid gap-2.5" data-testid="join-party-card">
            <div className="flex items-start gap-3"><IconBox Icon={Flag} tone="indigo" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-base">הצטרפות למפלגה פוליטית</b><Badge tone="info">מועמד חוץ-פרלמנטרי</Badge></div>
              <p className="text-xs text-tx2 leading-snug mt-0.5">משייכת אתכם רשמית למפלגה, פותחת את אזור "המפלגה" ומאפשרת התמודדות על מקום ברשימה.</p></div></div>
            {join?.blocked && <p className="text-[11px] text-amber-300">{join.blocked}</p>}
            <div className="flex items-end justify-between gap-2"><div className="flex flex-wrap gap-1.5"><Tag tone="up">כניסה למפלגה</Tag><Tag tone="mute">פעולה 1</Tag></div>
              <Btn variant="primary" className="min-h-[44px] px-4" disabled={!canAct || !!join?.blocked} onClick={onPickParty} data-testid="join-party">בחר מפלגה ›</Btn></div></div></>}
      </>}
      {!canAct && !c.legacy && <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 px-3 py-2.5 text-sm font-bold text-amber-200 flex items-center gap-2" role="status" data-testid="no-actions-banner"><FileText size={16} aria-hidden />נגמרו הפעולות לחודש זה. לחצו על "סיום החודש" כדי להמשיך.</div>}
      <Modal open={!!sheet} onClose={() => setSheet(null)} title={sheet?.pick === 'region' ? 'באיזה אזור?' : sheet?.pick === 'topic' ? 'באיזה נושא?' : 'איזו ועידה?'}>
        <div className="grid gap-1.5" data-testid="field-sheet">
          {sheet?.pick === 'region' && REG.regions.map(r => <button key={r.id} className="card p-2.5 text-start min-h-[48px] flex items-center gap-2" data-testid={`pick-${r.id}`} onClick={() => go(sheet, { region: r.id })}><Handshake size={16} aria-hidden /><b className="flex-1">{r.name}</b><span className="text-[11px] text-tx2">תמיכה {k.regionBonus?.[r.id] ?? 0}/{FLD.regionCap}</span></button>)}
          {sheet?.pick === 'topic' && FLD.topics.map(t => <button key={t.id} className="card p-2.5 text-start min-h-[48px]" data-testid={`pick-${t.id}`} onClick={() => go(sheet, { topic: t.id })}><b>{t.he}</b></button>)}
          {sheet?.pick === 'conf' && FLD.conferenceKinds.map(t => <button key={t.id} className="card p-2.5 text-start min-h-[48px]" data-testid={`pick-${t.id}`} onClick={() => go(sheet, { topic: t.id })}><b>ועידה {t.he}</b></button>)}
        </div>
      </Modal>
    </div>)
}
