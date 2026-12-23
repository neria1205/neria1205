import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Confirm, Empty, Field, Modal, PageTitle, Tabs } from '../components/ui'
import { INTERVENTIONS, KIND_LABEL, activateNow, cancelStoryline, createCustomEvent, delayStoryline, deleteStoryline, editStoryline, forceResolve, intervene, startStoryline } from '../engine/world'
import { TRAIT_LABEL, traitsOf } from '../engine/memory'
import type { Effect, Storyline, StorylineKind } from '../types'

const SEV_LABEL = { minor: 'קלה', moderate: 'בינונית', major: 'משמעותית', critical: 'קריטית' } as const
const SEV_TONE = { minor: 'mute', moderate: 'info', major: 'warn', critical: 'bad' } as const
const FX_KEYS: { key: Effect['key']; label: string }[] = [{ key: 'publicSupport', label: 'תמיכה ציבורית' }, { key: 'coalitionStability', label: 'יציבות הקואליציה' }, { key: 'publicTrust', label: 'אמון הציבור' }, { key: 'governmentPerformance', label: 'ביצועי הממשלה' }, { key: 'securityCondition', label: 'מצב ביטחוני' }, { key: 'intlRelations', label: 'יחסי חוץ' }]
type Tab = 'active' | 'scheduled' | 'done'
const empty = { title: '', background: '', severity: 'moderate' as NonNullable<Storyline['severity']>, stages: '', involved: '', partyId: '', delay: 0, linkedTo: '', mode: 'auto' as 'auto' | 'player', fx: 'publicSupport' as Effect['key'], good: 3, bad: -4 }

