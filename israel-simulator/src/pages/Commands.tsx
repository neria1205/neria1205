import { useMemo, useState, type ReactNode } from 'react'
import { Briefcase, Globe2, Handshake, Landmark, Lock, Megaphone, Vote, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Modal, PageTitle } from '../components/ui'
import { Report } from '../components/Report'
import { changeReality, fireMinister, forceAdvance, restartSimulation, togglePause, dissolveKnesset } from '../engine/commands'
import {
  appointMinisterDirect, appointPmDirect, cancelElections, createCampaignPush, createCrisis, createPartyDirect, createScandal, dissolvePartyDirect, formGovernmentDirect,
  internationalDevelopment, replaceAllMinisters, setElectionDate, setLeaderDirect, setPartyCoalitionDirect, setPartyIdeology, setPartyPopularity, setPartySeats,
  setPublicSupport, setThreshold, shiftTime,
} from '../engine/omni'
import { mergeParties, moveMember, partyMembers, sortMksByListPosition, splitParty } from '../engine/members'
import { parseCommand, dryRun, type PlannedCommand } from '../engine/nlcommand'
import { go } from '../utils/useRoute'

type Cat = 'elections' | 'parties' | 'government' | 'knesset' | 'society' | 'world'
const CATS: { id: Cat; label: string; sub: string; icon: LucideIcon }[] = [{ id: 'elections', label: 'בחירות', sub: 'קיום בחירות, סקרים', icon: Vote }, { id: 'parties', label: 'מפלגות', sub: 'איחוד, פיצול, יצירה', icon: Handshake }, { id: 'government', label: 'ממשלה', sub: 'הרכבה, שרים, פיטורים', icon: Briefcase }, { id: 'knesset', label: 'כנסת', sub: 'הרכב, ועדות, ח"כים', icon: Landmark }, { id: 'society', label: 'חברה ותקשורת', sub: 'דעת קהל, שערוריות', icon: Megaphone }, { id: 'world', label: 'עולם והיסטוריה', sub: 'משברים, תאריך, אירועים', icon: Globe2 }]
const EXAMPLES = [
  'תן ליש עתיד 25 מנדטים ותחשב מחדש את חלוקת המנדטים',
  'הקם ממשלת אחדות בראשות גדי איזנקוט עם הדמוקרטים וישראל ביתנו',
  'החלף את כל שרי הממשלה',
  'ערוך בחירות חדשות בעוד שלושה חודשים',
  'צור משבר פוליטי בין ראש הממשלה לשר הביטחון',
  'קבע את אחוז החסימה ל-5',
]

function Box({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) { return <Card title={title}><div className="grid gap-2 min-w-0">{hint && <p className="text-[11px] text-tx2">{hint}</p>}{children}</div></Card> }
function Sel({ label, value, onChange, children, ph }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; ph: string }) {
  return <select aria-label={label} className="input" value={value} onChange={e => onChange(e.target.value)}><option value="">{ph}</option>{children}</select>
}

