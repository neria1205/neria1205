import { Lock, Briefcase, BookOpen, Flag, Flame, Handshake, Heart, Landmark, ListOrdered, MapPin, Megaphone, Mic, Swords, UserCheck, Users, Vote, Search, Home, Gavel, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Btn } from './ui'
import { DLY } from '../engine/delayed'
import { STAT_HE, type Act61 } from '../engine/career61'
import prog from '../../config/progression.json'
import type { GameState } from '../types'

/** "מהלכי קריירה ופעילות": a flagship card for the background action, clean cards for field activity, and the extra-parliamentary party-join track. */
const ICON: Record<string, LucideIcon> = { demo: Flame, ngo: Heart, media: Mic, book: BookOpen, committee: Home, localAlliance: Handshake, recruit: Users, branch: MapPin, struggle: Swords, meetLeader: UserCheck, primaries: Vote, listCampaign: ListOrdered, speech: Mic, question: Search, ally: Handshake, hearing: Gavel, expose: Search, ministryWork: Landmark, challengeLeader: Swords, foundParty: Flag, rally: Megaphone, partyMedia: Megaphone, pressure: Gavel, runCouncil: Vote }
const DESC: Record<string, string> = {
  demo: 'התייצבות בשטח מול התקשורת והציבור להובלת סדר יום.', ngo: 'עשייה קהילתית וציבורית שמחזקת אמינות ורשת קשרים.', media: 'הופעה בערוץ ארצי: חשיפה רחבה למסר שלכם.', book: 'ספר שמציג את הדרך והחזון. חשיפה גדולה, פעם בחצי שנה.',
  committee: 'ייצוג התושבים בשכונה: מעמד מקומי והכרות.', localAlliance: 'ברית עם גורמים מקומיים שמחזקת את המעמד שלכם בשטח.', recruit: 'גיוס חברים חדשים שמגדיל את ההשפעה בתוך המפלגה.', branch: 'סניף מקומי: השפעה וקשרים בשטח.',
  struggle: 'מאבק פנימי על כיוון המפלגה. השפעה גבוהה, אבל מסוכן ליושרה ולקרבה ליו"ר.', meetLeader: 'פגישה עם יו"ר המפלגה שמגדילה את הקרבה אליו.', primaries: 'התמודדות על מקום ברשימה. דורש הכרות וקרבה.', listCampaign: 'קמפיין אישי שמשפר את מקומכם ברשימה.',
  speech: 'נאום במליאה: פעילות פרלמנטרית והכרות.', question: 'שאילתה לשר: פעילות פרלמנטרית.', ally: 'בניית בריתות שמגדילות קרבה ליו"ר וקשרים.', hearing: 'דיון בוועדה שמחזק מוניטין פרלמנטרי.', expose: 'חשיפת כשל בממשלה. מוניטין והכרות, אבל בסיכון.',
  ministryWork: 'עבודה שוטפת במשרד שמחזקת מוניטין.', challengeLeader: 'אתגור יו"ר המפלגה. הצלחה פותחת את הדרך למעלה; כישלון פוגע בהשפעה.', foundParty: 'הקמת מפלגה חדשה. דורש הכרות גבוהה.', rally: 'כנס תמיכה שמעלה את המפלגה בסקרים.', partyMedia: 'קמפיין תקשורתי למפלגה.', pressure: 'לחץ על הממשלה שמערער את יציבות הקואליציה.', runCouncil: 'התמודדות למועצה המקומית. דורש מעמד מקומי.',
}
const HIDDEN = new Set(['post', 'oped', 'retire', 'joinMovement', 'joinParty', 'demo', 'ngo', 'speech', 'question']) // speech/question live in "בכנסת" // demo/ngo moved to the field category
const apOf = (id: string) => (prog.actions as Record<string, { ap?: number }>)[id]?.ap ?? 1
const fx = (id: string) => (prog.actions as Record<string, Record<string, unknown>>)[id] ?? {}

