import CareerStudio from './CareerStudio'
import ChaosDrawer from '../components/ChaosDrawer'
import { lazy, Suspense, useMemo, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty, PageTitle, Tabs, Field } from '../components/ui'
import { go } from '../utils/useRoute'
import { Flag, Gavel, Landmark, Network, ShieldAlert, Terminal, Users, type LucideIcon } from 'lucide-react'
import { partyMembers, sortMksByListPosition } from '../engine/members'

const Commands = lazy(() => import('./Commands'))

import { C24 } from '../engine/cabinet24'
const DOMAIN_OPTS: [string, string][] = C24.domains.map(d => [d.id, d.name])
type FieldDef = { k: string; label: string; t: 'party' | 'person' | 'ministry' | 'num' | 'text' | 'bool' | 'sel' | 'multi' | 'parties' | 'members'; opts?: [string, string][]; opt?: boolean }
type OpDef = { op: string; label: string; fields: FieldDef[]; hint?: string }
const TOPICS: [string, string][] = [['economy', 'כלכלה'], ['security', 'ביטחון'], ['religion', 'דת ומדינה'], ['judiciary', 'משפט'], ['society', 'חברה']]
const KINDS: [string, string][] = [['war', 'מלחמה / הסלמה'], ['economic_crisis', 'משבר כלכלי'], ['scandal', 'פרשה'], ['disaster', 'אסון טבע'], ['protest', 'מחאה'], ['diplomatic', 'פריצת דרך דיפלומטית']]
const INTENSITY: [string, string][] = [['1', 'נמוכה'], ['2', 'בינונית'], ['3', 'גבוהה']]

