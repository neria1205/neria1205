import type { ConsequenceReport, GameState } from '../types'
import { Badge, Bar, PartyChip, Scroll, StatusBadge } from './ui'
import { GROUPS } from '../data/world'

const BAD_UP = new Set(['inflation', 'unemployment', 'deficit', 'debt', 'costOfLiving', 'coalitionTension', 'housingIndex'])

export function Report({ r, game }: { r: ConsequenceReport; game: GameState }) {
  const party = (id: string) => game.parties.find(p => p.id === id)
  return (
    <div className="space-y-4 fade-in">
      <div className="text-sm text-tx2">{r.interpretation}{r.overridden && <Badge tone="warn">פעולת כל-יכול</Badge>}</div>
      <div>
        <h4 className="font-bold text-sm mb-1">שינויים במדדים (עם נימוק)</h4>
        {r.changes.length === 0 ? <p className="text-sm text-tx2">לא נרשמו שינויים משמעותיים.</p> : (
          <Scroll><table className="tbl"><thead><tr><th>מדד</th><th>לפני</th><th>אחרי</th><th>שינוי</th><th>סיבה</th></tr></thead><tbody>
            {r.changes.map(c => { const d = Math.round((c.after - c.before) * 10) / 10; const good = BAD_UP.has(c.key) ? d < 0 : d > 0
              return <tr key={c.key}><td className="font-semibold">{c.label}</td><td className="num">{c.before}</td><td className="num">{c.after}</td>
                <td className={`num font-bold ${good ? 'text-emerald-300' : 'text-red-300'}`}>{d > 0 ? '+' : ''}{d}</td><td className="text-tx2 text-xs min-w-[200px]">{c.reasons.join(' · ')}</td></tr> })}
          </tbody></table></Scroll>)}
      </div>
      {r.coalitionReactions.length > 0 && <div><h4 className="font-bold text-sm mb-1">תגובת הקואליציה</h4>
        <ul className="space-y-1.5">{r.coalitionReactions.map(x => <li key={x.partyId} className="flex flex-wrap items-center gap-2 text-sm"><PartyChip party={party(x.partyId)} /><StatusBadge s={x.statusAfter} />
          {x.statusBefore !== x.statusAfter && <span className="text-[11px] text-tx2">(היה: {x.statusBefore === 'loyal' ? 'נאמנה' : x.statusBefore})</span>}<span className="text-tx2">{x.text}</span></li>)}</ul></div>}
      <div><h4 className="font-bold text-sm mb-1">האופוזיציה</h4><p className="text-sm text-tx2">{r.oppositionSummary}</p>
        {r.oppositionReactions.length > 0 && <ul className="mt-1 grid sm:grid-cols-2 gap-x-4 gap-y-1">{r.oppositionReactions.map(x => <li key={x.partyId} className="text-xs flex gap-2"><PartyChip party={party(x.partyId)} /><span className="text-tx2">{x.text}</span></li>)}</ul>}</div>
      {r.groups.length > 0 && <div><h4 className="font-bold text-sm mb-2">תגובת הציבור (קבוצות)</h4>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2">{r.groups.map(g => { const def = GROUPS.find(x => x.id === g.groupId)!; const d = Math.round((g.after - g.before) * 10) / 10
          return <div key={g.groupId}><div className="flex justify-between text-xs"><span className="font-semibold">{def.name}</span><span className={`num ${d >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{g.before} → {g.after}</span></div><Bar value={g.after} showNum={false} tone={d < -1 ? 'bad' : d > 1 ? 'good' : undefined} /><div className="text-[11px] text-tx2">{g.text}</div></div> })}</div></div>}
      {r.intl && r.intl.length > 0 && <div><h4 className="font-bold text-sm mb-1">תגובות בינלאומיות</h4><ul className="space-y-1 text-sm">{r.intl.map(x => <li key={x.actorId} className="flex gap-2"><Badge tone={x.delta > 0 ? 'ok' : 'bad'}>{x.delta > 0 ? '+' : ''}{x.delta}</Badge><span className="text-tx2">{x.note}</span></li>)}</ul></div>}
      {r.headlines.length > 0 && <div><h4 className="font-bold text-sm mb-1">כותרות (בדיוני – אינן חדשות אמיתיות)</h4>
        <ul className="space-y-1">{r.headlines.map(h => <li key={h.id} className="text-sm flex gap-2"><Badge tone={h.tone === 'positive' ? 'ok' : h.tone === 'negative' ? 'bad' : 'mute'}>{h.outlet}</Badge><span>{h.headline}</span></li>)}</ul></div>}
      {r.economicNote && <p className="text-sm text-tx2"><b className="text-tx">כלכלה: </b>{r.economicNote}</p>}
      {r.longTerm.length > 0 && <div><h4 className="font-bold text-sm mb-1">השלכות ארוכות טווח</h4><ul className="list-disc ps-5 text-sm text-tx2">{r.longTerm.map((l, i) => <li key={i}>{l}</li>)}</ul></div>}
    </div>
  )
}
