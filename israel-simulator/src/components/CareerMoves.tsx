import { Briefcase, BookOpen, Flag, Flame, Handshake, Heart, Landmark, ListOrdered, MapPin, Megaphone, Mic, Swords, UserCheck, Users, Vote, Search, Home, Gavel, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, Btn } from './ui'
import { STAT_HE, type Act61 } from '../engine/career61'
import { DLY } from '../engine/delayed'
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
const FIELD = new Set(['demo', 'ngo', 'media', 'book', 'committee', 'localAlliance'])
const HIDDEN = new Set(['post', 'oped', 'retire', 'joinMovement', 'joinParty', 'demo', 'ngo']) // demo/ngo moved to the field category
const apOf = (id: string) => (prog.actions as Record<string, { ap?: number }>)[id]?.ap ?? 1
const fx = (id: string) => (prog.actions as Record<string, Record<string, unknown>>)[id] ?? {}

const Tag = ({ tone, children }: { tone: 'up' | 'down' | 'warn' | 'mute'; children: ReactNode }) => <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${tone === 'up' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40' : tone === 'down' ? 'bg-red-500/10 text-red-300 border-red-500/40' : tone === 'warn' ? 'bg-amber-500/10 text-amber-300 border-amber-500/40' : 'bg-white/5 text-tx2 border-line'}`}>{children}</span>
const IconBox = ({ Icon, tone = 'text-sky-300 bg-sky-500/10 border-sky-500/30' }: { Icon: LucideIcon; tone?: string }) => <span className={`w-12 h-12 rounded-xl grid place-items-center border shrink-0 ${tone}`} aria-hidden><Icon size={24} /></span>

export function CareerMoves({ g, acts, canAct, run, onPickTalk }: { g: GameState; acts: Act61[]; canAct: boolean; run: (id: string) => void; onPickTalk: () => void }) {
  const k = g.career61!; const c = g.career!; const left = k.actionsLeft
  void onPickTalk
  const list = acts.filter(a => a.kind === 'career' && !HIDDEN.has(a.id))
  const field = list.filter(a => FIELD.has(a.id)); const party = list.filter(a => !FIELD.has(a.id))
  const card = (a: Act61) => {
    const f = fx(a.id); const stats = Object.entries(f).filter(([key, v]) => typeof v === 'number' && STAT_HE[key]) as [string, number][]
    const rec = Number(f.recognition ?? 0); const risk = Number(f.integrityRisk ?? 0); const ap = apOf(a.id); const Icon = ICON[a.id] ?? Briefcase; const timing = DLY.actionTiming[a.id] ?? DLY.actionTiming.default
    return (
      <div key={a.id} data-testid="move-card" className="rounded-2xl border border-line bg-white/[0.03] p-3.5 grid gap-2.5">
        <div className="flex items-start gap-3"><IconBox Icon={Icon} tone="text-amber-300 bg-amber-500/10 border-amber-500/30" /><div className="min-w-0 flex-1"><b className="text-base">{a.label}</b><p className="text-xs text-tx2 leading-snug mt-0.5">{DESC[a.id] ?? a.when}</p></div><Badge tone="mute">{ap === 1 ? 'פעולה 1' : `${ap} פעולות`}</Badge></div>
        <div className="flex flex-wrap gap-1.5">{rec >= 2.4 && <Tag tone="up">חשיפה גבוהה</Tag>}{rec >= 1.2 && rec < 2.4 && <Tag tone="up">חשיפה בינונית</Tag>}{risk >= 0.1 ? <Tag tone="down">סיכון גבוה</Tag> : risk >= 0.04 ? <Tag tone="warn">סיכון קל</Tag> : null}
          {stats.filter(([key]) => key !== 'recognition').map(([key, v]) => <Tag key={key} tone={v >= 0 ? 'up' : 'down'}>{STAT_HE[key]} {v >= 0 ? '+' : '−'}</Tag>)}<Tag tone="mute">{timing.length <= 12 ? timing : 'מיידי'}</Tag></div>
        {a.blocked && <p className="text-[11px] text-amber-300">{a.blocked}</p>}
        <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || !!a.blocked || left < ap} onClick={() => run(a.id)}>בצע</Btn>
      </div>)
  }
  return (
    <div className="grid gap-3" id="career-moves" data-testid="career-moves">
      <div className="flex items-start justify-between gap-2"><div><h2 className="font-extrabold text-lg">פעולות במפלגה ובכנסת</h2><p className="text-xs text-tx2">הפעילות הציבורית בשטח עברה לקטגוריה "שטח ופעילות ציבורית"</p></div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${left > 0 ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40' : 'bg-amber-500/10 text-amber-300 border-amber-500/50'}`} data-testid="moves-left">נותרו {left}/{k.actionsMax}</span></div>
      {c.legacy && <p className="text-sm text-tx2">הקריירה הסתיימה: {c.legacy.text}</p>}
      {field.length > 0 && <><h3 className="text-xs font-bold text-tx2 mt-1">מדיה וקהילה</h3>{field.map(card)}</>}
      {party.length > 0 && <><h3 className="text-xs font-bold text-tx2 mt-1">פעילות במפלגה ובכנסת</h3>{party.map(card)}</>}
    </div>)
}
