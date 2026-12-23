import { useMemo, useState } from 'react'
import { Plus, Trash2, Wand2, Pencil, Minus } from 'lucide-react'
import { ElectionNight } from '../components/ElectionNight'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Field, Modal, PageTitle, PartyChip, Scroll, Tabs } from '../components/ui'
import { SeatBar, SeatMap } from '../components/SeatViz'
import { PartyEditor } from '../components/PartyEditor'
import { allocateSeats, thresholdSeats, validateElection } from '../engine/seats'
import { analyzeElection } from '../engine/analysis'
import { confirmElection, holdElection, runCampaign, FOCUS_LABEL } from '../engine/campaign'
import { createParty, removeParty } from '../engine/commands'
import { go } from '../utils/useRoute'
import type { CampaignFocus, GameState } from '../types'
import { clone } from '../utils/misc'

function Results({ g }: { g: GameState }) {
  const a = useMemo(() => analyzeElection(g.parties, g.politicians), [g.parties, g.politicians])
  const [sel, setSel] = useState<string | null>(null)
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="פריסת הכנסת"><SeatMap parties={g.parties} coalitionIds={g.phase === 'simulation' ? g.government.coalitionPartyIds : undefined} selectedId={sel} onSelect={id => setSel(sel === id ? null : id)} height={280} /></Card>
      <div className="space-y-4">
        <Card title="התפלגות יחסית"><SeatBar parties={g.parties} /></Card>
        <Card title="המפלגה הגדולה והגושים">
          <p className="text-sm mb-2">המפלגה הגדולה: {a.largest && <b><PartyChip party={a.largest} label={`${a.largest.hebrewName} (${a.largest.seats})`} /></b>}</p>
          <ul className="space-y-1 text-sm">{a.blocs.map(b => <li key={b.id} className="flex justify-between gap-2"><span>{b.label}: {b.parties.map(p => p.shortName).join(', ') || '-'}</span><b className="num">{b.seats}</b></li>)}</ul></Card>
      </div>
      <Card title="אפשרויות קואליציה" className="lg:col-span-2">
        <div className="grid md:grid-cols-3 gap-3">{a.options.map(o => (
          <div key={o.leader.id} className="border border-line rounded-xl p-3 text-sm">
            <div className="flex justify-between mb-1"><b>בהובלת <PartyChip party={o.leader} /></b><Badge tone={o.feasible ? 'ok' : 'bad'}>{o.seats} מנדטים</Badge></div>
            <div className="text-tx2 text-xs mb-1">שותפות: {o.parties.slice(1).map(p => p.shortName).join(', ') || '-'}</div>
            <div className="text-xs">אופוזיציה: <span className="num">{120 - o.seats}</span></div>
            {o.pivotal.length > 0 && <div className="text-xs text-orange-300 mt-1">כוח מיקוח: {o.pivotal.map(p => p.shortName).join(', ')}</div>}
            {o.outside.length > 0 && <div className="text-xs text-sky-300 mt-1">תמיכה מבחוץ אפשרית: {o.outside.map(p => p.shortName).join(', ')}</div>}
          </div>))}</div>
        <div className="mt-3 text-sm"><b>מועמדים לראשות הממשלה: </b>{a.pmCandidates.map(c => <span key={c.leader.id} className="me-3">{g.politicians.find(p => p.id === c.politicianId)?.name ?? c.leader.shortName}</span>)}</div>
        {a.bargaining.length > 0 && <div className="text-sm mt-1"><b>מפלגות עם כוח מיקוח: </b>{a.bargaining.map(b => <span key={b.party.id} className="me-3"><PartyChip party={b.party} /></span>)}</div>}
      </Card>
    </div>
  )
}