const DIRECT: { group: string; ops: OpDef[] }[] = [
  { group: 'מנדטים וחוקי עולם', ops: [
    { op: 'setPartySeats', label: 'קבע מנדטים למפלגה', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }, { k: 'n', label: 'מנדטים', t: 'num' }] },
    { op: 'setRule', label: 'שנה חוק עולם', hint: 'מפתחות: threshold (אחוז חסימה), termYears, campaignWeeks, budgetDeadlineMonths, norwegianLaw (true/false)', fields: [{ k: 'key', label: 'חוק', t: 'sel', opts: [['threshold', 'אחוז חסימה'], ['termYears', 'שנות כהונה'], ['campaignWeeks', 'שבועות קמפיין'], ['budgetDeadlineMonths', 'חודשים לאישור תקציב'], ['norwegianLaw', 'חוק נורבגי (כן/לא)']] }, { k: 'value', label: 'ערך', t: 'text' }] },
    { op: 'addBasicLaw', label: 'הוסף חוק יסוד', fields: [{ k: 'text', label: 'נוסח קצר', t: 'text' }] },
    { op: 'setElectionDate', label: 'קבע מועד בחירות', fields: [{ k: 'date', label: 'תאריך (YYYY-MM-DD, ריק = ביטול)', t: 'text', opt: true }] },
  ] },
  { group: 'מצב העולם', ops: [
    { op: 'setPopularity', label: 'סקרים של מפלגה', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }, { k: 'pct', label: 'אחוז', t: 'num' }] },
    { op: 'setIndicator', label: 'מדד לאומי', fields: [{ k: 'key', label: 'מדד', t: 'sel', opts: [['publicSupport', 'תמיכה ציבורית'], ['publicTrust', 'אמון ציבורי'], ['economyCondition', 'מצב כלכלי'], ['securityCondition', 'מצב ביטחוני'], ['coalitionStability', 'יציבות קואליציה'], ['governmentPerformance', 'ביצועי ממשלה'], ['intlRelations', 'יחסי חוץ'], ['socialCohesion', 'לכידות חברתית']] }, { k: 'value', label: 'ערך 0–100', t: 'num' }] },
    { op: 'setEconomy', label: 'נתון כלכלי', fields: [{ k: 'key', label: 'נתון', t: 'sel', opts: [['gdpGrowth', 'צמיחה'], ['inflation', 'אינפלציה'], ['unemployment', 'אבטלה'], ['deficit', 'גירעון'], ['debt', 'חוב'], ['defenseSpend', 'הוצאות ביטחון'], ['costOfLiving', 'יוקר מחיה']] }, { k: 'value', label: 'ערך', t: 'num' }] },
  ] },
  { group: 'מפלגות', ops: [
    { op: 'createParty', label: 'הקם מפלגה', fields: [{ k: 'name', label: 'שם', t: 'text' }, { k: 'leaderName', label: 'יו"ר', t: 'text', opt: true }, { k: 'seats', label: 'מנדטים', t: 'num', opt: true }] },
    { op: 'deleteParty', label: 'מחק מפלגה', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }] },
    { op: 'mergeParties', label: 'איחוד מפלגות', fields: [{ k: 'keepId', label: 'נשארת', t: 'party' }, { k: 'absorbId', label: 'נבלעת', t: 'party' }, { k: 'name', label: 'שם חדש', t: 'text', opt: true }] },
    { op: 'splitParty', label: 'פיצול מפלגה', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }, { k: 'memberIds', label: 'הפורשים', t: 'members' }, { k: 'name', label: 'שם הסיעה החדשה', t: 'text' }] },
    { op: 'setLeader', label: 'החלף יו"ר', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }, { k: 'personId', label: 'יו"ר חדש', t: 'person' }] },
    { op: 'setIdeology', label: 'שנה אידיאולוגיה', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }, { k: 'ideology', label: 'אידיאולוגיה', t: 'text' }, { k: 'spectrum', label: 'ימין–שמאל 0–100', t: 'num', opt: true }] },
  ] },
  { group: 'ממשלה', ops: [
    { op: 'appointPm', label: 'החלף ראש ממשלה', fields: [{ k: 'personId', label: 'ראש ממשלה', t: 'person' }] },
    { op: 'formGovernment', label: 'הקם ממשלה', fields: [{ k: 'pmId', label: 'ראש ממשלה', t: 'person', opt: true }, { k: 'coalitionPartyIds', label: 'מפלגות הקואליציה', t: 'parties' }] },
    { op: 'appointMinister', label: 'מנה שר', fields: [{ k: 'ministryId', label: 'משרד', t: 'ministry' }, { k: 'personId', label: 'שר', t: 'person' }] },
    { op: 'dismissMinister', label: 'פטר שר', fields: [{ k: 'ministryId', label: 'משרד', t: 'ministry' }] },
    { op: 'createMinistry', label: 'צור משרד', fields: [{ k: 'name', label: 'שם', t: 'text' }] },
    { op: 'renameMinistry', label: 'שנה שם משרד', fields: [{ k: 'ministryId', label: 'משרד', t: 'ministry' }, { k: 'name', label: 'שם חדש', t: 'text' }] },
    { op: 'mergeMinistries', label: 'איחוד משרדים', fields: [{ k: 'fromId', label: 'משרד נבלע', t: 'ministry' }, { k: 'intoId', label: 'משרד קולט', t: 'ministry' }] },
    { op: 'abolishMinistry', label: 'פרק משרד', fields: [{ k: 'ministryId', label: 'משרד', t: 'ministry' }] },
    { op: 'assignDomain', label: 'שייך משרד לתחום בקבינט (24)', fields: [{ k: 'ministryId', label: 'משרד', t: 'ministry' }, { k: 'domain', label: 'תחום', t: 'sel', opts: DOMAIN_OPTS }] },
    { op: 'setDomainScore', label: 'קבע ציון משרד (0–100)', fields: [{ k: 'domain', label: 'תחום', t: 'sel', opts: DOMAIN_OPTS }, { k: 'value', label: 'ציון', t: 'num' }] },
    { op: 'setCabinetSize', label: 'גודל הממשלה', fields: [{ k: 'mode', label: 'מצב', t: 'sel', opts: [['full', '24 משרדים'], ['merged', 'מצומצמת']] }] },
  ] },
  { group: 'דמויות', ops: [
    { op: 'createCharacter', label: 'צור דמות', fields: [{ k: 'name', label: 'שם', t: 'text' }, { k: 'partyId', label: 'מפלגה', t: 'party', opt: true }, { k: 'ambitions', label: 'שאיפה', t: 'text', opt: true }] },
    { op: 'editCharacter', label: 'ערוך דמות', fields: [{ k: 'personId', label: 'דמות', t: 'person' }, { k: 'loyalty', label: 'נאמנות', t: 'num', opt: true }, { k: 'popularity', label: 'פופולריות', t: 'num', opt: true }, { k: 'influence', label: 'השפעה', t: 'num', opt: true }, { k: 'leadership', label: 'מנהיגות', t: 'num', opt: true }, { k: 'ambitions', label: 'שאיפה', t: 'text', opt: true }, { k: 'name', label: 'שם חדש', t: 'text', opt: true }] },
    { op: 'moveCharacter', label: 'העבר דמות בין מפלגות', fields: [{ k: 'personId', label: 'דמות', t: 'person' }, { k: 'partyId', label: 'מפלגה', t: 'party' }] },
    { op: 'fictionalize', label: 'הפוך דמות אמיתית לבדיונית', fields: [{ k: 'personId', label: 'דמות', t: 'person' }, { k: 'name', label: 'שם חדש (ריק = מחולל)', t: 'text', opt: true }] },
    { op: 'generateCharacter', label: 'מחולל דמויות: ח״כ חדש במפלגה', fields: [{ k: 'partyId', label: 'מפלגה', t: 'party' }] },
    { op: 'removeCharacter', label: 'הסר דמות', fields: [{ k: 'personId', label: 'דמות', t: 'person' }] },
    { op: 'setRelationship', label: 'קבע יחסים', fields: [{ k: 'a', label: 'דמות א', t: 'person' }, { k: 'b', label: 'דמות ב', t: 'person' }, { k: 'value', label: 'יחסים −100..100', t: 'num' }] },
  ] },
]
const INJECT: OpDef[] = [
  { op: 'injectBill', label: 'חוק', hint: 'ההצעה נכנסת להליך בקריאה שבחרתם; הכנסת מצביעה לפי הלוגיקה שלה ואי אפשר להכריע.', fields: [{ k: 'topic', label: 'נושא', t: 'sel', opts: TOPICS }, { k: 'title', label: 'כותרת (אופציונלי)', t: 'text', opt: true }, { k: 'sponsorId', label: 'יוזם', t: 'person', opt: true }, { k: 'stage', label: 'שלב', t: 'sel', opts: [['proposed', 'קריאה ראשונה'], ['committee', 'ועדה'], ['final', 'קריאה שנייה ושלישית']] }] },
  { op: 'injectEvent', label: 'אירוע', hint: 'מגדירים סוג, עוצמה, משך וגורמים. ההסלמה וההכרעה נקבעות בסימולציה.', fields: [{ k: 'kind', label: 'סוג', t: 'sel', opts: KINDS }, { k: 'intensity', label: 'עוצמה', t: 'sel', opts: INTENSITY }, { k: 'durationMonths', label: 'משך (חודשים)', t: 'num' }, { k: 'partyIds', label: 'מפלגות מעורבות', t: 'parties', opt: true }, { k: 'title', label: 'כותרת', t: 'text', opt: true }] },
  { op: 'injectCharacter', label: 'דמות', hint: 'הדמות נכנסת לעולם ופועלת לפי התכונות והשאיפות שלה.', fields: [{ k: 'name', label: 'שם', t: 'text' }, { k: 'partyId', label: 'מפלגה', t: 'party' }, { k: 'drive', label: 'שאיפה', t: 'sel', opts: [['leader', 'להוביל'], ['minister', 'להיות שר'], ['rebel', 'מורד/ת'], ['none', 'ללא']] }] },
  { op: 'injectStoryline', label: 'שרשרת עלילה', hint: 'שרשרת אירועים מקושרים שהתפתחותם מדומה.', fields: [{ k: 'chain', label: 'אירועים בשרשרת (2–4)', t: 'multi', opts: KINDS }, { k: 'intensity', label: 'עוצמה', t: 'sel', opts: INTENSITY }, { k: 'spacingMonths', label: 'רווח בין אירועים (חודשים)', t: 'num' }] },
]

