import { opinionOf } from '../engine/phase2'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, PageTitle, Bar } from '../components/ui'
import { characterCard, talkable } from '../ai/character'
import { converse } from '../ai/converse'
import { openChat, useChatSel } from '../ai/selection'
import { loadNarrativeSettings } from '../narrative/store'
import { AI } from '../engine/aichat'
import { hePlural, TEMPLATE_REPLIES } from '../utils/plural'
import { limitReached, loadUsage, recordUsage, type Usage } from '../ai/usage'
import { DISCLAIMER } from '../utils/disclaimer'
import type { AiMemory } from '../types'

const KIND: Record<AiMemory['kind'], string> = { personal: 'אישי', political: 'פוליטי', relationship: 'יחסים', strategic: 'אסטרטגי' }

function Picker() {
  const { game: g } = useGame()
  const [q, setQ] = useState('')
  const convos = Object.values(g.ai?.convos ?? {}).sort((a, b) => b.lastDate.localeCompare(a.lastDate))
  const all = useMemo(() => talkable(g), [g.members, g.politicians]) // eslint-disable-line react-hooks/exhaustive-deps
  const found = q.trim() ? all.filter(x => x.name.includes(q.trim())).slice(0, 30) : []
  const inText = q.trim().length >= 2 ? convos.filter(c => c.turns.some(t => t.text.includes(q.trim())) || c.summary.includes(q.trim()) || (g.ai?.memories[c.charId] ?? []).some(m => m.text.includes(q.trim()))) : []
  const nameOf = (id: string) => all.find(x => x.id === id)?.name ?? id
  return (
    <div className="grid gap-3" data-testid="chat-picker"><PageTitle title="שיחות" sub="שיחה חופשית עם דמות פוליטית בדיונית" />
      <Card title="שיחות קודמות">
        {convos.length === 0 && <Empty>עדיין לא שוחחתם עם אף אחד. חפשו דמות או לחצו "שיחה" ברשימת האנשים.</Empty>}
        <ul className="grid gap-1.5">{convos.map(c => <li key={c.charId}><button className="card p-2.5 w-full text-start min-h-[44px]" onClick={() => openChat(c.charId)}><span className="font-semibold text-sm">{nameOf(c.charId)}</span><span className="text-[11px] text-tx2"> · {c.count} חילופים · {c.lastDate}</span></button></li>)}</ul>
      </Card>
      <Card title="שיחה חדשה">
        <input className="input w-full min-h-[44px]" placeholder="חפשו שם או טקסט משיחה" aria-label="חיפוש דמות או שיחה" value={q} onChange={e => setQ(e.target.value)} />
        {inText.length > 0 && <div className="mt-2" data-testid="chat-text-hits"><div className="text-[11px] text-tx2">נמצא בשיחות:</div><ul className="grid gap-1.5">{inText.map(c => <li key={c.charId}><button className="card p-2.5 w-full text-start min-h-[44px]" onClick={() => openChat(c.charId)}>{nameOf(c.charId)} <span className="text-[11px] text-tx2">· {c.lastDate}</span></button></li>)}</ul></div>}
        <ul className="grid gap-1.5 mt-2">{found.map(x => <li key={x.id}><button className="card p-2.5 w-full text-start min-h-[44px]" onClick={() => openChat(x.id)}>{x.name} <span className="text-[11px] text-tx2">· {x.party}</span></button></li>)}</ul>
      </Card>
    </div>)
}

