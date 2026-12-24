import { useState, type ReactNode } from 'react'
import { Flag, Lock, Star, ShieldAlert, HeartHandshake, GitBranch, Megaphone, Target } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card } from './ui'
import { go } from '../utils/useRoute'
import { PL, listState, leaderParty } from '../engine/partylist'
import { BADGE_LABEL, actRows, listSlot, partyOf, partyStatus, internalPower, rebels, tierNeed, P61, type Tier } from '../engine/party61'
import { fmtMoney } from '../utils/money'

const TIER_LABEL: Record<Tier, string> = { entry: 'בסיס', mid: 'בינוני', senior: 'בכיר' }
const TONE = { real: 'ok', border: 'warn', unreal: 'bad' } as const
const Lk = ({ children }: { children: ReactNode }) => <p className="flex items-start gap-1.5 text-[11px] text-amber-300 leading-snug" data-testid="act-need"><Lock size={12} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />{children}</p>

/** Section 1: a player without a party sees a gate, not an empty party hub. */
export function PartyGate() {
  return (<div className="grid gap-3 pb-36" data-testid="party-gate">
    <div className="card p-4 grid gap-3 text-center"><Flag size={30} strokeWidth={1.75} className="mx-auto text-accent" aria-hidden /><b className="text-lg">אינכם משויכים למפלגה</b>
      <p className="text-sm text-tx2 leading-snug">אזור המפלגה נפתח אחרי הצטרפות או הקמה של מפלגה. אפשר לעשות זאת באזור "שטח ופעילות ציבורית".</p>
      <button type="button" className="min-h-[48px] rounded-xl bg-accent text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2" onClick={() => go('m-field')} data-testid="gate-to-field"><Megaphone size={16} strokeWidth={1.75} aria-hidden />לשטח ופעילות ציבורית</button></div></div>)
}

/** Section 2/3: projected list slot card. */
export function SlotCard() {
  const { game: g } = useGame(); const s = listSlot(g); const p = partyOf(g)
  return (<div className="card p-3 grid gap-2 border-t-2 border-t-accent" data-testid="slot-card">
    <div className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 text-sm font-extrabold"><Target size={16} strokeWidth={1.75} className="text-accent" aria-hidden />פריימריז וכניסה לרשימה</span><Badge tone={TONE[s.badge]}><span data-testid="slot-badge">{BADGE_LABEL[s.badge]}</span></Badge></div>
    <p className="text-sm">מקום משוער ברשימה: <b className="num" dir="ltr" data-testid="slot-num">#{s.slot}</b></p>
    <p className="text-[11px] text-tx2 leading-snug">צפי מנדטים ל{p?.hebrewName ?? 'מפלגה'}: <bdi dir="ltr" className="num inline-block">{s.seats}</bdi>{p && p.seats === 0 ? ' (לפי סקרים, המפלגה מחוץ לכנסת כרגע)' : ''}. כוח פנימי: <bdi dir="ltr" className="num inline-block">{internalPower(g)}</bdi></p></div>)
}

/** Rank-tiered internal actions (non-leader members and sitting MKs). */
export function RankActions() {
  const { game: g, apply } = useGame(); const k = g.career61!; const canAct = k.actionsLeft > 0 && !g.career?.legacy
  const rows = actRows(g); const [fb, setFb] = useState('')
  const tiers: Tier[] = ['entry', 'mid', 'senior']
  return (<div className="grid gap-3" data-testid="rank-actions">
    {tiers.map(t => { const list = rows.filter(r => r.tier === t); if (!list.length) return null; const lock = tierNeed(g, t)
      return (<Card key={t} title={<span className="inline-flex items-center gap-2">{TIER_LABEL[t]}{lock && <Lock size={13} strokeWidth={1.75} className="text-amber-300" aria-hidden />}</span>}>
        <div className="grid gap-2" data-testid={`tier-${t}`}>{lock && <Lk>{lock}</Lk>}
          {list.map(r => (<button key={r.id} type="button" className="card p-3 min-h-[56px] text-start grid gap-0.5 disabled:opacity-45" disabled={!canAct || !!r.need || r.done} data-testid={`pact-${r.id}`} onClick={() => { apply({ type: 'CAREER61_PARTY', act: r.id }); setFb(r.label) }}>
            <b className="text-sm">{r.label}</b><span className="text-[11px] text-tx2 leading-snug">{r.done ? 'בוצע החודש' : r.blurb}</span>
            {P61.acts[r.id]?.funds ? <span className="text-[11px] text-amber-300">עלות: {fmtMoney(P61.acts[r.id].funds!)}</span> : null}</button>))}
          {t === 'senior' && g.career && partyStatus(g) === 'mk' && <SplitLink />}</div></Card>) })}
    {fb && <p className="sr-only" role="status">{fb}</p>}</div>)
}
function SplitLink() {
  const { game: g } = useGame(); const p = partyOf(g); const seats = p?.seats ?? 0
  const ok = seats >= P61.slot.top - 2
  return <button type="button" className="card p-3 min-h-[56px] text-start flex items-center gap-3" onClick={() => go('m-split')} data-testid="pact-split"><GitBranch size={20} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="min-w-0 flex-1"><b className="block text-sm">התפלגות סיעתית (סעיף 59)</b><span className="block text-[11px] text-tx2 leading-snug">נדרשים שליש מהסיעה ולפחות 3 ח"כים{ok ? '' : ''}</span></span></button>
}

