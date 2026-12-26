import { Gavel, Landmark, Scale, Vote } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn } from './ui'
import { STANCE_LABEL, canDeclareFreeVote, canNorwegian, canSetGovStance, compromiseChance, isFreeVote } from '../engine/realism1'
import type { Bill, GovStance } from '../types'

const TONE: Record<GovStance, 'ok' | 'bad' | 'warn' | 'mute'> = { support: 'ok', oppose: 'bad', delay: 'warn', free_vote: 'mute' }
/** the Ministerial Committee for Legislation line on a private bill, plus the player's levers over it */
export function MinisterialPanel({ b }: { b: Bill }) {
  const { game: g, apply } = useGame(); const k = g.career61; const me = g.career?.personId
  if (b.kind !== 'private' || !k) return null
  const st = b.x?.govStance; const can = k.actionsLeft > 0 && !g.career?.legacy
  const mine = b.sponsorId === me; const setter = canSetGovStance(g)
  const chance = compromiseChance(g)
  return (<div className="grid gap-2 rounded-xl border border-line bg-white/[.02] p-2.5 mt-1" data-testid="ministerial-panel">
    <div className="flex items-center justify-between gap-2 text-xs"><span className="flex items-center gap-1.5 min-w-0"><Scale size={14} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden /><b className="truncate">ועדת השרים לחקיקה</b></span><span className="flex items-center gap-1.5 shrink-0">
      {st ? <Badge tone={TONE[st]}>{STANCE_LABEL[st]}</Badge> : <Badge tone="mute">טרם נדונה</Badge>}{isFreeVote(b) && st !== 'free_vote' && <Badge tone="mute">חופש הצבעה</Badge>}</span></div>
    {setter && <div className="grid grid-cols-2 gap-2" role="group" aria-label="עמדת הממשלה">{(['support', 'oppose', 'delay', 'free_vote'] as GovStance[]).map(x =>
      <button key={x} type="button" disabled={!can || (st === x && b.x?.govBy === 'player') || (b.stage !== 'proposed' && b.stage !== 'committee')} aria-pressed={st === x} data-testid={`gov-${x}`} onClick={() => apply({ type: 'REALISM1', act: 'govStance', billId: b.id, stance: x })}
        className={`min-h-[44px] rounded-xl border text-xs font-bold px-1 disabled:opacity-40 ${st === x ? 'border-accent bg-accent/10 text-sky-200' : 'border-line text-tx'}`}>{STANCE_LABEL[x]}</button>)}</div>}
    {mine && (st === 'oppose' || st === 'delay') && !b.x?.compromised && <Btn size="sm" className="min-h-[44px]" disabled={!can} data-testid="gov-compromise" onClick={() => apply({ type: 'REALISM1', act: 'compromise', billId: b.id })}><Gavel size={14} aria-hidden />פשרה בוועדת השרים <span className="num" dir="ltr">{Math.round(chance * 100)}%</span></Btn>}
    {mine && (st === 'oppose' || st === 'delay') && !b.x?.compromised && <p className="text-[11px] text-tx2">הפשרה מרככת את הנוסח, ובתמורה אפשר להפוך את ההתנגדות לתמיכה או לחופש הצבעה.</p>}
    {canDeclareFreeVote(g, b) && <Btn size="sm" className="min-h-[44px]" disabled={!can} data-testid="free-vote" onClick={() => apply({ type: 'REALISM1', act: 'freeVote', billId: b.id })}><Vote size={14} aria-hidden />הכרזה על חופש הצבעה</Btn>}
  </div>)
}

/** Norwegian Law: the player-minister gives up the Knesset seat and keeps the portfolio */
export function NorwegianCard() {
  const { game: g, apply } = useGame(); const me = g.career?.personId; if (!me || !g.career61) return null
  const m = g.members.find(x => x.id === me); const out = !!m?.norwegianOut; const c = canNorwegian(g, me)
  if (!out && !c.ok) return null
  const rep = out ? g.members.find(x => x.id === m?.norwegianReplacementId) : null
  return (<section className="card p-3 grid gap-2" data-testid="norwegian-card"><h2 className="flex items-center gap-2 font-extrabold text-sm"><Landmark size={17} strokeWidth={1.75} className="text-sky-300" aria-hidden />החוק הנורווגי</h2>
    {out ? <p className="text-xs text-tx2" data-testid="norwegian-active">התפטרתם מהכנסת ונשארתם שרים. {rep ? `${rep.fullName} יושב/ת במקומכם` : ''}. אם תעזבו את הממשלה תחזרו לכנסת, והממלא/ת מקום יוצא/ת בעוינות.</p>
      : <><p className="text-xs text-tx2">מתפטרים מהכנסת ושומרים על התיק. הבא ברשימה נכנס לכנסת, אחדות המפלגה עולה והנאמנות של חברי הסיעה גם. אם תעזבו את הממשלה תחזרו, והממלא/ת מקום יפגע/תפגע ויהיה/תהיה יריב/ה.</p>
        <Btn variant="primary" className="min-h-[48px]" data-testid="norwegian-go" disabled={g.career61.actionsLeft <= 0} onClick={() => apply({ type: 'REALISM1', act: 'norwegian', personId: me })}>התפטרות לפי החוק הנורווגי</Btn></>}
  </section>)
}
