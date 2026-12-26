import { powerOf } from '../engine/extras61'
import { CoachTip } from './CoachTip'
import { MinReq } from './Num'
import { useEffect, useMemo, useState } from 'react'
import { Crown, Gavel, PlusCircle, Radio, Hourglass, Zap, ShieldCheck, Landmark } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { CommitteeSheet } from './CommitteeSheet'
import { CommitteeRules } from './CommitteeRules'
import { isSittingMk } from '../engine/knesset61'
import { go } from '../utils/useRoute'
import { CM, ensureCommitteeState } from '../engine/committee61'
import { SP } from '../engine/lobby'
import { approvalOdds, specialCommittees } from '../engine/special61'
import { TOPIC_LABEL, ensureCommittees } from '../engine/parliament'
import type { KnessetMember, Committee } from '../types'

const chip = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-line bg-white/5 text-[11px] font-semibold whitespace-nowrap'

/** Phase 5: the Knesset committees screen - member/chair status, committee cards with live bills, special committees with chair perks. */
export function CommitteesScreen({ onMeet }: { onMeet?: (m: KnessetMember) => void }) {
  const { game: g, apply, mutate } = useGame(); const k = g.career61!; const c = g.career!
  const me = c.personId; const isMk = g.members.some(m => m.id === me && m.status === 'active'); const can = k.actionsLeft > 0 && !c.legacy && isMk
  const [cm, setCm] = useState<string | null>(null); const [make, setMake] = useState(false); const [more, setMore] = useState(false)
  // committees are created lazily by the engine; until then show the standing list as a read-only preview (never written to state)
  const preview = g.committees.length === 0
  // materialize the standing committees in state so every id shown here exists for the actions (a preview id caused "הוועדה לא נמצאה")
  useEffect(() => { if (g.committees.length === 0) mutate(s => { ensureCommittees(s) }, { silent: true }) }, [g.committees.length, mutate])
  const cms = useMemo(() => { if (!preview) return g.committees; const t = { ...g, committees: [] as Committee[] }; ensureCommittees(t); return t.committees }, [preview, g.committees, g.parties, g.members, g.government]) // eslint-disable-line react-hooks/exhaustive-deps
  const partyOfChair = (x: Committee) => { const m = g.members.find(y => y.id === x.chairId); return g.parties.find(p => p.id === m?.currentPartyId) }
  const name = (id: string | null) => g.members.find(m => m.id === id)?.fullName ?? 'ללא יו"ר'
  const billsOf = (x: Committee) => g.bills.filter(b => b.stage === 'committee' && (b.committeeId === x.id))
  const mineSeat = cms.filter(x => me && x.memberIds.includes(me)); const chairs = cms.filter(x => x.chairId === me)
  const specials = specialCommittees(g); const regular = cms.filter(x => !x.special).slice().sort((a, b) => billsOf(b).length - billsOf(a).length)
  const shown = more ? regular : regular.slice(0, 5)

  const card = (x: Committee) => {
    const bills = billsOf(x); const own = bills.find(b => b.author === 'player'); const npcSeat = !own && me && x.memberIds.includes(me) ? bills[0] : undefined
    const ripe = own ? ensureCommitteeState(g, own).ripe : 0; const isChair = x.chairId === me
    return (
      <section key={x.id} className={`card p-3 grid gap-2 ${x.special ? 'border-amber-400/60' : ''}`} data-testid={`cm-${x.special ? 'special' : 'reg'}`}>
        {powerOf(x.name) && <span className="text-[11px] text-amber-300 whitespace-nowrap" data-testid="cm-power">סמכות מיוחדת: {powerOf(x.name)!.label}</span>}
        <div className="flex items-center gap-2 flex-wrap"><b className="text-[15px] leading-tight">{x.name}</b>
          {x.special && <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-slate-950" data-testid="special-badge">ועדה מיוחדת{isChair ? ' · בראשותך' : ''}</span>}
          {!x.special && me && x.memberIds.includes(me) && <span className={`${chip} text-emerald-300 border-emerald-500/40`}>{g.career61?.gender === 'f' ? 'חברה' : 'חבר'}</span>}</div>
        <div className="text-xs text-tx2 flex items-center gap-1.5 flex-wrap">{partyOfChair(x) && <span className={chip} data-testid="chair-party"><i className="w-2 h-2 rounded-full" style={{ background: partyOfChair(x)!.color }} aria-hidden />{partyOfChair(x)!.shortName}</span>}יו"ר: <b className="text-tx">{name(x.chairId)}</b>{x.topic ? ` · ${TOPIC_LABEL[x.topic]}` : ''} · {x.memberIds.length} חברים</div>
        {bills.length > 0 && <div className="flex gap-1.5 flex-wrap"><span className={`${chip} text-sky-300 border-sky-500/40`}>{bills.length} {bills.length === 1 ? 'הצעה בדיון' : 'הצעות בדיון'}</span></div>}
        {own && <div className="grid gap-1" data-testid="cm-ripe"><div className="flex justify-between text-[11px] text-tx2"><span>בשלות בוועדה: {own.title}</span><b dir="ltr">{Math.round(ripe)} / {CM.needed}</b></div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden" dir="ltr"><div className="h-full bg-accent" style={{ width: `${ripe / CM.needed * 100}%` }} /></div></div>}
        {own && <div className="grid grid-cols-2 gap-2"><Btn variant="primary" className="min-h-[44px]" onClick={() => setCm(own.id)}>דיון בוועדה</Btn><Btn className="min-h-[44px]" onClick={() => setCm(own.id)}>שכנוע חברי ועדה</Btn></div>}
        {npcSeat && <Btn className="min-h-[44px]" onClick={() => setCm(npcSeat.id)}>הגשת הסתייגות</Btn>}
        {!x.special && <CommitteeRules c={x} billId={(own ?? npcSeat ?? bills[0])?.id} />}
        {!own && !npcSeat && bills.length === 0 && <p className="text-[11px] text-tx2">אין כרגע הצעות בוועדה.</p>}
        {x.special && isChair && <div className="grid gap-1.5 border-t border-line pt-2" data-testid="chair-perks">
          <b className="text-xs flex items-center gap-1"><Crown size={14} className="text-amber-300" aria-hidden />סמכויות יו"ר</b>
          {bills.filter(b => !(b.x?.acted ?? []).includes(b.author === 'player' ? 'accel' : 'bury')).slice(0, 3).map(b => (
            <div key={b.id} className="flex items-center gap-2 text-xs"><span className="flex-1 min-w-0 truncate">{b.title}</span>
              {b.author === 'player' ? <Btn size="sm" className="min-h-[44px]" disabled={!can} onClick={() => apply({ type: 'CAREER61_SPECIAL', act: 'accelerate', committeeId: x.id, billId: b.id })}><Zap size={14} aria-hidden />זירוז דיון</Btn>
                : <Btn size="sm" className="min-h-[44px]" disabled={!can} onClick={() => apply({ type: 'CAREER61_SPECIAL', act: 'bury', committeeId: x.id, billId: b.id })}><Hourglass size={14} aria-hidden />עיכוב</Btn>}</div>))}
          <Btn variant="primary" className="min-h-[44px]" disabled={!can || (x.special!.lastEmergency !== undefined && k.month - x.special!.lastEmergency < SP.committee.perks.emergencyCooldown)} onClick={() => apply({ type: 'CAREER61_SPECIAL', act: 'emergency', committeeId: x.id })} data-testid="emergency"><Radio size={16} aria-hidden />דיון חירום פתוח לתקשורת (פעולה)</Btn>
        </div>}
      </section>)
  }

  return (
    <div className="grid gap-3 pb-36" data-testid="committees-screen">
      <CoachTip id="committee" title="הוועדות: שם נקבע גורל החוקים">חברים קבועים מצביעים בוועדה, ח"כים אחרים יכולים לדבר בלבד. יו"ר ועדה שולט בלוח הדיונים. אפשר להצטרף לוועדה או להחליף חברות.</CoachTip>
      <section className="card p-3 flex items-start gap-2.5" data-testid="my-committee-status">
        <span className="w-9 h-9 rounded-xl grid place-items-center border shrink-0 text-indigo-300 bg-indigo-500/10 border-indigo-500/30" aria-hidden><ShieldCheck size={18} strokeWidth={1.75} /></span>
        <div className="text-xs min-w-0"><b className="block text-sm mb-0.5">הסטטוס שלך בוועדות</b>
          {!isMk ? (g.career61?.gender === 'f' ? 'רק ח"כית מכהנת יושבת בוועדות.' : 'רק ח"כ מכהן יושב בוועדות.') : <>{g.career61?.gender === 'f' ? 'חברה' : 'חבר'} ב-<b>{mineSeat.length}</b> ועדות{chairs.length ? <> · יו"ר <b>{chairs.map(x => x.name).join(', ')}</b></> : ''}.{!chairs.length && <span className="text-tx2"> ראשות ועדה דורשת הקמת ועדה מיוחדת (השפעה <MinReq value={SP.committee.influenceMin} />) או הסכם קואליציוני.</span>}</>}</div>
      </section>
      {!isSittingMk(g) && <section className="card p-3 grid gap-2" data-testid="citizen-committee"><p className="text-xs text-tx2">מחוץ לכנסת אין מושב בוועדה ואין זכות הצבעה. אפשר להשתתף בדיון פתוח ולהביע עמדה.</p><Btn className="min-h-[44px]" onClick={() => go('m-bills')} data-testid="citizen-hearing-link">לדיונים הפתוחים לציבור</Btn></section>}
      {k.committeeNote && <p className="text-xs rounded-lg border border-line p-2 text-tx2" role="status" data-testid="committee-note">{k.committeeNote}</p>}
      {k.committeeDemand && <div className="card p-3 text-xs grid gap-1.5 border-amber-400/40" data-testid="demand-card"><b className="flex items-center gap-1"><Landmark size={14} aria-hidden />דרישה במשא ומתן הקואליציוני הבא</b><span>{k.committeeDemand.name} · מוגשת בהקמת הממשלה (נדרש מוניטין <MinReq value={SP.committee.demandRep} />).</span><Btn size="sm" className="min-h-[44px] self-start" onClick={() => apply({ type: 'CAREER61_SPECIAL', act: 'undemand' })}>ביטול הדרישה</Btn></div>}

      {specials.map(card)}
      <Btn className="min-h-[44px] border-dashed" disabled={!can || c.influence < SP.committee.influenceMin} onClick={() => setMake(true)} data-testid="special-open"><PlusCircle size={18} strokeWidth={1.75} aria-hidden />יוזמה להקמת ועדה מיוחדת</Btn>
      <h3 className="text-xs font-bold text-tx2 flex items-center gap-1.5"><Gavel size={14} aria-hidden />ועדות הכנסת</h3>
      {shown.map(card)}
      {regular.length > 5 && <Btn className="min-h-[44px]" onClick={() => setMore(v => !v)} data-testid="cm-more">{more ? 'פחות ועדות' : `עוד ${regular.length - 5} ועדות`}</Btn>}
      {make && <MakeSpecial onClose={() => setMake(false)} />}
      {cm && <CommitteeSheet billId={cm} onClose={() => setCm(null)} onMeet={m => { setCm(null); onMeet?.(m) }} />}
    </div>)
}

function MakeSpecial({ onClose }: { onClose: () => void }) {
  const { game: g, apply } = useGame(); const c = g.career!; const k = g.career61!
  const [way, setWay] = useState<'initiative' | 'demand'>('initiative'); const [topicId, setTopicId] = useState(SP.topics[0].id)
  const [name, setName] = useState(`הוועדה המיוחדת ל${SP.topics[0].label}`); const [edited, setEdited] = useState(false); const [focus, setFocus] = useState<'fast' | 'oversight'>('fast')
  const { odds, parts } = approvalOdds(g, focus); const infOk = c.influence >= SP.committee.influenceMin; const full = specialCommittees(g).length >= SP.committee.maxSpecial
  const go = () => { if (apply(way === 'initiative' ? { type: 'CAREER61_SPECIAL', act: 'propose', topicId, name: name.trim(), focus } : { type: 'CAREER61_SPECIAL', act: 'demand', topicId, name: name.trim() })) onClose() }
  const seg = (on: boolean) => `min-h-[44px] rounded-xl border text-xs font-bold px-2 ${on ? 'border-accent bg-accent/20 text-tx' : 'border-line text-tx2'}`
  return (
    <Modal open onClose={onClose} title="ועדה מיוחדת" full>
      <div className="grid gap-3 text-sm pb-6" data-testid="special-sheet">
        <div className="grid grid-cols-2 gap-1.5"><button type="button" className={seg(way === 'initiative')} aria-pressed={way === 'initiative'} onClick={() => setWay('initiative')}>יוזמה בוועדת הכנסת</button><button type="button" className={seg(way === 'demand')} aria-pressed={way === 'demand'} onClick={() => setWay('demand')} data-testid="way-demand">דרישה במשא קואליציוני</button></div>
        <div className="grid grid-cols-3 gap-1.5">{SP.topics.map(t => <button key={t.id} type="button" aria-pressed={topicId === t.id} className={seg(topicId === t.id)} onClick={() => { setTopicId(t.id); if (!edited) setName(`הוועדה המיוחדת ל${t.label}`) }}>{t.label}</button>)}</div>
        <label className="grid gap-1 text-xs text-tx2">שם הוועדה<input aria-label="שם הוועדה" className="input min-h-[44px]" maxLength={SP.committee.nameMax} value={name} onChange={e => { setName(e.target.value); setEdited(true) }} /></label>
        {way === 'initiative' ? <>
          <div className="grid grid-cols-2 gap-1.5"><button type="button" className={seg(focus === 'fast')} aria-pressed={focus === 'fast'} onClick={() => setFocus('fast')}>חקיקה מהירה</button><button type="button" className={seg(focus === 'oversight')} aria-pressed={focus === 'oversight'} onClick={() => setFocus('oversight')}>פיקוח ודיונים ציבוריים</button></div>
          <div className="card p-3 grid gap-1.5" data-testid="odds-meter"><div className="flex justify-between text-xs"><b>סיכוי אישור בוועדת הכנסת</b><b dir="ltr">{odds}%</b></div>
            <div className="h-3 rounded-full bg-white/10 overflow-hidden" dir="ltr" role="meter" aria-valuenow={odds} aria-valuemax={100}><div className="h-full" style={{ width: `${odds}%`, background: odds >= 60 ? '#10b981' : odds >= 35 ? '#f59e0b' : '#ef4444' }} /></div>
            <ul className="text-[11px] text-tx2 grid grid-cols-2 gap-x-3">{parts.map(p => <li key={p.label} className="flex justify-between"><span>{p.label}</span><b dir="ltr">{p.value > 0 ? '+' : ''}{p.value}</b></li>)}</ul></div>
          <div className="flex gap-1.5 flex-wrap"><span className={chip}>עלות: פעולה אחת</span><span className={`${chip} ${infOk ? '' : 'border-red-500/60 text-red-300'}`}>השפעה <MinReq value={SP.committee.influenceMin} /> (יש {Math.round(c.influence)})</span><span className={chip}>מחיר: {SP.committee.influenceCost} השפעה</span></div>
        </> : <p className="text-xs text-tx2">דרישה בינונית: מעל סגן שר ומתחת לתיק שר. בהקמת הממשלה הבאה, אם המפלגה בקואליציה והמוניטין שלך <MinReq value={SP.committee.demandRep} />, הוועדה תוקם ואתם תעמדו בראשה.</p>}
        {full && <p className="text-xs text-warn">כבר יש {SP.committee.maxSpecial} ועדות מיוחדות.</p>}
        <Btn variant="primary" className="min-h-[48px] font-extrabold" disabled={name.trim().length < 3 || (way === 'initiative' && (k.actionsLeft <= 0 || !infOk || full))} onClick={go} data-testid="special-submit">{way === 'initiative' ? 'הגשת היוזמה (פעולה)' : 'הוספת הדרישה'}</Btn>
      </div>
    </Modal>)
}
