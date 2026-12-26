import { votingRecord } from '../engine/extras61'
import { DISCLAIMER } from '../utils/disclaimer'
import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import type { GameState, KnessetMember, Party } from '../types'
import { bySpectrum, hemicycle } from '../engine/seats'
import { onColor } from '../utils/partyColors'
import { Badge, Btn, Field, Modal } from './ui'
import { useGame } from '../store/gameStore'
import { moveMember, setPartyLeader, setRebel, mkInitials, listSlot } from '../engine/members'
import { inCoalition, isExternal } from '../engine/coalition'
import { go } from '../utils/useRoute'

export const EXP_LABEL: Record<string, string> = { new: 'חדש/ה בכנסת', out: 'מהכנסת היוצאת', ret: 'חוזר/ת לכנסת', unk: '' }

/** Active members ordered by party spectrum (map) or by party size, largest first (tiles / list), then original list position. */
export function orderedMembers(g: Pick<GameState, 'members' | 'parties'>, filter?: (m: KnessetMember) => boolean, by: 'spectrum' | 'size' = 'spectrum'): KnessetMember[] {
  const parties = by === 'size' ? [...g.parties].sort((a, b) => b.seats - a.seats || a.spectrum - b.spectrum || a.id.localeCompare(b.id)) : bySpectrum(g.parties)
  const order = new Map(parties.map((p, i) => [p.id, i]))
  return g.members.filter(m => m.status === 'active' && (!filter || filter(m)))
    .sort((a, b) => (order.get(a.currentPartyId) ?? 99) - (order.get(b.currentPartyId) ?? 99) || listSlot(a) - listSlot(b))
}
const initials = mkInitials

export function MemberSeatMap({ g, members, selectedId, onSelect }: { g: GameState; members: KnessetMember[]; selectedId?: string | null; onSelect: (id: string) => void }) {
  const total = members.length
  const pts = useMemo(() => hemicycle(total, 640, 320), [total])
  const colorOf = (id: string) => g.parties.find(p => p.id === id)?.color ?? '#64748b'
  // party labels on the map: placed on the party's wedge, nudged between rows so labels do not overlap
  const labels = useMemo(() => {
    const cx = 320, cy = 300, R = 286
    const by = new Map<string, number[]>()
    members.forEach((m, i) => { if (pts[i]) by.set(m.currentPartyId, [...(by.get(m.currentPartyId) ?? []), i]) })
    const placed: { x: number; y: number; w: number; h: number }[] = []
    const out: { id: string; x: number; y: number; w: number; text: string }[] = []
    ;[...by.entries()].sort((a, b) => b[1].length - a[1].length).forEach(([id, idx]) => {
      const party = g.parties.find(p => p.id === id); if (!party) return
      const ang = idx.reduce((t, i) => t + pts[i].angle, 0) / idx.length
      const raw = party.shortName.split(' – ')[0].replace(/^הרשימה /, ''); const text = raw.length > 14 ? raw.slice(0, 13) + '…' : raw; const w = Math.max(40, text.length * 9.5 + 16), h = 26
      let best: { x: number; y: number } | null = null
      for (const f of [0.72, 0.88, 0.56, 0.98, 0.45, 0.8, 0.64]) for (const da of [0, 0.06, -0.06, 0.12, -0.12]) {
        const x = cx + R * f * Math.cos(ang + da), y = cy - R * f * Math.sin(ang + da)
        if (x - w / 2 < 2 || x + w / 2 > 638 || y - h / 2 < 2) continue
        if (!placed.some(b => Math.abs(b.x - x) < (b.w + w) / 2 + 3 && Math.abs(b.y - y) < (b.h + h) / 2 + 3)) { best = { x, y }; break }
      }
      if (!best) best = { x: cx + R * 0.72 * Math.cos(ang), y: cy - R * 0.72 * Math.sin(ang) }
      placed.push({ ...best, w, h }); out.push({ id, ...best, w, text })
    })
    return out
  }, [members, pts, g.parties])
  return (
    <svg viewBox="0 0 640 320" className="w-full h-auto" role="group" aria-label={`מפת ${total} חברי כנסת`} style={{ direction: 'ltr' }}>
      {members.map((m, i) => pts[i] && (
        <g key={m.id} onClick={() => onSelect(m.id)} style={{ cursor: 'pointer' }} role="button" aria-label={`${m.fullName}, ${g.parties.find(p => p.id === m.currentPartyId)?.shortName}`}>
          <circle cx={pts[i].x} cy={pts[i].y} r={17} fill="transparent" />
          <circle className="seat" cx={pts[i].x} cy={pts[i].y} r={9.5} fill={colorOf(m.currentPartyId)} opacity={selectedId && selectedId !== m.id ? 0.5 : 1} stroke={selectedId === m.id ? '#fff' : 'transparent'} strokeWidth={3}><title>{m.fullName}</title></circle>
        </g>))}
      {labels.map(l => (<g key={l.id} style={{ pointerEvents: 'none' }}><rect x={l.x - l.w / 2} y={l.y - 13} width={l.w} height={26} rx={9} fill="#0b1120" fillOpacity={0.88} stroke={colorOf(l.id)} strokeWidth={2} /><text x={l.x} y={l.y + 6} textAnchor="middle" fill="#f5f7fa" fontSize="17" fontWeight="700" style={{ direction: 'rtl' }}>{l.text}</text></g>))}
      <text x="320" y="275" textAnchor="middle" fill="#f5f7fa" fontSize="38" fontWeight="800">{total}</text>
      <text x="320" y="298" textAnchor="middle" fill="#a8b3c2" fontSize="13">חברי כנסת</text>
    </svg>
  )
}