export default function Storylines() {
  const { game: g, act, mutate, architectOp } = useGame()
  const [tab, setTab] = useState<Tab>('active'); const [add, setAdd] = useState(false); const [kind, setKind] = useState<StorylineKind | 'custom'>('custom'); const [f, setF] = useState(empty)
  const [sel, setSel] = useState<string | null>(null); const [edit, setEdit] = useState<{ id: string; title: string; severity: NonNullable<Storyline['severity']>; pressure: number; stage: number } | null>(null)
  const [del, setDel] = useState<string | null>(null); const [delay, setDelay] = useState<{ id: string; months: number } | null>(null)
  const list = (t: Tab) => g.storylines.filter(x => (t === 'active' ? x.status === 'active' : t === 'scheduled' ? x.status === 'scheduled' : x.status === 'resolved' || x.status === 'cancelled'))
  const shown = list(tab); const name = (id: string) => g.politicians.find(p => p.id === id)?.name ?? '-'; const pName = (id: string) => g.parties.find(p => p.id === id)?.hebrewName ?? '-'
  const s = g.storylines.find(x => x.id === sel)
  const run = (fn: (x: typeof g) => string | void) => act(x => { const m = fn(x); return { state: x, message: typeof m === 'string' ? m : 'בוצע.' } })
  const sev = (st: Storyline) => st.severity ?? (st.pressure > 66 ? 'major' : st.pressure > 40 ? 'moderate' : 'minor')
  return (<>
    <PageTitle title="עלילות ואירועים" sub="מרכז בקרת אירועים: התפתחויות מתמשכות שנוצרות מהעולם עצמו או מכם. אפשר ליצור, לערוך, לדחות, לבטל, לקשר ולהכריע כל אירוע, או להשאיר אותו לסימולציה." right={<Btn variant="primary" onClick={() => { setF(empty); setKind('custom'); setAdd(true) }}>אירוע חדש</Btn>} />
    <div className="min-w-0 max-w-full"><Tabs tabs={[{ id: 'active', label: `פעילות (${list('active').length})` }, { id: 'scheduled', label: `מתוזמנות (${list('scheduled').length})` }, { id: 'done', label: `הסתיימו (${list('done').length})` }]} value={tab} onChange={setTab} /></div>
    {shown.length === 0 && <Card><Empty>{tab === 'active' ? 'אין אירועים פעילים.' : 'אין כאן כלום.'}</Empty>
      {tab === 'active' && <div className="grid gap-2 mt-2" data-testid="quick-inject"><span className="text-[11px] text-tx2">הזרקה בלחיצה (העולם מחליט על התוצאה):</span>
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">{([['משבר תקציב 2027', 'economic_crisis', 2, 6], ['הסלמה בצפון', 'war', 2, 3], ['שביתה כללית', 'protest', 2, 2]] as const).map(([t, kd, it, d]) => <button key={t} type="button" className="shrink-0 min-h-[44px] px-3 rounded-xl border border-line bg-[#131c31] text-sm font-bold flex items-center gap-1.5" onClick={() => architectOp({ op: 'injectEvent', kind: kd, intensity: it, durationMonths: d, title: t }, `הזרקה: ${t}`)}><Plus size={14} aria-hidden />{t}</button>)}</div></div>}</Card>}
    <div className="grid md:grid-cols-2 gap-4 min-w-0">
      {shown.map(st => <Card key={st.id} title={st.title} actions={<span className="flex gap-1 flex-wrap justify-end"><Badge tone={SEV_TONE[sev(st)]}>{SEV_LABEL[sev(st)]}</Badge><Badge tone="info">{KIND_LABEL[st.kind]}</Badge></span>}>
        <div className="grid gap-2 text-sm min-w-0">
          <p className="text-tx2 text-xs">{st.background}</p>
          <div className="flex gap-1 text-[11px] overflow-x-auto">{st.stages.map((x, i) => <span key={x + i} className={`flex-1 min-w-[4.5rem] text-center rounded px-1 py-1 ${i === st.stage && st.status === 'active' ? 'bg-accent/25 text-accent font-bold' : i < st.stage ? 'bg-white/10' : 'bg-white/5 text-tx2'}`}>{x}</span>)}</div>
          {st.status === 'active' && <div><div className="text-[11px] text-tx2">לחץ העלילה</div><Bar value={st.pressure} /></div>}
          {st.status === 'scheduled' && <Badge tone="warn">מתוזמן ל-{st.startAt}</Badge>}
          {st.mode === 'player' && <Badge tone="warn">בשליטת השחקן – לא מתקדם לבד</Badge>}
          {st.linkedTo && <div className="text-[11px] text-tx2">מקושר להמשך: {g.storylines.find(x => x.id === st.linkedTo)?.title ?? '-'}</div>}
          {st.involved.length > 0 && <div className="text-xs">מעורבים: {st.involved.map(name).join(', ')}{st.partyIds.length ? ` · ${st.partyIds.map(pName).join(', ')}` : ''}</div>}
          {st.status === 'resolved' && <div className="text-xs text-tx2">{st.outcome}: {st.consequences?.join(' · ')}</div>}
          <div className="flex flex-wrap gap-1.5">
            {st.status === 'active' && INTERVENTIONS[st.kind].map(o => <Btn key={o.id} size="sm" title={o.hint} onClick={() => run(x => intervene(x, st.id, o.id))}>{o.label}</Btn>)}
            {(st.status === 'scheduled' || st.status === 'cancelled') && <Btn size="sm" variant="primary" onClick={() => run(x => { activateNow(x, st.id); return 'הופעל.' })}>הפעל עכשיו</Btn>}
            {st.status !== 'resolved' && <><Btn size="sm" onClick={() => run(x => { editStoryline(x, st.id, { mode: st.mode === 'player' ? 'auto' : 'player' }); return st.mode === 'player' ? 'חזר לסימולציה.' : 'באחריותכם.' })}>{st.mode === 'player' ? 'החזר לסימולציה' : 'שליטה מלאה'}</Btn>
              <Btn size="sm" onClick={() => setEdit({ id: st.id, title: st.title, severity: sev(st), pressure: Math.round(st.pressure), stage: st.stage })}>עריכה</Btn><Btn size="sm" onClick={() => setDelay({ id: st.id, months: 2 })}>דחייה</Btn>
              {st.status === 'active' && <Btn size="sm" onClick={() => run(x => { cancelStoryline(x, st.id); return 'בוטל.' })}>ביטול</Btn>}</>}
            <Btn size="sm" onClick={() => setSel(st.id)}>פרטים</Btn><Btn size="sm" variant="danger" aria-label="מחיקה" onClick={() => setDel(st.id)}>מחק</Btn>
          </div>
        </div></Card>)}
    </div>

    <Modal open={!!s} onClose={() => setSel(null)} title={s?.title ?? ''} wide>
      {s && <div className="grid gap-3 text-sm min-w-0">
        <p><b>רקע:</b> {s.background}</p><p><b>טריגר:</b> {s.trigger}</p>
        {s.involved.map(id => { const p = g.politicians.find(x => x.id === id); if (!p) return null; const t = traitsOf(p); return <div key={id} className="rounded-lg bg-white/5 p-2"><b>{p.name}</b> <span className="text-tx2 text-xs">· {Object.entries(TRAIT_LABEL).slice(0, 4).map(([k, l]) => `${l} ${t[k as keyof typeof t]}`).join(' · ')}</span>
          {(p.memory ?? []).slice(0, 3).map((m, i) => <div key={i} className="text-xs text-tx2">זיכרון: {m.text} ({m.date})</div>)}</div> })}
        <div><b>יומן:</b><ul className="text-xs text-tx2 space-y-0.5 mt-1">{s.log.map((l, i) => <li key={i}><span className="num">{l.date}</span> – {l.text}</li>)}</ul></div>
        {s.status === 'active' && <div className="flex gap-2 flex-wrap"><Btn size="sm" onClick={() => { run(x => { forceResolve(x, s.id, false); return 'העלילה הוסדרה.' }); setSel(null) }}>הכרע: הסדרה</Btn><Btn size="sm" variant="danger" onClick={() => { run(x => { forceResolve(x, s.id, true); return 'העלילה הוסלמה.' }); setSel(null) }}>הכרע: הסלמה</Btn></div>}
      </div>}
    </Modal>
    <Modal open={!!edit} onClose={() => setEdit(null)} title="עריכת אירוע">
      {edit && <div className="grid gap-3 text-sm">
        <Field label="כותרת"><input className="input" value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} /></Field>
        <Field label="חשיבות"><select className="input" value={edit.severity} onChange={e => setEdit({ ...edit, severity: e.target.value as typeof edit.severity })}>{(Object.keys(SEV_LABEL) as (keyof typeof SEV_LABEL)[]).map(k => <option key={k} value={k}>{SEV_LABEL[k]}</option>)}</select></Field>
        <Field label={`לחץ: ${edit.pressure}`}><input type="range" min={0} max={100} className="w-full" value={edit.pressure} onChange={e => setEdit({ ...edit, pressure: +e.target.value })} /></Field>
        <Field label={`שלב: ${(g.storylines.find(x => x.id === edit.id)?.stages[edit.stage]) ?? ''}`}><input type="range" min={0} max={(g.storylines.find(x => x.id === edit.id)?.stages.length ?? 1) - 1} className="w-full" value={edit.stage} onChange={e => setEdit({ ...edit, stage: +e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Btn onClick={() => setEdit(null)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (mutate(x => { editStoryline(x, edit.id, { title: edit.title, severity: edit.severity, pressure: edit.pressure, stage: edit.stage }); return 'האירוע עודכן.' })) setEdit(null) }}>שמור</Btn></div></div>}
    </Modal>
    <Modal open={!!delay} onClose={() => setDelay(null)} title="דחיית אירוע">
      {delay && <div className="grid gap-3 text-sm"><Field label="דחייה בחודשים"><input type="number" min={1} max={36} className="input num" value={delay.months} onChange={e => setDelay({ ...delay, months: +e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Btn onClick={() => setDelay(null)}>ביטול</Btn><Btn variant="primary" onClick={() => { run(x => { delayStoryline(x, delay.id, delay.months); return 'האירוע נדחה.' }); setDelay(null) }}>דחה</Btn></div></div>}
    </Modal>
    <Confirm open={!!del} danger yes="מחק" text="למחוק את האירוע לצמיתות? אירועים שמקושרים אליו ינותקו." onNo={() => setDel(null)} onYes={() => { run(x => { deleteStoryline(x, del!); return 'האירוע נמחק.' }); setDel(null) }} />

    <Modal open={add} onClose={() => setAdd(false)} title="אירוע חדש" full>
      <div className="grid gap-3 text-sm">
        <Field label="סוג"><select aria-label="סוג אירוע" className="input" value={kind} onChange={e => setKind(e.target.value as StorylineKind)}>{(Object.keys(KIND_LABEL) as StorylineKind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></Field>
        <Field label="כותרת"><input className="input" placeholder="לדוגמה: משבר הצעת התקציב" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="תיאור"><textarea className="input" rows={2} value={f.background} onChange={e => setF({ ...f, background: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="חשיבות"><select className="input" value={f.severity} onChange={e => setF({ ...f, severity: e.target.value as typeof f.severity })}>{(Object.keys(SEV_LABEL) as (keyof typeof SEV_LABEL)[]).map(k => <option key={k} value={k}>{SEV_LABEL[k]}</option>)}</select></Field>
          <Field label="מצב"><select className="input" value={f.mode} onChange={e => setF({ ...f, mode: e.target.value as 'auto' | 'player' })}><option value="auto">סימולציה אוטומטית</option><option value="player">בשליטתי המלאה</option></select></Field>
          <Field label="מפלגה מעורבת"><select className="input" value={f.partyId} onChange={e => setF({ ...f, partyId: e.target.value, involved: '' })}><option value="">ללא</option>{g.parties.filter(p => p.seats > 0).map(p => <option key={p.id} value={p.id}>{p.hebrewName}</option>)}</select></Field>
          <Field label="דמות מעורבת"><select className="input" value={f.involved} onChange={e => setF({ ...f, involved: e.target.value })}><option value="">ללא</option>{g.politicians.filter(p => !f.partyId || p.partyId === f.partyId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="התחלה בעוד (חודשים)" hint="0 = מיידי"><input type="number" min={0} max={36} className="input num" value={f.delay} onChange={e => setF({ ...f, delay: +e.target.value })} /></Field>
          <Field label="המשך מקושר"><select className="input" value={f.linkedTo} onChange={e => setF({ ...f, linkedTo: e.target.value })}><option value="">ללא</option>{g.storylines.filter(x => x.status === 'scheduled').map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></Field></div>
        {kind === 'custom' && <>
          <Field label="שלבים (מופרדים בפסיק)" hint="לדוגמה: רמזים, חשיפה, הסלמה, הכרעה"><input className="input" value={f.stages} onChange={e => setF({ ...f, stages: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-2"><Field label="מדד"><select className="input" value={f.fx} onChange={e => setF({ ...f, fx: e.target.value as Effect['key'] })}>{FX_KEYS.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}</select></Field>
            <Field label="אם יוסדר"><input type="number" className="input num" value={f.good} onChange={e => setF({ ...f, good: +e.target.value })} /></Field><Field label="אם יסלים"><input type="number" className="input num" value={f.bad} onChange={e => setF({ ...f, bad: +e.target.value })} /></Field></div></>}
        <div className="flex justify-end gap-2 sticky bottom-0 bg-card py-2"><Btn onClick={() => setAdd(false)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (run(x => {
          const common = { involved: f.involved ? [f.involved] : [], partyIds: f.partyId ? [f.partyId] : [] }
          if (kind === 'custom') { createCustomEvent(x, { title: f.title, background: f.background, severity: f.severity, mode: f.mode, delayMonths: f.delay, linkedTo: f.linkedTo || undefined, stages: f.stages.split(',').map(t => t.trim()).filter(Boolean), good: [{ key: f.fx, delta: f.good, reason: `תוצאת האירוע "${f.title}"` }], bad: [{ key: f.fx, delta: f.bad, reason: `תוצאת האירוע "${f.title}"` }], ...common }) }
          else { const st = startStoryline(x, kind, { title: f.title.trim() || KIND_LABEL[kind], background: f.background || 'הופעל בהוראת השחקן.', trigger: 'הופעל על ידי השחקן', ...common }); st.severity = f.severity; st.mode = f.mode; st.linkedTo = f.linkedTo || undefined }
          return 'האירוע נוצר.' })) setAdd(false) }}>צור</Btn></div>
      </div>
    </Modal>
  </>)
}
