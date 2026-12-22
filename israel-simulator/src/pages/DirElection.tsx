import { DealsCard, NightDeals } from '../components/Realism2'
import { useEffect, useState } from 'react'
import { fmtMoney } from '../utils/money'
import { ArrowLeft } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Modal, PageTitle, PartyChip } from '../components/ui'
import { ElectionNight } from '../components/ElectionNight'
import { SeatBar } from '../components/SeatViz'
import { CE, EC, EL_ACTIONS, capOf, elChance, elTargets, electionStage, getEl, inviteChance, listChance, subStage } from '../engine/dirElection'
import { majorityInfo } from '../engine/coalition'
import { formatDate } from '../utils/misc'
import { go } from '../utils/useRoute'
import { BroadButton, OfferModal, SwornPreview, roundsLine } from '../components/FormationGame'
import type { DirDone, ElMonthReport } from '../types'

const pct = (p: number | null) => (p === null ? '—' : `${Math.round(p * 100)}%`)
const sgn = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}`
const STEPS = [['prep', 'הכנה'], ['campaign', 'קמפיין'], ['final', 'עימות'], ['night', 'ליל בחירות'], ['formation', 'הרכבת ממשלה']] as const

function Stepper({ cur }: { cur: string }) {
  const i = STEPS.findIndex(x => x[0] === cur)
  return <ol className="flex gap-1 mb-4 overflow-x-auto" aria-label="שלבי מחזור הבחירות" data-testid="el-stepper">{STEPS.map(([id, label], k) =>
    <li key={id} aria-current={k === i ? 'step' : undefined} className={`flex-1 min-w-[64px] text-center text-[11px] font-bold rounded-lg py-1.5 px-1 border ${k === i ? 'border-accent bg-accent/15 text-accent' : k < i ? 'border-emerald-400/40 text-emerald-300' : 'border-line text-tx2'}`}>{k < i ? '✓ ' : ''}{label}</li>)}</ol>
}
function Line({ a }: { a: DirDone }) {
  return <div className="text-xs bg-white/5 rounded-lg px-2 py-1.5"><div className="flex flex-wrap items-center gap-1.5"><b>{a.label}{a.targetLabel ? ` · ${a.targetLabel}` : ''}</b>
    {a.ok === null ? <Badge tone="info">בוצע</Badge> : <Badge tone={a.ok ? 'ok' : 'bad'}>{a.ok ? 'הצליח' : 'נכשל'}{a.chance !== null ? ` (סיכוי ${pct(a.chance)})` : ''}</Badge>}</div>
    <div className="text-tx2">{a.text}</div>{a.changes.length > 0 && <div className="text-[11px] text-tx2 mt-0.5">{a.changes.join(' · ')}</div>}</div>
}
function MonthReport({ r, onClose }: { r: ElMonthReport; onClose?: () => void }) {
  return <Card title={`סיכום: ${r.stage}`} className="mb-4 border-accent/50" actions={onClose && <Btn size="sm" variant="primary" onClick={onClose}>הבנתי <ArrowLeft size={14} /></Btn>}>
    {r.polls.length > 0 && <div className="grid grid-cols-2 gap-1.5 text-xs mb-2">{r.polls.map(p => <div key={p.id} className="flex justify-between gap-2 bg-white/5 rounded-lg px-2 py-1"><span>{p.name}</span><span className={`num font-bold ${p.after >= p.before ? 'text-emerald-300' : 'text-red-300'}`}>{p.before} → {p.after} ({sgn(p.after - p.before)})</span></div>)}</div>}
    <ul className="text-xs space-y-0.5 list-disc ps-4">{r.lines.map((x, i) => <li key={i}>{x}</li>)}</ul>
    {r.rivals.length > 0 && <div className="mt-2"><div className="text-[11px] font-bold text-tx2">מה עשו המתחרים</div><ul className="text-xs space-y-0.5 list-disc ps-4 text-orange-200">{r.rivals.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
    {r.actions.length > 0 && <div className="mt-2 space-y-1">{r.actions.map((a, i) => <Line key={i} a={a} />)}</div>}
  </Card>
}

export function ElectionMilestone() {
  const { game: g, apply } = useGame()
  const career = !g.director; const e = getEl(g); const cash = career ? 'כסף' : 'הון'
  const [pick, setPick] = useState<{ id: string; target?: string } | null>(null)
  const [form, setForm] = useState<{ act: 'invite' | 'external' | 'concede'; target: string } | null>(null)
  const [offerFor, setOfferFor] = useState<{ target: string; mode: 'join' | 'external' } | null>(null)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [hideRep, setHideRep] = useState('')
  const [minority, setMinority] = useState(false)
  useEffect(() => { if (!e) apply({ type: 'DIRECTOR_ELECTION', op: 'sync' }) }, [e, apply])
  if (!e) return <div className="text-tx2 py-10 text-center">פותח את מחזור הבחירות…</div>
  const st = electionStage(g); const n = { capital: capOf(g) }; const sub = subStage(e)
  const last = g.polls.at(-1)
  const cur = st === 'campaign' ? sub : st ?? 'formation'
  const header = <PageTitle title={`בחירות לכנסת ה-${g.currentKnesset + (st === 'formation' ? 0 : 1)}`} sub={`${formatDate(g.currentDate)} · ${EC.stageLabels[cur]}`}
    right={st !== 'night' ? <div className="flex items-center gap-2 text-sm"><Badge tone={e.actionsLeft > 0 ? 'info' : 'warn'}>פעולות: <span className="num">{e.actionsLeft}/{e.actionsMax}</span></Badge><Badge tone="info">{cash}: <span className="num">{career ? fmtMoney(n.capital) : Math.round(n.capital * 10) / 10}</span></Badge></div> : undefined} />
  const disclaimer = <p className="text-[11px] text-tx2 leading-relaxed mt-2">המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים.</p>
  const rep0 = e.reports[0]; const showRep = rep0 && hideRep !== `${rep0.stage}${rep0.month}${e.reports.length}`

  if (st === 'campaign') {
    const rows = g.parties.filter(p => p.seats > 0 || p.id === e.partyId).sort((a, b) => b.popularity - a.popularity).slice(0, 7)
    const ldef = pick && e.slot ? CE.listActions.find(a => a.id === pick.id)! : null
    const def = pick && !e.slot ? EL_ACTIONS.find(a => a.id === pick.id)! : null
    const tg = def && def.target !== 'none' ? elTargets(g, def) : []
    const ch = def ? elChance(g, def, pick!.target) : ldef ? listChance(g, ldef) : null
    const avail = e.slot ? CE.listActions.filter(a => a.stages.includes(sub)).map(a => ({ ...a, capital: a.funds, target: 'none' as const, base: a.base })) : EL_ACTIONS.filter(a => a.stages.includes(sub))
    return (<div data-testid="el-campaign">{header}<Stepper cur={cur} />
      {showRep && <MonthReport r={rep0} onClose={() => setHideRep(`${rep0.stage}${rep0.month}${e.reports.length}`)} />}
      <Card title={`הסקרים · חודש ${e.month} מתוך ${e.months}`} className="mb-4">
        <div className="space-y-1.5">{rows.map(p => { const mine = p.id === e.partyId; return (
          <div key={p.id} className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1 ${mine ? 'bg-accent/10 border border-accent/40' : ''}`}>
            <span className="w-24 truncate font-bold">{p.shortName}{mine ? ' (אתם)' : ''}</span>
            <div className="flex-1 h-3 bg-white/10 rounded overflow-hidden"><div className="h-full" style={{ width: `${Math.min(100, p.popularity * 3)}%`, background: p.color }} /></div>
            <span className="num w-24 text-end text-xs">{p.popularity}% · {last?.seats[p.id] ?? 0} מנד'</span></div>) })}</div>
        <p className="text-[11px] text-tx2 mt-2">סקר הפתיחה שלכם: {e.pollStart}% ({e.seatsStart} מנדטים). הסקרים הם הערכה בדיונית ולא תוצאה.</p></Card>
      {!e.role && career && <Card title="בחירות בלעדיכם" className="mb-4"><p className="text-sm text-tx2">אין לכם מפלגה שמתמודדת. הבחירות מתנהלות בלי מעורבות שלכם.</p><Btn variant="primary" className="mt-2 min-h-[48px]" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'auto' })}>דלגו עד אחרי הבחירות</Btn></Card>}
      {e.slot && <Card title="המקום שלכם ברשימה" className="mb-4" ><div data-testid="slot-card"><div className="text-2xl font-black num">מקום {e.slot.est}</div>
        <p className="text-sm mt-1">{(() => { const seats = last?.seats[e.partyId] ?? g.parties.find(p => p.id === e.partyId)?.seats ?? 0; return e.slot.est <= seats ? `בסקר הסיעה צפויה ל-${seats} מנדטים – אתם בפנים.` : `בסקר הסיעה צפויה ל-${seats} מנדטים – אתם מחוץ לכנסת.` })()}</p>
        <p className="text-[11px] text-tx2 mt-1">המקום נקבע לפי השפעה, הכרות וקרבה ליו"ר, ועולה עם כל פעולה מוצלחת. מקום נמוך בספרות = ריאלי יותר.</p></div></Card>}
      {!e.slot && e.role === 'leader' && <p className="text-[11px] text-tx2 mb-2">אתם היו"ר: כדי לקבל את המנדט להרכבת הממשלה הסיעה צריכה להגיע ל-{Math.round(CE.mandateRatio * 100)}% מהמנדטים של הסיעה הגדולה.</p>}
      <Card title="יעדי הבחירות" className="mb-4"><ul className="text-sm space-y-1">{e.goals.map(x => <li key={x.id} className="flex justify-between gap-2"><span>{x.title}</span><span className="text-xs text-tx2">+{x.capital} הון</span></li>)}</ul>
        <p className="text-[11px] text-tx2 mt-1">התוצאה תיבדק בליל הבחירות ובהקמת הממשלה.</p></Card>
      <Card title="הסכמי בחירות" className="mb-4"><DealsCard /><p className="text-[11px] text-tx2 mt-2">הסכם עודפים (בדר-עופר) מעביר מנדט עודף לאחת משתי המפלגות החתומות. בלוק טכני מאחד שתי מפלגות קטנות ברשימה אחת וקורס אחרי הבחירות. מפלגות AI חותמות על הסכמים בעצמן לקראת יום הבחירות.</p></Card>
      <Card title={`פעולות בקמפיין (${e.actionsLeft} נותרו)`} className="mb-4">
        <p className="text-xs text-tx2 mb-2">שלב {EC.stageLabels[sub]}. כל פעולה עולה פעולה אחת, ולעיתים הון פוליטי. המהלכים של המתחרים ממשיכים בלי קשר אליכם.</p>
        <div className="grid gap-2 sm:grid-cols-2">{avail.map(a => { const can = e.actionsLeft > 0 && n.capital >= a.capital; return (
          <button key={a.id} disabled={!can} onClick={() => setPick({ id: a.id, target: a.target === 'none' ? undefined : elTargets(g, a)[0]?.id })} className={`text-start p-3 rounded-xl border border-line min-h-[64px] ${can ? 'hover:border-accent' : 'opacity-50'}`}>
            <div className="font-bold text-sm">{a.label}</div><div className="text-xs text-tx2 mt-0.5">{a.hint}</div>
            <div className="text-[11px] mt-1 text-tx2">עלות: פעולה אחת{a.capital ? (career ? ` + ${fmtMoney(a.capital)}` : ` + ${a.capital} ${cash}`) : ''}{a.base !== undefined ? ` · סיכוי בסיס ${pct(a.base)}` : ' · ללא סיכון'}</div></button>) })}</div></Card>
      {e.done.length > 0 && <Card title="בוצע החודש" className="mb-4"><div className="space-y-1.5">{e.done.map((a, i) => <Line key={i} a={a} />)}</div></Card>}
      {(e.vetoes.length > 0 || e.courted.length > 0) && <Card title="עמדות בקואליציה העתידית" className="mb-4"><div className="text-xs space-y-1">
        {e.courted.length > 0 && <div>אותות שנשלחו: {e.courted.map(id => g.parties.find(p => p.id === id)?.shortName).join(', ')}</div>}{e.vetoes.length > 0 && <div className="text-orange-200">נפסלו כשותפות: {e.vetoes.map(id => g.parties.find(p => p.id === id)?.shortName).join(', ')}</div>}</div></Card>}
      {disclaimer}
      <div className="sticky bottom-[72px] lg:bottom-2 z-10 flex justify-center pb-1"><Btn variant="primary" className="shadow-lg min-h-[48px] px-6" onClick={() => (e.actionsLeft > 0 ? setConfirmEnd(true) : apply({ type: 'DIRECTOR_ELECTION', op: 'month' }))}>{e.month >= e.months ? 'סיום הקמפיין ויום הבחירות' : `סיום חודש ${e.month} והתקדמות`} <ArrowLeft size={16} /></Btn></div>
      <div className="h-20 lg:hidden" aria-hidden />
      <Modal open={!!ldef} onClose={() => setPick(null)} title={ldef?.label ?? ''}>{ldef && ch && <div className="space-y-3">
        <p className="text-sm text-tx2">{ldef.hint}</p>
        <div className="text-sm"><b>עלות:</b> פעולה אחת{ldef.funds ? ` + ${fmtMoney(ldef.funds)}` : ''} · <b>סיכוי:</b> {pct(ch.p)}</div>
        <details className="text-xs"><summary className="cursor-pointer text-accent font-bold">למה זה הסיכוי?</summary><ul className="mt-1 space-y-0.5">{ch.factors.map((f, i) => <li key={i} className="flex justify-between gap-2"><span>{f.label}</span><span className={`num font-bold ${f.d >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{f.d > 0 ? '+' : ''}{Math.round(f.d * 100)}%</span></li>)}</ul></details>
        <div className="flex gap-2 justify-end"><Btn onClick={() => setPick(null)}>ביטול</Btn><Btn variant="primary" disabled={e.actionsLeft <= 0 || n.capital < ldef.funds} onClick={() => { const p = pick!; if (apply({ type: 'DIRECTOR_ELECTION', op: 'act', act: p.id })) setPick(null) }}>בצע</Btn></div></div>}</Modal>
      <Modal open={!!def} onClose={() => setPick(null)} title={def?.label ?? ''}>{def && ch && <div className="space-y-3">
        <p className="text-sm text-tx2">{def.hint}</p>
        {def.target !== 'none' && <div><label className="label" htmlFor="elt">{def.target === 'focus' ? 'סוגיה' : 'מפלגה'}</label><select id="elt" className="input" value={pick!.target} onChange={ev => setPick({ ...pick!, target: ev.target.value })}>{tg.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>}
        <div className="text-sm"><b>עלות:</b> פעולה אחת{def.capital ? (career ? ` + ${fmtMoney(def.capital)}` : ` + ${def.capital} ${cash}`) : ''} · <b>סיכוי:</b> {ch.p === null ? 'ללא סיכון' : pct(ch.p)}</div>
        {ch.factors.length > 0 && <details className="text-xs"><summary className="cursor-pointer text-accent font-bold">למה זה הסיכוי?</summary><ul className="mt-1 space-y-0.5">{ch.factors.map((f, i) => <li key={i} className="flex justify-between gap-2"><span>{f.label}</span><span className={`num font-bold ${f.d >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{f.d > 0 ? '+' : ''}{Math.round(f.d * 100)}%</span></li>)}</ul></details>}
        <div className="flex gap-2 justify-end"><Btn onClick={() => setPick(null)}>ביטול</Btn><Btn variant="primary" disabled={e.actionsLeft <= 0 || n.capital < def.capital || (def.target !== 'none' && !pick!.target)} onClick={() => { const p = pick!; if (apply({ type: 'DIRECTOR_ELECTION', op: 'act', act: p.id, target: p.target })) setPick(null) }}>בצע</Btn></div></div>}</Modal>
      <Modal open={confirmEnd} onClose={() => setConfirmEnd(false)} title="לסיים את החודש?"><div className="space-y-3 text-sm"><p>נשארו לכם <b>{e.actionsLeft}</b> פעולות שלא ינוצלו. {e.month >= e.months ? 'אחרי החודש הזה מתקיימות הבחירות.' : ''}</p>
        <div className="flex gap-2 justify-end"><Btn onClick={() => setConfirmEnd(false)}>חזרה</Btn><Btn variant="primary" onClick={() => { setConfirmEnd(false); apply({ type: 'DIRECTOR_ELECTION', op: 'month' }) }}>סיים חודש</Btn></div></div></Modal>
    </div>)
  }

  if (st === 'night') {
    const prop = g.campaign!.proposal!; const rows = Object.entries(prop).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    return (<div data-testid="el-night">{header}<Stepper cur={cur} />
      {showRep && <MonthReport r={rep0} onClose={() => setHideRep(`${rep0.stage}${rep0.month}${e.reports.length}`)} />}
      <NightDeals />
      <ElectionNight />
      <Card title="התוצאות הסופיות" className="my-4"><div className="space-y-1">{rows.map(([id, v]) => { const p = g.parties.find(x => x.id === id); return <div key={id} className="flex justify-between text-sm"><span>{p?.shortName}{id === e.partyId ? ' (אתם)' : ''}</span><b className="num">{v}</b></div> })}</div>
        <p className="text-xs text-tx2 mt-2">בסקר הפתיחה היו לכם {e.seatsStart} מנדטים.</p>
        <Btn variant="primary" className="mt-3 min-h-[48px]" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'confirm' })}>אישור התוצאות ומעבר להרכבת הממשלה <ArrowLeft size={16} /></Btn></Card>{disclaimer}</div>)
  }

  // formation
  const m = majorityInfo(g); const lead = g.parties.find(p => p.id === g.politicians.find(x => x.id === g.government.primeMinisterId)?.partyId)
  const gov = g.government; const live = g.parties.filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats)
  const fp = form ? g.parties.find(p => p.id === form.target) : null; const fch = form && form.act !== 'concede' ? inviteChance(g, form.target, form.act === 'external') : null
  if (e.recs) return (<div data-testid="el-recs">{header}<Stepper cur={cur} />
    <Card title={e.recs.stage === 'recommend' ? 'סבב המלצות לנשיא' : 'המנדט אצל מפלגה אחרת'} className="mb-4">
      <SeatBar parties={g.parties} />
      <p className="text-sm mt-3">{e.recs.stage === 'recommend' ? `הסיעה שלכם איננה הגדולה. אספו המלצות מהמפלגות האחרות כדי לקבל את המנדט (או 61).` : `הנשיא הטיל את המנדט על ${g.parties.find(p => p.id === e.recs!.holder)?.shortName ?? '—'}. אפשר לנהל מגעים איתם או להרכיב גוש חלופי למנדט שני.`}</p>
      <div className="flex flex-wrap gap-2 mt-3"><Btn variant="primary" className="min-h-[48px]" onClick={() => go('negotiation')} data-testid="to-negotiation">משא ומתן קואליציוני</Btn>
        <Btn className="min-h-[48px]" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'recsEnd' })}>סיום הסבב ({EC.formation.daysPerRound} ימים)</Btn></div></Card>
    {disclaimer}</div>)
  return (<div data-testid="el-formation">{header}<Stepper cur={cur} />
    {showRep && rep0 && <MonthReport r={rep0} onClose={() => setHideRep(`${rep0.stage}${rep0.month}${e.reports.length}`)} />}
    <Card title="תוצאות הבחירות והקואליציה" className="mb-4">
      <SeatBar parties={g.parties} />
      <div className="flex flex-wrap items-center gap-2 text-sm mt-3"><span>המנדט אצל: <b>{lead?.shortName ?? '—'}</b></span><Badge tone={m.paper >= 61 ? 'ok' : 'warn'}>קואליציה {m.paper}/61</Badge>{m.externalSeats > 0 && <Badge tone="info">תמיכה מבחוץ {m.externalSeats}</Badge>}<Badge tone="mute">{roundsLine(e.round, e.roundsMax)}</Badge></div>
      <p className="text-xs text-tx2 mt-1">אחרי {e.roundsMax} סבבים ההרכב ייסגר אוטומטית לפי האפשרי. אפשר להקים ממשלה בכל שלב.</p></Card>
    <Card title={`משא ומתן (${e.actionsLeft} פעולות נותרו בסבב)`} className="mb-4">
      <div className="space-y-2">{live.map(p => { const inC = gov.coalitionPartyIds.includes(p.id); const ext = gov.externalSupportPartyIds.includes(p.id); const dem = e.demands.includes(p.id); const mine = p.id === lead?.id
        const tag = mine ? 'ראש הרשימה' : inC ? 'בקואליציה' : ext ? 'תמיכה מבחוץ' : dem ? 'דורשת תנאים' : e.refused.includes(p.id) ? 'סירבה' : e.vetoes.includes(p.id) ? 'נפסלה' : e.courted.includes(p.id) ? 'אות חם' : ''
        return (<div key={p.id} className="rounded-xl border border-line p-2.5" data-testid="el-party">
          <div className="flex flex-wrap items-center gap-1.5"><PartyChip party={p} label={`${p.shortName} · ${p.seats}`} />{tag && <Badge tone={inC || ext ? 'ok' : dem ? 'warn' : 'mute'}>{tag}</Badge>}{p.id === e.partyId && <Badge tone="info">אתם</Badge>}</div>
          {!inC && !ext && <div className="flex flex-wrap gap-1.5 mt-2">
            {dem ? <Btn size="sm" variant="primary" disabled={e.actionsLeft <= 0 || n.capital < EC.formation.concedeCapital} onClick={() => setForm({ act: 'concede', target: p.id })}>היענות לדרישות (−{EC.formation.concedeCapital} הון)</Btn>
              : <><Btn size="sm" variant="primary" disabled={e.actionsLeft <= 0} onClick={() => setOfferFor({ target: p.id, mode: 'join' })} data-testid="offer-open">בניית הצעה</Btn><Btn size="sm" disabled={e.actionsLeft <= 0} onClick={() => setOfferFor({ target: p.id, mode: 'external' })}>תמיכה מבחוץ</Btn></>}
            <Btn size="sm" variant="ghost" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'form', act: 'lead', target: p.id })}>העברת המנדט</Btn></div>}
        </div>) })}</div></Card>
    <div className="mb-4"><BroadButton disabled={e.actionsLeft <= 0} /></div>
    <SwornPreview />
    {e.done.length > 0 && <Card title="בוצע בסבב" className="mb-4"><div className="space-y-1.5">{e.done.map((a, i) => <Line key={i} a={a} />)}</div></Card>}
    <Card title="הקמת הממשלה" className="mb-4">
      {m.paper < 61 && <label className="flex items-center gap-2 text-sm mb-2"><input type="checkbox" checked={minority} onChange={ev => setMinority(ev.target.checked)} />אני מאשר/ת ממשלת מיעוט ({m.paper} מנדטים, תלות בתמיכה חיצונית)</label>}
      <div className="flex flex-wrap gap-2"><Btn variant="primary" className="min-h-[48px]" disabled={m.paper < 61 && !minority} onClick={() => { if (apply({ type: 'DIRECTOR_ELECTION', op: 'finalize', minority: m.paper < 61 })) { const w = useGame.getState().game; const co = w.parties.filter(x => w.government.coalitionPartyIds.includes(x.id)); const colors = co.flatMap(x => Array.from({ length: x.seats }, () => x.color)); window.dispatchEvent(new CustomEvent('swear-in', { detail: { pm: w.politicians.find(x => x.id === w.government.primeMinisterId)?.name ?? '—', seats: colors.length, colors } })) } }}>הקמת הממשלה</Btn>
        <Btn className="min-h-[48px]" onClick={() => go('negotiation')} data-testid="to-negotiation">מסך משא ומתן מלא</Btn>
        <Btn className="min-h-[48px]" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'formEnd' })}>סיום הסבב ({EC.formation.daysPerRound} ימים)</Btn><Btn size="sm" variant="ghost" onClick={() => go('coalition')}>ניהול מתקדם</Btn></div>
      <p className="text-[11px] text-tx2 mt-2">התיקים יחולקו לפי חלקן של המפלגות בקואליציה. אפשר לשנות אחר כך בעמוד "ממשלה".</p></Card>
    {disclaimer}
    {offerFor && <OfferModal target={offerFor.target} mode={offerFor.mode} onClose={() => setOfferFor(null)} />}
    <Modal open={!!form} onClose={() => setForm(null)} title={form?.act === 'concede' ? 'היענות לדרישות' : form?.act === 'external' ? 'בקשת תמיכה מבחוץ' : 'הצעת קואליציה'}>{form && fp && <div className="space-y-3">
      <p className="text-sm"><b>{fp.hebrewName}</b> · {fp.seats} מנדטים</p>
      {fch ? <><div className="text-sm"><b>סיכוי:</b> {pct(fch.p)}{form.act === 'invite' ? ' (חלק מההצלחות מגיעות עם דרישות)' : ''}</div>
        <details className="text-xs"><summary className="cursor-pointer text-accent font-bold">למה זה הסיכוי?</summary><ul className="mt-1 space-y-0.5">{fch.factors.map((f, i) => <li key={i} className="flex justify-between gap-2"><span>{f.label}</span><span className={`num font-bold ${f.d >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{f.d > 0 ? '+' : ''}{Math.round(f.d * 100)}%</span></li>)}</ul></details></>
        : <p className="text-sm">ההצטרפות מובטחת, והמפלגה תקבל הסכם עם תיק בכיר. עלות: {EC.formation.concedeCapital} הון פוליטי.</p>}
      <div className="flex gap-2 justify-end"><Btn onClick={() => setForm(null)}>ביטול</Btn><Btn variant="primary" onClick={() => { const f = form; if (apply({ type: 'DIRECTOR_ELECTION', op: 'form', act: f.act, target: f.target })) setForm(null) }}>בצע</Btn></div></div>}</Modal>
  </div>)
}

export function LastElectionCard() {
  const { game: g } = useGame(); const l = (g.director ?? g.career61)?.lastElection; const [hide, setHide] = useState(false)
  if (!l || hide) return null
  return <Card title={`סיכום מחזור הבחירות · כנסת ${l.knesset}`} className="mb-4 border-emerald-400/40" actions={<Btn size="sm" onClick={() => setHide(true)}>סגור</Btn>}>
    <ul className="text-sm space-y-0.5 list-disc ps-5">{l.lines.map((x, i) => <li key={i}>{x}</li>)}</ul>
    <div className="flex flex-wrap gap-1.5 mt-2">{l.goals.map(x => <Badge key={x.id} tone={x.state === 'done' ? 'ok' : 'mute'}>{x.state === 'done' ? '✓' : '✗'} {x.title}</Badge>)}</div></Card>
}

/** The "בחירות" tab in career and monthly-director modes: always the integrated election cycle, never the legacy elections page. */
export default function ElectionCycle() {
  const { game: g } = useGame()
  const body = g.phase !== 'simulation' ? <ElectionMilestone /> : <div className="grid gap-3">
    <PageTitle title="מחזור הבחירות" sub={`הכנסת ה-${g.currentKnesset} · ${formatDate(g.currentDate)}`} />
    <LastElectionCard />
    <Card title="הבחירות הבאות">
      <p className="text-sm">{g.settings.electionDate ? `מועד הבחירות שנקבע: ${formatDate(g.settings.electionDate)}.` : 'מועד הבחירות נקבע לפי אורך הקדנציה, או מוקדם יותר אם הממשלה נופלת או הכנסת מתפזרת.'} כשהקמפיין ייפתח, המסך הזה יהפוך למסך הקמפיין וההרכבה.</p>
      <div className="mt-3"><SeatBar parties={g.parties} /></div>
    </Card>
  </div>
  return body
}
