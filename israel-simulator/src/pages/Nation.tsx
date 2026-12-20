import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, PageTitle, Scroll, Tabs } from '../components/ui'
import { ActionList, CapitalBadge, LBar } from '../components/NationActions'
import { BUILDINGS, capitalRegen, nationOf, FOREIGN_ACTORS, FRONT_LABEL, LOCALITIES, ncfg, PLATFORMS } from '../engine/nation'
import { AXES, AXIS_LABEL, SEGMENTS, voteModel } from '../engine/electorate'
import { OUTLETS } from '../data/world'
import { DISCLAIMER } from '../utils/disclaimer'

type T = 'security' | 'foreign' | 'voters' | 'local' | 'org'

export function SecurityPanel() {
  const { game: g } = useGame(); const n = nationOf(g); const s = n.security
  return (
    <div className="space-y-3">
      <Card title="תמונת מצב ביטחונית (מופשטת)" actions={<CapitalBadge />}>
        <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
          <LBar label="רמת איום לאומית" value={s.threat} semantic="risk" /><LBar label="כשירות צבאית" value={s.readiness} semantic />
          <LBar label="גיוס מילואים" value={s.reserves} color="#a78bfa" /><LBar label="אמון הציבור בביטחון" value={s.confidence} semantic />
          <LBar label="אחדות הקבינט" value={s.cabinetUnity} semantic /><LBar label="הערכת הציבור לממשלה (גיבוש סביב הדגל)" value={Math.round(s.rally * 100)} color="#22c55e" />
          <LBar label="האשמת הממשלה" value={s.blame} color="#ef4444" />
        </div>
        {s.lastShock && <p className="text-xs text-tx2 mt-2">אירוע אחרון: {s.lastShock}</p>}
        <p className="text-xs text-tx2 mt-1">המערכת מופשטת ואינה גרפית: סבבי הסלמה מעלים איום, מגייסים תמיכה זמנית ואז האשמה אם הכשירות נמוכה.</p>
      </Card>
      <Card title="חזיתות אזוריות">{Object.entries(s.fronts).map(([k, v]) => <LBar key={k} label={FRONT_LABEL[k]} value={v} color="#f97316" />)}</Card>
      <Card title="פעולות ביטחוניות"><ActionList group="security" /></Card>
    </div>
  )
}

