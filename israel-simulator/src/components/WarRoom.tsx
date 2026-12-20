import { useState } from 'react'
import { Lock, TriangleAlert } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Empty, Field, Modal, Tabs, Prompt } from './ui'
import { MemberList, MemberSheet } from './MemberViews'
import { assignFaction, createFaction, defectionRisk, dissolveFaction, dissolveParty, holdInternalElection, mergeParties, partyMembers, sortMksByListPosition, renameFaction, renameParty, setPartyColor, setPartyLeader, setPartyRole, setPartyStrategy, splitParty } from '../engine/members'
import { onColor } from '../utils/partyColors'
import { inCoalition } from '../engine/coalition'
import { partyAccess } from '../engine/access'

type Tab = 'overview' | 'leadership' | 'members' | 'factions' | 'strategy' | 'politics'
const TABS: { id: Tab; label: string }[] = [{ id: 'overview', label: 'סקירה' }, { id: 'leadership', label: 'הנהגה' }, { id: 'members', label: 'חברים' }, { id: 'factions', label: 'אגפים' }, { id: 'strategy', label: 'אסטרטגיה' }, { id: 'politics', label: 'פוליטיקה פנימית' }]

export function WarRoom({ partyId, onSplit, onMerge, onDissolve }: { partyId: string; onSplit: () => void; onMerge: () => void; onDissolve: () => void }) {
  const { game: g, mutate } = useGame()
  const p = g.parties.find(x => x.id === partyId)!
  const [tab, setTab] = useState<Tab>('overview')
  const [mem, setMem] = useState<string | null>(null)
  const [name, setName] = useState(''); const [fname, setFname] = useState('')
  const [elect, setElect] = useState<string | null>(null)
  const [renFac, setRenFac] = useState<{ id: string; name: string } | null>(null)
  const mine = sortMksByListPosition(partyMembers(g, p.id), p.id)
  const acc = partyAccess(g, p.id)
  const lockNote = (need: number, what: string) => <p className="text-xs text-warn border border-line rounded-lg p-2" data-testid="power-lock"><Lock size={12} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />{what} דורש כוח יו"ר {need} (כרגע {acc.power}). חזקו השפעה, אחדות מפלגתית ומוניטין.</p>
  const name_ = (id?: string | null) => mine.find(m => m.id === id)?.fullName ?? '—'
  const sel = (label: string, value: string | null | undefined, onChange: (v: string) => void) => (
    <Field label={label}><select aria-label={label} className="input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">— ללא —</option>{mine.map(m => <option key={m.id} value={m.id}>{m.fullName}</option>)}</select></Field>)
  const strat = p.strategy ?? { electoral: '', coalition: '', opposition: '', messaging: '' }
  const risks = tab === 'politics' ? defectionRisk(g, p.id) : []
  return (
    <Card title={<span>לשכת המפלגה – {p.hebrewName}</span>} actions={<div className="flex gap-1.5 flex-wrap"><Btn size="sm" onClick={onSplit} disabled={mine.length < 2 || !acc.can.structure}>פיצול</Btn><Btn size="sm" onClick={onMerge} disabled={!acc.can.structure}>איחוד</Btn><Btn size="sm" variant="danger" onClick={onDissolve} disabled={!acc.can.structure}>פירוק</Btn></div>}>
      <div className="min-w-0 max-w-full"><Tabs tabs={TABS} value={tab} onChange={setTab} /></div>
      {tab === 'overview' && <div className="grid sm:grid-cols-2 gap-3 text-sm">
        <div>יו"ר: <b>{name_(p.leaderId)}</b></div><div>סגן/ית: <b>{name_(p.deputyId)}</b></div><div>מזכ"ל: <b>{name_(p.secretaryGeneralId)}</b></div>
        <div>חברי כנסת: <b className="num">{mine.length}</b> {inCoalition(g, p.id) ? <Badge tone="ok">קואליציה</Badge> : <Badge tone="mute">אופוזיציה</Badge>}</div>
        <div><div className="text-xs text-tx2">אחדות פנימית</div><Bar value={p.unity} color={p.color} /></div><div><div className="text-xs text-tx2">נאמנות</div><Bar value={p.loyalty} color={p.color} /></div>
        {p.kind === 'faction' && <div className="sm:col-span-2"><Badge tone="warn">סיעה פרלמנטרית בלבד – אינה רשימה עצמאית בבחירות</Badge></div>}
        {p.platform && <p className="sm:col-span-2 text-tx2">{p.platform}</p>}
        <p className="sm:col-span-2 text-[11px] text-tx2">מבנה ארגוני (סניפים, פעילים) אינו מדומה במשחק, כדי לא להציג נתונים שאינם קיימים.</p></div>}
      {!acc.free && <div className="flex items-center gap-2 text-xs mb-2" data-testid="party-power"><span className="text-tx2">כוח כיו"ר:</span><b>{acc.power}</b><span className="text-tx2">· תפקידים {acc.need.roles} · אידיאולוגיה {acc.need.ideology} · מבנה {acc.need.structure}</span></div>}
      {tab === 'leadership' && <div className="space-y-3">{!acc.can.roles && lockNote(acc.need.roles, 'שינוי תפקידים')}<fieldset disabled={!acc.can.roles} className="contents">
        {sel('יו"ר המפלגה', p.leaderId, v => v && mutate(s => { setPartyLeader(s, p.id, v); return 'היו"ר עודכן' }))}
        {sel('סגן/ית יו"ר', p.deputyId, v => mutate(s => { setPartyRole(s, p.id, 'deputy', v || null); return 'הסגן עודכן' }))}
        {sel('מזכ"ל', p.secretaryGeneralId, v => mutate(s => { setPartyRole(s, p.id, 'secretaryGeneral', v || null); return 'המזכ"ל עודכן' }))}
        <Btn variant="primary" disabled={mine.length < 2} onClick={() => mutate(s => { const r = holdInternalElection(s, p.id); setElect(`${r.winner.fullName} ${r.changed ? 'נבחר/ה ליו"ר' : 'נשאר/ה יו"ר'} — ` + r.tally.map(t => `${t.member.fullName}: ${t.votes}`).join(' · ')); return 'התקיימו בחירות פנימיות' })}>קיום בחירות פנימיות</Btn>
        {elect && <p role="status" className="text-sm border border-line rounded-lg p-2">{elect}</p>}</fieldset></div>}
      {tab === 'members' && (mine.length ? <MemberList g={g} members={mine} onSelect={setMem} /> : <Empty>אין חברי כנסת במפלגה.</Empty>)}
      {tab === 'factions' && <div className="space-y-3">{!acc.can.roles && lockNote(acc.need.roles, 'ניהול אגפים')}<fieldset disabled={!acc.can.roles} className="contents">
        <div className="flex gap-2"><input aria-label="שם אגף חדש" className="input" placeholder="שם אגף חדש" value={fname} onChange={e => setFname(e.target.value)} /><Btn onClick={() => mutate(s => { createFaction(s, p.id, fname); setFname(''); return 'האגף נוצר' })}>יצירה</Btn></div>
        {g.factions.filter(f => f.partyId === p.id).map(f => (
          <div key={f.id} className="border border-line rounded-lg p-2.5"><div className="flex gap-2 items-center justify-between flex-wrap"><b>{f.name}</b><span className="text-xs text-tx2">{mine.filter(m => m.internalFactionId === f.id).length} חברים</span>
            <div className="flex gap-1.5"><Btn size="sm" onClick={() => { setRenFac({ id: f.id, name: f.name }) }}>שינוי שם</Btn><Btn size="sm" variant="danger" onClick={() => mutate(s => { dissolveFaction(s, f.id); return 'האגף פורק' })}>פירוק</Btn></div></div></div>))}
        {g.factions.every(f => f.partyId !== p.id) && <p className="text-sm text-tx2">אין אגפים פנימיים. צרו אגף ושייכו אליו חברים.</p>}
        {g.factions.some(f => f.partyId === p.id) && <div><div className="label">שיוך חברים לאגפים</div><ul className="divide-y divide-line">{mine.map(m => (
          <li key={m.id} className="flex items-center justify-between gap-2 py-1.5 text-sm"><span className="truncate">{m.fullName}</span>
            <select aria-label={`אגף של ${m.fullName}`} className="input !w-40" value={m.internalFactionId ?? ''} onChange={e => mutate(s => { assignFaction(s, m.id, e.target.value || null) }, { silent: true })}><option value="">ללא</option>{g.factions.filter(f => f.partyId === p.id).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></li>))}</ul></div>}</fieldset></div>}
      {tab === 'strategy' && <div className="space-y-3">{!acc.can.ideology && lockNote(acc.need.ideology, 'שינוי מצע ואידיאולוגיה')}<fieldset disabled={!acc.can.ideology} className="contents">
        {(['electoral', 'coalition', 'opposition', 'messaging'] as const).map(k => (
          <Field key={k} label={{ electoral: 'אסטרטגיית בחירות', coalition: 'אסטרטגיית קואליציה', opposition: 'אסטרטגיית אופוזיציה', messaging: 'מסרים' }[k]}>
            <textarea className="input" rows={2} maxLength={400} defaultValue={strat[k]} onBlur={e => e.target.value !== strat[k] && mutate(s => { setPartyStrategy(s, p.id, { [k]: e.target.value }) }, { silent: true })} /></Field>))}
        <Field label="מצע"><textarea className="input" rows={3} maxLength={1200} defaultValue={p.platform ?? ''} onBlur={e => mutate(s => { setPartyStrategy(s, p.id, {}, e.target.value) }, { silent: true })} /></Field>
        <div className="grid grid-cols-2 gap-2"><Field label="שם המפלגה"><input className="input" defaultValue={p.hebrewName} onChange={e => setName(e.target.value)} /></Field>
          <Field label="צבע"><input type="color" aria-label="צבע" className="input !p-1 h-11" value={p.color} onChange={e => mutate(s => { setPartyColor(s, p.id, e.target.value) }, { silent: true })} /></Field></div>
        <Btn disabled={!name || name === p.hebrewName} onClick={() => mutate(s => { renameParty(s, p.id, name); setName(''); return 'שם המפלגה עודכן' })}>שמירת שם</Btn></fieldset></div>}
      {tab === 'politics' && <div><p className="text-xs text-tx2 mb-2">סיכון עריקה מחושב מהשאפתנות, הנאמנות ליו"ר והאחדות הפנימית – מאפייני סימולציה, לא נתונים על אנשים.</p>
        {(() => { const hi = risks.filter(r => r.risk >= 50).length; return <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm mb-2"><TriangleAlert size={15} strokeWidth={1.75} aria-hidden /><span className="font-bold text-amber-300">{hi} ח"כים בסיכון גבוה</span><span className="text-[11px] text-tx2">• נאמנות ליו"ר ואחדות פנימית במבחן</span></div> })()}
        <ul className="grid gap-1">{risks.slice(0, 12).map(r => { const lv = r.risk >= 50 ? ['סיכון גבוה', '#ef4444'] : r.risk >= 38 ? ['סיכון בינוני', '#f59e0b'] : ['סיכון נמוך', '#22c55e']; return (<li key={r.member.id} className="border-b border-line/60 last:border-0"><button className="w-full py-2 tap text-start grid gap-1" onClick={() => setMem(r.member.id)}>
          <span className="flex items-center gap-2"><b className="flex-1 truncate">{r.member.fullName}</b><span className="text-xs font-semibold" style={{ color: lv[1] }}>{lv[0]} ●</span></span>
          <span className="flex items-center gap-2"><span className="num text-sm font-black w-10" style={{ color: lv[1] }}>{r.risk}%</span><span className="flex-1"><Bar value={r.risk} semantic="risk" showNum={false} /></span></span></button></li>) })}</ul></div>}
      <MemberSheet id={mem} onClose={() => setMem(null)} />
      <Prompt open={!!renFac} title="שינוי שם האגף" label="שם חדש לאגף" initial={renFac?.name} onCancel={() => setRenFac(null)} onSubmit={n => { const id = renFac!.id; setRenFac(null); mutate(s => { renameFaction(s, id, n); return 'האגף שונה' }) }} />
    </Card>)
}

export function SplitWorkspace({ partyId, onClose }: { partyId: string; onClose: () => void }) {
  const { game: g, mutate } = useGame()
  const p = g.parties.find(x => x.id === partyId)!
  const mine = sortMksByListPosition(partyMembers(g, p.id), p.id)
  const [picked, setPicked] = useState<string[]>([])
  const [name, setName] = useState(''); const [color, setColor] = useState('#8b5cf6')
  const [type, setType] = useState<'faction' | 'list'>('faction'); const [co, setCo] = useState<'same' | 'opposition'>('same')
  const [leader, setLeader] = useState(''); const [platform, setPlatform] = useState('')
  const left = mine.length - picked.length
  const ok = picked.length > 0 && left > 0 && name.trim().length >= 2
  return (
    <Modal open onClose={onClose} title={`פיצול ${p.hebrewName}`} full>
      <div className="grid grid-cols-2 gap-2 mb-3 text-center" aria-live="polite">
        <div className="rounded-xl p-2" style={{ background: p.color, color: onColor(p.color) }}><div className="text-xs">נשארים ב{p.shortName}</div><div className="num text-2xl font-extrabold" data-testid="split-left">{left}</div></div>
        <div className="rounded-xl p-2" style={{ background: color, color: onColor(color) }}><div className="text-xs">{name || 'הגוף החדש'}</div><div className="num text-2xl font-extrabold" data-testid="split-new">{picked.length}</div></div></div>
      <div className="grid sm:grid-cols-2 gap-2 mb-3">
        <Field label="שם הגוף החדש"><input className="input" value={name} onChange={e => setName(e.target.value)} /></Field>
        <Field label="צבע"><input type="color" className="input !p-1 h-11" value={color} onChange={e => setColor(e.target.value)} /></Field>
        <Field label="סוג פיצול"><select className="input" value={type} onChange={e => setType(e.target.value as 'faction' | 'list')}><option value="faction">פיצול סיעה (בכנסת בלבד)</option><option value="list">פיצול מפלגה (רשימה עצמאית בבחירות)</option></select></Field>
        <Field label="מעמד בקואליציה"><select className="input" value={co} onChange={e => setCo(e.target.value as 'same' | 'opposition')}><option value="same">נשארת עם המפלגה המקורית</option><option value="opposition">עוברת לאופוזיציה</option></select></Field>
        <Field label={`יו"ר (מבין הנבחרים)`}><select className="input" value={leader} onChange={e => setLeader(e.target.value)}><option value="">אוטומטי</option>{picked.map(id => <option key={id} value={id}>{mine.find(m => m.id === id)?.fullName}</option>)}</select></Field>
        <Field label="מצע (אופציונלי)"><input className="input" value={platform} onChange={e => setPlatform(e.target.value)} /></Field></div>
      <div className="flex gap-2 mb-2"><Btn size="sm" onClick={() => setPicked(mine.filter(m => m.id !== p.leaderId).slice(-Math.floor(mine.length / 2)).map(m => m.id))}>חצי מהחברים</Btn><Btn size="sm" onClick={() => setPicked([])}>ניקוי</Btn></div>
      <ul className="divide-y divide-line mb-4">{mine.map(m => (
        <li key={m.id}><label className="flex items-center gap-3 py-2.5 tap cursor-pointer"><input type="checkbox" className="w-5 h-5" checked={picked.includes(m.id)} onChange={e => setPicked(e.target.checked ? [...picked, m.id] : picked.filter(x => x !== m.id))} />
          <span className="flex-1 truncate">{m.fullName}</span>{m.id === p.leaderId && <Badge tone="info">יו"ר</Badge>}</label></li>))}</ul>
      {left === 0 && <p className="text-sm text-red-300 mb-2">לא ניתן להעביר את כל החברים – יש להשאיר לפחות חבר אחד.</p>}
      <div className="sticky bottom-0 bg-card pt-2 pb-safe flex gap-2 justify-end"><Btn onClick={onClose}>ביטול</Btn>
        <Btn variant="primary" disabled={!ok} onClick={() => { if (mutate(s => { splitParty(s, { partyId, memberIds: picked, name: name.trim(), color, type, coalition: co === 'opposition' ? 'opposition' : 'same', leaderId: leader || null, platform }); return `${p.shortName} פוצלה – ${name}` })) onClose() }}>אישור פיצול</Btn></div>
    </Modal>)
}

export function MergeDialog({ partyId, mode, onClose }: { partyId: string; mode: 'merge' | 'dissolve'; onClose: () => void }) {
  const { game: g, mutate } = useGame()
  const p = g.parties.find(x => x.id === partyId)!
  const others = g.parties.filter(x => x.id !== partyId)
  const [to, setTo] = useState(others[0]?.id ?? '')
  return (
    <Modal open onClose={onClose} title={mode === 'merge' ? `איחוד ${p.hebrewName}` : `פירוק ${p.hebrewName}`}>
      <p className="text-sm mb-3">{mode === 'merge' ? 'המפלגה תיבלע במפלגה שתיבחר; כל חבריה יעברו אליה.' : 'חברי המפלגה יועברו למפלגה שתיבחר והמפלגה תוסר.'}</p>
      <Field label="מפלגת יעד"><select aria-label="מפלגת יעד" className="input" value={to} onChange={e => setTo(e.target.value)}>{others.map(x => <option key={x.id} value={x.id}>{x.hebrewName} ({x.seats})</option>)}</select></Field>
      <div className="flex justify-end gap-2 mt-4"><Btn onClick={onClose}>ביטול</Btn>
        <Btn variant="primary" disabled={!to} onClick={() => { if (mutate(s => { if (mode === 'merge') mergeParties(s, to, p.id); else dissolveParty(s, p.id, to); return mode === 'merge' ? 'המפלגות אוחדו' : 'המפלגה פורקה' })) onClose() }}>אישור</Btn></div>
    </Modal>)
}