/** Section 4: leader tools: list method (3 methods), starred externals, discipline, link to the single merger screen. Works with seats === 0. */
export function LeaderTools() {
  const { game: g, apply } = useGame(); const k = g.career61!; const me = leaderParty(g); const st = listState(g)
  const canAct = k.actionsLeft > 0 && !g.career?.legacy; const since = st.changedMonth !== undefined ? k.month - st.changedMonth : 99
  if (!me) return null
  const rb = rebels(g); const noSeats = me.seats === 0
  return (<>
    <Card title="איך נבחרת הרשימה" id="list-method"><div className="grid gap-2">
      <p className="text-xs text-tx2">היום: <b>{PL.method.label[st.method]}</b>. {PL.method.blurb[st.method]}</p>
      {(['leader', 'committee', 'primaries'] as const).map(m => <Btn key={m} variant={st.method === m ? 'primary' : 'default'} className="min-h-[48px] text-start" disabled={st.method === m || since < PL.method.cooldownMonths} data-testid={`method-${m}`} onClick={() => apply({ type: 'CAREER61_LIST', act: 'method', method: m })}>{PL.method.label[m]}{st.method === m ? ' (נוכחי)' : ''}</Btn>)}
      {since < PL.method.cooldownMonths && <p className="text-[11px] text-tx2">אפשר לשנות שוב בעוד <bdi dir="ltr" className="num inline-block">{PL.method.cooldownMonths - since}</bdi> חודשים.</p>}</div></Card>
    <Card title="שריון כוכבים ברשימה" id="list-stars"><div className="grid gap-2">
      <p className="text-[11px] text-tx2 leading-snug">כוכב חיצוני מעלה את הסקר וההכרה, אבל פוגע באחדות המפלגה (<bdi dir="ltr" className="num inline-block">{PL.star.unityHit}</bdi>) כי הוא תופס מקום ברשימה. עד {PL.star.max} כוכבים. דמויות בדויות.</p>
      {PL.stars.map(x => { const has = st.stars.includes(x.id); return <Btn key={x.id} className="min-h-[56px] text-start" disabled={!canAct || has || st.stars.length >= PL.star.max || k.funds < x.price} data-testid={`star-${x.id}`} onClick={() => apply({ type: 'CAREER61_LIST', act: 'star', starId: x.id })}><span className="grid"><b className="inline-flex items-center gap-1"><Star size={13} strokeWidth={1.75} aria-hidden />{x.name}{has ? ' (ברשימה)' : ''}</b><span className="text-[11px] text-tx2">{x.blurb} · {fmtMoney(x.price)}</span></span></Btn> })}</div></Card>
    <Card title="איחוד מפלגות ובלוק טכני" id="list-merge-link"><div className="grid gap-2"><p className="text-xs text-tx2 leading-snug">מיזוג מלא (סעיף 60) ובלוק טכני לבחירות מנוהלים במסך אחד, גם כשהמפלגה מחוץ לכנסת.</p>
      <button type="button" className="min-h-[48px] rounded-xl border border-accent/50 text-accent font-extrabold text-sm flex items-center justify-center gap-2" onClick={() => go('m-split')} data-testid="to-merge-screen"><GitBranch size={16} strokeWidth={1.75} aria-hidden />למסך איחוד ופיצול</button></div></Card>
    <Card title="משמעת סיעתית" id="discipline"><div className="grid gap-2">
      {noSeats ? <p className="flex items-start gap-1.5 text-sm text-amber-300" data-testid="discipline-locked"><Lock size={14} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />זמין לאחר כניסת המפלגה לכנסת</p>
        : rb.length === 0 ? <p className="text-xs text-tx2" data-testid="discipline-none">אין כרגע ח"כים מורדים בסיעה.</p>
        : rb.map(m => <div key={m.id} className="card p-3 grid gap-2" data-testid={`rebel-${m.id}`}><b className="text-sm">{m.fullName} <span className="text-[11px] text-tx2 font-normal">נאמנות <bdi dir="ltr" className="num inline-block">{Math.round(m.loyaltyToLeader)}</bdi></span></b>
          <div className="grid grid-cols-2 gap-2"><Btn className="min-h-[44px]" disabled={!canAct} data-testid={`sanction-${m.id}`} onClick={() => apply({ type: 'CAREER61_PARTY', act: 'sanction', memberId: m.id })}><ShieldAlert size={14} strokeWidth={1.75} aria-hidden /> הטלת משמעת</Btn><Btn className="min-h-[44px]" disabled={!canAct} data-testid={`reconcile-${m.id}`} onClick={() => apply({ type: 'CAREER61_PARTY', act: 'reconcile', memberId: m.id })}><HeartHandshake size={14} strokeWidth={1.75} aria-hidden /> שיחת פיוס</Btn></div></div>)}</div></Card>
  </>)
}
