import { useEffect, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty } from './ui'
import { allocateSeats } from '../engine/seats'
import { nationOf } from '../engine/nation'
import { sfx } from '../utils/sfx'

/** Election-night scene: regions are "counted" in order (smallest first); national shares, seat allocation and coalition math (61) develop as counting proceeds. */
export function ElectionNight() {
  const { game: g } = useGame(); const night = nationOf(g).night
  const [count, setCount] = useState(0); const [auto, setAuto] = useState(false)
  const total = night?.locals.length ?? 0
  useEffect(() => { if (!auto || count >= total) { if (auto && count >= total) setAuto(false); return } const t = setTimeout(() => setCount(c => c + 1), 900); return () => clearTimeout(t) }, [auto, count, total])
  useEffect(() => { if (count > 0) sfx(total > 0 && count >= total ? 'gavel' : 'tick') }, [count, total])
  useEffect(() => { if (auto) sfx('drumroll') }, [auto])
  if (!night) return <Card><Empty>ערב הבחירות יופיע לאחר קיום הבחירות.</Empty></Card>
  const done = night.order.slice(0, count).map(id => night.locals.find(l => l.id === id)!)
  const pop = done.reduce((a, l) => a + l.pop, 0); const allPop = night.locals.reduce((a, l) => a + l.pop, 0)
  const shares: Record<string, number> = {}
  if (pop > 0) for (const l of done) for (const [k, v] of Object.entries(l.shares)) shares[k] = (shares[k] ?? 0) + (v * l.pop) / pop
  const seats = pop > 0 ? allocateSeats(shares, g.settings.threshold) : {}
  const rows = Object.entries(seats).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
  const nm = (id: string) => g.parties.find(p => p.id === id)
  const coalition = new Set(g.government.coalitionPartyIds)
  const bloc = rows.filter(([id]) => coalition.has(id)).reduce((a, [, n]) => a + n, 0)
  return (
    <Card title={`ערב בחירות · הכנסת ה-${night.knesset}`} actions={<Badge tone="info">נספרו {Math.round((pop / allPop) * 100)}% מהקולות · הצבעה {night.turnout}%</Badge>}>
      <div className="flex flex-wrap gap-2 mb-3">
        <Btn size="sm" variant="primary" disabled={count >= total} onClick={() => setCount(c => c + 1)}>ספירת אזור הבא</Btn>
        <Btn size="sm" onClick={() => setAuto(a => !a)} disabled={count >= total}>{auto ? 'עצור' : 'ספירה אוטומטית'}</Btn>
        <Btn size="sm" onClick={() => { setCount(total); setAuto(false) }}>הצג הכול</Btn><Btn size="sm" onClick={() => { setCount(0); setAuto(false) }}>איפוס</Btn>
      </div>
      {pop === 0 ? <Empty>עדיין לא נספרו קולות.</Empty> : <>
        <div className="space-y-1">{rows.map(([id, n]) => { const p = nm(id); return (
          <div key={id} className="flex items-center gap-2 text-sm"><span className="w-24 truncate">{p?.shortName ?? id}</span>
            <div className="flex-1 h-4 bg-white/10 rounded overflow-hidden"><div className="h-full" style={{ width: `${(n / 40) * 100}%`, background: p?.color ?? '#888' }} /></div><span className="num w-16 text-end">{n} · {(shares[id] ?? 0).toFixed(1)}%</span></div>) })}</div>
        <div className="mt-3 text-sm flex flex-wrap items-center gap-2"><b>מתמטיקת קואליציה:</b> גוש הממשלה היוצאת {bloc}/61 <Badge tone={bloc >= 61 ? 'ok' : 'warn'}>{bloc >= 61 ? 'רוב' : `חסרים ${61 - bloc}`}</Badge></div>
        <div className="mt-3"><b className="text-sm">אזורים שנספרו</b><ul className="text-xs text-tx2 mt-1 grid sm:grid-cols-2 gap-x-4">{done.map(l => { const top = Object.entries(l.shares).sort((a, b) => b[1] - a[1])[0]; return <li key={l.id}>{l.name}: {nm(top[0])?.shortName ?? top[0]} {top[1].toFixed(0)}%</li> })}</ul></div></>}
      <p className="text-xs text-tx2 mt-2">התוצאות נגזרות ממודל הבוחרים; הרשויות מייצגות אזורים בקירוב. פרשנות משחקית בדיונית.</p>
    </Card>
  )
}
