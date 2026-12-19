import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Empty, Modal } from './ui'
import { CM, committeeMembers, committeeOf, ensureCommitteeState, inviteesFor, memberForecast, missingRipe, monthsAlone } from '../engine/committee61'
import type { KnessetMember } from '../types'
import { AideButton } from './Phase75'
import { L } from '../engine/law61'

const FC = { for: ['בעד', 'ok'], against: ['נגד', 'bad'], abstain: ['נמנע', 'mute'] } as const

/** The committee stage of the player's own bill: ripeness, hearing with invitees, persuading members, meeting them. */
export function CommitteeSheet({ billId, onClose, onMeet }: { billId: string | null; onClose: () => void; onMeet: (m: KnessetMember) => void }) {
  const { game: g, apply } = useGame(); const [pick, setPick] = useState(false); const [sel, setSel] = useState<string[]>([])
  const b = billId ? g.bills.find(x => x.id === billId) : null; const k = g.career61!
  if (!b) return <Modal open={false} onClose={onClose} title="" full><div /></Modal>
  const own = b.author === 'player'; const c = committeeOf(g, b); const st = ensureCommitteeState(g, b); const miss = missingRipe(g, b); const can = k.actionsLeft > 0 && b.stage === 'committee'
  const members = committeeMembers(g, b); const me = g.career?.personId; const chair = g.members.find(m => m.id === c?.chairId)
  const stance = Object.values(b.stance as Record<string, number>).find(v => v) ?? 0
  const toggle = (id: string) => setSel(x => (x.includes(id) ? x.filter(i => i !== id) : x.length >= CM.hearing.maxInvitees ? x : [...x, id]))
  const hold = () => { if (apply({ type: 'CAREER61_COMMITTEE', billId: b.id, act: 'hearing', invitees: sel })) { setSel([]); setPick(false) } }
  return (
    <Modal open onClose={onClose} title={`${c?.name ?? 'הוועדה'}: ${b.title}`} full>
      <div className="grid gap-3 text-sm" data-testid="committee-sheet">
        <p className="text-xs text-tx2">{chair ? `יו"ר הוועדה: ${chair.fullName}. ` : ''}{me && c?.memberIds.includes(me) ? 'אתם חברי הוועדה בגלל ההצעה שלכם.' : 'אינכם חברי הוועדה.'} נותרו {k.actionsLeft} פעולות.</p>
        {!own && <p className="text-xs text-tx2" data-testid="npc-committee-note">הצעה של {g.members.find(m => m.id === b.sponsorId)?.fullName ?? 'הממשלה'}. כחברי הוועדה אפשר להשפיע על קצב ההתקדמות שלה לקריאה שנייה ושלישית. אחרת היא מתקדמת לבד בין החודשים.</p>}
        {own && <><div className="grid gap-1"><div className="flex justify-between text-xs"><b>בשלות ההצעה בוועדה</b><b dir="ltr" data-testid="ripe-num">{Math.round(st.ripe)} / {CM.needed}</b></div>
          <div className="h-3 rounded-full bg-white/10 overflow-hidden" dir="ltr" role="meter" aria-label="בשלות בוועדה" aria-valuenow={Math.round(st.ripe)} aria-valuemax={CM.needed}><div className={`h-full ${miss === 0 ? 'bg-emerald-500' : 'bg-accent'}`} style={{ width: `${(st.ripe / CM.needed) * 100}%` }} /></div></div>
        {miss > 0 ? <div className="border border-amber-500/50 rounded-lg p-2.5 text-xs grid gap-1" data-testid="ripe-block"><b>מה חוסם את ההצעה:</b><span>חסרות עוד {miss} נקודות בשלות (צריך {CM.needed}). לבד זה ייקח בערך {monthsAlone(g, b)} חודשים. מה אפשר: דיון בוועדה (פעולה, עד {CM.hearing.max} נקודות) או שכנוע חבר/ת ועדה (פעולה, עד {CM.persuade.max}).</span></div>
          : <Badge tone="ok">ההצעה בשלה לקריאה שנייה ושלישית</Badge>}
        <Btn variant="primary" className="min-h-[48px]" disabled={!can} onClick={() => setPick(true)} data-testid="hearing-open">דיון בוועדה (פעולה)</Btn></>}
        <div className="card p-2.5 grid gap-1.5" data-testid="committee-acts"><b className="text-xs">כלים בוועדה</b>
          <div className="grid grid-cols-2 gap-1.5">
            <Btn size="sm" className="min-h-[44px]" disabled={!can} onClick={() => apply({ type: 'LAW61', act: 'support', billId: b.id })} data-testid="act-support">תמיכה וקידום בוועדה (פעולה)</Btn>
            {!own && <Btn size="sm" className="min-h-[44px]" disabled={!can} onClick={() => apply({ type: 'LAW61', act: 'delay', billId: b.id })} data-testid="act-delay">עיכוב בשאלות ודיון ארוך (פעולה)</Btn>}
            <Btn size="sm" className="min-h-[44px]" disabled={!can || !!b.x?.acted?.includes('reserve')} onClick={() => apply({ type: 'LAW61', act: 'reserve', billId: b.id })} data-testid="act-reserve">הסתייגות ממוקדת / תיקון סעיף (פעולה)</Btn>
            {!own && <Btn size="sm" variant="danger" className="min-h-[44px]" disabled={!can || !!b.x?.flooded} onClick={() => apply({ type: 'LAW61', act: 'flood', billId: b.id })} data-testid="act-flood">הצפת הסתייגויות (פעולה)</Btn>}
          </div>
          <AideButton b={b} /><p className="text-[11px] text-tx2">{b.x?.aide ? `עם בדיקת העוזר: הסתייגות חזקה יותר, תמיכה +${L.committeeAct.support.aideBonus}, שכנוע +${L.committeeAct.persuadeAideBonus}.` : 'בדיקת לשון החוק של עוזר מחזקת את הכלים האלה.'}</p></div>
        {own && <h4 className="font-bold text-sm">שכנוע חברי הוועדה ({members.length})</h4>}
        {!own && <h4 className="font-bold text-sm">חברי הוועדה ({members.length})</h4>}
        {members.length === 0 ? <Empty>אין חברים פעילים בוועדה.</Empty> : <ul className="grid gap-1.5" data-testid="committee-members">{members.map(m => {
          const f = memberForecast(g, b, m.id); const won = st.won.includes(m.id); const party = g.parties.find(p => p.id === m.currentPartyId)
          return (<li key={m.id} className="border border-line rounded-lg p-2 grid gap-1.5">
            <div className="flex items-center gap-2"><div className="flex-1 min-w-0"><div className="font-semibold truncate">{m.fullName}{m.id === me ? ' (אתם)' : ''}{m.id === c?.chairId ? ' · יו"ר' : ''}</div><div className="text-[11px] text-tx2 truncate">{party?.hebrewName}</div></div>
              <Badge tone={FC[f][1]}>{FC[f][0]} (לפי הקו של הסיעה)</Badge>{won && <Badge tone="ok">שוכנע/ה</Badge>}</div>
            {m.id !== me && <div className="flex gap-1.5">{own && <Btn size="sm" className="min-h-[44px] flex-1" disabled={!can || won} onClick={() => apply({ type: 'CAREER61_COMMITTEE', billId: b.id, act: 'persuade', mkId: m.id })} data-testid="persuade">שכנוע חבר/ת הוועדה (פעולה)</Btn>}
              <Btn size="sm" className="min-h-[44px] flex-1" disabled={k.actionsLeft <= 0} onClick={() => onMeet(m)}>פגישה</Btn></div>}
          </li>) })}</ul>}
        {own && <Btn variant="primary" className="min-h-[48px]" disabled={miss > 0 || !can} onClick={() => { if (apply({ type: 'CAREER61_BILL_STEP', billId: b.id })) onClose() }} data-testid="committee-advance">להעלות לקריאה שנייה ושלישית (פעולה)</Btn>}
      </div>
      <Modal open={pick} onClose={() => setPick(false)} title="דיון בוועדה: מוזמנים" full>
        <div className="grid gap-2 text-sm" data-testid="invitees">
          <p className="text-xs text-tx2">בחרו עד {CM.hearing.maxInvitees} מוזמנים. כל אחד יציג עמדה, ואתם תשאלו שאלה אחת. מוזמן שנוטה לתמוך בהצעה מבשיל אותה יותר. (דמויות בדיוניות.)</p>
          {inviteesFor(b).map(i => { const lean = Math.sign(stance || 1) * i.lean; const done = st.invited.includes(i.id); return (
            <button key={i.id} disabled={done} aria-pressed={sel.includes(i.id)} onClick={() => toggle(i.id)} className={`card p-2.5 text-start min-h-[52px] ${sel.includes(i.id) ? 'border-accent bg-accent/10' : ''} ${done ? 'opacity-50' : ''}`}>
              <b>{i.name}</b><span className="block text-[11px] text-tx2">{done ? 'כבר נשמע/ה' : lean > 15 ? 'נוטה לתמוך בהצעה' : lean < -15 ? 'נוטה להתנגד להצעה' : 'עמדה מאוזנת'}</span></button>) })}
          <Btn variant="primary" className="min-h-[48px]" disabled={!sel.length || !can} onClick={hold} data-testid="hearing-go">להתחיל את הדיון (פעולה)</Btn>
        </div>
      </Modal>
    </Modal>)
}
