import { useState } from 'react'
import { BookOpen, Flag, Handshake, Newspaper, Scale, ListChecks, Target, CalendarOff, Tv, Send, ShieldAlert } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Card } from './ui'
import { NEMESIS_ANSWERS, nemesisChallenge, X, TONE_LABEL, milestonesView, counterOffer, journalists, adviceView, aspirationOf, aspirationHint, debateOpen, debateQuestions, redLinesOf, sessionOf, SESSION_LABEL, specialSessionOpen, yearOf, type Tone } from '../engine/extras61'
import { arcView, CHALLENGES } from '../engine/arcs61'
import { inCoalition } from '../engine/coalition'

/** Annual aspiration: pick one goal per year; "what now" hints lean toward it. */
export function AspirationCard() {
  const { game: g, apply } = useGame(); const a = aspirationOf(g); const year = yearOf(g)
  if (!g.career61 || g.career?.legacy) return null
  if (a && a.year === year) return (<div className="card p-3 flex items-start gap-2.5" data-testid="aspiration-card"><Target size={18} strokeWidth={1.75} className="text-amber-300 shrink-0 mt-0.5" aria-hidden />
    <div className="min-w-0 text-sm"><b>{a.done ? 'היעד השנתי הושג' : 'היעד השנתי שלכם'}: {a.def?.label}</b><p className="text-[11px] text-tx2 leading-snug">{a.done ? `בונוס: השפעה ו-מוניטין` : aspirationHint(g)}</p></div></div>)
  return (<Card title={`יעד שנתי (שנה ${year + 1})`}><div className="grid gap-2" data-testid="aspiration-pick"><p className="text-xs text-tx2">בחרו יעד אחד לשנה. השגתו מעניקה בונוס השפעה ומוניטין והתוכן של "מה עכשיו?" יתאים אליו.</p>
    {X.aspire.list.map(l => <Btn key={l.id} className="min-h-[48px] text-start" data-testid={`aspire-${l.id}`} onClick={() => apply({ type: 'CAREER61_X', act: 'aspire', id: l.id })}>{l.label}</Btn>)}</div></Card>)
}
export function RecessBanner() {
  const { game: g, apply } = useGame(); if (!g.career61 || g.phase !== 'simulation') return null
  const s = sessionOf(g); const open = specialSessionOpen(g)
  return (<div className={`rounded-xl border px-3 py-2 flex items-center gap-2 text-xs ${s === 'recess' ? 'border-amber-500/40 bg-amber-500/5' : 'border-line bg-black/20'}`} data-testid="session-banner" data-session={s}>
    <CalendarOff size={15} strokeWidth={1.75} className={s === 'recess' ? 'text-amber-300' : 'text-tx2'} aria-hidden /><b className="flex-1 min-w-0">{SESSION_LABEL[s]}{s === 'recess' && !open ? ': אין דיוני מליאה' : ''}{open ? ' (מושב מיוחד)' : ''}</b>
    {s === 'recess' && !open && <Btn size="sm" className="min-h-[44px]" data-testid="convene-special" onClick={() => apply({ type: 'CAREER61_X', act: 'recess' })}>כינוס מושב מיוחד</Btn>}</div>)
}
export function DebateCard() {
  const { game: g, apply } = useGame(); const [picks, setPicks] = useState<('honest' | 'deflect')[]>([])
  if (!debateOpen(g)) return null
  const qs = debateQuestions(g)
  return (<Card title="עימות טלוויזיוני לפני הבחירות"><div className="grid gap-3" data-testid="debate-card"><p className="text-[11px] text-tx2 flex items-center gap-1.5"><Tv size={13} strokeWidth={1.75} aria-hidden />שלוש שאלות שנגזרות מהקדנציה שלכם. כנות מחזקת מוניטין, התחמקות מעלה סקרים אבל נענשת על עובדות אמיתיות.</p>
    {qs.map((q, i) => <div key={q.id} className="rounded-xl border border-line p-2.5 grid gap-1.5"><b className="text-sm">{q.text}</b>
      <div className="grid gap-1.5">{(['honest', 'deflect'] as const).map(m => <button key={m} type="button" data-testid={`debate-${i}-${m}`} aria-pressed={picks[i] === m} onClick={() => setPicks(p => { const n = [...p]; n[i] = m; return n })} className={`min-h-[44px] rounded-lg border px-2 text-xs text-start ${picks[i] === m ? 'border-accent bg-accent/15' : 'border-line'}`}>{q[m]}</button>)}</div></div>)}
    <Btn variant="primary" className="min-h-[48px]" disabled={picks.filter(Boolean).length < qs.length} data-testid="debate-go" onClick={() => apply({ type: 'CAREER61_X', act: 'debate', picks })}>עלו לשידור</Btn></div></Card>)
}
export function FactionPost() {
  const { game: g, apply } = useGame(); const k = g.career61; if (!k) return null; const done = k.x?.fpostMonth === k.month
  return (<div className="grid gap-1.5" data-testid="faction-post"><span className="text-[11px] text-tx2 flex items-center gap-1"><Send size={12} strokeWidth={1.75} aria-hidden />פרסום בקבוצה, פעם בחודש (יש סיכוי לדליפת צילום מסך)</span>
    <div className="grid grid-cols-3 gap-1.5">{(['unify', 'firm', 'state'] as Tone[]).map(t => <Btn key={t} className="min-h-[44px] text-xs" disabled={done} data-testid={`fpost-${t}`} onClick={() => apply({ type: 'CAREER61_X', act: 'fpost', tone: t })}>{TONE_LABEL[t]}</Btn>)}</div></div>)
}
export function RedLinesCard() {
  const { game: g } = useGame(); const ps = g.parties.filter(p => p.seats > 0 && inCoalition(g, p.id))
  if (!ps.length) return null
  return (<section className="card p-3 grid gap-2" data-testid="redlines-card"><h2 className="flex items-center gap-2 font-extrabold text-sm"><ShieldAlert size={16} strokeWidth={1.75} className="text-amber-300" aria-hidden />קווים אדומים של השותפות</h2>
    <ul className="grid gap-1.5">{ps.map(p => <li key={p.id} className="text-xs flex flex-wrap items-center gap-1.5"><b className="min-w-[5rem]">{p.shortName}</b>{redLinesOf(p.id, p.spectrum).map(r => <span key={r.line} className="px-2 py-0.5 rounded-full border border-amber-500/40 text-amber-300 whitespace-nowrap">{r.line} · {r.dir === 'for' ? 'בעד' : 'נגד'}</span>)}</li>)}</ul>
    <p className="text-[11px] text-tx2">הצעת חוק שחוצה קו אדום של שותפה מציבה אולטימטום ופוגעת בשביעות רצונה.</p></section>)
}