const Tag = ({ tone, children }: { tone: 'up' | 'down' | 'warn' | 'mute'; children: ReactNode }) => <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${tone === 'up' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40' : tone === 'down' ? 'bg-red-500/10 text-red-300 border-red-500/40' : tone === 'warn' ? 'bg-amber-500/10 text-amber-300 border-amber-500/40' : 'bg-white/5 text-tx2 border-line'}`}>{children}</span>
const IconBox = ({ Icon, tone = 'text-sky-300 bg-sky-500/10 border-sky-500/30' }: { Icon: LucideIcon; tone?: string }) => <span className={`w-12 h-12 rounded-xl grid place-items-center border shrink-0 ${tone}`} aria-hidden><Icon size={24} /></span>

const NEED: Record<string, 'influence' | 'recognition'> = { 'השפעה': 'influence', 'הכרות': 'recognition' }
export function CareerMoves({ g, acts, canAct, run, onPickTalk }: { g: GameState; acts: Act61[]; canAct: boolean; run: (id: string) => void; onPickTalk: () => void }) {
  const k = g.career61!; const c = g.career!; const left = k.actionsLeft
  void onPickTalk
  const list = acts.filter(a => a.kind === 'career' && !HIDDEN.has(a.id))
  const ready = list.filter(a => !a.blocked); const locked = list.filter(a => !!a.blocked)
  const chips = (a: Act61) => {
    const f = fx(a.id); const stats = Object.entries(f).filter(([key, v]) => typeof v === 'number' && STAT_HE[key]) as [string, number][]
    const rec = Number(f.recognition ?? 0); const risk = Number(f.integrityRisk ?? 0); const timing = DLY.actionTiming[a.id] ?? DLY.actionTiming.default
    return <>{rec >= 1.2 && <Tag tone="up">{rec >= 2.4 ? 'חשיפה גבוהה' : 'חשיפה בינונית'}</Tag>}{risk >= 0.1 ? <Tag tone="down">סיכון גבוה</Tag> : risk >= 0.04 ? <Tag tone="warn">סיכון קל</Tag> : null}
      {stats.filter(([key]) => key !== 'recognition').map(([key, v]) => <Tag key={key} tone={v >= 0 ? 'up' : 'down'}>{STAT_HE[key]} {v >= 0 ? '+' : '−'}</Tag>)}<Tag tone="mute">{timing.length <= 12 ? timing : 'מיידי'}</Tag></>
  }
  const head = (a: Act61, lockedCard?: boolean) => { const Icon = ICON[a.id] ?? Briefcase; return <div className="flex items-start gap-3"><IconBox Icon={Icon} tone={lockedCard ? 'text-amber-300/70 bg-amber-500/5 border-amber-500/20' : 'text-amber-300 bg-amber-500/10 border-amber-500/30'} /><div className="min-w-0 flex-1"><b className="text-[15px] leading-tight block">{a.label}</b><p className="text-xs text-tx2 leading-snug mt-0.5">{DESC[a.id] ?? a.when}</p></div></div> }
  const card = (a: Act61) => { const ap = apOf(a.id)
    return (
      <div key={a.id} data-testid="move-card" className="card p-3 grid gap-2">
        {head(a)}
        <div className="flex items-end justify-between gap-2"><div className="flex flex-wrap gap-1.5 min-w-0">{chips(a)}</div>
          <Btn variant="primary" className="min-h-[44px] shrink-0 px-4" disabled={!canAct || left < ap} onClick={() => run(a.id)}>{ap === 1 ? 'פעולה 1' : `${ap} פעולות`}</Btn></div>
      </div>)
  }
  const lockedCard = (a: Act61) => {
    const m = /נדרשת (השפעה|הכרות) (\d+)/.exec(a.blocked ?? ''); const stat = m ? NEED[m[1]] : undefined; const need = m ? Number(m[2]) : 0; const cur = stat ? Math.round(c[stat]) : 0
    return (
      <div key={a.id} data-testid="move-locked" className="card p-3 grid gap-2 opacity-90 relative">
        <Lock size={14} className="absolute top-3 end-3 text-amber-300/80" aria-hidden />
        {head(a, true)}
        {stat ? <div className="grid gap-1"><span className="text-[11px] text-amber-300">נדרשת {m![1]}: <b className="tabular-nums" dir="ltr">{cur} / {need}</b></span><div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={cur}><div className="h-full bg-amber-400" style={{ width: `${Math.min(100, cur / need * 100)}%` }} /></div></div> : <p className="text-[11px] text-amber-300">{a.blocked}</p>}
      </div>)
  }
  return (
    <div className="grid gap-2.5" id="career-moves" data-testid="career-moves">
      {c.legacy && <p className="text-sm text-tx2">הקריירה הסתיימה: {c.legacy.text}</p>}
      {ready.length > 0 && <><h3 className="text-xs font-bold text-tx2 flex items-center gap-2" data-testid="moves-ready"><i className="w-2 h-2 rounded-full bg-accent" aria-hidden />זמין עכשיו</h3>{ready.map(card)}</>}
      {locked.length > 0 && <><h3 className="text-xs font-bold text-tx2 flex items-center gap-2 mt-1" data-testid="moves-locked"><Lock size={12} aria-hidden />יעדים נעולים</h3>{locked.map(lockedCard)}</>}
    </div>)
}