function Editor({ initial, source }: { initial: Record<string, number>; source: 'initial' | 'proposal' }) {
  const { game, act, mutate } = useGame()
  const [draft, setDraft] = useState<Record<string, number>>(initial)
  const [removed, setRemoved] = useState<string[]>([])
  const [editId, setEditId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const parties = game.parties.filter(p => !removed.includes(p.id))
  const v = validateElection(parties.map(p => ({ id: p.id, name: p.hebrewName, seats: draft[p.id] ?? 0 })), game.settings)
  const min = thresholdSeats(game.settings.threshold)
  const set = (id: string, n: number) => setDraft(d => ({ ...d, [id]: Math.max(0, Math.min(120, Math.round(Number.isFinite(n) ? n : 0))) }))
  const preview = useMemo(() => parties.map(p => ({ ...p, seats: draft[p.id] ?? 0 })), [parties, draft])
  const balance = () => {
    const shares = Object.fromEntries(parties.map(p => [p.id, Math.max(draft[p.id] ?? 0, 0)]))
    if (!Object.values(shares).some(x => x > 0)) return
    const res = allocateSeats(shares, game.settings.omnipotent ? 0 : game.settings.threshold)
    setDraft(Object.fromEntries(parties.map(p => [p.id, res[p.id] ?? 0])))
  }
  const confirm = () => act(s => {
    confirmElection(s, Object.fromEntries(s.parties.map(p => [p.id, removed.includes(p.id) ? 0 : draft[p.id] ?? 0])))
    let st = s
    for (const id of removed) st = removeParty(st, id).state
    return { state: st, message: 'תוצאות הבחירות אושרו. עוברים להקמת ממשלה.' }
  }) && go('coalition')
  const remove = (id: string) => { setRemoved(r => [...r, id]); set(id, 0) }
  return (
    <>
      <Card title="עורך תוצאות הבחירות" actions={<div className="flex gap-2"><Btn size="sm" onClick={balance}><Wand2 size={14} />איזון ל-120</Btn><Btn size="sm" onClick={() => setAdding(true)}><Plus size={14} />מפלגה חדשה</Btn></div>}>
        <div className="flex flex-wrap items-center gap-4 mb-3">
          <div className={`text-3xl font-extrabold num ${v.valid ? 'text-emerald-300' : v.total > 120 ? 'text-red-300' : 'text-orange-300'}`} role="status" aria-live="polite">{v.total} / 120</div>
          <div className="text-sm text-tx2">{v.remaining === 0 ? 'כל המנדטים הוקצו' : v.remaining > 0 ? `נותרו ${v.remaining} מנדטים להקצאה` : `חריגה של ${-v.remaining} מנדטים`}</div>
          <div className="ms-auto flex items-center gap-2 text-sm"><label htmlFor="thr" className="text-tx2">אחוז חסימה %</label>
            <input id="thr" type="number" step="0.05" min={0} max={10} className="input !w-24" value={game.settings.threshold} onChange={e => mutate(s => { s.settings.threshold = Math.max(0, Math.min(10, +e.target.value || 0)) }, { silent: true })} />
            <Badge tone="mute">מינימום {min} מנדטים</Badge></div>
        </div>
        <SeatBar parties={preview} />
        {v.errors.map(e => <p key={e} className="text-sm text-red-300 mt-2" role="alert">• {e}</p>)}
        {v.warnings.map(e => <p key={e} className="text-sm text-orange-300 mt-1">• {e}</p>)}
        <Scroll><table className="tbl mt-3"><thead><tr><th>מפלגה</th><th>מנהיג</th><th>מנדטים</th><th>סטטוס</th><th></th></tr></thead><tbody>
          {parties.map(p => { const n = draft[p.id] ?? 0; const below = n > 0 && n < min
            return <tr key={p.id}><td><PartyChip party={p} label={p.hebrewName} /></td>
              <td className="text-tx2">{game.politicians.find(x => x.id === p.leaderId)?.name ?? '-'}</td>
              <td><div className="flex items-center gap-1"><Btn size="sm" aria-label={`הפחת ${p.shortName}`} onClick={() => set(p.id, n - 1)}><Minus size={12} /></Btn>
                <input aria-label={`מנדטים ${p.shortName}`} type="number" min={0} max={120} className="input !w-20 num text-center" value={n} onChange={e => set(p.id, +e.target.value)} />
                <Btn size="sm" aria-label={`הוסף ${p.shortName}`} onClick={() => set(p.id, n + 1)}><Plus size={12} /></Btn></div></td>
              <td>{below ? <Badge tone={game.settings.omnipotent ? 'warn' : 'bad'}>מתחת לחסימה</Badge> : n === 0 ? <Badge tone="mute">ללא מנדטים</Badge> : <Badge tone="ok">בכנסת</Badge>}</td>
              <td><div className="flex gap-1"><Btn size="sm" aria-label={`ערוך ${p.shortName}`} onClick={() => setEditId(p.id)}><Pencil size={13} /></Btn><Btn size="sm" variant="danger" aria-label={`הסר ${p.shortName}`} onClick={() => remove(p.id)}><Trash2 size={13} /></Btn></div></td></tr> })}
        </tbody></table></Scroll>
        {removed.length > 0 && <p className="text-xs text-tx2 mt-2">מפלגות שיוסרו באישור: {removed.map(id => game.parties.find(p => p.id === id)?.shortName).join(', ')} <button className="underline" onClick={() => setRemoved([])}>ביטול הסרה</button></p>}
        <label className="flex items-center gap-2 text-sm mt-3"><input type="checkbox" checked={game.settings.omnipotent} onChange={e => mutate(s => { s.settings.omnipotent = e.target.checked }, { silent: true })} />מצב כל-יכול: אפשר לעקוף את אחוז החסימה</label>
        <div className="mt-4 flex gap-2"><Btn variant="primary" disabled={!v.valid} onClick={confirm}>אישור תוצאות הבחירות</Btn>
          {source === 'initial' && <Btn onClick={() => setDraft(Object.fromEntries(game.parties.map(p => [p.id, p.seats])))}>איפוס לערכים המקוריים</Btn>}</div>
      </Card>
      {editId && <PartyEditor partyId={editId} onClose={() => setEditId(null)} />}
      <NewParty open={adding} onClose={() => setAdding(false)} onCreated={id => set(id, 0)} />
    </>
  )
}

function NewParty({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { act } = useGame()
  const [f, setF] = useState({ hebrewName: '', color: '#8B5CF6', leaderName: '', spectrum: 50 })
  const submit = () => { if (act(s => { const r = createParty(s, { name: f.hebrewName, hebrewName: f.hebrewName, color: f.color, seats: 0, leaderName: f.leaderName, spectrum: f.spectrum }); return { ...r } })) { const st = useGame.getState().game; onCreated(st.parties[st.parties.length - 1].id); onClose(); setF({ ...f, hebrewName: '', leaderName: '' }) } }
  return (
    <Modal open={open} onClose={onClose} title="הוספת מפלגה (בדיונית)">
      <div className="grid gap-3"><Field label="שם המפלגה"><input className="input" value={f.hebrewName} onChange={e => setF({ ...f, hebrewName: e.target.value })} /></Field>
        <Field label="צבע"><input type="color" className="h-10 w-20 bg-transparent" value={f.color} onChange={e => setF({ ...f, color: e.target.value.toUpperCase() })} /></Field>
        <Field label="שם המנהיג/ה"><input className="input" value={f.leaderName} onChange={e => setF({ ...f, leaderName: e.target.value })} /></Field>
        <Field label={`מיקום על הרצף: ${f.spectrum}`}><input type="range" className="w-full" min={0} max={100} value={f.spectrum} onChange={e => setF({ ...f, spectrum: +e.target.value })} /></Field>
        <p className="text-xs text-tx2">עמדות מדיניות ניתן לערוך לאחר היצירה. המנדטים נקבעים בעורך.</p>
        <div className="flex justify-end gap-2"><Btn onClick={onClose}>ביטול</Btn><Btn variant="primary" onClick={submit}>יצירה</Btn></div></div>
    </Modal>
  )
}

function Campaign() {
  const { game, act } = useGame()
  const c = game.campaign!; const g = game
  const last = g.polls.at(-1)
  return (
    <div className="space-y-4">
      <Card title={`קמפיין בחירות – ${c.reason}`}>
        <div className="flex flex-wrap items-center gap-3 mb-3"><Badge tone="info">נותרו {c.weeksLeft} שבועות</Badge>
          {c.weeksLeft > 0 ? <Btn variant="primary" onClick={() => act(s => { runCampaign(s, 4); return { state: s, message: 'הקמפיין התקדם 4 שבועות.' } })}>הרץ 4 שבועות</Btn>
            : !c.proposal ? <Btn variant="primary" onClick={() => act(s => { holdElection(s); return { state: s, message: 'הבחירות התקיימו. ניתן לערוך ולאשר את התוצאות.' } })}>קיימו בחירות</Btn> : null}
        </div>
        <Scroll><table className="tbl"><thead><tr><th>מפלגה</th><th>סקר (%)</th><th>מושבים בסקר</th><th>מוקד הקמפיין</th><th>השקעה (0–10)</th></tr></thead><tbody>
          {g.parties.filter(p => p.seats > 0).map(p => { const st = c.strategy[p.id] ?? { focus: 'personal' as CampaignFocus, spend: 3 }
            return <tr key={p.id}><td><PartyChip party={p} /></td><td className="num">{p.popularity}</td><td className="num">{last?.seats[p.id] ?? 0}</td>
              <td><select aria-label={`מוקד ${p.shortName}`} className="input !min-h-[34px]" value={st.focus} disabled={c.weeksLeft === 0} onChange={e => act(s => { s.campaign!.strategy[p.id] = { ...st, focus: e.target.value as CampaignFocus }; return { state: s } }, { silent: true })}>
                {(Object.keys(FOCUS_LABEL) as CampaignFocus[]).map(k => <option key={k} value={k}>{FOCUS_LABEL[k]}</option>)}</select></td>
              <td><input aria-label={`השקעה ${p.shortName}`} type="range" min={0} max={10} value={st.spend} disabled={c.weeksLeft === 0} onChange={e => act(s => { s.campaign!.strategy[p.id] = { ...st, spend: +e.target.value }; return { state: s } }, { silent: true })} /> <span className="num">{st.spend}</span></td></tr> })}
        </tbody></table></Scroll>
        <p className="text-xs text-tx2 mt-2">הסקרים הם נתוני סימולציה חזויים ואינם מחייבים; השחקן קובע את התוצאה הסופית.</p>
      </Card>
      <Card title="יומן הקמפיין"><ul className="text-sm text-tx2 space-y-1">{c.log.slice(0, 8).map((l, i) => <li key={i}>{l}</li>)}</ul></Card>
    </div>
  )
}

export default function Elections() {
  const { game } = useGame()
  const g = game
  const proposal = g.campaign?.proposal
  const editable = g.phase === 'election' || (g.phase === 'campaign' && !!proposal)
  const campaigning = g.phase === 'campaign' && !proposal
  type T = 'edit' | 'campaign' | 'results' | 'night' | 'history'
  const first: T = editable ? 'edit' : campaigning ? 'campaign' : 'results'
  const [chosen, setChosen] = useState<T | null>(null)
  const tab = chosen && (chosen === 'results' || (chosen === 'night' && !!g.nation?.night) || chosen === 'history' || (chosen === 'edit' && editable) || (chosen === 'campaign' && campaigning)) ? chosen : first
  const initial = useMemo(() => proposal ?? Object.fromEntries(clone(g.parties).map(p => [p.id, p.seats])), [proposal, g.parties])
  const tabs: { id: T; label: string }[] = [
    ...(editable ? [{ id: 'edit' as T, label: 'עורך תוצאות' }] : []), ...(campaigning ? [{ id: 'campaign' as T, label: 'קמפיין' }] : []),
    ...(g.nation?.night ? [{ id: 'night' as T, label: 'ערב בחירות' }] : []), { id: 'results', label: 'תוצאות וניתוח' }, { id: 'history', label: 'בחירות קודמות' }]
  return (<>
    <PageTitle title="בחירות" sub={g.phase === 'election' ? 'קבעו את תוצאות הבחירות ואשרו אותן' : g.phase === 'campaign' ? 'קמפיין ובחירות' : 'תוצאות הבחירות לכנסת הנוכחית'} />
    <Tabs tabs={tabs} value={tab} onChange={setChosen} />
    {tab === 'edit' && <Editor key={g.id + (proposal ? 'p' : 'i') + g.currentKnesset} initial={initial} source={proposal ? 'proposal' : 'initial'} />}
    {tab === 'campaign' && <Campaign />}
    {tab === 'night' && <ElectionNight />}
    {tab === 'results' && <Results g={g} />}
    {tab === 'history' && (g.electionHistory.length === 0 ? <Card><p className="text-sm text-tx2">עדיין אין תוצאות בחירות שנקלטו.</p></Card> :
      <div className="space-y-4">{[...g.electionHistory].reverse().map(r => (
        <Card key={r.id} title={`הכנסת ה-${r.knesset} · ${r.date}`} actions={<Badge tone={r.source === 'assumption' ? 'warn' : 'info'}>{r.source === 'assumption' ? 'הנחת משחק' : 'תוצאה בדיונית'}</Badge>}>
          <div className="flex h-8 rounded overflow-hidden mb-2" style={{ direction: 'ltr' }}>{Object.entries(r.results).sort((a, b) => b[1] - a[1]).map(([id, n]) => <div key={id} title={`${r.names[id]}: ${n}`} style={{ width: `${(n / 120) * 100}%`, background: g.parties.find(p => p.id === id)?.color ?? r.colors[id] }} />)}</div>
          <p className="text-xs text-tx2">{Object.entries(r.results).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${r.names[id]} ${n}`).join(' · ')}</p></Card>))}</div>)}
  </>)
}