export function ArcCard() {
  const { game: g, apply } = useGame(); const v = arcView(g); if (!v) return null
  return (<Card title={`${v.def.linear ? "משבר" : "פרשה"}: ${v.def.title} (שלב ${v.step} מתוך ${v.of})`}><div className="grid gap-2" data-testid="arc-card"><p className="text-sm flex items-start gap-2"><BookOpen size={16} strokeWidth={1.75} className="text-accent shrink-0 mt-0.5" aria-hidden />{v.text}</p>
    {v.choices.map((c, i) => <Btn key={c} className="min-h-[48px] text-start" data-testid={`arc-choice-${i}`} onClick={() => apply({ type: 'CAREER61_X', act: 'arc', idx: i })}>{c}</Btn>)}<p className="text-[11px] text-tx2">סיפור בדיוני בכמה שלבים. הבחירה הראשונה קובעת לאן הוא ממשיך.</p></div></Card>)
}
export function ChallengeCard() {
  const { game: g, apply } = useGame(); const k = g.career61; if (!k) return null; const ch = k.x?.challenge
  if (ch) { const d = CHALLENGES.find(x => x.id === ch.id); return (<div className="card p-3 flex items-start gap-2.5 text-sm" data-testid="challenge-active"><Flag size={17} strokeWidth={1.75} className="text-amber-300 shrink-0 mt-0.5" aria-hidden /><div><b>אתגר: {d?.label}</b><p className="text-[11px] text-tx2">{ch.done ? 'הושלם' : ch.failed ? 'לא הושלם בזמן' : `יעד: ${d?.goal}`}</p></div></div>) }
  if (k.month > 3) return null
  return (<Card title="אתגרים מובנים (אופציונלי)"><div className="grid gap-2" data-testid="challenge-pick">{CHALLENGES.map(d => <Btn key={d.id} className="min-h-[52px] text-start grid gap-0.5" data-testid={`challenge-${d.id}`} onClick={() => apply({ type: 'CAREER61_X', act: 'challenge', id: d.id })}><b>{d.label}</b><span className="text-[11px] text-tx2 font-normal">{d.desc}</span></Btn>)}</div></Card>)
}

