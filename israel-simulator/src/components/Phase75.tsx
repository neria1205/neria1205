import { CoachTip } from './CoachTip'
import { Lock, Scale } from 'lucide-react'
import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Empty, Modal } from './ui'
import { aideOf, committeeInfo, coSponsorCandidates, L, petitionable, RULE_LABEL, type RuleKey } from '../engine/law61'
import { ROLE_LABEL } from '../engine/nation'
import type { Bill } from '../types'

const RISK = { low: ['נמוך', 'ok'], mid: ['בינוני', 'warn'], high: ['גבוה', 'bad'] } as const
const REC = { for: 'לתמוך', against: 'להתנגד', reserve: 'להגיש הסתייגות בוועדה' } as const

/** Committee membership badge for a bill that has (or will have) a committee. */
export function CommitteeBadge({ b }: { b: Bill }) {
  const { game: g } = useGame(); const ci = committeeInfo(g, b)
  if (!ci) return null
  return <Badge tone={ci.member ? 'ok' : 'mute'}><span data-testid="cm-badge">{ci.name} · {ci.member ? 'חבר/ת בוועדה' : 'לא בוועדה'}</span></Badge>
}

/** "בדיקת לשון החוק (עוזר)": locked until a parliamentary/legal aide is hired; free, once per bill. */
export function AideButton({ b, pill, onLocked }: { b: Bill; pill?: string; onLocked?: () => void }) {
  const { game: g, apply } = useGame(); const [open, setOpen] = useState(false); const a = aideOf(g); const x = b.x?.aide
  const run = () => { if (!x && !apply({ type: 'LAW61', act: 'aide', billId: b.id })) return; setOpen(true) }
  return (<>
    {pill ? <button type="button" className={pill} onClick={() => (a ? run() : onLocked?.())} data-testid="aide-open">{a ? <Scale size={14} aria-hidden /> : <Lock size={14} aria-hidden />}{x ? 'בדיקת לשון ✓' : 'בדיקת לשון'}</button> : <>
    <Btn size="sm" className="min-h-[44px]" disabled={!a} onClick={run} data-testid="aide-open">בדיקת לשון החוק (עוזר){x ? ' ✓' : ''}</Btn>
    {!a && <p className="text-[11px] text-tx2" data-testid="aide-locked">דורש שכירת יועץ פרלמנטרי או משפטי בצוות וסקרים</p>}</>}
    {open && <Modal open onClose={() => setOpen(false)} title={`בדיקת לשון החוק: ${b.title}`}>
      {(() => { const cur = g.bills.find(y => y.id === b.id)?.x?.aide; return cur ? (
        <div className="grid gap-3 text-sm" data-testid="aide-brief">
          <CoachTip id="highcourt" title="סיכון בג&quot;ץ">חוק עם סיכון בג&quot;ץ גבוה עלול להיפסל לאחר שעבר. עיבוד הנוסח עם העוזר מקטין את הסיכון.</CoachTip>
          <p className="text-xs text-tx2">{ROLE_LABEL[cur.byRole as keyof typeof ROLE_LABEL]} {a?.name ? `(${a.name})` : ''} · דמות בדיונית</p>
          <section className="card p-2.5 grid gap-1"><h4 className="font-bold">ניתוח לשון החוק</h4>
            <div>עלות נסתרת: <b dir="ltr">+{cur.fiscal}%</b> מהתוצר מעבר לנאמר</div>
            <div>פרצה או תופעת לוואי: <b>{cur.loophole}</b></div>
            <div>סיכון בג"ץ: <Badge tone={RISK[cur.riskLevel][1]}>{RISK[cur.riskLevel][0]} ({cur.risk})</Badge></div></section>
          <section className="card p-2.5 grid gap-1"><h4 className="font-bold">המלצת העוזר</h4><b data-testid="aide-rec">{REC[cur.rec]}</b><span className="text-xs text-tx2">{cur.recText}</span></section>
          <section className="card p-2.5"><h4 className="font-bold">בונוס מקצועי</h4><span className="text-xs text-tx2">בזכות הבדיקה: הסתייגות בוועדה מדויקת יותר (פחות עלות והשפעה), שכנוע חברי ועדה בונוס +{L.committeeAct.persuadeAideBonus} בשלות, ותמיכה בוועדה +{L.committeeAct.support.aideBonus}.</span></section>
        </div>) : null })()}
    </Modal>}
  </>)
}

