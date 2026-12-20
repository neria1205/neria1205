import { openChat } from '../ai/selection'
import { useState } from 'react'
import { AlertTriangle, Crown, Plus, Users } from 'lucide-react'
import { ArchitectBottomSheet } from '../components/ArchitectShell'
import { go } from '../utils/useRoute'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Field, Modal, PageTitle, PartyChip } from '../components/ui'
import { createPolitician, holdsAnyPost, ministriesOf, setPrimeMinister } from '../engine/government'
import { replacePrimeMinister } from '../engine/commands'
import { AXIS_LABEL } from '../data/world'
import { TRAIT_LABEL, traitsOf } from '../engine/memory'
import { cancelCharacterActions, forceCharacterAction, setCharacter } from '../engine/world'
import { TOPIC_LABEL } from '../engine/parliament'
import type { BillTopic } from '../types'

export default function Politicians() {
  const { game: g, act, mutate } = useGame()
  const [q, setQ] = useState(''); const [pf, setPf] = useState('')
  const [sel, setSel] = useState(g.government.primeMinisterId ?? g.politicians[0]?.id)
  const [ed, setEd] = useState(false); const [add, setAdd] = useState(false); const [nf, setNf] = useState({ name: '', partyId: '' })
  const list = g.politicians.filter(p => (!pf || (pf === '_none' ? !p.partyId : p.partyId === pf)) && p.name.includes(q))
  const p = g.politicians.find(x => x.id === sel)
  const party = g.parties.find(x => x.id === p?.partyId)
  const makePM = () => p && (g.phase === 'simulation' ? act(s => replacePrimeMinister(s, p.id)) : mutate(s => { setPrimeMinister(s, p.id); return `${p.name} נבחר/ה לראשות הממשלה` }))
  const roles = p ? [...(g.government.primeMinisterId === p.id ? ['ראש הממשלה'] : []), ...ministriesOf(g, p.id).map(m => `שר ${m.name}`), ...g.government.ministries.filter(m => m.deputyIds.includes(p.id)).map(m => `סגן שר ${m.name}`), ...g.government.extraPositions.filter(e => e.holderId === p.id).map(e => e.title)] : []
  return (<>
    <PageTitle title="פוליטיקאים" sub="מאגר דמויות. דמויות המסומנות 'פיקטיבי' נוצרו למשחק; מנהיגי מפלגות הם הנחות פתיחה הניתנות לעריכה." right={<Btn onClick={() => setAdd(true)}><Plus size={14} />דמות חדשה</Btn>} />
    <div className="grid gap-4">
      <Card title={`רשימה (${list.length})`} pad={false}>
        <div className="p-3 flex gap-2"><input aria-label="חיפוש" className="input" placeholder="חיפוש שם…" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="סינון מפלגה" className="input !w-36" value={pf} onChange={e => setPf(e.target.value)}><option value="">כל המפלגות</option>{g.parties.map(x => <option key={x.id} value={x.id}>{x.shortName}</option>)}<option value="_none">עצמאים</option></select></div>
        <ul className="max-h-[60vh] overflow-y-auto">{list.map(x => { const pa = g.parties.find(y => y.id === x.partyId)
          return <li key={x.id}><button onClick={() => { setSel(x.id); setEd(true) }} className={`w-full text-start px-3 py-2 text-sm flex items-center justify-between gap-2 border-t border-line ${x.id === p?.id ? 'bg-accent/10' : 'hover:bg-white/5'}`} style={{ borderInlineStart: `4px solid ${pa?.color ?? 'transparent'}` }}>
            <span className="truncate">{x.name}</span><span className="text-[11px] text-tx2 shrink-0">{x.position}</span></button></li> })}</ul></Card>
      <ArchitectBottomSheet open={ed && !!p} onClose={() => setEd(false)} title={p?.name ?? ''} icon={Users}>
        {p && p.source !== 'fictional' && <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200" data-testid="satire-banner"><AlertTriangle size={15} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />הצהרת סאטירה: דמות בדיונית בסימולציה, מבוססת על אישיות ציבורית</div>}
      <div className="space-y-4" data-testid="pol-editor">
        {p ? <Card title={p.name} actions={<><Btn size="sm" onClick={() => openChat(p.id)}>פתח בשיחה</Btn><Btn size="sm" variant="primary" onClick={makePM} disabled={g.government.primeMinisterId === p.id}><Crown size={13} />מינוי לראשות הממשלה</Btn></>}>
          <div className="flex flex-wrap gap-2 items-center mb-3"><PartyChip party={party} />{p.source === 'fictional' && <Badge tone="warn">דמות פיקטיבית</Badge>}{p.source === 'assumption' && <Badge tone="warn" title="לא אומת מול מקור חיצוני">הנחת משחק</Badge>}{p.source === 'player' && <Badge tone="info">נוצר ע"י שחקן</Badge>}
            {roles.map(r => <Badge key={r} tone="ok">{r}</Badge>)}{!holdsAnyPost(g, p.id) && <Badge tone="mute">ללא תפקיד ממשלתי</Badge>}</div>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <div><span className="text-tx2">תפקיד: </span>{p.position}</div><div><span className="text-tx2">שאיפות: </span>{p.ambitions}</div>{p.legal && p.legal.stage !== 'cleared' && <div className="col-span-2 text-amber-300" data-testid="legal-state"><span className="text-tx2">מצב משפטי (סימולציה בדיונית): </span>{({ investigation: 'בחקירה', recommended: 'המלצה להגשת כתב אישום', indicted: 'כתב אישום הוגש' } as const)[p.legal.stage]}</div>}
            <div className="sm:col-span-2"><span className="text-tx2">אישיות: </span>{p.personality}</div>
            {(['popularity', 'influence', 'loyalty', 'leadership'] as const).map(k => <div key={k}><div className="text-xs text-tx2">{{ popularity: 'פופולריות ציבורית', influence: 'השפעה פוליטית', loyalty: 'נאמנות', leadership: 'כושר מנהיגות' }[k]}</div><Bar value={p[k]} color={party?.color} /></div>)}</div>
          <h4 className="font-bold text-sm mt-4 mb-1">כישורים (תכונות משחק בדיוניות)</h4><div className="grid grid-cols-2 gap-x-4 gap-y-1">{Object.entries(traitsOf(p)).map(([k, v]) => <div key={k}><div className="text-[11px] text-tx2">{TRAIT_LABEL[k as keyof typeof TRAIT_LABEL]}</div><Bar value={v} color={party?.color} /></div>)}</div>
          {(p.memory?.length ?? 0) > 0 && <><h4 className="font-bold text-sm mt-4 mb-1">זיכרון פוליטי</h4><ul className="text-sm text-tx2 space-y-0.5">{p.memory!.slice(0, 6).map((m, i) => <li key={i}><span className="num text-xs">{m.date}</span> – {m.text}</li>)}</ul></>}
          <h4 className="font-bold text-sm mt-4 mb-1">עמדות</h4><div className="grid grid-cols-2 gap-1 text-xs">{(Object.keys(p.positions) as (keyof typeof p.positions)[]).map(a => <div key={a} className="flex justify-between border-b border-line py-0.5"><span>{AXIS_LABEL[a]}</span><span className="num">{p.positions[a]}</span></div>)}</div>
          {p.history.length > 0 && <><h4 className="font-bold text-sm mt-4 mb-1">היסטוריה</h4><ul className="text-sm text-tx2 space-y-0.5">{p.history.slice(-6).map((h, i) => <li key={i}><span className="num text-xs">{h.date}</span> – {h.text}</li>)}</ul></>}
        </Card> : <Card><p className="text-sm text-tx2">בחרו דמות מהרשימה.</p></Card>}
        {p && !g.architect?.active && <Card title="אוטונומיה ושליטה בדמות"><p className="text-sm text-tx2">בקרת האוטונומיה זמינה רק במצב ארכיטקט. במצב קריירה השחקן שולט רק בדמות של עצמו.</p><Btn className="mt-2" onClick={() => go('architect')}>למצב ארכיטקט</Btn></Card>}
        {p && g.architect?.active && <Card title="אוטונומיה ושליטה בדמות">
          <div className="grid gap-3 text-sm">
            <div role="radiogroup" aria-label="מצב אוטונומיה" className="grid sm:grid-cols-3 gap-2">{([['auto', 'אוטונומי', 'מחליט לבד לפי אופי ונסיבות'], ['directed', 'מכוון', 'עצמאי, אך בכפוף לעדיפות ולהגבלות שלכם'], ['player', 'בשליטתי', 'לא יוזם דבר בלי הוראה']] as const).map(([m, l, d]) => {
              const cur = (p.autonomy === 'off' ? 'player' : p.autonomy) ?? 'auto'
              return <button key={m} role="radio" aria-checked={cur === m} onClick={() => mutate(s => { setCharacter(s, p.id, { autonomy: m }); return `${p.name}: ${l}` })} className={`text-start card p-2 ${cur === m ? 'border-accent' : ''}`}><b>{l}</b><div className="text-[11px] text-tx2">{d}</div></button> })}</div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs text-tx2">נאמנות: <b className="num text-tx">{Math.round(p.loyalty)}</b><input aria-label="נאמנות" type="range" min={0} max={100} className="w-full" value={p.loyalty} onChange={e => mutate(s => { setCharacter(s, p.id, { loyalty: +e.target.value }) }, { silent: true })} /></label>
              <label className="text-xs text-tx2">שאפתנות: <b className="num text-tx">{traitsOf(p).ambition}</b><input aria-label="שאפתנות" type="range" min={0} max={100} className="w-full" value={traitsOf(p).ambition} onChange={e => mutate(s => { setCharacter(s, p.id, { traits: { ambition: +e.target.value } }) }, { silent: true })} /></label>
              <label className="text-xs text-tx2">נטייה לסיכון: <b className="num text-tx">{traitsOf(p).risk}</b><input aria-label="נטייה לסיכון" type="range" min={0} max={100} className="w-full" value={traitsOf(p).risk} onChange={e => mutate(s => { setCharacter(s, p.id, { traits: { risk: +e.target.value } }) }, { silent: true })} /></label>
              <Field label="עדיפות אסטרטגית (חקיקה)"><select aria-label="עדיפות" className="input" value={p.priority ?? ''} onChange={e => mutate(s => { setCharacter(s, p.id, { priority: (e.target.value || null) as BillTopic | null }) }, { silent: true })}><option value="">ללא</option>{(Object.keys(TOPIC_LABEL) as BillTopic[]).map(k => <option key={k} value={k}>{TOPIC_LABEL[k]}</option>)}</select></Field></div>
            <Field label="יעד אישי"><input aria-label="יעד אישי" className="input" placeholder="לדוגמה: להיות שר האוצר" value={p.objective ?? ''} onChange={e => mutate(s => { setCharacter(s, p.id, { objective: e.target.value }) }, { silent: true })} /></Field>
            <div className="flex flex-wrap gap-3 text-xs">{(['bills', 'storylines'] as const).map(k => <label key={k} className="flex gap-1.5"><input type="checkbox" checked={(p.blocked ?? []).includes(k)} onChange={e => mutate(s => { const cur = new Set(s.politicians.find(x => x.id === p.id)?.blocked ?? []); if (e.target.checked) cur.add(k); else cur.delete(k); setCharacter(s, p.id, { blocked: [...cur] }) }, { silent: true })} />{k === 'bills' ? 'חסום: הגשת הצעות חוק' : 'חסום: יוזמות פוליטיות (מרד, אתגר, אולטימטום)'}</label>)}</div>
            <div className="flex flex-wrap gap-2"><span className="text-xs text-tx2 self-center">כפה פעולה:</span>
              <Btn size="sm" onClick={() => mutate(s => { forceCharacterAction(s, p.id, 'dissent'); return 'פעולה הופעלה.' })}>סכסוך עם ראש הממשלה</Btn><Btn size="sm" onClick={() => mutate(s => { forceCharacterAction(s, p.id, 'challenge'); return 'פעולה הופעלה.' })}>אתגר מנהיגות</Btn><Btn size="sm" onClick={() => mutate(s => { forceCharacterAction(s, p.id, 'powerbase'); return 'פעולה הופעלה.' })}>בניית בסיס כוח</Btn>
              <Btn size="sm" variant="danger" onClick={() => mutate(s => { const n = cancelCharacterActions(s, p.id); return `בוטלו ${n} פעולות פעילות.` })}>בטל פעולות פעילות</Btn></div>
          </div></Card>}
      </div>
      </ArchitectBottomSheet>
    </div>
    <Modal open={add} onClose={() => setAdd(false)} title="יצירת דמות פוליטית">
      <div className="grid gap-3"><Field label="שם מלא"><input className="input" value={nf.name} onChange={e => setNf({ ...nf, name: e.target.value })} /></Field>
        <Field label="מפלגה"><select className="input" value={nf.partyId} onChange={e => setNf({ ...nf, partyId: e.target.value })}><option value="">עצמאי/ת (ללא מפלגה)</option>{g.parties.map(x => <option key={x.id} value={x.id}>{x.hebrewName}</option>)}</select></Field>
        <div className="flex justify-end gap-2"><Btn onClick={() => setAdd(false)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (mutate(s => { const c = createPolitician(s, { name: nf.name, partyId: nf.partyId || null }); setSel(c.id); return 'הדמות נוצרה' })) { setAdd(false); setNf({ name: '', partyId: '' }) } }}>יצירה</Btn></div></div>
    </Modal>
  </>)
}