export function MilestonesCard() {
  const { game: g } = useGame(); const ms = milestonesView(g); if (!ms) return null
  const n = ms.filter(m => m.done).length
  return (<section className="card p-3 grid gap-1.5" data-testid="milestones"><h2 className="flex items-center gap-2 font-extrabold text-sm"><ListChecks size={16} strokeWidth={1.75} className="text-accent" aria-hidden />אבני דרך בשנה הראשונה <span className="num text-tx2 text-xs" dir="ltr">{n}/{ms.length}</span></h2>
    <ul className="grid gap-1">{ms.map(m => <li key={m.id} className={`text-xs flex items-center gap-2 ${m.done ? 'text-emerald-300' : 'text-tx2'}`}><span aria-hidden className="w-4 text-center">{m.done ? '✓' : '○'}</span>{m.label}</li>)}</ul></section>)
}
export function CounterOfferCard({ targetId }: { targetId: string }) {
  const { game: g, apply } = useGame(); const o = counterOffer(g, targetId); if (!o) return null
  return (<div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-2.5 grid gap-2" data-testid="counter-offer"><p className="text-xs flex items-start gap-1.5"><Handshake size={14} strokeWidth={1.75} className="text-amber-300 shrink-0 mt-0.5" aria-hidden />{o.text}</p>
    <div className="grid grid-cols-2 gap-1.5"><Btn className="min-h-[44px]" data-testid="counter-accept" onClick={() => apply({ type: 'CAREER61_X', act: 'counter', id: targetId, yes: true })}>מקבלים</Btn><Btn className="min-h-[44px]" data-testid="counter-decline" onClick={() => apply({ type: 'CAREER61_X', act: 'counter', id: targetId, yes: false })}>דוחים</Btn></div></div>)
}
export function PressCard() {
  const { game: g, apply } = useGame(); const k = g.career61; if (!k) return null; const done = k.x?.leakMonth === k.month
  return (<Card title="כתבים והדלפה ל-20:00"><div className="grid gap-1.5" data-testid="press-card">{journalists(g).map(j => <div key={j.id} className="flex items-center gap-2 text-xs"><Newspaper size={14} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /><span className="flex-1 min-w-0"><b>{j.name}</b> · {j.outlet}<span className="block text-tx2">אמון: <b className="num">{Math.round(j.trust)}</b></span></span><Btn size="sm" className="min-h-[44px]" disabled={done} data-testid={`leak-${j.id}`} onClick={() => apply({ type: 'CAREER61_X', act: 'leak', id: j.id })}>הדלפה</Btn></div>)}
    <p className="text-[11px] text-tx2">הדלפה עולה פעולה. כתב שסומך עליכם מפרסם סיפור חיובי בחדשות הערב, וכתב קר מעוות אותו. כתבים בדיוניים.</p></div></Card>)
}
export function AdviceCard() {
  const { game: g, apply } = useGame(); const v = adviceView(g); if (!v) return null
  return (<Card title="שני יועצים, שתי עצות"><div className="grid gap-2" data-testid="advice-card">{(['media', 'legal'] as const).map(side => <div key={side} className="rounded-xl border border-line p-2.5 grid gap-1.5"><div className="flex items-start gap-1.5 text-xs"><Scale size={14} strokeWidth={1.75} className="text-accent shrink-0 mt-0.5" aria-hidden /><span><b>{v[side].who}:</b> {v[side].text}</span></div><Btn size="sm" className="min-h-[44px]" data-testid={`advice-${side}`} onClick={() => apply({ type: 'CAREER61_X', act: 'advice', id: side })}>מקשיבים ל{side === 'media' ? 'יועצת התקשורת' : 'יועץ המשפטי'}</Btn></div>)}
    <p className="text-[11px] text-tx2">אפשר להקשיב לאחד בחודש. עצת התקשורת מעלה מוניטין אך שוחקת יושרה, והעצה המשפטית הפוכה.</p></div></Card>)
}

export function NemesisChallengeCard() {
  const { game: g, apply } = useGame(); const ch = nemesisChallenge(g); if (!ch) return null
  return (<Card title="אתגר מיריב"><div className="grid gap-2" data-testid="nemesis-challenge"><p className="text-sm">{ch.name} מאתגר/ת אתכם בפומבי. התשובה שתבחרו תיזכר.</p>
    {NEMESIS_ANSWERS.map((l, i) => <Btn key={l} className="min-h-[48px] text-start" data-testid={`nem-answer-${i}`} onClick={() => apply({ type: 'CAREER61_X', act: 'nemesis', idx: i })}>{l}</Btn>)}</div></Card>)
}
