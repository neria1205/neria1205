import { BudgetCard } from '../components/BudgetCard'
import { useState } from 'react'
import { Lock } from 'lucide-react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar as RBar, BarChart } from 'recharts'
import { ArchitectMetricEditor } from '../components/ArchitectShell'
import { ActionList, CapitalBadge } from '../components/NationActions'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, PageTitle, Stat } from '../components/ui'
import { Report } from '../components/Report'
import { mayDirect, POWER_NOTE } from '../engine/powers'
import { POLICIES, applyPolicy, approveBudget } from '../engine/policy'
import { ratingLetter, INDICATOR_LABEL } from '../engine/economy'
import { formatDate } from '../utils/misc'

export default function Economy() {
  const { game: g, act, report } = useGame()
  const e = g.economy
  const [pol, setPol] = useState<string | null>(null)
  const sim = g.phase === 'simulation'; const may = mayDirect(g, 'economy')
  const data = g.indicatorHistory.slice(-24).map(h => ({ d: h.date.slice(0, 7), 'צמיחה': h.econ.gdpGrowth, 'אינפלציה': h.econ.inflation, 'אבטלה': h.econ.unemployment, 'גירעון': h.econ.deficit, 'מצב כלכלי': h.values.economyCondition }))
  const budget = [{ name: 'הכנסות', value: e.taxRevenue }, { name: 'הוצאות', value: e.expenditure }, { name: 'ביטחון', value: e.defenseSpend }, { name: 'גירעון', value: e.deficit }]
  const p = POLICIES.find(x => x.id === pol)
  return (<>
    {g.architect?.active && <div className="mb-4"><ArchitectMetricEditor title="עריכת מדדי כלכלה" metrics={[{ op: 'setEconomy', key: 'gdpGrowth', label: 'צמיחה שנתית', min: -5, max: 10, step: 0.1, unit: '%', value: e.gdpGrowth }, { op: 'setEconomy', key: 'inflation', label: 'אינפלציה', min: -2, max: 15, step: 0.1, unit: '%', value: e.inflation }, { op: 'setEconomy', key: 'unemployment', label: 'אבטלה', min: 0, max: 25, step: 0.1, unit: '%', value: e.unemployment }, { op: 'setEconomy', key: 'deficit', label: 'גירעון (% תוצר)', min: -2, max: 15, step: 0.1, unit: '%', value: e.deficit }, { op: 'setEconomy', key: 'debt', label: 'חוב (% תוצר)', min: 20, max: 150, step: 0.5, unit: '%', value: e.debt }, { op: 'setEconomy', key: 'defenseSpend', label: 'הוצאות ביטחון (% תוצר)', min: 1, max: 20, step: 0.1, unit: '%', value: e.defenseSpend }]} /></div>}
    <PageTitle title="כלכלה" sub="מדדי סימולציה – אינם סטטיסטיקה רשמית; ערכי הפתיחה הם הנחות משחק" />
    {g.career61 && !g.architect?.active && <p className="text-[11px] text-tx2 mb-2" data-testid="readonly-note"><Lock size={12} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />המדדים לקריאה בלבד. הם זזים רק בעקבות החלטות, חוקים ואירועים. עריכה ישירה של נתונים אפשרית במצב ארכיטקט.</p>}
    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3 mb-4">
      <Stat label="צמיחה" value={e.gdpGrowth} digits={1} suffix="%" tone={e.gdpGrowth < 1 ? 'bad' : undefined} /><Stat label="אינפלציה" value={e.inflation} digits={1} suffix="%" tone={e.inflation > 4.5 ? 'bad' : undefined} />
      <Stat label="אבטלה" value={e.unemployment} digits={1} suffix="%" /><Stat label="גירעון (% תוצר)" value={e.deficit} digits={1} suffix="%" tone={e.deficit > 6 ? 'bad' : undefined} />
      <Stat label="חוב (% תוצר)" value={e.debt} digits={1} suffix="%" /><Stat label="יוקר המחיה (מדד)" value={e.costOfLiving} digits={1} />
      <Stat label="הוצאה ממשלתית" value={e.expenditure} digits={1} suffix="%" /><Stat label="הכנסות ממסים" value={e.taxRevenue} digits={1} suffix="%" />
      <Stat label="הוצאות ביטחון" value={e.defenseSpend} digits={1} suffix="%" /><Stat label="מדד דיור" value={e.housingIndex} digits={1} />
      <Stat label="השקעות (ציון)" value={e.investment} digits={0} /><div className="card p-3"><div className="text-[11px] text-tx2">דירוג אשראי (סימולציה)</div><div className="text-2xl font-extrabold num">{ratingLetter(e.creditScore)}</div></div>
    </div>
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="מגמות כלכליות">{data.length < 2 ? <Empty>המגמות יופיעו לאחר כמה תורות.</Empty> : <div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={260}><LineChart data={data}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="d" stroke="#a8b3c2" fontSize={11} /><YAxis stroke="#a8b3c2" fontSize={11} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155' }} /><Legend />
        <Line dataKey="צמיחה" stroke="#34d399" dot={false} strokeWidth={2} /><Line dataKey="אינפלציה" stroke="#fb923c" dot={false} strokeWidth={2} /><Line dataKey="אבטלה" stroke="#60a5fa" dot={false} strokeWidth={2} /><Line dataKey="גירעון" stroke="#f87171" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div>}</Card>
      <Card title="תקציב (% תוצר)"><div style={{ direction: 'ltr' }}><ResponsiveContainer width="100%" height={260}><BarChart data={budget}><CartesianGrid stroke="#334155" strokeDasharray="3 3" /><XAxis dataKey="name" stroke="#a8b3c2" fontSize={11} /><YAxis stroke="#a8b3c2" fontSize={11} /><Tooltip contentStyle={{ background: '#1c2939', border: '1px solid #334155' }} /><RBar dataKey="value" name="%" fill="#4b9eff" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
        <div className="flex items-center gap-2 mt-2 text-sm">תקציב השנה: <Badge tone={e.budgetApproved ? 'ok' : 'warn'}>{e.budgetApproved ? 'אושר' : `ממתין (באיחור ${e.budgetOverdueMonths} חודשים)`}</Badge>
          {!e.budgetApproved && sim && !g.career61 && <Btn size="sm" variant="primary" onClick={() => act(s => approveBudget(s))}>אישור תקציב</Btn>}</div>{g.career61 && !e.budgetApproved && sim && <div className="mt-2"><BudgetCard compact /></div>}</Card>
    </div>
    {!g.career61 && <Card title="מדיניות כלכלית" className="mt-4">
      {!sim && <p className="text-sm text-tx2 mb-2">מדיניות כלכלית זמינה בשלב סימולציית הממשלה.</p>}
      {sim && !may && <p className="text-sm text-warn mb-2" data-testid="power-note">{POWER_NOTE.economy}</p>}
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">{POLICIES.map(x => (
        <div key={x.id} className="border border-line rounded-xl p-3 flex flex-col gap-1 text-xs"><h4 className="font-bold text-sm">{x.label}</h4>
          <p><b className="text-emerald-300">יתרונות:</b> {x.benefits}</p><p><b className="text-orange-300">עלויות:</b> {x.costs}</p><p><b className="text-sky-300">מחיר פוליטי:</b> {x.politicalCost}</p><p><b className="text-red-300">סיכונים:</b> {x.risks}</p>
          <p><b>טווח קצר:</b> {x.shortTerm}</p><p><b>טווח ארוך:</b> {x.longTerm}</p><Btn size="sm" className="mt-auto" disabled={!sim || !may} onClick={() => setPol(x.id)}>יישום</Btn></div>))}</div>
    </Card>}
    <Card title="כלים כלכליים (הון פוליטי)" className="mt-4" actions={<CapitalBadge />}><ActionList group="economy" /><p className="text-xs text-tx2 mt-2">השפעות מגיעות בהשהיה ובאי-ודאות (יועץ כלכלי מקטין אותה).</p></Card>
    {g.scheduled.length > 0 && <Card title="השפעות עתידיות מתוזמנות" className="mt-4"><ul className="text-sm space-y-1">{g.scheduled.map(s => <li key={s.id}><span className="num text-tx2">{formatDate(s.dueDate)}</span> – {s.label}: {s.effects.map(x => `${INDICATOR_LABEL[x.key]} ${x.delta > 0 ? '+' : ''}${x.delta}`).join(', ')}</li>)}</ul></Card>}
    {report && report.overridden === false && report.eventTitle && POLICIES.some(x => x.label === report.eventTitle) && <Card title={`תוצאות: ${report.eventTitle}`} className="mt-4"><Report r={report} game={g} /></Card>}
    <Confirm open={!!p} onNo={() => setPol(null)} onYes={() => { act(s => applyPolicy(s, pol!)); setPol(null) }} yes="יישום מדיניות" text={p ? `ליישם: ${p.label}? מחיר פוליטי: ${p.politicalCost}. סיכון: ${p.risks}.` : ''} />
  </>)
}