export function MemberTiles({ g, members, selectedId, onSelect }: { g: GameState; members: KnessetMember[]; selectedId?: string | null; onSelect: (id: string) => void }) {
  return (
    <div className="grid grid-cols-5 min-[400px]:grid-cols-6 sm:grid-cols-10 lg:grid-cols-12 gap-1.5" role="list">
      {members.map(m => { const c = g.parties.find(p => p.id === m.currentPartyId)?.color ?? '#64748b'
        return <button key={m.id} role="listitem" onClick={() => onSelect(m.id)} aria-label={m.fullName} title={m.fullName}
          className={`seat-tile rounded-lg text-[12px] font-bold grid place-items-center border-2 ${selectedId === m.id ? 'border-white' : 'border-transparent'}`} style={{ background: c, color: onColor(c) }}>{initials(m.fullName)}</button> })}
    </div>
  )
}

export function MemberList({ g, members, onSelect }: { g: GameState; members: KnessetMember[]; onSelect: (id: string) => void }) {
  return (
    <ul className="divide-y divide-line">
      {members.map(m => { const p = g.parties.find(x => x.id === m.currentPartyId)
        return <li key={m.id}><button onClick={() => onSelect(m.id)} className="w-full flex items-center gap-3 py-2.5 px-1 text-start tap">
          <span className="w-9 h-9 rounded-full grid place-items-center text-xs font-bold shrink-0" style={{ background: p?.color, color: p ? onColor(p.color) : '#fff' }}>{initials(m.fullName)}</span>
          <span className="min-w-0 flex-1"><span className="block font-semibold truncate">{m.fullName}</span>
            <span className="block text-xs text-tx2 truncate">{p?.shortName}{m.rebel ? ' · מורד/ת' : ''}{m.governmentRole ? ` · ${m.governmentRole}` : m.recordedRole ? ` · ${m.recordedRole}` : ''}{m.originalElectoralList !== m.currentPartyId ? ` · נבחר/ה ברשימת ${g.parties.find(x => x.id === m.originalElectoralList)?.shortName ?? m.originalElectoralList}` : ''}</span></span>
          {m.dataSource === 'fictional' && <Badge tone="mute">בדיוני</Badge>}
        </button></li> })}
    </ul>
  )
}

export function MemberFilters({ g, q, setQ, party, setParty, bloc, setBloc }: { g: GameState; q: string; setQ: (s: string) => void; party: string; setParty: (s: string) => void; bloc: string; setBloc: (s: string) => void }) {
  return (
    <div className="space-y-2 mb-3">
      <div className="relative"><Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-tx2" /><input aria-label="חיפוש חבר כנסת" className="input !ps-9" placeholder="חיפוש לפי שם…" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="סינון לפי מפלגה" className="input" value={party} onChange={e => setParty(e.target.value)}><option value="">כל הסיעות</option>{g.parties.filter(p => p.seats > 0).map(p => <option key={p.id} value={p.id}>{p.shortName} ({p.seats})</option>)}</select>
        <select aria-label="סינון קואליציה/אופוזיציה" className="input" value={bloc} onChange={e => setBloc(e.target.value)}><option value="">כולם</option><option value="co">קואליציה</option><option value="ext">תמיכה חיצונית</option><option value="opp">אופוזיציה</option></select>
      </div>
    </div>
  )
}
export function useMemberFilter(g: GameState) {
  const [q, setQ] = useState(''); const [party, setParty] = useState(''); const [bloc, setBloc] = useState('')
  const f = (m: KnessetMember) => (!q || m.fullName.includes(q.trim())) && (!party || m.currentPartyId === party)
    && (!bloc || (bloc === 'co' ? inCoalition(g, m.currentPartyId) : bloc === 'ext' ? isExternal(g, m.currentPartyId) : !inCoalition(g, m.currentPartyId) && !isExternal(g, m.currentPartyId)))
  return { q, setQ, party, setParty, bloc, setBloc, f }
}

