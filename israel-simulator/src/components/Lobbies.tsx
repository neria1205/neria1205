import { MinReq } from './Num'
import { useState } from 'react'
import { Flame, HeartHandshake, Home, MapPin, PlusCircle, Scale, Shield, Tag, Users, Crown, Megaphone, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { LOB, SP, customLobbies, isJoined, lobbyMembers, lobbyFlip } from '../engine/lobby'
import { trustOf } from '../engine/career61'
import { TOPIC_LABEL } from '../engine/parliament'

const ICONS: Record<string, LucideIcon> = { MapPin, Tag, Home, Shield, Scale, Flame, HeartHandshake }
const chip = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-line bg-white/5 text-[11px] font-semibold whitespace-nowrap'

export const lobbySlots = (g: ReturnType<typeof useGame.getState>['game']) => g.career61?.lobby?.joined.length ?? 0

/** Phase 5: lobbies screen - recommended lobby for the player's background, founded lobbies pinned on top, "found a lobby" sheet. */
export function LobbyScreen() {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const isMk = g.members.some(m => m.id === c.personId && m.status === 'active')
  const canAct = k.actionsLeft > 0 && !c.legacy && isMk
  const used = lobbySlots(g); const full = used >= LOB.maxJoined
  const rec = SP.recommend[k.background] ?? []
  const [pick, setPick] = useState<Record<string, string>>({}); const [found, setFound] = useState(false)
  const parties = (id: string) => new Set(lobbyMembers(g, id).map(m => g.members.find(x => x.id === m)?.currentPartyId)).size
  const own = customLobbies(g)
  return (
    <div className="grid gap-3" data-testid="lobby-list">
      <div className="card p-3 flex items-center justify-between gap-2" data-testid="lobby-strip"><b className="text-sm">חבר/ה ב-<span className="num">{used}</span> מתוך <span className="num">{LOB.maxJoined}</span> שדולות</b>
        <span className="flex gap-1.5" aria-hidden>{Array.from({ length: LOB.maxJoined }, (_, i) => <i key={i} className={`w-3 h-3 rounded-full border ${i < used ? 'bg-emerald-400 border-emerald-300' : 'border-line bg-transparent'}`} />)}</span></div>
      <p className="text-xs text-tx2">שדולה היא קבוצת ח"כים מכמה מפלגות סביב נושא. חברי שדולה שהצטרפת אליה נוטים לתמוך בהצעות שלך באותו נושא.</p>
      {!isMk && <p className="text-xs text-warn">רק חבר/ת כנסת מכהן/ת מצטרף/ת לשדולה.</p>}

      {own.map(l => {
        const cd = l.lastConvene !== undefined ? SP.lobby.conveneCooldown - (k.month - l.lastConvene) : 0
        return (
          <section key={l.id} className="card p-3 grid gap-2 border-amber-400/60" data-testid={`lob-${l.id}`}>
            <div className="flex items-center gap-2 flex-wrap"><Crown size={18} strokeWidth={1.75} className="text-amber-300 shrink-0" aria-hidden /><b className="text-[15px]">{l.name}</b><span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-400 text-slate-950">יו"ר השדולה</span></div>
            <div className="flex gap-1.5 flex-wrap"><span className={chip}><Users size={12} aria-hidden />{lobbyMembers(g, l.id).length} ח"כים · {parties(l.id)} מפלגות</span><span className={chip}>חוקי {l.topicLabel} +{Math.round((lobbyFlip(g, l.id) - LOB.flipShare) * 100)}%</span><span className={chip}>+{SP.lobby.monthlyInfluence} השפעה בחודש</span></div>
            <Btn variant="primary" className="min-h-[44px]" disabled={!canAct || cd > 0} onClick={() => apply({ type: 'CAREER61_LOBBY_CONVENE', lobbyId: l.id })} data-testid={`convene-${l.id}`}><Megaphone size={16} strokeWidth={1.75} aria-hidden />כינוס כנס שדולה (פעולה)</Btn>
            {cd > 0 && <p className="text-[11px] text-tx2">אפשר לכנס שוב בעוד {cd} חודשים.</p>}
          </section>)
      })}

      <div className="grid gap-2 min-[700px]:grid-cols-2" data-testid="lobby-grid">
      {LOB.lobbies.map(l => {
        const joined = isJoined(g, l.id); const isRec = rec.includes(l.id); const I = ICONS[l.icon] ?? Users
        const mem = lobbyMembers(g, l.id); const poolList = g.members.filter(m => m.status === 'active' && m.id !== c.personId && !mem.includes(m.id)).slice(0, 400)
        return (
          <section key={l.id} className={`card p-3 grid gap-2 ${isRec && !joined ? 'border-emerald-400/70' : ''}`} data-testid={`lob-${l.id}`}>
            <div className="flex items-center gap-2.5">
              <span className={`w-10 h-10 rounded-xl grid place-items-center border shrink-0 ${isRec ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40' : 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30'}`} aria-hidden><I size={20} strokeWidth={1.75} /></span>
              <div className="min-w-0 flex-1"><b className="block text-[15px] leading-tight">{l.name}</b>{isRec && <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-400 text-slate-950" data-testid={`rec-${l.id}`}>מומלץ לרקע שלך</span>}</div>
            </div>
            <p className="text-xs text-tx2">{l.blurb}</p>
            <div className="flex items-center gap-2 text-[11px] text-tx2" data-testid="support-bar"><span className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden block" dir="ltr"><span className="block h-full bg-cyan-400" style={{ width: `${Math.min(100, Math.round(mem.length / 120 * 100))}%` }} /></span><b className="num">{Math.round(mem.length / 120 * 100)}%</b> מהכנסת</div>
            <div className="flex gap-1.5 flex-wrap"><span className={chip}><Users size={12} aria-hidden />{mem.length} ח"כים · {parties(l.id)} מפלגות</span><span className={chip}>חוקי {TOPIC_LABEL[l.topic]} · {Math.round(LOB.flipShare * 100)}% מהחברים תומכים</span></div>
            {joined ? (<>
              <div className="flex items-center justify-between gap-2"><span className="text-emerald-300 font-bold text-sm">חבר/ה בשדולה ✓</span><button className="text-xs text-tx2 underline min-h-[44px] px-2" onClick={() => apply({ type: 'CAREER61_LOBBY', lobbyId: l.id, act: 'leave' })}>עזיבה</button></div>
              <label className="grid gap-1 text-xs text-tx2">גיוס חבר/ת כנסת<select aria-label={`גיוס ל${l.name}`} className="input min-h-[44px]" value={pick[l.id] ?? ''} onChange={e => setPick({ ...pick, [l.id]: e.target.value })}><option value="">בחרו…</option>{poolList.map(m => <option key={m.id} value={m.id}>{m.fullName}</option>)}</select></label>
              <Btn className="min-h-[44px]" disabled={!canAct || !pick[l.id]} onClick={() => apply({ type: 'CAREER61_LOBBY', lobbyId: l.id, act: 'recruit', memberId: pick[l.id] })}>גיוס (פעולה)</Btn></>)
              : <Btn variant={isRec ? 'primary' : 'default'} className="min-h-[44px]" disabled={!canAct || full} onClick={() => apply({ type: 'CAREER61_LOBBY', lobbyId: l.id, act: 'join' })}>{isRec ? '+ הצטרפות · פעולה' : 'הצטרפות'}</Btn>}
          </section>)
      })}
      </div>

      <Btn className="min-h-[44px] border-dashed" disabled={!canAct || full} onClick={() => setFound(true)} data-testid="found-lobby-open"><PlusCircle size={18} strokeWidth={1.75} aria-hidden />הקמת שדולה חדשה</Btn>
      {full && <p className="text-[11px] text-tx2" data-testid="lobby-full-note">מלאו {LOB.maxJoined}/{LOB.maxJoined} המקומות. עזבו שדולה כדי להקים חדשה.</p>}
      {found && <FoundLobby onClose={() => setFound(false)} />}
    </div>)
}

function FoundLobby({ onClose }: { onClose: () => void }) {
  const { game: g, apply } = useGame(); const c = g.career!; const k = g.career61!
  const [topicId, setTopicId] = useState(SP.topics[0].id); const [name, setName] = useState(`שדולת ${SP.topics[0].label}`); const [edited, setEdited] = useState(false); const [co, setCo] = useState<string>('')
  const T = SP.topics.find(x => x.id === topicId)!
  const cands = g.members.filter(m => m.status === 'active' && m.id !== c.personId && m.currentPartyId !== c.partyId).map(m => ({ m, t: trustOf(g, m.id) })).sort((a, b) => b.t - a.t || a.m.id.localeCompare(b.m.id)).slice(0, 6)
  const infOk = c.influence >= SP.lobby.influenceMin
  const bonus = Math.round((SP.lobby.flipBonus + (co ? SP.lobby.coChairFlipBonus : 0)) * 100)
  const submit = () => { if (apply({ type: 'CAREER61_LOBBY_FOUND', topicId, name: name.trim(), coChairId: co || undefined })) onClose() }
  return (
    <Modal open onClose={onClose} title="הקמת שדולה חדשה" full>
      <div className="grid gap-3 text-sm pb-6" data-testid="found-lobby">
        <div className="grid gap-1.5"><b className="text-xs text-tx2">נושא</b>
          <div className="grid grid-cols-3 gap-1.5">{SP.topics.map(t => <button key={t.id} type="button" aria-pressed={topicId === t.id} data-testid={`ft-${t.id}`} onClick={() => { setTopicId(t.id); if (!edited) setName(`שדולת ${t.label}`) }} className={`min-h-[44px] rounded-xl border text-xs font-bold px-1 ${topicId === t.id ? 'border-accent bg-accent/20 text-tx' : 'border-line text-tx2'}`}>{t.label}</button>)}</div></div>
        <label className="grid gap-1 text-xs text-tx2">שם השדולה<input aria-label="שם השדולה" className="input min-h-[44px]" maxLength={SP.lobby.nameMax} value={name} onChange={e => { setName(e.target.value); setEdited(true) }} /></label>
        <div className="grid gap-1.5"><b className="text-xs text-tx2">שותף/ה לראשות מסיעה אחרת (לא חובה)</b>
          <button type="button" aria-pressed={!co} onClick={() => setCo('')} className={`min-h-[44px] rounded-xl border text-xs font-bold ${!co ? 'border-accent bg-accent/20' : 'border-line text-tx2'}`}>ללא שותף/ה</button>
          {cands.map(({ m, t }) => <button key={m.id} type="button" aria-pressed={co === m.id} onClick={() => setCo(m.id)} className={`min-h-[44px] rounded-xl border text-xs px-2 flex items-center justify-between gap-2 ${co === m.id ? 'border-accent bg-accent/20' : 'border-line text-tx2'}`}><span className="truncate font-bold">{m.fullName}</span><span className="shrink-0">{g.parties.find(p => p.id === m.currentPartyId)?.hebrewName} · אמון {Math.round(t)}</span></button>)}</div>
        <div className="flex gap-1.5 flex-wrap" data-testid="found-chips">
          <span className={chip}>עלות: פעולה אחת</span><span className={`${chip} ${infOk ? '' : 'border-red-500/60 text-red-300'}`}>השפעה <MinReq value={SP.lobby.influenceMin} /> (יש {Math.round(c.influence)})</span>
          <span className={chip}>תופסת 1 מ-{LOB.maxJoined} מקומות</span><span className={chip}>חוקי {T.label} +{bonus}%</span><span className={chip}>+{SP.lobby.monthlyInfluence} השפעה בחודש</span>
        </div>
        <Btn variant="primary" className="min-h-[48px] font-extrabold" disabled={k.actionsLeft <= 0 || !infOk || name.trim().length < 3} onClick={submit} data-testid="found-lobby-submit">הקמת השדולה (פעולה)</Btn>
      </div>
    </Modal>)
}
