import { useState } from 'react'
import { Eye, Gavel, Lock, ScrollText, ShieldAlert, UserCheck } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { barredFromCommittees, canSpeak, canVote, hasSubstitute, isClassified, isPermanentMember, isSittingMk, myParty, partyQuota, partySeatsUsed } from '../engine/knesset61'
import type { Committee } from '../types'

const chip = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-line bg-white/5 text-[11px] font-semibold whitespace-nowrap'

/** Per-committee rights and actions per the Knesset rules: speaking vs voting, faction quota, the minister bar and the three committee powers. */
export function CommitteeRules({ c, billId }: { c: Committee; billId?: string }) {
  const { game: g, apply } = useGame(); const k = g.career61!; const can = k.actionsLeft > 0 && !g.career?.legacy
  const [ministry, setMinistry] = useState(''); const sitting = isSittingMk(g)
  if (!sitting || c.special) return null
  const p = myParty(g); const quota = p ? partyQuota(g, p.id) : 0; const used = p ? partySeatsUsed(g, c, p.id) : 0
  const barred = barredFromCommittees(g); const member = isPermanentMember(g, c); const vote = canVote(g, c); const speak = canSpeak(g, c); const classified = isClassified(c)
  const act = (a: Record<string, unknown>) => apply({ type: 'CAREER61_CMT', committeeId: c.id, ...a } as never)
  const mins = g.government.ministries.filter(m => m.active && m.ministerId)
  const mid = ministry || mins[0]?.id || ''
  return (
    <div className="grid gap-2 border-t border-line/60 pt-2" data-testid="committee-rules">
      <div className="flex gap-1.5 flex-wrap text-[11px]">
        <span className={chip} data-testid="party-quota">מושבי הסיעה בוועדה: <bdi dir="ltr" className="num">{used}/{quota}</bdi></span>
        <span className={`${chip} ${speak ? 'text-sky-300 border-sky-500/40' : 'text-amber-300 border-amber-500/40'}`} data-testid="right-speak">{speak ? 'השתתפות ודיבור' : 'ללא זכות דיבור'}</span>
        <span className={`${chip} ${vote ? 'text-emerald-300 border-emerald-500/40' : ''}`} data-testid="right-vote">{vote ? (member && !barred ? 'זכות הצבעה: חבר קבוע' : 'זכות הצבעה: ממלא מקום') : 'ללא זכות הצבעה'}</span></div>
      {classified && !member && <p className="text-[11px] text-amber-300 flex items-center gap-1" data-testid="classified-lock"><Lock size={12} aria-hidden />דיון חסוי - לחברי ועדה קבועים בלבד</p>}
      {barred && <p className="text-[11px] text-amber-300 flex items-start gap-1" data-testid="minister-bar"><ShieldAlert size={12} className="mt-0.5 shrink-0" aria-hidden />שרים וסגני שרים מנועים מלכהן כחברי ועדה קבועים לפי תקנון הכנסת</p>}
      {!member && !barred && <div className="grid grid-cols-3 gap-1.5">
        <Btn size="sm" className="min-h-[44px]" disabled={!can || used >= quota} onClick={() => act({ act: 'join' })} data-testid="cm-request-join">בקשת מושב קבוע</Btn>
        <Btn size="sm" className="min-h-[44px]" disabled={!can || used < quota} onClick={() => act({ act: 'swap' })} data-testid="cm-request-swap">בקשת החלפה</Btn>
        <Btn size="sm" className="min-h-[44px]" disabled={!can || classified || hasSubstitute(g, c)} onClick={() => act({ act: 'substitute' })} data-testid="cm-request-sub">ממלא מקום להצבעה</Btn></div>}
      {barred && !member && <Btn size="sm" className="min-h-[44px]" disabled={!can || classified || hasSubstitute(g, c)} onClick={() => act({ act: 'substitute' })} data-testid="cm-request-sub">{hasSubstitute(g, c) ? 'ממלא מקום להצבעה ✓' : 'ממלא מקום להצבעה'}</Btn>}
      {vote && <div className="grid gap-1.5" data-testid="committee-powers">
        <b className="text-xs flex items-center gap-1"><Gavel size={13} aria-hidden />סמכויות הוועדה</b>
        <Btn size="sm" className="min-h-[44px] justify-start" disabled={!can || !billId} onClick={() => act({ act: 'prepare', billId })} data-testid="power-prepare"><ScrollText size={14} aria-hidden />הכנת חוקים וניסוח סעיפים</Btn>
        {mins.length > 0 && <>
          <select className="input min-h-[44px] text-xs" aria-label="משרד" value={mid} onChange={e => setMinistry(e.target.value)}>{mins.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          <Btn size="sm" className="min-h-[44px] justify-start" disabled={!can} onClick={() => act({ act: 'oversight', ministryId: mid })} data-testid="power-oversight"><Eye size={14} aria-hidden />פיקוח פרלמנטרי: זימון שר ודיון פיקוח</Btn>
          <div className="grid grid-cols-2 gap-1.5"><Btn size="sm" className="min-h-[44px]" disabled={!can} onClick={() => act({ act: 'regulation', ministryId: mid, choice: 'approve' })} data-testid="power-approve"><UserCheck size={14} aria-hidden />אישור תקנות והעברות</Btn>
            <Btn size="sm" className="min-h-[44px]" disabled={!can} onClick={() => act({ act: 'regulation', ministryId: mid, choice: 'block' })} data-testid="power-block">חסימת תקנות והעברות</Btn></div></>}
      </div>}
    </div>)
}