export function MemberSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { game: g, mutate } = useGame()
  const m = g.members.find(x => x.id === id)
  const [to, setTo] = useState('')
  if (!m) return null
  const p = g.parties.find(x => x.id === m.currentPartyId); const orig = g.parties.find(x => x.id === m.originalElectoralList)
  const isLeader = p?.leaderId === m.id
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-3 py-1.5 border-b border-line/60 text-sm"><span className="text-tx2">{k}</span><span className="font-medium text-end">{v}</span></div>
  return (
    <Modal open={!!id} onClose={() => { setTo(''); onClose() }} title={m.fullName} full>
      <div className="flex flex-wrap gap-1.5 mb-3">
        <Badge tone={m.dataSource === 'verified' ? 'ok' : 'mute'}>{m.dataSource === 'verified' ? 'נתון מאומת' : 'דמות בדיונית'}</Badge>
        {isLeader && <Badge tone="info">יו"ר המפלגה</Badge>}{m.isMinister && <Badge tone="warn">{m.governmentRole}</Badge>}
        {m.rebel && <Badge tone="bad">מורד/ת בקואליציה</Badge>}
        {m.entry === 'replacement' && <Badge tone="mute">נכנס/ה כמחליף/ה</Badge>}
      </div>
      {m.dataSource === 'verified' && <p className="text-[11px] text-tx2 mb-2 border border-line/60 rounded-lg p-2" data-testid="real-disclaimer">{DISCLAIMER}</p>}
      <h4 className="font-bold text-sm mb-1">נתונים מאומתים</h4>
      {row('סיעה נוכחית', p?.hebrewName)}
      {row('רשימה בה נבחר/ה', `${orig?.hebrewName ?? m.originalElectoralList} · מקום ${m.originalListPosition}`)}
      {m.recordedRole && row('תפקיד לפי המקור', m.recordedRole)}
      {m.recordedFaction && m.recordedFaction !== m.originalElectoralList && row('סיעה לפי רישומי המקור', g.parties.find(x => x.id === m.recordedFaction)?.hebrewName ?? (m.recordedFaction === 'yeshatid' ? 'יש עתיד' : m.recordedFaction))}
      {m.lastVerified && row('אומת לאחרונה', m.lastVerified)}
      <h4 className="font-bold text-sm mt-4 mb-1">מאפייני סימולציה (בדיוניים, אינם עובדות על האדם)</h4>
      {row('השפעה פוליטית', m.politicalInfluence)}{row('שאיפות מנהיגות', m.leadershipAmbition)}{row('נאמנות ליו"ר', m.loyaltyToLeader)}
      {m.internalFactionId && row('אגף פנימי', g.factions.find(f => f.id === m.internalFactionId)?.name)}
      {(() => { const vr = votingRecord(g, m.id); return vr.votes ? <div data-testid="vote-record"><h4 className="font-bold text-sm mt-4 mb-1">רשומת הצבעות (מההצבעות במשחק)</h4>{row('הצבעות שתועדו', vr.votes)}{row('חריגות מקו הסיעה', vr.rebelled)}<ul className="text-[11px] text-tx2 mt-1 grid gap-0.5">{vr.lines.map((l, i) => <li key={i}>{l.date} · {l.bill} · {l.rebel ? 'מרד' : 'בקו הסיעה'}</li>)}</ul></div> : null })()}
      {g.architect?.active ? <>
      <h4 className="font-bold text-sm mt-4 mb-2">פעולות</h4>
      <Field label="העברה לסיעה אחרת"><select aria-label="סיעה חדשה" className="input" value={to} onChange={e => setTo(e.target.value)}><option value="">בחרו סיעה…</option>{g.parties.filter(x => x.id !== m.currentPartyId).map(x => <option key={x.id} value={x.id}>{x.hebrewName} ({x.seats})</option>)}</select></Field>
      <div className="flex flex-wrap gap-2 mt-3">
        <Btn variant="primary" disabled={!to} onClick={() => { if (mutate(s => { moveMember(s, m.id, to); return `${m.fullName} הועבר/ה לסיעה החדשה` })) { setTo(''); onClose() } }}>העברה</Btn>
        {!isLeader && <Btn onClick={() => { if (mutate(s => { setPartyLeader(s, m.currentPartyId, m.id); return 'היו"ר עודכן' })) onClose() }}>מינוי ליו"ר המפלגה</Btn>}
        {inCoalition(g, m.currentPartyId) && <Btn variant={m.rebel ? 'primary' : 'danger'} onClick={() => mutate(s => { setRebel(s, m.id, !m.rebel); return m.rebel ? 'חזר/ה לתמוך בממשלה' : 'סומן/ה כמורד/ת' })}>{m.rebel ? 'ביטול מרידה' : 'סימון כמורד/ת'}</Btn>}
        <Btn onClick={() => { onClose(); go('parties') }}>למפלגה בספרייה</Btn>
      </div>
      </>
      : <p className="text-[11px] text-tx2 mt-4 border border-line/60 rounded-lg p-2" data-testid="mk-readonly">תצוגה לקריאה בלבד. העברת ח"כ בין סיעות, מינוי יו"ר וסימון מרידה זמינים במצב ארכיטקט בלבד.</p>}
      {g.architect?.active && g.phase === 'simulation' && <p className="text-[11px] text-tx2 mt-3">העברת חבר כנסת משנה את החשבון הקואליציוני מיידית.</p>}
    </Modal>
  )
}
export type { Party }
