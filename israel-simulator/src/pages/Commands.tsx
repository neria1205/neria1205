import { useState, type ReactNode } from 'react'
import { useGame } from '../store/gameStore'
import { Btn, Card, Confirm, PageTitle } from '../components/ui'
import { Report } from '../components/Report'
import { appointMinisterCmd, changeReality, createParty, dissolveKnesset, fireMinister, forceAdvance, mergeParties, replacePrimeMinister, restartSimulation, setCoalition, splitParty, togglePause } from '../engine/commands'
import { go } from '../utils/useRoute'

function Box({ title, children }: { title: string; children: ReactNode }) { return <Card title={title}><div className="grid gap-2">{children}</div></Card> }

export default function Commands() {
  const { game: g, act, mutate, report } = useGame()
  const [pm, setPm] = useState(''); const [min, setMin] = useState(''); const [who, setWho] = useState('')
  const [cp, setCp] = useState(''); const [cr, setCr] = useState('co')
  const [np, setNp] = useState({ name: '', color: '#8B5CF6', seats: 3, from: '', leader: '' })
  const [mg, setMg] = useState({ a: '', b: '', name: '', color: '#6366F1' })
  const [sp, setSp] = useState({ id: '', seats: 2, name: '', color: '#EC4899' })
  const [leg, setLeg] = useState(''); const [real, setReal] = useState('')
  const [confirm, setConfirm] = useState<null | 'dissolve' | 'restart'>(null)
  const sim = g.phase === 'simulation'
  const parties = g.parties.filter(p => p.seats > 0)
  const ministries = g.government.ministries.filter(m => m.active)
  return (<>
    <PageTitle title="פקודות כל-יכול" sub="התערבות ישירה בכל שלב. השלכות הפקודות מדומות אלא אם כיבתם זאת בהגדרות." />
    <div className="flex flex-wrap gap-4 mb-4 text-sm">
      <label className="flex gap-2"><input type="checkbox" checked={g.settings.omnipotent} onChange={e => mutate(s => { s.settings.omnipotent = e.target.checked }, { silent: true })} />מצב כל-יכול (עוקף חסימות: מינוי מחוץ לקואליציה, אחוז חסימה)</label>
      <label className="flex gap-2"><input type="checkbox" checked={g.settings.simulateOverrides} onChange={e => mutate(s => { s.settings.simulateOverrides = e.target.checked }, { silent: true })} />דמה השלכות</label></div>
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="זמן וסימולציה">
        <Btn disabled={!sim} onClick={() => act(s => forceAdvance(s))}>קדם זמן (גם ללא החלטה)</Btn>
        <Btn onClick={() => act(s => togglePause(s))}>{g.settings.paused ? 'בטל השהיה' : 'השהה סימולציה'}</Btn>
        <Btn onClick={() => go('overview')}>הצג סטטוס מלא</Btn>
        <Btn variant="danger" onClick={() => setConfirm('restart')}>אתחול סימולציה</Btn></Box>
      <Box title="פיזור הכנסת"><p className="text-xs text-tx2">פותח קמפיין בחירות חדש.</p><Btn variant="danger" disabled={g.phase === 'campaign'} onClick={() => setConfirm('dissolve')}>פזר את הכנסת</Btn></Box>
      <Box title="החלפת ראש ממשלה"><select aria-label="ראש ממשלה חדש" className="input" value={pm} onChange={e => setPm(e.target.value)}><option value="">בחרו…</option>{g.politicians.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <Btn disabled={!pm || g.phase === 'election' || g.phase === 'campaign'} onClick={() => act(s => replacePrimeMinister(s, pm))}>החלף</Btn></Box>
      <Box title="מינוי / פיטורי שר"><select aria-label="משרד" className="input" value={min} onChange={e => setMin(e.target.value)}><option value="">משרד…</option>{ministries.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select aria-label="פוליטיקאי" className="input" value={who} onChange={e => setWho(e.target.value)}><option value="">פוליטיקאי…</option>{g.politicians.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <div className="flex gap-2"><Btn disabled={!min || !who} onClick={() => act(s => appointMinisterCmd(s, min, who, true))}>מנה</Btn><Btn variant="danger" disabled={!min} onClick={() => act(s => fireMinister(s, min))}>פטר</Btn></div></Box>
      <Box title="שינוי קואליציה"><select aria-label="מפלגה" className="input" value={cp} onChange={e => setCp(e.target.value)}><option value="">מפלגה…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.hebrewName}</option>)}</select>
        <select aria-label="מעמד" className="input" value={cr} onChange={e => setCr(e.target.value)}><option value="co">קואליציה</option><option value="ext">תמיכה חיצונית</option><option value="opp">אופוזיציה</option></select>
        <Btn disabled={!cp || g.phase === 'election' || g.phase === 'campaign'} onClick={() => act(s => cr === 'opp' ? setCoalition(s, cp, false) : setCoalition(s, cp, true, { external: cr === 'ext' }))}>בצע</Btn></Box>
      <Box title="יצירת מפלגה"><input aria-label="שם מפלגה" className="input" placeholder="שם" value={np.name} onChange={e => setNp({ ...np, name: e.target.value })} />
        <input aria-label="שם מנהיג" className="input" placeholder="מנהיג/ה" value={np.leader} onChange={e => setNp({ ...np, leader: e.target.value })} />
        <div className="flex gap-2 items-center"><input type="color" aria-label="צבע" className="h-10 w-14 bg-transparent" value={np.color} onChange={e => setNp({ ...np, color: e.target.value.toUpperCase() })} /><input type="number" aria-label="מנדטים" className="input num" min={0} max={30} value={np.seats} onChange={e => setNp({ ...np, seats: +e.target.value })} /></div>
        <select aria-label="מנדטים יילקחו מ" className="input" value={np.from} onChange={e => setNp({ ...np, from: e.target.value })}><option value="">מנדטים יילקחו מ…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.shortName} ({p.seats})</option>)}</select>
        <Btn onClick={() => act(s => createParty(s, { name: np.name, hebrewName: np.name, color: np.color, seats: np.seats, leaderName: np.leader, takeSeatsFrom: np.from || undefined }))}>צור</Btn></Box>
      <Box title="איחוד מפלגות"><select aria-label="מפלגה א" className="input" value={mg.a} onChange={e => setMg({ ...mg, a: e.target.value })}><option value="">מפלגה א…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.shortName}</option>)}</select>
        <select aria-label="מפלגה ב" className="input" value={mg.b} onChange={e => setMg({ ...mg, b: e.target.value })}><option value="">מפלגה ב…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.shortName}</option>)}</select>
        <input aria-label="שם חדש" className="input" placeholder="שם המפלגה המאוחדת" value={mg.name} onChange={e => setMg({ ...mg, name: e.target.value })} /><input type="color" aria-label="צבע מאוחד" className="h-10 w-14 bg-transparent" value={mg.color} onChange={e => setMg({ ...mg, color: e.target.value.toUpperCase() })} />
        <Btn disabled={!mg.a || !mg.b} onClick={() => act(s => mergeParties(s, mg.a, mg.b, mg.name, mg.color))}>אחד</Btn></Box>
      <Box title="פיצול מפלגה"><select aria-label="מפלגה לפיצול" className="input" value={sp.id} onChange={e => setSp({ ...sp, id: e.target.value })}><option value="">מפלגה…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.shortName} ({p.seats})</option>)}</select>
        <input aria-label="שם הפלג" className="input" placeholder="שם הפלג" value={sp.name} onChange={e => setSp({ ...sp, name: e.target.value })} /><div className="flex gap-2"><input aria-label="מנדטים לפלג" type="number" className="input num" min={1} value={sp.seats} onChange={e => setSp({ ...sp, seats: +e.target.value })} /><input type="color" aria-label="צבע הפלג" className="h-10 w-14 bg-transparent" value={sp.color} onChange={e => setSp({ ...sp, color: e.target.value.toUpperCase() })} /></div>
        <Btn disabled={!sp.id} onClick={() => act(s => splitParty(s, sp.id, sp.seats, sp.name, sp.color))}>פצל</Btn></Box>
      <Box title="העברת חקיקה"><textarea aria-label="נוסח חקיקה" className="input" rows={3} placeholder="לדוגמה: חוק להפחתת מסים והגדלת השקעות בתשתיות" value={leg} onChange={e => setLeg(e.target.value)} />
        <Btn disabled={g.phase !== 'simulation'} onClick={() => act(s => changeReality(s, leg, 'legislation')) && setLeg('')}>העבר חוק</Btn></Box>
      <Box title="שינוי המציאות הפוליטית (חופשי)"><textarea aria-label="פקודה חופשית" className="input" rows={3} placeholder="תארו כל שינוי: למשל 'בצע מבצע צבאי נחרץ' או 'הקם ועדת חקירה לשקיפות'" value={real} onChange={e => setReal(e.target.value)} />
        <Btn disabled={g.phase !== 'simulation'} onClick={() => act(s => changeReality(s, real, 'reality')) && setReal('')}>בצע</Btn><p className="text-[11px] text-tx2">הפרשנות מקומית ודטרמיניסטית; מילות מפתח לא מוכרות יגרמו להשפעה מוגבלת.</p></Box>
    </div>
    {report && report.overridden && <Card title={`תוצאות: ${report.eventTitle}`} className="mt-4"><Report r={report} game={g} /></Card>}
    <Confirm open={confirm === 'dissolve'} danger yes="פזר" text="לפזר את הכנסת ולפתוח קמפיין בחירות?" onNo={() => setConfirm(null)} onYes={() => { act(s => dissolveKnesset(s)); setConfirm(null); go('elections') }} />
    <Confirm open={confirm === 'restart'} danger yes="אתחל" text="לאתחל את הסימולציה? המשחק הנוכחי יוחלף במשחק חדש (שמירות קודמות נשארות)." onNo={() => setConfirm(null)} onYes={() => { act(s => restartSimulation(s)); setConfirm(null); go('overview') }} />
  </>)
}
