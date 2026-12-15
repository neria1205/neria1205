import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Field } from './ui'
import { inCoalition, majorityInfo } from '../engine/coalition'
import { partyMembers, setRebel } from '../engine/members'

/** Mark individual coalition MKs as rebels (stay in faction, do not back the government). */
export function RebelsCard() {
  const { game: g, mutate } = useGame()
  const parties = g.parties.filter(p => p.seats > 0 && inCoalition(g, p.id))
  const [pid, setPid] = useState('')
  const sel = parties.find(p => p.id === pid) ?? parties[0]
  const m = majorityInfo(g)
  if (!sel) return <Card title="חברי כנסת מורדים"><p className="text-sm text-tx2">אין מפלגות בקואליציה.</p></Card>
  const bound = (id: string) => g.government.primeMinisterId === id || g.government.ministries.some(x => x.active && (x.ministerId === id || x.deputyIds.includes(id)))
  const all = g.members.filter(x => x.rebel && x.status === 'active' && inCoalition(g, x.currentPartyId))
  return (
    <Card title="חברי כנסת מורדים" actions={<Badge tone={m.reliable >= 61 ? 'ok' : 'bad'}>תמיכה אמינה {m.reliable}</Badge>}>
      <p className="text-xs text-tx2 mb-3">חבר כנסת מורד נשאר בסיעה אך אינו תומך בממשלה (מצביע נגד או נמנע). הוא מוריד את התמיכה האמינה ואת אחדות הסיעה, ואינו משנה את מספר המנדטים "על הנייר". שרים אינם יכולים למרוד – אחריות קולקטיבית.</p>
      {all.length > 0 && <div className="flex flex-wrap gap-1.5 mb-3" aria-label="מורדים מסומנים">{all.map(x => <Badge key={x.id} tone="bad">{x.fullName} · {g.parties.find(p => p.id === x.currentPartyId)?.shortName}</Badge>)}</div>}
      <Field label="מפלגה בקואליציה"><select aria-label="מפלגה למרידה" className="input" value={sel.id} onChange={e => setPid(e.target.value)}>{parties.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</select></Field>
      <ul className="divide-y divide-line mt-2 max-h-80 overflow-y-auto">{partyMembers(g, sel.id).map(x => (
        <li key={x.id} className="flex items-center gap-2 py-2"><span className="flex-1 min-w-0 truncate text-sm">{x.fullName}{bound(x.id) && <span className="text-xs text-tx2"> · שר/ה</span>}</span>
          <Btn size="sm" variant={x.rebel ? 'primary' : 'default'} disabled={!x.rebel && bound(x.id)} aria-label={`${x.rebel ? 'ביטול מרידה' : 'סימון כמורד/ת'} ${x.fullName}`}
            onClick={() => mutate(s => { setRebel(s, x.id, !x.rebel); return x.rebel ? 'חזר/ה לתמוך בממשלה' : 'סומן/ה כמורד/ת' })}>{x.rebel ? 'מורד/ת ✓' : 'סימון כמורד/ת'}</Btn></li>))}</ul>
    </Card>)
}