/** Extra tools on a bill card: co-sponsor, pairing, roll-call. */
export function BillTools({ b, own }: { b: Bill; own: boolean }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const can = k.actionsLeft > 0; const [co, setCo] = useState(false)
  const plenum = b.stage === 'proposed' || b.stage === 'final'
  return (
    <div className="grid gap-1.5" data-testid="bill-tools">
      {own && b.stage === 'proposed' && <><Btn size="sm" className="min-h-[44px]" disabled={!can || !!b.x?.co} onClick={() => setCo(true)} data-testid="cosponsor-open">{b.x?.co ? `יוזם/ת שותף/ה: ${b.x.co.name}` : 'חתימה משותפת: הזמנת יוזם שותף (פעולה)'}</Btn>
        {co && <Modal open onClose={() => setCo(false)} title="יוזם שותף מסיעה אחרת"><div className="grid gap-2" data-testid="cosponsor-list">
          <p className="text-xs text-tx2">נדרש אמון של לפחות {L.cosponsor.minTrust} בח"כ. יוזם שותף מגדיל את התמיכה הבין-סיעתית ואת סיכוי הוועדה.</p>
          {coSponsorCandidates(g).length === 0 ? <Empty>אין ח"כים מסיעות אחרות שסומכים עליכם מספיק. בנו אמון בפגישות.</Empty> : coSponsorCandidates(g).map(m => <Btn key={m.id} className="min-h-[48px] justify-between" onClick={() => { if (apply({ type: 'LAW61', act: 'cosponsor', billId: b.id, mkId: m.id })) setCo(false) }} data-testid="cosponsor-pick">{m.fullName} · {g.parties.find(p => p.id === m.currentPartyId)?.hebrewName}</Btn>)}</div></Modal>}</>}
      {!own && plenum && <div className="flex gap-1.5 flex-wrap">
        <Btn size="sm" className="min-h-[44px] flex-1" disabled={!can || !!k.pairs?.[b.id]} onClick={() => apply({ type: 'LAW61', act: 'pair', billId: b.id })} data-testid="pair">{k.pairs?.[b.id] ? 'קיזוז מוסכם ✓' : 'קיזוז בהצבעה (פעולה)'}</Btn>
        <Btn size="sm" className="min-h-[44px] flex-1" disabled={!can || !!k.roll?.[b.id]} onClick={() => apply({ type: 'LAW61', act: 'roll', billId: b.id })} data-testid="rollcall">{k.roll?.[b.id] ? 'הצבעה שמית ✓' : 'הצבעה שמית (פעולה)'}</Btn></div>}
    </div>)
}

/** "ספר החוקים של הכנסת ה-26": every enacted law with its ongoing effect, current rule flags and High Court petitions. */
export function LawBook() {
  const { game: g, apply } = useGame(); const laws = (g.enactedLaws ?? []).slice().reverse(); const r = g.settings.rules ?? {}
  const flags: [string, boolean][] = [['אחוז החסימה', true], ['מניעת כהונת נאשם', !!r.blockIndictedPM], ['הגבלת כהונת רה"מ', !!r.pmTermLimitYears], ['פסקת התגברות', !!r.overrideClause], ['ביקורת שיפוטית', r.judicialReview !== false]]
  const passedMine = g.bills.filter(b => petitionable(g, b))
  const lawOf = (id: string) => g.bills.find(b => b.id === id)
  return (
    <div className="grid gap-2" data-testid="law-book">
      <h3 className="font-extrabold text-sm">ספר החוקים של הכנסת ה-{g.currentKnesset}</h3>
      <div className="card p-2.5 grid gap-1 text-xs" data-testid="world-rules">
        <b>כללי העולם כרגע</b>
        <div className="flex gap-1.5 flex-wrap">{flags.map(([l, on]) => <Badge key={l} tone={on ? 'ok' : 'mute'}>{l}{l === 'אחוז החסימה' ? `: ${g.settings.threshold}%` : l === 'הגבלת כהונת רה"מ' && r.pmTermLimitYears ? `: ${r.pmTermLimitYears} שנים` : on ? ': בתוקף' : ': לא בתוקף'}</Badge>)}</div></div>
      {laws.length === 0 ? <Empty>עוד לא חוקקו חוקים בעולם הזה.</Empty> : <ul className="grid gap-2">{laws.slice(0, 25).map(l => { const b = lawOf(l.billId); const can = b && petitionable(g, b); return (
        <li key={l.billId} className={`card p-3 grid gap-1.5 ${l.struck ? 'opacity-60' : ''}`} data-testid="law-row">
          <div className="flex items-center gap-1.5 flex-wrap"><b className="text-sm">{l.title}</b>{l.struck && <Badge tone="bad">בוטל בבג"ץ</Badge>}{l.ruleKey && <Badge tone="warn">{RULE_LABEL[l.ruleKey as RuleKey]}</Badge>}{b?.review?.status === 'pending' && <Badge tone="info">עתירה תלויה ועומדת</Badge>}</div>
          <div className="text-[11px] text-tx2">התקבל ב-{l.date}</div>
          {l.ruleText && <div className="text-xs text-amber-300" data-testid="law-rule">{l.ruleText}</div>}
          {l.effects.length > 0 && <ul className="text-[11px] text-tx2 grid gap-0.5">{l.effects.slice(0, 5).map((e, i) => <li key={i}>{e.label}: <b dir="ltr" className={e.delta >= 0 ? 'text-emerald-300' : 'text-red-300'}>{e.delta > 0 ? '+' : ''}{e.delta}</b></li>)}</ul>}
          {can && <Btn size="sm" variant="danger" className="min-h-[44px]" disabled={g.career61!.actionsLeft <= 0} onClick={() => apply({ type: 'LAW61', act: 'petition', billId: l.billId })} data-testid="petition">עתירה לבג"ץ (פעולה)</Btn>}
        </li>) })}</ul>}
      {passedMine.length > 0 && <p className="text-[11px] text-tx2">חוק שהתקבל בניגוד להצבעתך ושנוי במחלוקת חוקתית: אפשר לעתור לבג"ץ מכרטיס החוק.</p>}
    </div>)
}
