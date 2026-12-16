import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Empty, Modal, PageTitle } from '../components/ui'
import { INTERVENTIONS, KIND_LABEL, forceResolve, intervene, startStoryline } from '../engine/world'
import { TRAIT_LABEL, traitsOf } from '../engine/memory'
import type { StorylineKind } from '../types'

export default function Storylines() {
  const { game: g, act, mutate } = useGame()
  const [add, setAdd] = useState(false); const [kind, setKind] = useState<StorylineKind>('coalition_ultimatum'); const [partyId, setPartyId] = useState(''); const [who, setWho] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const act_ = g.storylines.filter(x => x.status === 'active'); const done = g.storylines.filter(x => x.status === 'resolved').slice().reverse()
  const name = (id: string) => g.politicians.find(p => p.id === id)?.name ?? '—'
  const pName = (id: string) => g.parties.find(p => p.id === id)?.hebrewName ?? '—'
  const s = g.storylines.find(x => x.id === sel)
  return (<>
    <PageTitle title="עלילות פוליטיות" sub="התפתחויות מתמשכות שנוצרות מתנאים אמיתיים במשחק: שביעות רצון, שאפתנות וזיכרון של דמויות, כלכלה. אפשר להתערב בכל שלב, או לתת לעולם לרוץ." right={<Btn onClick={() => setAdd(true)}>הפעל עלילה</Btn>} />
    {act_.length === 0 && <Card className="mb-4"><Empty>אין עלילות פעילות. קדמו בזמן, או הפעילו עלילה ידנית.</Empty></Card>}
    <div className="grid md:grid-cols-2 gap-4 min-w-0">
      {act_.map(st => <Card key={st.id} title={<span>{st.title}</span>} actions={<Badge tone={st.pressure > 66 ? 'bad' : st.pressure > 40 ? 'warn' : 'info'}>{KIND_LABEL[st.kind]}</Badge>}>
        <div className="grid gap-2 text-sm min-w-0">
          <p className="text-tx2 text-xs">{st.background}</p>
          <div className="flex gap-1 text-[11px]">{st.stages.map((x, i) => <span key={x} className={`flex-1 text-center rounded px-1 py-1 ${i === st.stage ? 'bg-accent/25 text-accent font-bold' : i < st.stage ? 'bg-white/10' : 'bg-white/5 text-tx2'}`}>{x}</span>)}</div>
          <div><div className="text-[11px] text-tx2">לחץ העלילה</div><Bar value={st.pressure} /></div>
          {st.involved.length > 0 && <div className="text-xs">מעורבים: {st.involved.map(name).join(', ')}{st.partyIds.length ? ` · ${st.partyIds.map(pName).join(', ')}` : ''}</div>}
          <div className="flex flex-wrap gap-1.5">{INTERVENTIONS[st.kind].map(o => <Btn key={o.id} size="sm" title={o.hint} onClick={() => act(x => { const m = intervene(x, st.id, o.id); return { state: x, message: m } })}>{o.label}</Btn>)}<Btn size="sm" onClick={() => setSel(st.id)}>פרטים</Btn></div>
        </div></Card>)}
    </div>
    {done.length > 0 && <Card title={`הסתיימו (${done.length})`} className="mt-4"><ul className="text-sm space-y-1.5">{done.slice(0, 12).map(st => <li key={st.id}><button className="text-start" onClick={() => setSel(st.id)}><b>{st.title}</b> <span className="text-tx2">– {st.outcome}: {st.consequences?.join(' · ')}</span></button></li>)}</ul></Card>}
    <Modal open={!!s} onClose={() => setSel(null)} title={s?.title ?? ''} wide>
      {s && <div className="grid gap-3 text-sm min-w-0">
        <p><b>רקע:</b> {s.background}</p><p><b>טריגר:</b> {s.trigger}</p>
        {s.involved.map(id => { const p = g.politicians.find(x => x.id === id); if (!p) return null; const t = traitsOf(p); return <div key={id} className="rounded-lg bg-white/5 p-2"><b>{p.name}</b> <span className="text-tx2 text-xs">· {Object.entries(TRAIT_LABEL).slice(0, 4).map(([k, l]) => `${l} ${t[k as keyof typeof t]}`).join(' · ')}</span>
          {(p.memory ?? []).slice(0, 3).map((m, i) => <div key={i} className="text-xs text-tx2">זיכרון: {m.text} ({m.date})</div>)}</div> })}
        <div><b>יומן:</b><ul className="text-xs text-tx2 space-y-0.5 mt-1">{s.log.map((l, i) => <li key={i}><span className="num">{l.date}</span> – {l.text}</li>)}</ul></div>
        {s.status === 'active' && <div className="flex gap-2 flex-wrap"><Btn size="sm" onClick={() => { act(x => { forceResolve(x, s.id, false); return { state: x, message: 'העלילה הוסדרה.' } }); setSel(null) }}>סגור בהסדרה</Btn><Btn size="sm" variant="danger" onClick={() => { act(x => { forceResolve(x, s.id, true); return { state: x, message: 'העלילה הוסלמה.' } }); setSel(null) }}>סגור בהסלמה</Btn></div>}
      </div>}
    </Modal>
    <Modal open={add} onClose={() => setAdd(false)} title="הפעלת עלילה (מצב אל)">
      <div className="grid gap-3 text-sm">
        <select aria-label="סוג עלילה" className="input" value={kind} onChange={e => setKind(e.target.value as StorylineKind)}>{(Object.keys(KIND_LABEL) as StorylineKind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
        <select aria-label="מפלגה" className="input" value={partyId} onChange={e => { setPartyId(e.target.value); setWho('') }}><option value="">מפלגה (אופציונלי)…</option>{g.parties.filter(p => p.seats > 0).map(p => <option key={p.id} value={p.id}>{p.hebrewName}</option>)}</select>
        <select aria-label="דמות" className="input" value={who} onChange={e => setWho(e.target.value)}><option value="">דמות מעורבת (אופציונלי)…</option>{g.politicians.filter(p => !partyId || p.partyId === partyId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <div className="flex justify-end gap-2"><Btn onClick={() => setAdd(false)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (mutate(x => { const pn = x.parties.find(p => p.id === partyId)?.hebrewName; const wn = x.politicians.find(p => p.id === who)?.name; startStoryline(x, kind, { title: `${KIND_LABEL[kind]}${pn ? ` – ${pn}` : wn ? ` – ${wn}` : ''}`, background: 'עלילה שהופעלה בהוראת השחקן.', trigger: 'הופעלה על ידי השחקן', involved: who ? [who] : [], partyIds: partyId ? [partyId] : [] }); return 'העלילה הופעלה.' })) setAdd(false) }}>הפעל</Btn></div></div>
    </Modal>
  </>)
}
