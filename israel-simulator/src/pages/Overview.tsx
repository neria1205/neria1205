import { outletNameFor } from '../engine/media'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Empty, PageTitle, PartyChip, SevBadge, Stat, StatusBadge } from '../components/ui'
import { EventPanel } from '../components/EventPanel'
import { Report } from '../components/Report'
import { SeatBar } from '../components/SeatViz'
import { coalitionParties, majorityInfo, oppositionSeats, coalitionSeats } from '../engine/coalition'
import { formatDate } from '../utils/misc'
import { go } from '../utils/useRoute'
import { applyGovernment38 } from '../engine/scenario38'
import { confirmGovernment } from '../engine/formation'
import { useGame as useG } from '../store/gameStore'
import { ratingLetter } from '../engine/economy'
import { CATEGORY_LABEL } from '../data/world'
import type { TurnLength } from '../types'

export default function Overview() {
  const { game, report, mutate } = useGame()
  const g = game; const i = g.indicators; const e = g.economy
  const pm = g.politicians.find(p => p.id === g.government.primeMinisterId)
  const prev = g.indicatorHistory.at(-2)?.values ?? g.indicatorHistory.at(-1)?.values

  if (g.phase !== 'simulation') {
    const cta = { election: ['קבעו את תוצאות הבחירות', 'ערכו מנדטים, הוסיפו מפלגות ואשרו תוצאות.', 'elections'], campaign: ['קמפיין בחירות פעיל', 'נהלו את הקמפיין וקיימו בחירות.', 'elections'], formation: ['הקימו ממשלה', 'בחרו ראש ממשלה, בנו קואליציה וחלקו תיקים.', 'coalition'] } as const
    const [t, d, to] = cta[g.phase]
    return (<>
      <PageTitle title="מרכז הפיקוד" sub="מערכת סימולציה פוליטית – שלב הכנה" />
      <Card className="border-accent/50 mb-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">{t}</h2><p className="text-sm text-tx2">{d}</p></div><Btn variant="primary" onClick={() => go(to)}>המשך</Btn></div></Card>
      {g.phase !== 'campaign' && g.currentTurn === 0 && <Card className="mb-4 border-emerald-500/40"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">התחלה מהירה: הממשלה ה-38</h2><p className="text-sm text-tx2">ממשלת איזנקוט (10.12.2026): 55 חברי כנסת, תמיכה חיצונית של רע"מ, שרים וסגנים לפי ויקיפדיה. מתחילים ישר בסימולציה.</p></div>
        <Btn variant="primary" onClick={() => { if (useG.getState().act(s => { applyGovernment38(s); confirmGovernment(s); return { state: s, message: 'הממשלה ה-38 הוקמה – הסימולציה החלה' } })) go('overview') }}>התחל עם הממשלה ה-38</Btn></div></Card>}
      <Card title="הכנסת הנוכחית"><SeatBar parties={g.parties} /></Card>
      <Card className="mt-4" title="על הנתונים"><p className="text-sm text-tx2 leading-relaxed">נתוני הפתיחה (מנדטים, מנהיגים, עמדות) הם <b>הנחות משחק</b> ניתנות לעריכה ואינם תוצאות בחירות מאומתות. אירועים, חדשות ומדדי הסימולציה הם בדיוניים ואינם חדשות אמיתיות.</p></Card>
    </>)
  }
  const ev = g.events.find(x => x.id === g.currentEventId)
  const ongoing = g.events.filter(x => x.status === 'ongoing' && x.id !== g.currentEventId)
  const co = coalitionParties(g); const m = majorityInfo(g)
  const d = (k: keyof typeof i) => prev ? i[k] - prev[k] : undefined
  const tone = (v: number, bad = 40, good = 65) => (v < bad ? 'bad' : v >= good ? 'good' : undefined) as 'bad' | 'good' | undefined
  return (<>
    <PageTitle title="מרכז הפיקוד הממשלתי" sub={`${pm?.name ?? '-'} · ${formatDate(g.currentDate)} · כנסת ${g.currentKnesset} · תור ${g.currentTurn}`}
      right={<div className="flex items-center gap-2 text-sm"><label className="text-tx2" htmlFor="tl">אורך תור:</label>
        <select id="tl" className="input !w-auto !min-h-[34px]" value={g.settings.turnLength} onChange={ev2 => mutate(s => { s.settings.turnLength = ev2.target.value as TurnLength }, { silent: true })}>
          <option value="week">שבוע</option><option value="month">חודש</option><option value="quarter">רבעון</option><option value="halfyear">חצי שנה</option></select></div>} />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
      <Stat label="קואליציה" value={coalitionSeats(g)} suffix=" / 120" tone={m.hasMajority ? 'good' : 'bad'} />
      <Stat label="אופוזיציה" value={oppositionSeats(g)} />
      <Stat label="יציבות קואליציה" value={i.coalitionStability} tone={tone(i.coalitionStability)} delta={d('coalitionStability')} />
      <Stat label="תמיכה ציבורית" value={i.publicSupport} tone={tone(i.publicSupport)} delta={d('publicSupport')} />
    </div>
    <div className="flex flex-wrap items-center gap-2 mb-3 text-sm"><Badge tone={m.hasMajority ? 'ok' : 'bad'}>{m.hasMajority ? `רוב (+${m.margin})` : 'ממשלת מיעוט'}</Badge>{g.govProfile?.labels.filter(l => l !== 'ממשלת מיעוט').map(l => <Badge key={l} tone="info">{l}</Badge>)}<Btn size="sm" onClick={() => go('politics')}>ניתוח פוליטי</Btn></div>
    <details className="card mb-4 p-3"><summary className="cursor-pointer font-bold text-sm tap flex items-center">מדדים מתקדמים</summary>
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 mt-3">
      <Stat label="מצב כלכלי" value={i.economyCondition} tone={tone(i.economyCondition)} delta={d('economyCondition')} />
      <Stat label="מצב ביטחוני" value={i.securityCondition} tone={tone(i.securityCondition)} delta={d('securityCondition')} />
      <Stat label="תפקוד הממשלה" value={i.governmentPerformance} tone={tone(i.governmentPerformance)} delta={d('governmentPerformance')} />
      <Stat label="מתח קואליציוני" value={i.coalitionTension} tone={i.coalitionTension > 60 ? 'bad' : i.coalitionTension > 40 ? 'warn' : 'good'} delta={d('coalitionTension')} />
      <Stat label="אינפלציה" value={e.inflation} digits={1} suffix="%" />
      <Stat label="אבטלה" value={e.unemployment} digits={1} suffix="%" />
      <Stat label="צמיחה" value={e.gdpGrowth} digits={1} suffix="%" tone={e.gdpGrowth < 1 ? 'bad' : undefined} />
      <div className="card p-3"><div className="text-[11px] text-tx2">דירוג אשראי (סימולציה)</div><div className="text-2xl font-extrabold num">{ratingLetter(e.creditScore)}</div></div>
    </div></details>
    <div className="grid xl:grid-cols-3 gap-4">
      <div className="xl:col-span-2 space-y-4">
        {ev ? <EventPanel /> : <Empty>אין אירוע פעיל.</Empty>}
        {report && <Card title="תוצאות ההחלטה האחרונה"><Report r={report} game={g} /></Card>}
      </div>
      <div className="space-y-4">
        <Card title="הקואליציה"><SeatBar parties={co} total={120} />
          <ul className="mt-3 space-y-2">{co.map(p => <li key={p.id} className="flex items-center justify-between gap-2 text-sm"><PartyChip party={p} /><div className="flex items-center gap-2"><span className="num text-tx2">{p.seats}</span><StatusBadge s={p.status} /></div></li>)}</ul>
          <Btn size="sm" className="mt-3" onClick={() => go('coalition')}>ניהול קואליציה</Btn></Card>
        <Card title={`משברים מתמשכים (${ongoing.length}/5)`}>
          {ongoing.length === 0 ? <Empty>אין משברים פתוחים.</Empty> : <ul className="space-y-2">{ongoing.map(x => <li key={x.id} className="text-sm"><div className="flex items-center justify-between gap-2"><b>{x.title}</b><SevBadge s={x.severity} /></div><div className="text-xs text-tx2">{CATEGORY_LABEL[x.category]} · מאז {formatDate(x.date)}</div><div className="text-xs text-tx2">{x.history.at(-1)?.text}</div></li>)}</ul>}</Card>
        {g.phase === 'simulation' && <Card title="עלילות פעילות" actions={g.architect?.active || !g.career ? <Btn size="sm" onClick={() => go('storylines')}>כל העלילות</Btn> : undefined}>
          {g.storylines.filter(x => x.status === 'active').length === 0 ? <Empty>העולם שקט כרגע.</Empty> : <ul className="space-y-2">{g.storylines.filter(x => x.status === 'active').map(x => <li key={x.id} className="text-sm"><button className="text-start w-full" onClick={() => go('storylines')}><div>{x.title}</div><div className="text-[11px] text-tx2">שלב: {x.stages[x.stage]} · לחץ {Math.round(x.pressure)}</div></button></li>)}</ul>}</Card>}
        <Card title="חדשות אחרונות (בדיוני)">
          {g.news.length === 0 ? <Empty>אין חדשות עדיין.</Empty> : <ul className="space-y-2">{g.news.slice(0, 5).map(n => <li key={n.id} className="text-sm"><div>{n.headline}</div><div className="text-[11px] text-tx2 flex gap-2"><span>{formatDate(n.date)}</span><Badge tone="mute">{outletNameFor(n)}</Badge></div></li>)}</ul>}
          <Btn size="sm" className="mt-3" onClick={() => go('media')}>מרכז החדשות</Btn></Card>
        <Card title="אמון ושירותים">
          {([['publicTrust', 'אמון הציבור'], ['intlRelations', 'יחסי חוץ'], ['healthcare', 'בריאות'], ['education', 'חינוך'], ['infrastructure', 'תשתיות'], ['socialCohesion', 'לכידות חברתית']] as const).map(([k, l]) => (
            <div key={k} className="mb-2"><div className="flex justify-between text-xs"><span>{l}</span></div><Bar value={i[k]} label={l} tone={tone(i[k])} /></div>))}</Card>
      </div>
    </div>
  </>)
}
