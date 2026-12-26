import { governAccess, isGovernGroup } from '../engine/access'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn } from './ui'
import { nationOf, FOREIGN_ACTORS, FRONT_LABEL, LOCALITIES, NATION_ACTIONS, ncfg, BUILDINGS, type NationActionDef } from '../engine/nation'

/** Generic list of national actions of one group (cost = political capital). Used by Economy, Security and the national-systems page. */
export function CapitalBadge() {
  const { game: g } = useGame(); const n = g.nation
  return <Badge tone="info" title="הון פוליטי: מתחדש כל חודש, ומתעצם עם מטה ומוסדות ארגוניים">הון פוליטי: {n ? n.capital : 0}/{ncfg.organization.capitalMax}</Badge>
}
export function ActionList({ group }: { group: NationActionDef['group'] }) {
  const { game: g, apply } = useGame()
  const lock = isGovernGroup(group) ? governAccess(g) : { ok: true, reason: '' }
  const n = nationOf(g)
  const [pick, setPick] = useState<Record<string, string>>({})
  const opts = (d: NationActionDef): { id: string; label: string }[] => d.target === 'actor' ? FOREIGN_ACTORS.map(a => ({ id: a.id, label: a.name }))
    : d.target === 'locality' ? LOCALITIES.map(l => ({ id: l.id, label: l.name })) : d.target === 'party' ? g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').map(p => ({ id: p.id, label: p.shortName }))
    : d.target === 'front' ? Object.keys(n.security.fronts).map(f => ({ id: f, label: FRONT_LABEL[f] })) : d.target === 'building' ? Object.entries(BUILDINGS).map(([id, label]) => ({ id, label })) : []
  if (!lock.ok) return <p className="text-sm text-tx2 border border-line rounded-lg p-3" data-testid="govern-locked"><Lock size={13} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />{lock.reason}</p>
  return (
    <div className="space-y-2">
      {NATION_ACTIONS.filter(a => a.group === group).map(d => {
        const o = opts(d); const t = pick[d.id] ?? o[0]?.id
        return (
          <div key={d.id} className="flex flex-wrap items-center gap-2 border border-line rounded-lg p-2">
            <span className="flex-1 min-w-[8rem] text-sm">{d.label} <span className="text-xs text-tx2">(עלות {d.cost})</span></span>
            {o.length > 0 && <select aria-label={`יעד ${d.label}`} className="input !min-h-[34px] !w-auto max-w-[9rem]" value={t} onChange={e => setPick({ ...pick, [d.id]: e.target.value })}>{o.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select>}
            <Btn size="sm" variant="primary" disabled={n.capital < d.cost} onClick={() => apply({ type: 'NATION_ACT', act: d.id, target: o.length ? t : undefined }, d.label)}>בצע</Btn>
          </div>
        )
      })}
    </div>
  )
}

/** Bar with a visible label (ui.Bar only uses it for accessibility). */
export function LBar(p: React.ComponentProps<typeof Bar>) {
  return <div className="mb-2"><div className="text-xs text-tx2 mb-0.5">{p.label}</div><Bar {...p} /></div>
}
