import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Card, Confirm, Empty } from './ui'
import { Btn } from './ui'
import { POLICIES, applyPolicy, approveBudget } from '../engine/policy'
import { mayDirect } from '../engine/powers'

/** Economic and security policy live in the Government area, and only for the PM, the Finance/Economy minister (economy) and the Defence minister (security). */
export const policyAccess = (g: Parameters<typeof mayDirect>[0]) => ({ economy: mayDirect(g, 'economy'), security: mayDirect(g, 'security') })
export function PolicyDesk() {
  const { game: g, act } = useGame(); const [pol, setPol] = useState<string | null>(null); const acc = policyAccess(g); const sim = g.phase === 'simulation'
  const p = POLICIES.find(x => x.id === pol)
  const group = (title: string, ok: boolean, list: typeof POLICIES) => ok && (
    <Card title={title}><div className="grid gap-2.5" data-testid={`policy-${title}`}>{list.map(x => (
      <div key={x.id} className="border border-line rounded-xl p-3 grid gap-1 text-xs" data-testid="policy-card"><h4 className="font-bold text-sm">{x.label}</h4>
        <p><b className="text-emerald-300">יתרונות:</b> {x.benefits}</p><p><b className="text-orange-300">עלויות:</b> {x.costs}</p><p><b className="text-sky-300">מחיר פוליטי:</b> {x.politicalCost}</p><p><b className="text-red-300">סיכונים:</b> {x.risks}</p>
        <p><b>טווח קצר:</b> {x.shortTerm}</p><p><b>טווח ארוך:</b> {x.longTerm}</p>
        <Btn size="sm" className="min-h-[44px] mt-1" disabled={!sim} onClick={() => setPol(x.id)}>יישום</Btn></div>))}</div></Card>)
  if (!acc.economy && !acc.security) return <Empty>מדיניות כלכלית נקבעת על ידי שר האוצר או ראש הממשלה, ומדיניות ביטחון על ידי שר הביטחון או ראש הממשלה.</Empty>
  return (
    <div className="grid gap-3" data-testid="policy-desk">
      {!sim && <Badge tone="warn">מדיניות ניתנת ליישום רק כשיש ממשלה מכהנת</Badge>}
      {acc.economy && sim && !g.economy.budgetApproved && <Card title="תקציב המדינה"><p className="text-sm mb-2">התקציב טרם אושר (באיחור {g.economy.budgetOverdueMonths} חודשים).</p><Btn variant="primary" className="min-h-[44px]" data-testid="approve-budget" onClick={() => act(s => approveBudget(s))}>אישור תקציב</Btn></Card>}
      {group('מדיניות כלכלית', acc.economy, POLICIES.filter(x => !x.id.startsWith('defense')))}
      {group('מדיניות ביטחון', acc.security, POLICIES.filter(x => x.id.startsWith('defense')))}
      <Confirm open={!!p} onNo={() => setPol(null)} onYes={() => { act(s => applyPolicy(s, pol!)); setPol(null) }} yes="יישום מדיניות" text={p ? `ליישם: ${p.label}? מחיר פוליטי: ${p.politicalCost}. סיכון: ${p.risks}.` : ''} />
    </div>)
}