export default function Commands() {
  const { game: gate } = useGame()
  if (gate.career61 && !gate.architect?.active) return <Card title="פיקוד על העולם"><p className="text-sm" data-testid="commands-locked"><Lock size={13} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />פקודות ישירות על העולם (שינוי מושבים, יצירת משברים, החלפת שרים) זמינות רק במצב ארכיטקט. בקריירה משפיעים דרך תפקיד, חקיקה, שכנוע והחלטות.</p><Btn className="mt-2 min-h-[44px]" onClick={() => go('architect')}>למצב ארכיטקט</Btn></Card>
  return <CommandsBody />
}
function CommandsBody() {
  const { game: g, act, mutate, report } = useGame()
  const [cat, setCat] = useState<Cat>('elections')
  const [text, setText] = useState('')
  const [plan, setPlan] = useState<{ cmds: PlannedCommand[]; unrecognised: string[] } | null>(null)
  const [ask, setAsk] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<null | 'dissolve' | 'restart'>(null)
  const [f, setF] = useState<Record<string, string>>({})
  const [coChecks, setCoChecks] = useState<string[]>([])
  const set = (k: string) => (v: string) => setF(x => ({ ...x, [k]: v }))
  const v = (k: string, d = '') => f[k] ?? d
  const sim = g.phase === 'simulation'
  const parties = g.parties.filter(p => p.seats > 0)
  const allParties = g.parties
  const ministries = g.government.ministries.filter(m => m.active)
  const pols = useMemo(() => [...g.politicians].sort((a, b) => a.name.localeCompare(b.name, 'he')), [g.politicians])
  const ex = (fn: (s: typeof g) => string | void) => act(s => { const msg = fn(s); return { state: s, message: typeof msg === 'string' ? msg : 'בוצע.' } })
  const PartyOpts = ({ list = parties }: { list?: typeof parties }) => <>{list.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</>
  const PolOpts = () => <>{pols.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</>

  const preview = useMemo(() => (plan ? dryRun(g, plan.cmds) : null), [plan, g])
  const interpret = () => {
    const r = parseCommand(g, text)
    if (r.clarify) { setAsk(r.clarify); setPlan(null); return }
    setAsk(null)
    if (!r.commands.length) { setPlan(null); setAsk(r.unrecognised.length ? 'לא זיהיתי את הפקודה. אפשר לנסח אחרת, או להריץ אותה כ"שינוי מציאות חופשי" בלשונית עולם והיסטוריה.' : 'יש להקליד פקודה.'); return }
    setPlan({ cmds: r.commands, unrecognised: r.unrecognised })
  }
  const execute = () => {
    if (!plan) return
    const ok = act(s => { const msgs = plan.cmds.map(c => c.run(s)); return { state: s, message: msgs.join(' ') } })
    if (ok) { setPlan(null); setText('') }
  }
  const diff = preview && !preview.error ? Object.keys({ ...preview.before, ...preview.after }).map(id => ({ id, a: preview.before[id] ?? 0, b: preview.after[id] ?? 0 })).filter(d => d.a !== d.b).sort((x, y) => y.b - x.b) : []

  return (<>
    <PageTitle title="פקודות במאי · מרכז פיקוד" right={<span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/40">פעולות במאי</span>} sub="אתם האדריכלים של המציאות הפוליטית: כל פקודה מתבצעת כפי שהוגדרה, גם אם היא לא סבירה. המערכת מדמה את תגובת העולם, ולא מבטלת את הוראתכם." />
    <p className="text-xs rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/10 p-2 mb-3" data-testid="commands-note">כל הפקודות כאן הן <b>פעולות במאי</b>: מיידיות, ללא עלות פעולה או הון, מסומנות ביומן ובדוח החודשי, ואינן נספרות ליעדים ולהישגים. עקיפה ישירה מקפיאה את סגירת היעדים והישגים באותו חודש.</p>
    <Card title="פקודה בעברית חופשית" className="mb-4">
      <div className="grid gap-2 min-w-0">
        <textarea aria-label="פקודה בעברית" className="input" rows={3} placeholder="לדוגמה: תן ליש עתיד 25 מנדטים ותחשב מחדש את חלוקת המנדטים" value={text} onChange={e => { setText(e.target.value); setAsk(null) }} />
        <div className="flex gap-2 flex-wrap items-center">
          <Btn variant="primary" disabled={!text.trim()} onClick={interpret}>פרש פקודה</Btn>
          <span className="text-[11px] text-tx2">אפשר לשרשר כמה פקודות עם נקודה. לפני ביצוע תוצג תצוגה מקדימה.</span>
        </div>
        <div className="relative"><span className="pointer-events-none absolute left-0 inset-y-0 w-8 bg-gradient-to-r from-[#0b1120] to-transparent z-10" aria-hidden /><div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none]" data-testid="cmd-chips">{EXAMPLES.map(e => <button key={e} className="shrink-0 text-[11px] px-3 py-1 min-h-[44px] rounded-full border border-white/10 text-tx2 hover:text-tx" onClick={() => { setText(e); setAsk(null); setPlan(null) }}>{e}</button>)}</div></div>
        {ask && <div role="status" className="rounded-lg border border-warn/40 bg-warn/10 text-sm p-3">{ask}</div>}
      </div>
    </Card>
    <Modal open={!!plan} onClose={() => setPlan(null)} title="תצוגה מקדימה – אישור לפני ביצוע" wide>
      {plan && preview && <div className="grid gap-3 text-sm min-w-0">
        <ol className="space-y-1.5 list-decimal ps-5">{plan.cmds.map((c, i) => <li key={i}>{c.label} {c.major && <Badge tone="warn">שינוי משמעותי</Badge>}</li>)}</ol>
        {plan.unrecognised.length > 0 && <p className="text-xs text-warn">לא זוהה ולכן לא יבוצע: {plan.unrecognised.join(' | ')}</p>}
        {preview.error ? <div className="rounded-lg border border-bad/40 bg-bad/10 p-3">{preview.error}</div> : <>
          {diff.length > 0 && <div><div className="text-xs text-tx2 mb-1">שינוי במנדטים</div><div className="flex flex-wrap gap-1.5">{diff.map(d => <span key={d.id} className="text-xs px-2 py-1 rounded-md bg-white/5">{preview.names[d.id]}: <b className="num">{d.a}</b> ← <b className="num">{d.b}</b></span>)}</div></div>}
          <div className="text-xs text-tx2">מנדטים בקואליציה: <b className="num text-tx">{preview.coalitionBefore}</b> ← <b className="num text-tx">{preview.coalitionAfter}</b>{preview.coalitionAfter < 61 && <span className="text-warn"> · ללא רוב (תתקבל כממשלת מיעוט)</span>}</div>
        </>}
        <div className="flex gap-2 justify-end"><Btn onClick={() => setPlan(null)}>ביטול</Btn><Btn variant="primary" disabled={!!preview.error} onClick={execute}>בצע</Btn></div>
      </div>}
    </Modal>

    <div className="flex flex-wrap gap-4 mb-3 text-sm items-center">
      <label className="flex gap-2"><input type="checkbox" checked={g.settings.simulateOverrides} onChange={e => mutate(s => { s.settings.simulateOverrides = e.target.checked }, { silent: true })} />הפעל סימולציית תגובות העולם אחרי כל פקודה</label>
      <Badge tone="info">מצב: שליטה ישירה</Badge>
    </div>
    <div role="tablist" aria-label="קטגוריות פיקוד" className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4">{CATS.map(c => (
      <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)} className={`card p-3 flex items-center gap-3 text-start min-h-[64px] ${cat === c.id ? 'border-accent shadow-[0_0_12px_rgba(56,189,248,.35)]' : ''}`}>
        <span aria-hidden className="w-9 h-9 rounded-lg grid place-items-center text-lg bg-slate-800 border border-line shrink-0"><c.icon size={18} strokeWidth={1.75} /></span>
        <span className="min-w-0"><span className="block text-sm font-bold">{c.label}</span><span className="block text-[10px] text-tx2 leading-tight">{c.sub}</span></span></button>))}</div>

    {cat === 'elections' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="קביעת מנדטים" hint="המפלגה תקבל בדיוק את המספר, ושאר המנדטים יחולקו מחדש ביחס. חברי הכנסת עוברים בהתאם."><Sel label="מפלגה" ph="מפלגה…" value={v('seatP')} onChange={set('seatP')}><PartyOpts list={allParties} /></Sel>
        <input aria-label="מספר מנדטים" type="number" min={0} max={120} className="input num" value={v('seatN', '20')} onChange={e => set('seatN')(e.target.value)} />
        <Btn disabled={!v('seatP')} onClick={() => ex(s => setPartySeats(s, v('seatP'), +v('seatN', '20')))}>קבע מנדטים</Btn></Box>
      <Box title="אחוז חסימה" hint={`כעת: ${g.settings.threshold}%`}><input aria-label="אחוז חסימה" type="number" step={0.25} min={0} max={20} className="input num" value={v('thr', String(g.settings.threshold))} onChange={e => set('thr')(e.target.value)} /><Btn onClick={() => ex(s => { setThreshold(s, +v('thr', String(g.settings.threshold))); return 'אחוז החסימה עודכן.' })}>עדכן</Btn></Box>
      <Box title="מועד בחירות" hint={g.settings.electionDate ? `נקבעו ל-${g.settings.electionDate}` : 'לא נקבע מועד'}>
        <input aria-label="תאריך בחירות" type="date" className="input" value={v('eld')} onChange={e => set('eld')(e.target.value)} />
        <div className="flex gap-2 flex-wrap"><Btn disabled={!v('eld')} onClick={() => ex(s => { setElectionDate(s, v('eld')); return 'מועד הבחירות נקבע.' })}>קבע מועד</Btn><Btn disabled={!g.settings.electionDate} onClick={() => ex(s => { setElectionDate(s, null); return 'מועד הבחירות בוטל.' })}>בטל מועד</Btn></div></Box>
      <Box title="התחלה וביטול בחירות"><Btn variant="danger" disabled={g.phase === 'campaign'} onClick={() => setConfirm('dissolve')}>פזר את הכנסת ופתח בחירות</Btn>
        <Btn disabled={g.phase !== 'campaign' && !g.settings.electionDate} onClick={() => ex(s => { cancelElections(s); return 'הבחירות בוטלו.' })}>בטל בחירות</Btn>
        <Btn onClick={() => go('elections')}>עבור למסך הבחירות (הזנת תוצאות / סימולציה)</Btn></Box>
    </div>}

    {cat === 'parties' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="יצירת מפלגה"><input aria-label="שם מפלגה" className="input" placeholder="שם" value={v('np')} onChange={e => set('np')(e.target.value)} /><input aria-label="שם מנהיג" className="input" placeholder="מנהיג/ה (אופציונלי)" value={v('npl')} onChange={e => set('npl')(e.target.value)} />
        <input aria-label="מנדטים למפלגה חדשה" type="number" min={0} max={120} className="input num" value={v('nps', '0')} onChange={e => set('nps')(e.target.value)} />
        <Btn disabled={!v('np').trim()} onClick={() => ex(s => { createPartyDirect(s, { name: v('np'), leaderName: v('npl'), seats: +v('nps', '0') }); return `המפלגה "${v('np')}" נוצרה.` })}>צור</Btn></Box>
      <Box title="פירוק מפלגה"><Sel label="מפלגה לפירוק" ph="מפלגה…" value={v('dp')} onChange={set('dp')}><PartyOpts /></Sel><Btn variant="danger" disabled={!v('dp')} onClick={() => ex(s => { dissolvePartyDirect(s, v('dp')); return 'המפלגה פורקה.' })}>פרק</Btn></Box>
      <Box title="איחוד מפלגות"><Sel label="מפלגה א" ph="מפלגה א (נשמרת)…" value={v('ma')} onChange={set('ma')}><PartyOpts /></Sel><Sel label="מפלגה ב" ph="מפלגה ב (מתמזגת)…" value={v('mb')} onChange={set('mb')}><PartyOpts /></Sel>
        <input aria-label="שם חדש" className="input" placeholder="שם חדש (אופציונלי)" value={v('mn')} onChange={e => set('mn')(e.target.value)} />
        <Btn disabled={!v('ma') || !v('mb') || v('ma') === v('mb')} onClick={() => ex(s => { mergeParties(s, v('ma'), v('mb'), { name: v('mn') || undefined }); return 'המפלגות אוחדו.' })}>אחד</Btn></Box>
      <Box title="פיצול מפלגה" hint="הפלג מקבל את מספר חברי הכנסת שתבחרו (הבכירים פחות ראשונים)."><Sel label="מפלגה לפיצול" ph="מפלגה…" value={v('sp')} onChange={set('sp')}><PartyOpts /></Sel>
        <input aria-label="שם הפלג" className="input" placeholder="שם הפלג" value={v('spn')} onChange={e => set('spn')(e.target.value)} /><input aria-label="מנדטים לפלג" type="number" min={1} className="input num" value={v('sps', '2')} onChange={e => set('sps')(e.target.value)} />
        <Btn disabled={!v('sp') || !v('spn').trim()} onClick={() => ex(s => { const p = s.parties.find(x => x.id === v('sp'))!; const mem = partyMembers(s, p.id).sort((a, b) => b.originalListPosition - a.originalListPosition).filter(m => m.id !== p.leaderId).slice(0, +v('sps', '2')); const np = splitParty(s, { partyId: p.id, memberIds: mem.map(m => m.id), type: 'list', name: v('spn'), color: '#EC4899', coalition: 'same' }); return `${np.hebrewName}: ${np.seats} מנדטים.` })}>פצל</Btn></Box>
      <Box title="מנהיגות מפלגה"><Sel label="מפלגה" ph="מפלגה…" value={v('lp')} onChange={set('lp')}><PartyOpts list={allParties} /></Sel><Sel label="מנהיג חדש" ph="מנהיג…" value={v('ll')} onChange={set('ll')}><PolOpts /></Sel>
        <Btn disabled={!v('lp') || !v('ll')} onClick={() => ex(s => { setLeaderDirect(s, v('lp'), v('ll')); return 'המנהיג עודכן.' })}>מנה ליו"ר</Btn></Box>
      <Box title="אידיאולוגיה ומיקום"><Sel label="מפלגה" ph="מפלגה…" value={v('ip')} onChange={set('ip')}><PartyOpts list={allParties} /></Sel><input aria-label="אידיאולוגיה" className="input" placeholder="תיאור אידיאולוגיה" value={v('ii')} onChange={e => set('ii')(e.target.value)} />
        <label className="text-xs text-tx2">מיקום בספקטרום (0 שמאל – 100 ימין): <b className="num">{v('is', '50')}</b><input aria-label="ספקטרום" type="range" min={0} max={100} className="w-full" value={v('is', '50')} onChange={e => set('is')(e.target.value)} /></label>
        <Btn disabled={!v('ip')} onClick={() => ex(s => { setPartyIdeology(s, v('ip'), v('ii'), +v('is', '50')); return 'עודכן.' })}>עדכן</Btn></Box>
      <Box title="פופולריות"><Sel label="מפלגה" ph="מפלגה…" value={v('pp')} onChange={set('pp')}><PartyOpts list={allParties} /></Sel><input aria-label="אחוז תמיכה" type="number" min={0} max={100} className="input num" value={v('pv', '15')} onChange={e => set('pv')(e.target.value)} />
        <Btn disabled={!v('pp')} onClick={() => ex(s => { setPartyPopularity(s, v('pp'), +v('pv', '15')); return 'התמיכה עודכנה.' })}>קבע תמיכה</Btn></Box>
    </div>}

    {cat === 'government' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="מינוי / החלפת ראש ממשלה" hint="אפשר למנות כל אדם, גם מחוץ לקואליציה."><Sel label="ראש ממשלה חדש" ph="בחרו…" value={v('pm')} onChange={set('pm')}><PolOpts /></Sel><Btn disabled={!v('pm')} onClick={() => ex(s => appointPmDirect(s, v('pm')))}>מנה</Btn></Box>
      <Box title="הקמת ממשלה מיידית" hint="סמנו מפלגות קואליציה; ראש הממשלה ייבחר מבין הבאים (ברירת מחדל: יו&quot;ר הגדולה). מתקבל כממשלה מוקמת, גם בלי רוב.">
        <Sel label="ראש הממשלה" ph="ראש ממשלה (אופציונלי)…" value={v('fpm')} onChange={set('fpm')}><PolOpts /></Sel>
        <div className="flex flex-wrap gap-1.5">{parties.map(p => <label key={p.id} className={`text-xs px-2 py-1 rounded-md border cursor-pointer ${coChecks.includes(p.id) ? 'border-info bg-info/20' : 'border-white/10'}`}><input type="checkbox" className="sr-only" checked={coChecks.includes(p.id)} onChange={() => setCoChecks(c => c.includes(p.id) ? c.filter(x => x !== p.id) : [...c, p.id])} />{p.shortName} ({p.seats})</label>)}</div>
        <Btn variant="primary" disabled={!coChecks.length && !v('fpm')} onClick={() => ex(s => formGovernmentDirect(s, { primeMinisterId: v('fpm') || null, coalitionPartyIds: coChecks }))}>הקם ממשלה</Btn></Box>
      <Box title="החלפת כל השרים"><p className="text-xs text-tx2">כל התיקים יחולקו מחדש בין מפלגות הקואליציה ביחס למנדטים.</p><Btn variant="danger" onClick={() => ex(s => replaceAllMinisters(s))}>החלף את כל השרים</Btn><Btn onClick={() => go('government')}>עבור לבניית הקבינט</Btn></Box>
      <Box title="מינוי / פיטורי שר"><Sel label="משרד" ph="משרד…" value={v('mi')} onChange={set('mi')}>{ministries.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</Sel><Sel label="פוליטיקאי" ph="פוליטיקאי…" value={v('mw')} onChange={set('mw')}><PolOpts /></Sel>
        <div className="flex gap-2"><Btn disabled={!v('mi') || !v('mw')} onClick={() => ex(s => appointMinisterDirect(s, v('mi'), v('mw')))}>מנה</Btn><Btn variant="danger" disabled={!v('mi')} onClick={() => act(s => fireMinister(s, v('mi')))}>פטר</Btn></div></Box>
      <Box title="מעמד מפלגה בקואליציה"><Sel label="מפלגה" ph="מפלגה…" value={v('cp')} onChange={set('cp')}><PartyOpts /></Sel>
        <Sel label="מעמד" ph="מעמד…" value={v('cr', 'coalition')} onChange={set('cr')}><option value="coalition">קואליציה</option><option value="external">תמיכה חיצונית</option><option value="opposition">אופוזיציה</option></Sel>
        <Btn disabled={!v('cp') || !v('cr', 'coalition')} onClick={() => ex(s => { setPartyCoalitionDirect(s, v('cp'), v('cr', 'coalition') as 'coalition' | 'external' | 'opposition'); return 'המעמד עודכן.' })}>בצע</Btn></Box>
    </div>}

    {cat === 'knesset' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="העברת חבר כנסת בין סיעות"><Sel label="סיעה מקור" ph="סיעת מקור…" value={v('kf')} onChange={set('kf')}><PartyOpts /></Sel>
        <Sel label="חבר כנסת" ph="חבר/ת כנסת…" value={v('km')} onChange={set('km')}>{(v('kf') ? sortMksByListPosition(partyMembers(g, v('kf')), v('kf')) : []).map(m => <option key={m.id} value={m.id}>{m.fullName}</option>)}</Sel>
        <Sel label="סיעת יעד" ph="סיעת יעד…" value={v('kt')} onChange={set('kt')}><PartyOpts list={allParties} /></Sel>
        <Btn disabled={!v('km') || !v('kt') || v('kt') === v('kf')} onClick={() => ex(s => { moveMember(s, v('km'), v('kt')); return 'חבר הכנסת הועבר.' })}>העבר</Btn></Box>
      <Box title="כלים מתקדמים" hint="מפת הכנסת, מורדים, סיעות פנימיות, ועדות והצבעות אי-אמון נמצאים במסכי הכנסת, המפלגות והקואליציה.">
        <Btn onClick={() => go('knesset')}>הכנסת (120 חברים)</Btn><Btn onClick={() => go('parties')}>מפלגות וח"כים (ספרייה)</Btn><Btn onClick={() => go('coalition')}>קואליציה, מורדים והצבעת אי-אמון</Btn></Box>
    </div>}

    {cat === 'society' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="דעת קהל"><label className="text-xs text-tx2">תמיכה ציבורית בממשלה: <b className="num">{v('ps', String(Math.round(g.indicators.publicSupport)))}</b><input aria-label="תמיכה ציבורית" type="range" min={0} max={100} className="w-full" value={v('ps', String(Math.round(g.indicators.publicSupport)))} onChange={e => set('ps')(e.target.value)} /></label>
        <Btn onClick={() => ex(s => { setPublicSupport(s, +v('ps', String(Math.round(g.indicators.publicSupport)))); return 'דעת הקהל עודכנה.' })}>קבע</Btn></Box>
      <Box title="שערוריית תקשורת"><Sel label="מעורב" ph="מעורב/ת (אופציונלי)…" value={v('sc')} onChange={set('sc')}><PolOpts /></Sel><input aria-label="כותרת" className="input" placeholder="כותרת (אופציונלי)" value={v('sct')} onChange={e => set('sct')(e.target.value)} />
        <Btn onClick={() => ex(s => createScandal(s, { personId: v('sc') || null, text: v('sct') }))}>צור פרשה</Btn></Box>
      <Box title="קמפיין תקשורתי"><Sel label="מפלגה" ph="מפלגה…" value={v('cm')} onChange={set('cm')}><PartyOpts list={allParties} /></Sel><Btn disabled={!v('cm')} onClick={() => ex(s => { createCampaignPush(s, { partyId: v('cm') }); return 'הקמפיין הופעל.' })}>הפעל</Btn></Box>
      <Box title="תגובת ציבור / אירוע חברתי (חופשי)"><textarea aria-label="אירוע חברתי" className="input" rows={3} placeholder="לדוגמה: הפגנות ענק נגד הממשלה" value={v('sx')} onChange={e => set('sx')(e.target.value)} />
        <Btn disabled={!sim || v('sx').trim().length < 3} onClick={() => act(s => changeReality(s, v('sx'), 'reality'))}>בצע</Btn></Box>
    </div>}

    {cat === 'world' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
      <Box title="משבר פוליטי"><input aria-label="כותרת המשבר" className="input" placeholder="כותרת (אופציונלי)" value={v('cr1')} onChange={e => set('cr1')(e.target.value)} /><Btn onClick={() => ex(s => createCrisis(s, { title: v('cr1') }))}>צור משבר</Btn></Box>
      <Box title="התפתחות בינלאומית"><input aria-label="תיאור" className="input" placeholder="תיאור" value={v('in')} onChange={e => set('in')(e.target.value)} />
        <div className="flex gap-2"><Btn onClick={() => ex(s => { internationalDevelopment(s, v('in'), 10); return 'נוצרה התפתחות חיובית.' })}>חיובית</Btn><Btn variant="danger" onClick={() => ex(s => { internationalDevelopment(s, v('in'), -10); return 'נוצרה התפתחות שלילית.' })}>שלילית</Btn></div></Box>
      <Box title="זמן" hint={`התאריך כעת: ${g.currentDate}`}><input aria-label="חודשים" type="number" className="input num" value={v('tm', '3')} onChange={e => set('tm')(e.target.value)} />
        <div className="flex gap-2"><Btn onClick={() => ex(s => { shiftTime(s, Math.abs(+v('tm', '3'))); return 'הזמן קודם.' })}>קדימה</Btn><Btn onClick={() => ex(s => { shiftTime(s, -Math.abs(+v('tm', '3'))); return 'הזמן הוחזר.' })}>אחורה</Btn></div>
        <Btn disabled={!sim} onClick={() => act(s => forceAdvance(s))}>הרץ תור סימולציה (גם ללא החלטה)</Btn><Btn onClick={() => act(s => togglePause(s))}>{g.settings.paused ? 'בטל השהיה' : 'השהה סימולציה'}</Btn></Box>
      <Box title="חקיקה / שינוי כללים (חופשי)"><textarea aria-label="נוסח חקיקה" className="input" rows={3} placeholder="לדוגמה: חוק להפחתת מסים והגדלת השקעות בתשתיות" value={v('lg')} onChange={e => set('lg')(e.target.value)} />
        <Btn disabled={!sim || v('lg').trim().length < 3} onClick={() => act(s => changeReality(s, v('lg'), 'legislation'))}>העבר חוק</Btn></Box>
      <Box title="שינוי המציאות (חופשי)" hint="פרשנות מקומית ודטרמיניסטית; מילות מפתח לא מוכרות יגרמו להשפעה מוגבלת."><textarea aria-label="פקודה חופשית" className="input" rows={3} placeholder="לדוגמה: בצע מבצע צבאי נחרץ" value={v('rl')} onChange={e => set('rl')(e.target.value)} />
        <Btn disabled={!sim || v('rl').trim().length < 3} onClick={() => act(s => changeReality(s, v('rl'), 'reality'))}>בצע</Btn></Box>
      <Box title="מערכת"><Btn onClick={() => go('overview')}>הצג סטטוס מלא</Btn><Btn variant="danger" onClick={() => setConfirm('restart')}>אתחול סימולציה</Btn></Box>
    </div>}

    {report && report.overridden && <Card title={`תוצאות: ${report.eventTitle}`} className="mt-4"><Report r={report} game={g} /></Card>}
    <Confirm open={confirm === 'dissolve'} danger yes="פזר" text="לפזר את הכנסת ולפתוח קמפיין בחירות?" onNo={() => setConfirm(null)} onYes={() => { act(s => dissolveKnesset(s)); setConfirm(null); go('elections') }} />
    <Confirm open={confirm === 'restart'} danger yes="אתחל" text="לאתחל את הסימולציה? המשחק הנוכחי יוחלף במשחק חדש (שמירות קודמות נשארות)." onNo={() => setConfirm(null)} onYes={() => { act(s => restartSimulation(s)); setConfirm(null); go('overview') }} />
  </>)
}