const PSTAT: Record<string, { l: string; tone: 'warn' | 'ok' | 'bad' }> = { pending: { l: 'ממתינה', tone: 'warn' }, kept: { l: 'קוימה', tone: 'ok' }, broken: { l: 'הופרה', tone: 'bad' } }
/** "מה הדמות חושבת עליך" + the binding promises made to this character */
function OpinionCard({ id, name }: { id: string; name: string }) {
  const { game: g } = useGame(); const [open, setOpen] = useState(false)
  const op = opinionOf(g, id); const pr = (g.promises ?? []).filter(x => x.charId === id)
  if (!op) return null
  return (
    <section className="card p-3 grid gap-2" data-testid="opinion-card">
      <button type="button" className="min-h-[44px] flex items-center justify-between gap-2 text-start" aria-expanded={open} onClick={() => setOpen(v => !v)} data-testid="opinion-toggle"><b className="text-sm">מה {name} חושב/ת עליך</b>
        <Badge tone={op.verdict === 'warm' ? 'ok' : op.verdict === 'cold' ? 'bad' : 'mute'}>{op.label}</Badge></button>
      {open && <>
        <ul className="grid gap-1 text-xs text-tx2 list-disc ps-4" data-testid="opinion-lines">{op.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
        {pr.length > 0 && <div className="grid gap-1" data-testid="promise-list"><b className="text-xs">הבטחות שנתת</b>
          {pr.slice(0, 5).map(p => <div key={p.id} className="flex items-center gap-2 text-xs" data-testid={`promise-${p.status}`}><Badge tone={PSTAT[p.status].tone}>{PSTAT[p.status].l}</Badge><span className="flex-1 min-w-0">{p.label}{p.status === 'pending' ? <> · עד חודש <span className="num" dir="ltr">{p.dueMonth}</span></> : null}</span></div>)}</div>}
        <p className="text-[11px] text-tx2">נגזר ממצב המשחק: אמון, הבטחות, היסטוריה ומרחק עמדות. סימולציה בדיונית.</p>
      </>}
    </section>)
}

function Thread({ id }: { id: string }) {
  const { game: g, apply } = useGame(); const sel = useChatSel
  const card = characterCard(g, id); const convo = g.ai?.convos[id]; const mems = g.ai?.memories[id] ?? []
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [showMem, setShowMem] = useState(false); const [llm, setLlm] = useState(false)
  const end = useRef<HTMLDivElement>(null); const [ask, setAsk] = useState<string | null>(null); const [find, setFind] = useState(''); const [usage, setUsage] = useState<Usage | null>(null)
  const props = (g.ai?.proposals ?? []).filter(p => p.charId === id).slice(0, 3); const pending = props.find(p => p.status === 'pending')
  const STAT: Record<string, string> = { accepted: 'אושרה', rejected: 'נדחתה', expired: 'פגה' }
  useEffect(() => { void loadNarrativeSettings().then(s => setLlm(s.enabled && !!s.apiKey)); void loadUsage().then(setUsage) }, [])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [convo?.turns.length, busy])
  if (!card) return <Card><Empty>הדמות אינה קיימת במשחק הזה.</Empty><Btn onClick={() => sel.getState().set(null)}>חזרה</Btn></Card>
  async function send() {
    if (busy || !text.trim()) return
    setBusy(true); setErr('')
    const u0 = await loadUsage(); const capped = limitReached(u0)
    const out = await converse(g, id, text, capped ? { settings: { ...(await loadNarrativeSettings()), enabled: false } } : {})
    if (!out.ok) { setErr(out.reason); setUsage(await recordUsage('blocked')); setBusy(false); return }
    setUsage(await recordUsage(out.source))
    if (capped) setErr('הגעתם למכסה היומית של קריאות למודל. השיחה ממשיכה במצב תבנית עד מחר.')
    const done = apply({ type: 'AI_CHAT', op: 'turn', charId: id, player: out.player, reply: out.reply, source: out.source, memories: out.memories, promise: out.promise, suggest: out.suggest })
    if (done) setText('')
    setBusy(false)
  }
  async function retry() {
    const turns = convo?.turns ?? []; const lastP = [...turns].reverse().find(x => x.role === 'player'); if (busy || !lastP) return
    setBusy(true); setErr('')
    const capped = limitReached(await loadUsage())
    const out = await converse(g, id, lastP.text, capped ? { settings: { ...(await loadNarrativeSettings()), enabled: false } } : {})
    if (!out.ok) { setErr(out.reason); setBusy(false); return }
    setUsage(await recordUsage(out.source))
    apply({ type: 'AI_CHAT', op: 'retry', charId: id, reply: out.reply, source: out.source })
    setBusy(false)
  }
  const turns = (convo?.turns ?? []).map((x, i) => ({ x, i })).filter(({ x }) => !find.trim() || x.text.includes(find.trim()))
  return (
    <div className="grid gap-2" data-testid="chat-thread">
      <PageTitle title={card.name} sub={`${card.role} · ${card.party}`} right={<Btn size="sm" className="min-h-[44px]" onClick={() => sel.getState().set(null)}>כל השיחות</Btn>} />
      <div className="flex flex-wrap gap-1.5 items-center"><Badge tone="warn">{AI.texts.badge}</Badge><Badge tone={llm ? 'ok' : 'mute'}>{llm ? 'מודל AI פעיל' : 'מצב מקוון כבוי · תשובות תבנית'}</Badge>
        <Btn size="sm" className="min-h-[44px]" aria-pressed={showMem} onClick={() => setShowMem(v => !v)}>זיכרון ({mems.length})</Btn></div>
      <p className="text-[11px] text-tx2" data-testid="chat-disclaimer">{AI.texts.disclaimer}{card.real ? ` ${DISCLAIMER}` : ''}</p>
      {(convo?.turns.length ?? 0) > 4 && <input className="input w-full min-h-[44px]" placeholder="חיפוש בשיחה" aria-label="חיפוש בשיחה" value={find} onChange={e => setFind(e.target.value)} />}
      {usage && <p className="text-[11px] text-tx2" data-testid="chat-usage">שימוש היום (במכשיר הזה): {usage.llm}{AI.dailyLlmLimit > 0 ? ` / ${AI.dailyLlmLimit}` : ''} קריאות למודל · {hePlural(usage.template, TEMPLATE_REPLIES)}</p>}
      <Bar value={card.trust} label={`אמון ${card.name}`} />
      <OpinionCard id={id} name={card.name} />
      {showMem && <Card title="מה הדמות זוכרת" ><div data-testid="memory-panel">
        {convo?.summary && <p className="text-xs text-tx2 mb-2">תקציר: {convo.summary}</p>}
        {mems.length === 0 && <Empty>אין זיכרונות עדיין.</Empty>}
        <ul className="grid gap-1.5">{[...mems].sort((a, b) => b.importance - a.importance).map(m => <li key={m.id} className="flex items-start gap-2 text-sm"><Badge tone={m.promiseId ? 'warn' : 'mute'}>{m.promiseId ? 'הבטחה' : KIND[m.kind]}</Badge><span className="flex-1">{m.text} <span className="text-[11px] text-tx2">· {m.date} · חשיבות {m.importance}</span></span>
          <Btn size="sm" className="min-h-[44px]" aria-label="שכח" onClick={() => apply({ type: 'AI_CHAT', op: 'forget', charId: id, memId: m.id })}>שכח</Btn></li>)}</ul>
        {(mems.length > 0 || convo) && <Btn size="sm" variant="danger" className="mt-2 min-h-[44px]" onClick={() => { apply({ type: 'AI_CHAT', op: 'clear', charId: id }) }}>מחיקת השיחה והזיכרון</Btn>}
      </div></Card>}
      <div className="grid gap-1.5 min-h-[30vh]" role="log" aria-live="polite" data-testid="chat-log">
        {(convo?.turns ?? []).length === 0 && <Empty>התחילו שיחה. מה אומרים ל{card.name}?</Empty>}
        {find.trim() && turns.length === 0 && <Empty>לא נמצא בשיחה.</Empty>}
        {turns.map(({ x: t, i }) => (
          <div key={i} className={`max-w-[88%] ${t.role === 'player' ? 'me-auto' : 'ms-auto'}`}>
            <div className={`rounded-xl px-3 py-2 text-sm ${t.role === 'player' ? 'bg-accent/15' : 'bg-bg2 border border-line'}`} data-role={t.role}>{t.text}</div>
            {t.role === 'char' && i === (convo?.turns.length ?? 0) - 1 && !find.trim() && <button className="text-[11px] text-tx2 underline min-h-[44px] px-1" disabled={busy} onClick={() => void retry()} data-testid="chat-retry">נסו תשובה אחרת</button>}
          </div>))}
        {busy && <div className="text-xs text-tx2">הדמות חושבת…</div>}
        <div ref={end} />
      </div>
      {props.length > 0 && <div className="grid gap-1.5" data-testid="proposals">
        {props.map(p => <div key={p.id} className="card p-2.5 border border-accent/40">
          <div className="text-sm font-semibold">{p.text}</div>
          {p.status === 'pending' ? <>
            <div className="text-[11px] text-tx2 my-1">{AI.texts.proposalNote}</div>
            <div className="flex gap-2 flex-wrap">
              <Btn size="sm" variant="primary" className="min-h-[44px]" onClick={() => setAsk(p.id)}>אישור ופגישה</Btn>
              {p.kind === 'support' && <Btn size="sm" className="min-h-[44px]" onClick={() => apply({ type: 'AI_PROPOSAL', id: p.id, op: 'negotiate' })}>הצעת טובה בתמורה</Btn>}
              <Btn size="sm" className="min-h-[44px]" onClick={() => apply({ type: 'AI_PROPOSAL', id: p.id, op: 'reject' })}>דחייה</Btn></div></> : <Badge tone={p.status === 'accepted' ? 'ok' : 'mute'}>{STAT[p.status]}</Badge>}
        </div>)}
        {g.career61?.lastMeeting && props.some(p => p.status === 'accepted') && g.career61.lastMeeting.targetId === id && <p className="text-xs text-tx2" data-testid="proposal-result">תוצאת הפגישה האחרונה: {g.career61.lastMeeting.line} (אמון {g.career61.lastMeeting.trustBefore}→{g.career61.lastMeeting.trustAfter})</p>}
      </div>}
      <Confirm open={!!ask} text={pending ? `${pending.text} ${AI.texts.proposalNote}` : ''} yes="אישור ופגישה" onYes={() => { if (ask) apply({ type: 'AI_PROPOSAL', id: ask, op: 'accept' }); setAsk(null) }} onNo={() => setAsk(null)} />
      <div className="h-40 lg:hidden" aria-hidden />
      <form className="fixed inset-x-0 bottom-[3.6rem] z-20 px-3 lg:sticky lg:inset-x-auto lg:bottom-0 lg:px-0 bg-bg border-t border-line lg:border-0 pt-1 pb-2 grid gap-1" onSubmit={e => { e.preventDefault(); void send() }}>
        {err && <div className="text-xs text-warn" role="alert">{err}</div>}
        <div className="flex gap-2"><textarea className="input flex-1 min-h-[48px] max-h-32" rows={2} maxLength={200} dir="auto" placeholder={`מה אומרים ל${card.name}?`} aria-label="הודעה" value={text} onChange={e => setText(e.target.value)} />
          <Btn type="submit" variant="primary" className="min-h-[48px] px-4" disabled={busy || !text.trim()}>שלח</Btn></div>
        <div className="text-[11px] text-tx2">הדמות אינה מבצעת פעולות. הבטחה שתכתבו ("אני מבטיח…") נרשמת בספר ההבטחות שלכם.</div>
      </form>
    </div>)
}

export default function Chat() { const id = useChatSel(s => s.id); return id ? <Thread id={id} /> : <Picker /> }