function Foreign() {
  const { game: g } = useGame(); const n = nationOf(g)
  return (
    <div className="space-y-3">
      <Card title="יחסי חוץ"><div className="space-y-3">{FOREIGN_ACTORS.map(a => { const r = n.foreign[a.id]; return (
        <div key={a.id} className="border border-line rounded-lg p-2">
          <div className="flex flex-wrap items-center gap-2 mb-1"><b className="text-sm">{a.name}</b>
            {r.agreement && <Badge tone="ok">הסכם בתוקף</Badge>}{r.dispute && <Badge tone="bad">סכסוך</Badge>}{r.negotiating > 0 && <Badge tone="warn">משא ומתן ({Math.ceil(r.negotiating)} חו')</Badge>}</div>
          <div className="grid sm:grid-cols-2 gap-x-6"><LBar label="יחסים" value={r.relation} semantic /><LBar label="אמון" value={r.trust} semantic /><LBar label="סחר" value={r.trade} color="#38bdf8" /><LBar label="שיתוף פעולה ביטחוני" value={r.coop} color="#a78bfa" /><LBar label="לחץ" value={r.pressure} color="#ef4444" /></div>
        </div>) })}</div>
        <p className="text-xs text-tx2 mt-2">גורמים זרים הם ייצוג בדיוני-מופשט; אין בהם התייחסות למנהיגים אמיתיים. {DISCLAIMER}</p></Card>
      <Card title="פעולות דיפלומטיות" actions={<CapitalBadge />}><ActionList group="foreign" /></Card>
    </div>
  )
}

function Voters() {
  const { game: g } = useGame(); const n = nationOf(g); const m = voteModel(g)
  const parties = g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats).slice(0, 8)
  return (
    <div className="space-y-3">
      <Card title="סדר היום התקשורתי"><div className="grid sm:grid-cols-2 gap-x-6">{AXES.map(a => <LBar key={a} label={AXIS_LABEL[a]} value={n.media.agenda[a] ?? 0} color="#f59e0b" />)}</div>
        <p className="text-xs text-tx2 mt-1">נושאים חמים מחזקים מפלגות שעמדותיהן קרובות לקהל. אחוז הצבעה צפוי: {m.turnout}%.</p></Card>
      <Card title="פלחי בוחרים (נתוני תכנון, לא סקר אמיתי)"><div data-testid="segments" className="grid gap-2.5">
        {SEGMENTS.map(sg => {
          const row = parties.map(p => ({ p, v: m.bySegment[sg.id]?.[p.id] ?? 0 })).sort((x, y) => y.v - x.v)
          const rest = Math.max(0, 100 - row.reduce((a, r) => a + r.v, 0)); const top = row.filter(r => r.v > 0)
          return (
            <details key={sg.id} className="rounded-xl border border-line bg-white/[0.03] px-3 py-2.5" data-testid="segment">
              <summary className="list-none cursor-pointer min-h-[44px] flex flex-col justify-center gap-1.5">
                <div className="flex items-baseline justify-between gap-2"><b className="text-sm">{sg.name}</b><span className="text-[11px] text-tx2 shrink-0">{sg.size}% מהבוחרים · הצבעה {Math.round(sg.turnout * 100)}%</span></div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10" role="img" aria-label={`התפלגות הצבעה: ${top.slice(0, 3).map(r => `${r.p.shortName} ${Math.round(r.v)}%`).join(', ')}`}>
                  {top.map(r => <span key={r.p.id} style={{ width: `${r.v}%`, background: r.p.color }} />)}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">{top.slice(0, 3).map(r => <span key={r.p.id} className="inline-flex items-center gap-1"><i className="inline-block w-2 h-2 rounded-full" style={{ background: r.p.color }} />{r.p.shortName} <b className="tabular-nums">{Math.round(r.v)}%</b></span>)}</div>
              </summary>
              <ul className="mt-2 pt-2 border-t border-line grid gap-1.5">
                {top.map(r => <li key={r.p.id} className="flex items-center gap-2 text-xs"><span className="w-20 shrink-0 truncate">{r.p.shortName}</span><span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, r.v)}%`, background: r.p.color }} /></span><b className="w-9 text-end tabular-nums">{Math.round(r.v)}%</b></li>)}
                {rest > 0.5 && <li className="flex items-center gap-2 text-xs text-tx2"><span className="w-20 shrink-0">אחרים / לא הצביעו למובילות</span><span className="flex-1" /><b className="w-9 text-end tabular-nums">{Math.round(rest)}%</b></li>}
              </ul>
            </details>)
        })}
        <p className="text-xs text-tx2">לחצו על פלח לפירוט מלא. הנתונים בקובץ data/voter_segments.json הם פרשנות משחקית (verified: false).</p>
      </div></Card>
    </div>
  )
}

function Local() {
  const { game: g } = useGame(); const n = nationOf(g); const [sel, setSel] = useState('l-jerusalem')
  const l = LOCALITIES.find(x => x.id === sel)!; const st = n.local[sel]
  const col = (v: number) => (v >= 56 ? '#22c55e' : v >= 42 ? '#f59e0b' : '#ef4444')
  return (
    <div className="space-y-3">
      <Card title="מפה סכמטית של הרשויות" actions={<CapitalBadge />}>
        <svg viewBox="15 5 60 100" className="w-full max-w-sm mx-auto h-72" role="img" aria-label="מפה סכמטית">
          <path d="M50 8 L58 30 L52 48 L46 70 L38 90 L30 99 L26 88 L32 60 L38 40 L44 20 Z" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth=".8" />
          {LOCALITIES.map(x => <g key={x.id} onClick={() => setSel(x.id)} style={{ cursor: 'pointer' }}><circle cx={x.x} cy={x.y} r={Math.max(2.2, Math.sqrt(x.pop) / 6)} fill={col(n.local[x.id].satisfaction)} stroke={x.id === sel ? '#fff' : 'none'} strokeWidth="1" fillOpacity=".85" /><text x={x.x + 3.5} y={x.y + 1} fontSize="3" fill="currentColor">{x.name.replace('המועצה האזורית – ', '')}</text></g>)}
        </svg>
        <p className="text-xs text-tx2 text-center">צבע = שביעות רצון תושבים. מפה סכמטית ולא גאוגרפית.</p>
      </Card>
      <Card title={`${l.name} · ${l.kind === 'city' ? 'עיר' : 'מועצה אזורית'}`}>
        <p className="text-sm">{st.mayor} · אוכלוסייה (אלפים, אומדן): {l.pop}</p>
        <p className="text-xs text-tx2 mb-2">אתגר מרכזי: {l.challenge} · בחירות מקומיות הבאות: {st.nextElection}</p>
        <div className="grid sm:grid-cols-2 gap-x-6"><LBar label="שביעות רצון" value={st.satisfaction} semantic /><LBar label="יחסים עם הממשלה" value={st.relGov} semantic /><LBar label="תקציב" value={st.budget} color="#38bdf8" /></div>
        {st.lastChange && <Badge tone="warn">ראשות הרשות התחלפה ב-{st.lastChange}</Badge>}
        <div className="mt-2"><ActionFund id={sel} /></div>
      </Card>
    </div>
  )
}
function ActionFund({ id }: { id: string }) {
  const { game: g, apply } = useGame(); const n = nationOf(g); const cost = ncfg.actions.costs.fund
  return <Btn size="sm" variant="primary" disabled={n.capital < cost} onClick={() => apply({ type: 'NATION_ACT', act: 'fund', target: id }, 'מענק לרשות')}>מענק לרשות (עלות {cost})</Btn>
}

function Org() {
  const { game: g, apply } = useGame(); const n = nationOf(g)
  return (
    <div className="space-y-3">
      {!g.career61 && <Card title="ארגון ומטה" actions={<CapitalBadge />}>
        <p className="text-sm text-tx2 mb-2">מוסדות ארגוניים מגדילים את ההון הפוליטי החודשי (כעת +{capitalRegen(g).toFixed(1)} לחודש) ואת כוח הקמפיין.</p>
        <div className="space-y-2">{Object.entries(BUILDINGS).map(([id, label]) => { const lvl = n.org[id]; const cost = ncfg.organization.buildingCost * (lvl + 1); return (
          <div key={id} className="flex items-center gap-2 border border-line rounded-lg p-2"><span className="flex-1 text-sm">{label} <Badge tone="mute">רמה {lvl}/{ncfg.organization.maxLevel}</Badge></span>
            <Btn size="sm" variant="primary" disabled={lvl >= ncfg.organization.maxLevel || n.capital < cost} onClick={() => apply({ type: 'NATION_ACT', act: 'build', target: id }, label)}>{lvl === 0 ? 'הקם' : 'שדרג'} ({cost})</Btn></div>) })}</div>
      </Card>}
      <Card title="כלי תקשורת וקהלים">
        <Scroll><table className="tbl"><thead><tr><th>כלי</th><th>הגעה</th><th>אמינות</th></tr></thead><tbody>{OUTLETS.filter(o => n.media.credibility[o.id] !== undefined).map(o => <tr key={o.id}><td>{o.name}</td><td className="num">{o.reach}</td><td className="num">{n.media.credibility[o.id]}</td></tr>)}</tbody></table></Scroll>
        <div className="mt-2">{Object.entries(PLATFORMS).map(([id, name]) => <LBar key={id} label={name} value={n.media.platforms[id] ?? 0} color="#22d3ee" />)}</div>
        <div className="mt-2"><ActionList group="media" /></div>
      </Card>
    </div>
  )
}

export default function Nation() {
  const [tab, setTab] = useState<T>('security')
  return (<>
    <PageTitle title="מערכות לאומיות" sub="ביטחון, חוץ, בוחרים, רשויות מקומיות, ארגון" />
    <Tabs tabs={[{ id: 'security', label: 'ביטחון' }, { id: 'foreign', label: 'חוץ' }, { id: 'voters', label: 'בוחרים' }, { id: 'local', label: 'רשויות ומפה' }, { id: 'org', label: 'ארגון ותקשורת' }]} value={tab} onChange={setTab} />
    {tab === 'security' && <SecurityPanel />}{tab === 'foreign' && <Foreign />}{tab === 'voters' && <Voters />}{tab === 'local' && <Local />}{tab === 'org' && <Org />}
  </>)
}
