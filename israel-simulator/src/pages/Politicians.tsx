import { useState } from 'react'
import { Crown, Plus } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Field, Modal, PageTitle, PartyChip } from '../components/ui'
import { createPolitician, holdsAnyPost, ministriesOf, setPrimeMinister } from '../engine/government'
import { replacePrimeMinister } from '../engine/commands'
import { AXIS_LABEL } from '../data/world'
import { TRAIT_LABEL, traitsOf } from '../engine/memory'

export default function Politicians() {
  const { game: g, act, mutate } = useGame()
  const [q, setQ] = useState(''); const [pf, setPf] = useState('')
  const [sel, setSel] = useState(g.government.primeMinisterId ?? g.politicians[0]?.id)
  const [add, setAdd] = useState(false); const [nf, setNf] = useState({ name: '', partyId: '' })
  const list = g.politicians.filter(p => (!pf || (pf === '_none' ? !p.partyId : p.partyId === pf)) && p.name.includes(q))
  const p = g.politicians.find(x => x.id === sel)
  const party = g.parties.find(x => x.id === p?.partyId)
  const makePM = () => p && (g.phase === 'simulation' ? act(s => replacePrimeMinister(s, p.id)) : mutate(s => { setPrimeMinister(s, p.id); return `${p.name} נבחר/ה לראשות הממשלה` }))
  const roles = p ? [...(g.government.primeMinisterId === p.id ? ['ראש הממשלה'] : []), ...ministriesOf(g, p.id).map(m => `שר ${m.name}`), ...g.government.ministries.filter(m => m.deputyIds.includes(p.id)).map(m => `סגן שר ${m.name}`), ...g.government.extraPositions.filter(e => e.holderId === p.id).map(e => e.title)] : []
  return (<>
    <PageTitle title="פוליטיקאים" sub="מאגר דמויות. דמויות המסומנות 'פיקטיבי' נוצרו למשחק; מנהיגי מפלגות הם הנחות פתיחה הניתנות לעריכה." right={<Btn onClick={() => setAdd(true)}><Plus size={14} />דמות חדשה</Btn>} />
    <div className="grid lg:grid-cols-3 gap-4">
      <Card title={`רשימה (${list.length})`} pad={false}>
        <div className="p-3 flex gap-2"><input aria-label="חיפוש" className="input" placeholder="חיפוש שם…" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="סינון מפלגה" className="input !w-36" value={pf} onChange={e => setPf(e.target.value)}><option value="">כל המפלגות</option>{g.parties.map(x => <option key={x.id} value={x.id}>{x.shortName}</option>)}<option value="_none">עצמאים</option></select></div>
        <ul className="max-h-[60vh] overflow-y-auto">{list.map(x => { const pa = g.parties.find(y => y.id === x.partyId)
          return <li key={x.id}><button onClick={() => setSel(x.id)} className={`w-full text-start px-3 py-2 text-sm flex items-center justify-between gap-2 border-t border-line ${x.id === p?.id ? 'bg-accent/10' : 'hover:bg-white/5'}`} style={{ borderInlineStart: `4px solid ${pa?.color ?? 'transparent'}` }}>
            <span className="truncate">{x.name}</span><span className="text-[11px] text-tx2 shrink-0">{x.position}</span></button></li> })}</ul></Card>
      <div className="lg:col-span-2 space-y-4">
        {p ? <Card title={p.name} actions={<Btn size="sm" variant="primary" onClick={makePM} disabled={g.government.primeMinisterId === p.id}><Crown size={13} />מינוי לראשות הממשלה</Btn>}>
          <div className="flex flex-wrap gap-2 items-center mb-3"><PartyChip party={party} />{p.source === 'fictional' && <Badge tone="warn">דמות פיקטיבית</Badge>}{p.source === 'assumption' && <Badge tone="warn" title="לא אומת מול מקור חיצוני">הנחת משחק</Badge>}{p.source === 'player' && <Badge tone="info">נוצר ע"י שחקן</Badge>}
            {roles.map(r => <Badge key={r} tone="ok">{r}</Badge>)}{!holdsAnyPost(g, p.id) && <Badge tone="mute">ללא תפקיד ממשלתי</Badge>}</div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <div><span className="text-tx2">תפקיד: </span>{p.position}</div><div><span className="text-tx2">שאיפות: </span>{p.ambitions}</div>
            <div className="sm:col-span-2"><span className="text-tx2">אישיות: </span>{p.personality}</div>
            {(['popularity', 'influence', 'loyalty', 'leadership'] as const).map(k => <div key={k}><div className="text-xs text-tx2">{{ popularity: 'פופולריות ציבורית', influence: 'השפעה פוליטית', loyalty: 'נאמנות', leadership: 'כושר מנהיגות' }[k]}</div><Bar value={p[k]} color={party?.color} /></div>)}</div>
          <h4 className="font-bold text-sm mt-4 mb-1">כישורים (תכונות משחק בדיוניות)</h4><div className="grid grid-cols-2 gap-x-4 gap-y-1">{Object.entries(traitsOf(p)).map(([k, v]) => <div key={k}><div className="text-[11px] text-tx2">{TRAIT_LABEL[k as keyof typeof TRAIT_LABEL]}</div><Bar value={v} color={party?.color} /></div>)}</div>
          {(p.memory?.length ?? 0) > 0 && <><h4 className="font-bold text-sm mt-4 mb-1">זיכרון פוליטי</h4><ul className="text-sm text-tx2 space-y-0.5">{p.memory!.slice(0, 6).map((m, i) => <li key={i}><span className="num text-xs">{m.date}</span> – {m.text}</li>)}</ul></>}
          <h4 className="font-bold text-sm mt-4 mb-1">עמדות</h4><div className="grid grid-cols-2 gap-1 text-xs">{(Object.keys(p.positions) as (keyof typeof p.positions)[]).map(a => <div key={a} className="flex justify-between border-b border-line py-0.5"><span>{AXIS_LABEL[a]}</span><span className="num">{p.positions[a]}</span></div>)}</div>
          {p.history.length > 0 && <><h4 className="font-bold text-sm mt-4 mb-1">היסטוריה</h4><ul className="text-sm text-tx2 space-y-0.5">{p.history.slice(-6).map((h, i) => <li key={i}><span className="num text-xs">{h.date}</span> – {h.text}</li>)}</ul></>}
        </Card> : <Card><p className="text-sm text-tx2">בחרו דמות מהרשימה.</p></Card>}
      </div>
    </div>
    <Modal open={add} onClose={() => setAdd(false)} title="יצירת דמות פוליטית">
      <div className="grid gap-3"><Field label="שם מלא"><input className="input" value={nf.name} onChange={e => setNf({ ...nf, name: e.target.value })} /></Field>
        <Field label="מפלגה"><select className="input" value={nf.partyId} onChange={e => setNf({ ...nf, partyId: e.target.value })}><option value="">עצמאי/ת (ללא מפלגה)</option>{g.parties.map(x => <option key={x.id} value={x.id}>{x.hebrewName}</option>)}</select></Field>
        <div className="flex justify-end gap-2"><Btn onClick={() => setAdd(false)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (mutate(s => { const c = createPolitician(s, { name: nf.name, partyId: nf.partyId || null }); setSel(c.id); return 'הדמות נוצרה' })) { setAdd(false); setNf({ name: '', partyId: '' }) } }}>יצירה</Btn></div></div>
    </Modal>
  </>)
}
