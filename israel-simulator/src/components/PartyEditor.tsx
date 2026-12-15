import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Btn, Field, Modal } from './ui'
import { AXIS_LABEL, AXIS_POLES } from '../data/world'
import { isHexColor } from '../utils/partyColors'
import { GameError, type Axis } from '../types'
import { createPolitician } from '../engine/government'

const AXES: Axis[] = ['security', 'economy', 'religion', 'judiciary']

/** Edit a party's identity (name, colour, leader, ideology, positions). Colour edits flow into the central registry (Party.color). */
export function PartyEditor({ partyId, onClose }: { partyId: string; onClose: () => void }) {
  const { game, mutate } = useGame()
  const p = game.parties.find(x => x.id === partyId)
  const [f, setF] = useState(() => p ? { hebrewName: p.hebrewName, shortName: p.shortName, name: p.name, color: p.color, ideology: p.ideology, leaderId: p.leaderId ?? '', spectrum: p.spectrum, positions: { ...p.positions }, newLeader: '' } : null)
  if (!p || !f) return null
  const members = game.politicians.filter(x => x.partyId === p.id)
  const save = () => {
    if (!f.hebrewName.trim()) return void mutate(() => { throw new GameError('שם המפלגה לא יכול להיות ריק.') })
    if (!isHexColor(f.color)) return void mutate(() => { throw new GameError('צבע לא תקין (#RRGGBB).') })
    const ok = mutate(s => {
      const q = s.parties.find(x => x.id === partyId)!
      q.hebrewName = f.hebrewName.trim(); q.shortName = f.shortName.trim() || f.hebrewName.trim(); q.name = f.name.trim() || f.hebrewName.trim()
      q.color = f.color; q.ideology = f.ideology; q.spectrum = f.spectrum; q.positions = { ...f.positions }
      if (f.newLeader.trim()) { const l = createPolitician(s, { name: f.newLeader, partyId, position: 'יו"ר המפלגה' }); q.leaderId = l.id }
      else q.leaderId = f.leaderId || null
      return 'פרטי המפלגה עודכנו'
    })
    if (ok) onClose()
  }
  return (
    <Modal open onClose={onClose} title={`עריכת מפלגה: ${p.shortName}`} wide>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="שם בעברית"><input className="input" value={f.hebrewName} onChange={e => setF({ ...f, hebrewName: e.target.value })} /></Field>
        <Field label="שם מקוצר"><input className="input" value={f.shortName} onChange={e => setF({ ...f, shortName: e.target.value })} /></Field>
        <Field label="שם באנגלית"><input className="input ltr" dir="ltr" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="צבע זהות" hint="הצבע מתעדכן בכל הגרפים והמפות"><div className="flex gap-2"><input type="color" aria-label="בורר צבע" className="h-10 w-14 rounded bg-transparent" value={isHexColor(f.color) && f.color.length === 7 ? f.color : '#888888'} onChange={e => setF({ ...f, color: e.target.value.toUpperCase() })} /><input className="input ltr" dir="ltr" value={f.color} onChange={e => setF({ ...f, color: e.target.value })} /></div></Field>
        <Field label="מנהיג/ה"><select className="input" value={f.leaderId} onChange={e => setF({ ...f, leaderId: e.target.value })}><option value="">— ללא —</option>{members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <Field label="או הוספת מנהיג/ה חדש/ה" hint="אם מולא, יחליף את הבחירה משמאל"><input className="input" value={f.newLeader} onChange={e => setF({ ...f, newLeader: e.target.value })} placeholder="שם מלא" /></Field>
        <Field label="אידיאולוגיה"><input className="input" value={f.ideology} onChange={e => setF({ ...f, ideology: e.target.value })} /></Field>
        <Field label={`מיקום על הרצף (שמאל 0 – ימין 100): ${f.spectrum}`}><input type="range" min={0} max={100} className="w-full" value={f.spectrum} onChange={e => setF({ ...f, spectrum: +e.target.value })} /></Field>
      </div>
      <h4 className="font-bold text-sm mt-4 mb-2">עמדות מדיניות</h4>
      <div className="grid sm:grid-cols-2 gap-3">{AXES.map(a => (
        <Field key={a} label={`${AXIS_LABEL[a]}: ${f.positions[a]} (${AXIS_POLES[a][0]} ← → ${AXIS_POLES[a][1]})`}><input type="range" min={-100} max={100} className="w-full" value={f.positions[a]} onChange={e => setF({ ...f, positions: { ...f.positions, [a]: +e.target.value } })} /></Field>))}</div>
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={onClose}>ביטול</Btn><Btn variant="primary" onClick={save}>שמירה</Btn></div>
    </Modal>
  )
}
