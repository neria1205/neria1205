import { useState } from 'react'
import { Crown, GitMerge, Pencil, Plus, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Confirm, Field, Modal, PageTitle, PartyChip } from '../components/ui'
import { abolishMinistry, addExtraPosition, appointDeputy, createMinistry, mergeMinistries, removeDeputy, removeExtraPosition, renameMinistry, setExtraHolder } from '../engine/government'
import { appointMinisterCmd, fireMinister } from '../engine/commands'
import { eligibleForPost, ministerPerformance, ministerSatisfaction } from '../components/ministers'
import { CabinetPanel } from '../components/CabinetPanel'
import { cabinetAccess } from '../engine/access'
import type { Ministry, PositionKind } from '../types'

type Dlg = null | { kind: 'appoint' | 'deputy' | 'rename' | 'merge' | 'abolish' | 'fire'; m: Ministry }

export default function GovernmentPage() {
  const { game: g, act, mutate } = useGame()
  const [dlg, setDlg] = useState<Dlg>(null)
  const [pick, setPick] = useState(''); const [text, setText] = useState(''); const [pf, setPf] = useState('')
  const [newMin, setNewMin] = useState(''); const [posTitle, setPosTitle] = useState(''); const [posKind, setPosKind] = useState<PositionKind>('withoutPortfolio')
  const gov = g.government
  const lock = cabinetAccess(g)
  const pm = g.politicians.find(p => p.id === gov.primeMinisterId)
  const polOf = (id: string | null) => g.politicians.find(p => p.id === id)
  const partyOf = (id?: string | null) => g.parties.find(p => p.id === id)
  const cands = g.politicians.filter(p => eligibleForPost(g, p))
  const active = gov.ministries.filter(m => m.active)
  const close = () => { setDlg(null); setPick(''); setText(''); setPf('') }
  const partyIds = [...new Set(cands.map(p => p.partyId ?? ''))]
  const shown = cands.filter(p => pf === '' || (pf === '__none' ? !p.partyId : p.partyId === pf))
  const submit = () => {
    if (!dlg) return
    const m = dlg.m
    const ok = dlg.kind === 'appoint' ? (pick ? act(s => appointMinisterCmd(s, m.id, pick)) : false)
      : dlg.kind === 'deputy' ? (pick ? mutate(s => { appointDeputy(s, m.id, pick); return 'סגן מונה' }) : false)
      : dlg.kind === 'rename' ? mutate(s => { renameMinistry(s, m.id, text); return 'המשרד שונה' })
      : dlg.kind === 'merge' ? (pick ? mutate(s => { mergeMinistries(s, m.id, pick, text || undefined); return 'המשרדים אוחדו' }) : false)
      : dlg.kind === 'abolish' ? mutate(s => { abolishMinistry(s, m.id); return 'המשרד בוטל' })
      : act(s => fireMinister(s, m.id))
    if (ok) close(); else if (!pick && ['appoint', 'deputy', 'merge'].includes(dlg.kind)) useGame.getState().toast('error', 'יש לבחור מהרשימה.')
  }
  return (<>
    <PageTitle title="הממשלה" sub="מבנה ממשלתי, שרים ותיקים" right={<div className="flex gap-2 w-full sm:w-auto"><input disabled={!lock.ok} aria-label="שם משרד חדש" className="input flex-1 sm:!w-44" placeholder="משרד חדש" value={newMin} onChange={e => setNewMin(e.target.value)} /><Btn disabled={!lock.ok} onClick={() => { if (mutate(s => { createMinistry(s, newMin); return 'המשרד נוצר' })) setNewMin('') }}><Plus size={14} />צור</Btn></div>} />
    {!lock.ok && <p className="text-xs text-tx2 border border-line rounded-lg p-2 mb-3" data-testid="cabinet-locked">{lock.reason}</p>}
    <fieldset disabled={!lock.ok} className="contents">
    <CabinetPanel />
    <div className="flex flex-col items-center mb-4">
      <div className="card p-4 w-full max-w-sm text-center border-accent/60" style={{ borderTop: `4px solid ${partyOf(pm?.partyId)?.color ?? '#4b9eff'}` }}>
        <Crown className="mx-auto text-accent" size={22} /><div className="text-xs text-tx2">ראש הממשלה</div><div className="font-extrabold text-lg">{pm?.name ?? 'לא נבחר'}</div>
        {pm && <PartyChip party={partyOf(pm.partyId)} />}</div>
      <div className="w-px h-6 bg-line" aria-hidden />
    </div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {active.map(m => { const mp = polOf(m.ministerId); const party = partyOf(mp?.partyId)
        return (
          <div key={m.id} className="card p-3 flex flex-col gap-2" style={{ borderInlineStart: `5px solid ${party?.color ?? '#334155'}` }}>
            <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-sm">{m.name}</h3>{!mp && <Badge tone="warn">לא מאויש</Badge>}</div>
            {mp ? (<>
              <div className="flex items-center gap-2"><div className="w-9 h-9 rounded-full grid place-items-center text-sm font-bold shrink-0" style={{ background: party?.color ?? '#475569', color: '#fff' }} aria-hidden>{mp.name.replace(/[^א-תA-Za-z]/g, '').slice(0, 1)}</div>
                <div className="min-w-0"><div className="font-semibold text-sm truncate">{mp.name}</div><PartyChip party={party} /></div></div>
              <div className="text-[11px] text-tx2">ביצועים<Bar value={ministerPerformance(g, mp)} label="ביצועי השר" /></div>
              <div className="text-[11px] text-tx2">שביעות רצון<Bar value={ministerSatisfaction(g, mp)} label="שביעות רצון" /></div></>) : <p className="text-xs text-tx2">אין שר מכהן.</p>}
            {m.deputyIds.length > 0 && <div className="text-xs text-tx2">סגנים: {m.deputyIds.map(d => <span key={d} className="me-2">{polOf(d)?.name} <button className="text-red-300" aria-label="הסר סגן" onClick={() => mutate(s => { removeDeputy(s, m.id, d); return 'סגן הוסר' })}>×</button></span>)}</div>}
            <div className="flex flex-wrap gap-1 mt-auto">
              <Btn size="sm" onClick={() => setDlg({ kind: 'appoint', m })}><UserPlus size={12} />מינוי</Btn>
              {mp && <Btn size="sm" variant="danger" onClick={() => setDlg({ kind: 'fire', m })}><UserMinus size={12} />פיטורים</Btn>}
              <Btn size="sm" onClick={() => setDlg({ kind: 'deputy', m })}>סגן</Btn>
              <Btn size="sm" aria-label={`שינוי שם ${m.name}`} onClick={() => { setText(m.name); setDlg({ kind: 'rename', m }) }}><Pencil size={12} /></Btn>
              <Btn size="sm" aria-label={`איחוד ${m.name}`} onClick={() => setDlg({ kind: 'merge', m })}><GitMerge size={12} /></Btn>
              <Btn size="sm" variant="danger" aria-label={`ביטול ${m.name}`} onClick={() => setDlg({ kind: 'abolish', m })}><Trash2 size={12} /></Btn></div>
          </div>) })}
    </div>
    <Card title="תפקידים נוספים" className="mt-4">
      <div className="grid md:grid-cols-2 gap-2">{gov.extraPositions.map(e => (
        <div key={e.id} className="flex items-center gap-2 border border-line rounded-lg p-2 text-sm"><div className="flex-1 min-w-0"><div className="font-semibold">{e.title}</div>
          <select aria-label={e.title} className="input !min-h-[34px] mt-1" value={e.holderId ?? ''} onChange={ev => mutate(s => { setExtraHolder(s, e.id, ev.target.value || null) }, { silent: true })}><option value="">- לא מאויש -</option>{cands.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <Btn size="sm" variant="danger" aria-label="הסרת תפקיד" onClick={() => mutate(s => { removeExtraPosition(s, e.id) }, { silent: true })}><Trash2 size={12} /></Btn></div>))}</div>
      <div className="flex flex-wrap gap-2 mt-3 items-end"><Field label="תפקיד חדש"><input className="input" value={posTitle} onChange={e => setPosTitle(e.target.value)} placeholder="לדוגמה: סגן שר" /></Field>
        <Field label="סוג"><select className="input" value={posKind} onChange={e => setPosKind(e.target.value as PositionKind)}><option value="withoutPortfolio">שר בלי תיק</option><option value="committeeChair">יו"ר ועדה</option><option value="whip">שוט</option><option value="coalitionChair">יו"ר קואליציה</option><option value="govCommittee">ועדת שרים</option></select></Field>
        <Btn onClick={() => { if (mutate(s => { addExtraPosition(s, posKind, posTitle, null); return 'התפקיד נוסף' })) setPosTitle('') }}><Plus size={14} />הוסף</Btn></div>
    </Card>
    </fieldset>
    <Modal open={!!dlg && ['appoint', 'deputy', 'merge', 'rename'].includes(dlg.kind)} onClose={close} title={dlg ? { appoint: `מינוי שר – ${dlg.m.name}`, deputy: `מינוי סגן – ${dlg.m.name}`, merge: `איחוד ${dlg.m.name} אל…`, rename: 'שינוי שם', abolish: '', fire: '' }[dlg.kind] : ''}>
      {dlg?.kind === 'rename' && <Field label="שם חדש"><input className="input" value={text} onChange={e => setText(e.target.value)} /></Field>}
      {(dlg?.kind === 'appoint' || dlg?.kind === 'deputy') && <div className="space-y-3">
        <Field label="מפלגה" hint={g.settings.omnipotent ? 'מצב כל-יכול: אפשר למנות גם מחוץ לקואליציה' : 'מוצגות מפלגות הקואליציה ואישי ציבור ללא מפלגה'}><select aria-label="סינון לפי מפלגה" className="input" value={pf} onChange={e => { setPf(e.target.value); setPick('') }}>
          <option value="">כל המפלגות ({cands.length})</option>{partyIds.map(id => <option key={id || '__none'} value={id || '__none'}>{id ? `${partyOf(id)?.hebrewName ?? id} (${cands.filter(p => p.partyId === id).length})` : `ללא מפלגה / מחוץ לכנסת (${cands.filter(p => !p.partyId).length})`}</option>)}</select></Field>
        <Field label="פוליטיקאי"><select aria-label="פוליטיקאי" className="input" value={pick} onChange={e => setPick(e.target.value)}><option value="">בחרו… ({shown.length})</option>{shown.map(p => <option key={p.id} value={p.id}>{p.name} {partyOf(p.partyId) ? `(${partyOf(p.partyId)!.shortName})` : ''}{p.position && p.position !== 'חבר/ת כנסת' && p.position !== 'חבר כנסת' ? ` · ${p.position}` : ''}</option>)}</select></Field></div>}
      {dlg?.kind === 'merge' && <><Field label="משרד יעד"><select className="input" value={pick} onChange={e => setPick(e.target.value)}><option value="">בחרו…</option>{active.filter(x => x.id !== dlg.m.id).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field><Field label="שם חדש (לא חובה)"><input className="input mt-2" value={text} onChange={e => setText(e.target.value)} /></Field></>}
      <div className="flex justify-end gap-2 mt-4"><Btn onClick={close}>ביטול</Btn><Btn variant="primary" onClick={submit}>אישור</Btn></div>
    </Modal>
    <Confirm open={dlg?.kind === 'abolish' || dlg?.kind === 'fire'} danger onNo={close} onYes={submit} yes={dlg?.kind === 'fire' ? 'פיטורים' : 'ביטול משרד'}
      text={dlg?.kind === 'fire' ? `לפטר את השר/ה ממשרד ${dlg?.m.name}? המפלגה עלולה להגיב.` : `לבטל את משרד ${dlg?.m.name}? השר והסגנים יוסרו מתפקידם.`} />
  </>)
}
