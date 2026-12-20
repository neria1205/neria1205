import { useGame } from '../store/gameStore'
import { Crown, Landmark, Mic, type LucideIcon } from 'lucide-react'
import { Badge, Btn, Card } from './ui'
import { CapitalBadge } from './NationActions'
import { advisorSlots, FIELD_LABEL, FIELD_OF, nationOf, ncfg, ROLE_LABEL } from '../engine/nation'
import type { Advisor } from '../types'

const FIELDS = Object.keys(ncfg.advisor.fields) as string[]
const FIELD_ICON: Record<string, LucideIcon> = { politics: Landmark, media: Mic, strategy: Crown }
const Stat = ({ k, v }: { k: string; v: number }) => <div className="text-center"><div className="text-[11px] text-tx2">{k}</div><b className="num text-sm">{Math.round(v)}</b></div>

/** Advisors: one place, grouped by field of expertise (politics / media / strategy). Slots: MK 3, minister 5. */
export default function Advisors() {
  const { game: g, apply } = useGame(); const n = nationOf(g)
  const active = n.advisors.filter(a => a.status === 'active'); const slots = advisorSlots(g); const full = active.length >= slots
  const asMin = !!g.career && g.government.ministries.some(m => m.ministerId === g.career!.personId)
  const who = g.career?.tier === 1 ? 'איש ציבור' : asMin ? 'שר/ה' : g.career?.tier === 2 ? 'חבר/ת כנסת' : 'ראש/ת ממשלה או מפלגה'
  const hire = (a: Advisor) => { const taken = active.some(x => x.role === a.role); const why = taken ? 'התפקיד כבר מאויש' : full ? 'אין משבצת פנויה' : ''
    return <div key={a.id} className="rounded-xl border border-line p-3 grid gap-2" data-testid={`adv-cand-${a.id}`}>
      <div><b>{a.name}</b><div className="text-xs text-tx2">{ROLE_LABEL[a.role]}</div></div>
      <div className="grid grid-cols-3 gap-2"><Stat k="כישורים" v={a.skill} /><Stat k="יושרה" v={a.integrity} /><Stat k="שאפתנות" v={a.ambition} /></div>
      <Btn variant="primary" className="min-h-[44px] w-full" disabled={!!why} onClick={() => apply({ type: 'NATION_ACT', act: 'hire', target: a.id }, 'העסקת יועץ/ת')}>{why || 'העסק/י'}</Btn>
    </div> }
  return (
    <div className="grid gap-3" data-testid="advisors">
      <Card title="הצוות שלי" actions={<CapitalBadge />}>
        <div className="flex items-center justify-between gap-2"><span className="text-sm">משבצות יועצים</span><Badge tone={full ? 'warn' : 'ok'}><bdi dir="ltr" data-testid="adv-slots">{active.length} / {slots}</bdi></Badge></div>
        <p className="text-xs text-tx2 mt-2">כ{who}: עד {slots} יועצים. חבר/ת כנסת: עד {ncfg.advisor.slotsByTier['2']}. שר/ה: עד {ncfg.advisor.slotsMinister}. כל יועץ/ת מטפל/ת בנושא אחר, ולכן לא ניתן להעסיק שניים באותו תפקיד. להחלפה: פטרו ואז העסיקו. העסקה עולה הון פוליטי.</p>
      </Card>
      {FIELDS.map(f => { const roles = ncfg.advisor.fields[f as keyof typeof ncfg.advisor.fields] as string[]
        const mine = active.filter(a => FIELD_OF[a.role] === f); const cands = n.advisors.filter(a => a.status === 'candidate' && FIELD_OF[a.role] === f && !active.some(x => x.role === a.role))
        return <Card key={f} title={<span className="inline-flex items-center gap-1.5">{(() => { const I = FIELD_ICON[f]; return <I size={16} strokeWidth={1.75} aria-hidden /> })()}{FIELD_LABEL[f]}</span>}>
          <p className="text-xs text-tx2 mb-2">תפקידים: {roles.map(r => ROLE_LABEL[r as keyof typeof ROLE_LABEL]).join(' · ')}</p>
          <h4 className="text-xs font-bold text-tx2 mb-1">מועסקים ({mine.length})</h4>
          {mine.length === 0 ? <p className="text-sm text-tx2 mb-3">אין יועצים בתחום זה.</p> : <div className="grid gap-2 mb-3">{mine.map(a => (
            <div key={a.id} className="rounded-xl border border-accent/40 bg-accent/5 p-3 grid gap-2" data-testid={`adv-${a.id}`}>
              <div className="flex items-start justify-between gap-2"><div><b>{a.name}</b><div className="text-xs text-tx2">{ROLE_LABEL[a.role]}</div></div>{a.loyalty < 40 && <Badge tone="bad">נאמנות נמוכה</Badge>}</div>
              <div className="grid grid-cols-3 gap-2"><Stat k="כישורים" v={a.skill} /><Stat k="נאמנות" v={a.loyalty} /><Stat k="יושרה" v={a.integrity} /></div>
              <p className="text-sm">{a.advice ? <>המלצה: {a.advice.text} <span className="text-xs text-tx2">(סיבה: {a.advice.reason})</span></> : <span className="text-tx2">אין המלצה כרגע.</span>}</p>
              <Btn className="min-h-[44px] w-full" onClick={() => apply({ type: 'NATION_ACT', act: 'fire', target: a.id }, 'פיטורין')}>פטר/י</Btn>
            </div>))}</div>}
          <h4 className="text-xs font-bold text-tx2 mb-1">מועמדים לתפקידים פנויים ({cands.length})</h4>
          {cands.length === 0 ? <p className="text-sm text-tx2">אין מועמדים זמינים.</p> : <div className="grid gap-2">{cands.map(hire)}</div>}
        </Card> })}
      <p className="text-xs text-tx2">כל השמות בדיוניים. יועץ/ת עם נאמנות או יושרה נמוכות עלול/ה להתפטר או להדליף.</p>
    </div>)
}