function OpForm({ def, run }: { def: OpDef; run: (op: Record<string, unknown>, label: string) => void }) {
  const { game: g } = useGame()
  const [f, setF] = useState<Record<string, string | string[]>>({})
  const parties = g.parties.filter(p => p.seats > 0 || def.op === 'createCharacter')
  const pols = useMemo(() => [...g.politicians].sort((a, b) => a.name.localeCompare(b.name, 'he')), [g.politicians])
  const set = (k: string, v: string | string[]) => setF(x => ({ ...x, [k]: v }))
  const toggle = (k: string, v: string) => { const cur = (f[k] as string[]) ?? []; set(k, cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v]) }
  const submit = () => {
    const op: Record<string, unknown> = { op: def.op }
    for (const fd of def.fields) {
      const raw = f[fd.k]
      if (raw === undefined || raw === '' || (Array.isArray(raw) && !raw.length)) { if (fd.opt) { if (fd.k === 'date') op.date = null; if (fd.k === 'partyId' && def.op === 'createCharacter') op.partyId = null; continue } ; if (fd.k === 'date') { op.date = null; continue } ; return run({ op: def.op, __missing: fd.label }, '') }
      op[fd.k] = fd.t === 'num' ? Number(raw) : fd.t === 'multi' || fd.t === 'parties' || fd.t === 'members' ? raw : raw
    }
    // op-specific shaping
    if (def.op === 'editCharacter') { const { op: o, personId, ...rest } = op; op.op = o; op.patch = rest; for (const k of Object.keys(rest)) delete op[k]; op.personId = personId }
    if (def.op === 'setRule') { const v = String(op.value); op.value = v === 'true' ? true : v === 'false' ? false : Number(v) }
    if (def.op === 'injectEvent' || def.op === 'injectStoryline') op.intensity = Number(op.intensity)
    if (def.op === 'createCharacter' && !('partyId' in op)) op.partyId = null
    if (def.op === 'injectBill' && !op.sponsorId) op.sponsorId = null
    run(op, def.label)
  }
  return (
    <div className="grid gap-2">
      {def.hint && <p className="text-[11px] text-tx2">{def.hint}</p>}
      {def.fields.map(fd => (
        <Field key={fd.k} label={fd.label}>
          {fd.t === 'party' && <select className="input" aria-label={fd.label} value={(f[fd.k] as string) ?? ''} onChange={e => set(fd.k, e.target.value)}><option value="">בחרו…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</select>}
          {fd.t === 'person' && <select className="input" aria-label={fd.label} value={(f[fd.k] as string) ?? ''} onChange={e => set(fd.k, e.target.value)}><option value="">בחרו…</option>{pols.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          {fd.t === 'ministry' && <select className="input" aria-label={fd.label} value={(f[fd.k] as string) ?? ''} onChange={e => set(fd.k, e.target.value)}><option value="">בחרו…</option>{g.government.ministries.filter(m => m.active).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
          {fd.t === 'sel' && <select className="input" aria-label={fd.label} value={(f[fd.k] as string) ?? ''} onChange={e => set(fd.k, e.target.value)}><option value="">בחרו…</option>{fd.opts!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
          {(fd.t === 'num' || fd.t === 'text') && <input className="input" aria-label={fd.label} inputMode={fd.t === 'num' ? 'decimal' : undefined} value={(f[fd.k] as string) ?? ''} onChange={e => set(fd.k, e.target.value)} />}
          {fd.t === 'parties' && <div className="flex flex-wrap gap-1.5">{g.parties.filter(p => p.seats > 0).map(p => <button key={p.id} type="button" aria-pressed={((f[fd.k] as string[]) ?? []).includes(p.id)} className={`chip ${((f[fd.k] as string[]) ?? []).includes(p.id) ? 'bg-accent/20 border-accent' : ''}`} onClick={() => toggle(fd.k, p.id)}>{p.shortName}</button>)}</div>}
          {fd.t === 'multi' && <div className="flex flex-wrap gap-1.5">{fd.opts!.map(([v, l]) => <button key={v} type="button" aria-pressed={((f[fd.k] as string[]) ?? []).includes(v)} className={`chip ${((f[fd.k] as string[]) ?? []).includes(v) ? 'bg-accent/20 border-accent' : ''}`} onClick={() => toggle(fd.k, v)}>{l}</button>)}</div>}
          {fd.t === 'members' && <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">{(f.partyId ? sortMksByListPosition(partyMembers(g, f.partyId as string), f.partyId as string) : []).map(m => <button key={m.id} type="button" aria-pressed={((f[fd.k] as string[]) ?? []).includes(m.id)} className={`chip ${((f[fd.k] as string[]) ?? []).includes(m.id) ? 'bg-accent/20 border-accent' : ''}`} onClick={() => toggle(fd.k, m.id)}>{m.fullName}</button>)}{!f.partyId && <span className="text-xs text-tx2">בחרו מפלגה קודם</span>}</div>}
        </Field>
      ))}
      <Btn variant="primary" onClick={submit}>בצע</Btn>
    </div>
  )
}

export function DirectorExplainer() {
  return <Card title="פעולות במאי ופעולות משחק" className="border-fuchsia-400/30" pad><div data-testid="director-explainer" className="grid sm:grid-cols-2 gap-3 text-xs">
    <div className="rounded-lg bg-white/5 p-2"><b className="block mb-1">פעולת משחק (דף "החודש")</b><ul className="list-disc ps-4 space-y-0.5 text-tx2"><li>עולה פעולה מתוך 5 בחודש, ולעיתים הון פוליטי</li><li>יש סיכוי, והעולם מגיב לפי הסיבות</li><li>נספרת ליעדים ולהישגים</li></ul></div>
    <div className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/10 p-2"><b className="block mb-1">פעולת במאי (כאן)</b><ul className="list-disc ps-4 space-y-0.5 text-tx2"><li>ללא עלות וללא סיכון: עקיפה ישירה או הזרקה</li><li>מסומנת ביומן ובדוח החודשי כ"פעולת במאי"</li><li>לא נספרת להישגים. עקיפה ישירה מקפיאה את סגירת יעדים והישגים באותו חודש</li></ul></div></div></Card>
}

type Tab = 'direct' | 'inject' | 'auto' | 'free' | 'scen'
function ArchitectInner() {
  const { game: g, architect, architectOp, enterArchitect, exitArchitect, undo, redo, toast, saveScenario, branchFrom, compareWith, startFromScenario, saves } = useGame()
  const [cmp, setCmp] = useState<ReturnType<typeof compareWith>>(null)
  const [tab, setTab] = useState<Tab>('direct')
  const [group, setGroup] = useState(DIRECT[0].group)
  const [opSel, setOpSel] = useState<string>('')
  const [injSel, setInjSel] = useState('injectEvent')
  const [scName, setScName] = useState('')
  const [brName, setBrName] = useState('')
  const a = g.architect
  const [adv, setAdv] = useState(false)
  if (a?.active && g.career61 && !adv) return <CareerStudio onAdvanced={() => setAdv(true)} />
  if (!a?.active) return (
    <div className="space-y-3">
      <PageTitle title="כלי במאי · ארכיטקט" sub="עריכה ישירה של העולם והזרקת אירועים, חוקים ודמויות" />
      <DirectorExplainer />
      <Card><p className="text-sm text-tx2 mb-3">הכניסה משהה את הסימולציה. כל פעולה נרשמת ביומן כ"ארכיטקט", ואפשר לבטל ולחזור על פעולות בתוך ההפעלה.</p><Btn variant="primary" onClick={enterArchitect}>כניסה למצב ארכיטקט</Btn></Card>
    </div>
  )
  const run = (op: Record<string, unknown>, label: string) => {
    if ('__missing' in op) { toast('error', `חסר שדה: ${String(op.__missing)}`); return }
    architectOp(op, label)
  }
  const grp = DIRECT.find(x => x.group === group)!
  const opDef = grp.ops.find(o => o.op === opSel) ?? grp.ops[0]
  const injDef = INJECT.find(o => o.op === injSel)!
  const chars = [...g.politicians].filter(p => p.partyId).sort((x, y) => y.influence - x.influence).slice(0, 40)
  const scenarios = saves.filter(s => s.kind === 'scenario')
  return (
    <div className="space-y-3">
      <PageTitle title="כלי במאי · ארכיטקט" sub={`${a.ops} פעולות במאי · ${a.overrides} עקיפות · הסימולציה מושהית`} />
      <DirectorExplainer />
      <Card pad>
        <div className="flex flex-wrap gap-2 items-center">
          <Btn size="sm" disabled={!architect.undo} onClick={undo}>↶ בטל ({architect.undo})</Btn>
          <Btn size="sm" disabled={!architect.redo} onClick={redo}>↷ חזור ({architect.redo})</Btn>
          <label className="flex items-center gap-1.5 text-xs"><span className="text-tx2">השלכות:</span>
            <select className="input" aria-label="הגדרת תוצאות" value={g.settings.simulateOverrides ? 'CONSEQUENTIAL' : 'FREE'} onChange={e => architectOp({ op: 'setConsequence', mode: e.target.value }, 'תוצאות')}><option value="CONSEQUENTIAL">תוצאתי – העולם מגיב</option><option value="FREE">חופשי – בלי תגובה</option></select></label>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Btn size="sm" variant="primary" onClick={() => exitArchitect(true)}>צא והמשך סימולציה</Btn>
          <Btn size="sm" onClick={() => exitArchitect(false)}>צא והישאר בהשהיה</Btn>
        </div>
      </Card>
      <Tabs tabs={[{ id: 'direct', label: 'שליטה ישירה' }, { id: 'inject', label: 'הזרקה' }, { id: 'auto', label: 'אוטונומיה' }, { id: 'free', label: 'פקודות חופשיות' }, { id: 'scen', label: 'תרחישים' }]} value={tab} onChange={setTab} />
      {tab === 'direct' && <Card title="שליטה ישירה – מיושמת מיד ונרשמת כעקיפה">
        <div className="flex flex-wrap gap-1.5 mb-3">{DIRECT.map(x => <button key={x.group} className={`chip ${x.group === group ? 'bg-accent/20 border-accent' : ''}`} onClick={() => { setGroup(x.group); setOpSel('') }}>{x.group}</button>)}</div>
        <Field label="פעולה"><select className="input" aria-label="פעולה" value={opDef.op} onChange={e => setOpSel(e.target.value)}>{grp.ops.map(o => <option key={o.op} value={o.op}>{o.label}</option>)}</select></Field>
        <div className="mt-3" key={opDef.op}><OpForm def={opDef} run={run} /></div>
      </Card>}
      {tab === 'inject' && <Card title="הזרקה ללא שליטה – העולם מחליט על התוצאה">
        <p className="text-xs text-tx2 mb-2">אין אפשרות לקבוע תוצאה להזרקה. כדי לכפות תוצאה יש להשתמש ב"שליטה ישירה" על המצב שנוצר (וזה יירשם כעקיפה).</p>
        <div className="flex flex-wrap gap-1.5 mb-3">{INJECT.map(o => <button key={o.op} className={`chip ${o.op === injSel ? 'bg-accent/20 border-accent' : ''}`} onClick={() => setInjSel(o.op)}>{o.label}</button>)}</div>
        <div key={injDef.op}><OpForm def={injDef} run={run} /></div>
      </Card>}
      {tab === 'auto' && <Card title="אוטונומיית דמויות (קיימת רק במצב ארכיטקט)">
        <p className="text-xs text-tx2 mb-2">אוטונומי: פועל לבד. מכוון: פועל לבד בגבולות היעד/ההגבלות. בשליטת שחקן: לא יפעל מעצמו.</p>
        <ul className="space-y-2">{chars.map(p => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm border-b border-line/50 pb-2">
            <b className="flex-1 min-w-[8rem]">{p.name}</b><span className="text-xs text-tx2">{g.parties.find(x => x.id === p.partyId)?.shortName}</span>
            <select className="input" aria-label={`אוטונומיה של ${p.name}`} value={p.autonomy === 'off' ? 'player' : p.autonomy ?? 'auto'} onChange={e => architectOp({ op: 'setAutonomy', personId: p.id, autonomy: e.target.value }, 'אוטונומיה')}><option value="auto">אוטונומי</option><option value="directed">מכוון</option><option value="player">בשליטת שחקן</option></select>
          </li>))}</ul>
      </Card>}
      {tab === 'free' && <Suspense fallback={<Empty>טוען…</Empty>}><Commands /></Suspense>}
      {tab === 'scen' && <div className="space-y-3">
        <Card title="עורך תרחישים">
          <p className="text-xs text-tx2 mb-2">שומר את העולם הנוכחי כתרחיש פתיחה לשימוש חוזר.</p>
          <div className="flex gap-2"><input className="input flex-1" aria-label="שם תרחיש" placeholder="שם התרחיש" value={scName} onChange={e => setScName(e.target.value)} /><Btn variant="primary" onClick={() => { void saveScenario(scName); setScName('') }}>שמור תרחיש</Btn></div>
          {scenarios.length === 0 ? <Empty>אין תרחישים שמורים.</Empty> : <ul className="mt-3 space-y-2">{scenarios.map(s => <li key={s.id} className="flex items-center gap-2 text-sm"><b className="flex-1">{s.name}</b><span className="text-xs text-tx2">{s.date}</span><Btn size="sm" onClick={() => void startFromScenario(s.id)}>התחל ממנו</Btn></li>)}</ul>}
        </Card>
        <Card title="צירי זמן חלופיים">
          <p className="text-xs text-tx2 mb-2">מסתעפים לשמירה חדשה ועצמאית מהמצב הנוכחי או מנקודה קודמת בהפעלה הזו.</p>
          <input className="input w-full mb-2" aria-label="שם הענף" placeholder="שם הענף" value={brName} onChange={e => setBrName(e.target.value)} />
          <Btn size="sm" variant="primary" onClick={() => void branchFrom('now', brName)}>הסתעף מהמצב הנוכחי</Btn>
          {architect.points.length > 0 && <ul className="mt-3 space-y-1.5">{architect.points.map((p, i) => <li key={i} className="flex items-center gap-2 text-sm"><Badge tone="mute">{i + 1}</Badge><span className="flex-1">לפני: {p.label}</span><span className="text-xs text-tx2">{p.date}</span><Btn size="sm" onClick={() => setCmp(compareWith(i))} data-testid={`whatif-${i}`}>השווה</Btn><Btn size="sm" onClick={() => void branchFrom(i, brName)}>הסתעף</Btn></li>)}</ul>}
          {cmp && <div className="mt-3 rounded-xl border border-line p-3 grid gap-2 text-xs" data-testid="whatif-diff"><b>מה היה אילו: {cmp.from} מול {cmp.to}</b><p>ראש ממשלה: {cmp.pm.a} ← {cmp.pm.b}</p>{cmp.seats.length === 0 ? <p className="text-tx2">אין הבדל במנדטים.</p> : <ul className="grid gap-0.5">{cmp.seats.map(r => <li key={r.party} className="flex justify-between"><span>{r.party}</span><b className="num" dir="ltr">{r.a} → {r.b}</b></li>)}</ul>}<ul className="grid gap-0.5 text-tx2">{cmp.metrics.map(r => <li key={r.label} className="flex justify-between"><span>{r.label}</span><b className="num" dir="ltr">{r.a} → {r.b}</b></li>)}</ul></div>}
        </Card>
        <Card title="יומן ארכיטקט"><ul className="text-sm space-y-1">{(g.log ?? []).filter(l => l.source === 'architect').slice(-15).reverse().map(l => <li key={l.seq}><span className="text-xs text-tx2">{l.date}</span> {l.text}</li>)}</ul></Card>
      </div>}
    </div>
  )
}

const MODULES: [string, string, string, LucideIcon][] = [['nation', 'כלכלה וביטחון', 'מדדים, תקציב ואיומים', ShieldAlert], ['politicians', 'פוליטיקאים', `דמויות ומעברי סיעה`, Users], ['politics', 'פוליטיקה ועלילות', 'משברים, אירועים וניתוח', Network], ['legislation', 'חקיקה וועדות', 'הצעות חוק, הצבעות וועדות', Gavel], ['parties', 'מפלגות וח"כים', 'שם, צבע, מושבים ופיצול', Flag], ['government', 'ממשלה, כנסת ובחירות', 'קואליציה, רה"מ ותוצאות', Landmark]]
/** The Architect hub: six balanced editing modules + the free-text command center; the old studio / inject / scenario tools stay one tap away. */
export default function Architect() {
  const { game: g } = useGame(); const on = !!g.architect?.active
  return (<div className="grid gap-3 pb-24">
    {on && <ChaosDrawer />}
    {on && <section className="grid gap-2" data-testid="arch-hub" aria-label="מודולי עריכת עולם"><h2 className="text-sm font-extrabold flex items-center gap-2"><span className="w-1 h-5 rounded bg-amber-500" aria-hidden />עריכת עולם</h2>
      <div className="grid grid-cols-2 gap-2">{MODULES.map(([id, t, sub, I]) => <button key={id} type="button" data-testid={`arch-mod-${id}`} onClick={() => go(id)} className="card min-h-[84px] p-3 text-start border-amber-500/40 flex items-start justify-between gap-2"><span className="grid gap-1 min-w-0"><b className="text-sm leading-tight">{t}</b><span className="text-[11px] text-tx2 leading-snug">{sub}</span></span><I size={22} strokeWidth={1.75} className="text-amber-400 shrink-0" aria-hidden /></button>)}</div>
      <button type="button" data-testid="arch-commands-card" onClick={() => go('commands')} className="card min-h-[64px] p-3 text-start border-sky-400/50 flex items-center justify-between gap-2"><span className="grid gap-0.5"><b className="text-sm">פקודות במאי · עברית חופשית</b><span className="text-[11px] text-tx2">שליטה ישירה או סימולציית תגובות</span></span><Terminal size={22} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden /></button></section>}
    <details className="card p-3" data-testid="arch-advanced"><summary className="min-h-[44px] flex items-center font-extrabold text-sm cursor-pointer">הזרקה, אוטונומיה ותרחישים</summary><div className="mt-3"><ArchitectInner /></div></details></div>)
}
