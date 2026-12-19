import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Field, PageTitle, PartyChip, Scroll, StatusBadge } from '../components/ui'
import { SeatBar } from '../components/SeatViz'
import { inCoalition, isExternal, majorityInfo } from '../engine/coalition'
import { setCoalition, replacePrimeMinister } from '../engine/commands'
import { addAgreement, removeAgreement, setPrimeMinister } from '../engine/government'
import { buildFormationReport, checkFormation, confirmGovernment } from '../engine/formation'
import { leaveProb, rebellionProb } from '../engine/politics'
import { RebelsCard } from '../components/RebelsCard'
import { go } from '../utils/useRoute'
import type { AgreementCategory } from '../types'
import { formatDate } from '../utils/misc'

const CAT: Record<AgreementCategory, string> = { policy: 'עקרונות מדיניות', budget: 'התחייבויות תקציביות', legislation: 'סדר חקיקה', religion: 'דת ומדינה', security: 'ביטחון', judiciary: 'רפורמה משפטית', economy: 'רפורמות כלכליות', authority: 'סמכויות שרים', promise: 'הבטחות פוליטיות', party: 'התחייבות למפלגה' }
const TAG: Partial<Record<AgreementCategory, string>> = { religion: 'conscription', judiciary: 'judiciary', budget: 'budget' }

export default function Coalition() {
  const { game: g, act, mutate } = useGame()
  const [ag, setAg] = useState({ category: 'policy' as AgreementCategory, text: '', partyId: '' })
  const m = majorityInfo(g); const gov = g.government
  const inForm = g.phase === 'formation'; const sim = g.phase === 'simulation'
  const live = g.parties.filter(p => p.seats > 0)
  const role = (id: string) => (inCoalition(g, id) ? 'co' : isExternal(g, id) ? 'ext' : 'opp')
  const setRole = (id: string, r: string) => act(s => r === 'opp' ? setCoalition(s, id, false) : setCoalition(s, id, true, { external: r === 'ext' }))
  const check = checkFormation(g)
  const report = g.formationReport ?? (check.ok ? null : null)
  const leaders = g.politicians.filter(p => !p.partyId || p.id === g.parties.find(x => x.id === p.partyId)?.leaderId || p.id === gov.primeMinisterId)
  const setPM = (id: string) => sim ? act(s => replacePrimeMinister(s, id)) : mutate(s => { setPrimeMinister(s, id); return 'ראש הממשלה נבחר' })
  const pct = (n: number) => `${(n / 120) * 100}%`
  return (<>
    <PageTitle title="קואליציה" sub={inForm ? 'בניית הקואליציה והקמת הממשלה' : sim ? 'ניטור ואחריות קואליציונית' : 'השלימו קודם את שלב הבחירות'} />
    {g.phase === 'election' || g.phase === 'campaign' ? <Card><p className="text-sm">יש לאשר תוצאות בחירות לפני הקמת ממשלה. <Btn size="sm" onClick={() => go('elections')}>לבחירות</Btn></p></Card> : (<div className="grid xl:grid-cols-3 gap-4">
      <div className="xl:col-span-2 space-y-4 min-w-0">
        <Card title="ראש הממשלה">
          <Field label="בחירת ראש ממשלה (מנהיגי מפלגות וחברים עצמאיים; אפשר ליצור דמות חדשה בעמוד הפוליטיקאים)">
            <select className="input" value={gov.primeMinisterId ?? ''} onChange={e => e.target.value && setPM(e.target.value)} aria-label="ראש הממשלה">
              <option value="">בחרו…</option>{leaders.map(p => <option key={p.id} value={p.id}>{p.name}{p.partyId ? ` – ${g.parties.find(x => x.id === p.partyId)?.shortName}` : ' – עצמאי'}</option>)}</select></Field></Card>
        <Card title="מפלגות ומעמדן">
          <div className="mb-3"><div className="relative h-7 rounded-lg overflow-hidden border border-line bg-[#0f1824]" style={{ direction: 'ltr' }} role="img" aria-label={`קואליציה ${m.paper} מתוך 120`}>
            <div className="h-full bg-emerald-500/70 transition-all duration-500" style={{ width: pct(m.paper) }} />
            <div className="absolute top-0 bottom-0 left-0 bg-sky-400/30 border-l border-sky-300" style={{ left: pct(m.paper), width: pct(Math.min(m.externalSeats, 120 - m.paper)) }} />
            <div className="absolute top-0 bottom-0 border-l-2 border-dashed border-white" style={{ left: pct(61) }} /></div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mt-1.5 items-center"><span>על הנייר: <b className="num">{m.paper}</b></span><span>תמיכה אמינה: <b className="num">{m.reliable}</b></span><span>מורדים (משוערים): <b className="num">{m.rebels}</b>{m.rebelMembers > 0 && <> (<span className="num">{m.rebelMembers}</span> מסומנים)</>}</span><span>תמיכה חיצונית מותנית: <b className="num">{m.externalConditional}</b> מתוך <span className="num">{m.externalSeats}</span></span><span>אופוזיציה: <b className="num">{m.opposition}</b></span>
              <Badge tone={m.hasMajority ? 'ok' : 'bad'}>{m.hasMajority ? `רוב ${m.paper}/61` : `מיעוט (חסרים ${61 - m.paper})`}</Badge></div></div>
          <Scroll><table className="tbl"><thead><tr><th>מפלגה</th><th>מנדטים</th><th>מעמד</th></tr></thead><tbody>
            {live.map(p => <tr key={p.id}><td><PartyChip party={p} label={p.hebrewName} /></td><td className="num">{p.seats}</td>
              <td><select aria-label={`מעמד ${p.shortName}`} className="input !min-h-[34px] !w-44" value={role(p.id)} onChange={e => setRole(p.id, e.target.value)}><option value="co">בקואליציה</option><option value="ext">תמיכה חיצונית</option><option value="opp">אופוזיציה</option></select></td></tr>)}</tbody></table></Scroll>
          {!m.hasMajority && inForm && <label className="flex items-center gap-2 text-sm mt-3"><input type="checkbox" checked={gov.minorityAccepted} onChange={e => mutate(s => { s.government.minorityAccepted = e.target.checked }, { silent: true })} />אני מאשר/ת הקמת ממשלת מיעוט (תלות בתמיכה חיצונית)</label>}
        </Card>
        {sim && <Card title="ניטור שותפות הקואליציה"><Scroll><table className="tbl"><thead><tr><th>מפלגה</th><th>סטטוס</th><th>נאמנות</th><th>שביעות רצון</th><th>אחדות</th><th>שאפתנות</th><th>סיכוי מרד</th><th>סיכוי עזיבה</th><th>מנוף</th></tr></thead><tbody>
          {live.filter(p => inCoalition(g, p.id)).map(p => { const lev = m.paper - p.seats < 61 ? 'מכריע' : m.paper - p.seats < 66 ? 'גבוה' : 'רגיל'
            return <tr key={p.id}><td><PartyChip party={p} /></td><td><StatusBadge s={p.status} /></td><td className="min-w-24"><Bar value={p.loyalty} color={p.color} /></td><td className="min-w-24"><Bar value={p.satisfaction} color={p.color} /></td><td className="min-w-24"><Bar value={p.unity} color={p.color} /></td><td className="num">{p.ambition}</td>
              <td className="num">{Math.round(rebellionProb(p) * 100)}%</td><td className="num">{['threatening', 'rebellion'].includes(p.status) ? `${Math.round(leaveProb(p) * 100)}%` : '–'}</td><td><Badge tone={lev === 'מכריע' ? 'warn' : 'mute'}>{lev}</Badge></td></tr> })}</tbody></table></Scroll>
          <h4 className="font-bold text-sm mt-4 mb-1">למה השתנה המצב? (יומן אחרון)</h4>
          <ul className="text-sm space-y-1">{live.filter(p => inCoalition(g, p.id)).flatMap(p => p.reasonLog.slice(0, 2).map(r => ({ p, r }))).sort((a, b) => b.r.date.localeCompare(a.r.date)).slice(0, 8).map(({ p, r }, i) => <li key={i}><PartyChip party={p} /> <span className="text-tx2">{formatDate(r.date)}: {r.text}</span></li>)}</ul></Card>}
        <RebelsCard />
        <Card title="הסכמים קואליציוניים">
          <ul className="space-y-2 mb-3">{gov.agreements.length === 0 && <li className="text-sm text-tx2">עדיין לא נחתמו הסכמים.</li>}
            {gov.agreements.map(a => <li key={a.id} className="flex items-start gap-2 border border-line rounded-lg p-2 text-sm"><div className="flex-1"><div className="flex flex-wrap gap-2 items-center mb-0.5"><Badge tone="info">{CAT[a.category]}</Badge>{a.partyId && <PartyChip party={g.parties.find(p => p.id === a.partyId)} />}
              <Badge tone={a.fulfilled === true ? 'ok' : a.fulfilled === false ? 'bad' : 'warn'}>{a.fulfilled === true ? 'יושם' : a.fulfilled === false ? 'הופר' : 'ממתין ליישום'}</Badge>{a.dueDate && a.fulfilled === null && <Badge tone="mute"><span data-testid="agr-due">עד {a.dueDate}</span></Badge>}</div>{a.text}</div>
              <Btn size="sm" variant="danger" aria-label="מחיקת הסכם" onClick={() => mutate(s => { removeAgreement(s, a.id) }, { silent: true })}><Trash2 size={12} /></Btn></li>)}</ul>
          <div className="grid sm:grid-cols-3 gap-2"><Field label="תחום"><select className="input" value={ag.category} onChange={e => setAg({ ...ag, category: e.target.value as AgreementCategory })}>{(Object.keys(CAT) as AgreementCategory[]).map(k => <option key={k} value={k}>{CAT[k]}</option>)}</select></Field>
            <Field label="מפלגה (לא חובה)"><select className="input" value={ag.partyId} onChange={e => setAg({ ...ag, partyId: e.target.value })}><option value="">כללי</option>{g.parties.filter(p => inCoalition(g, p.id)).map(p => <option key={p.id} value={p.id}>{p.shortName}</option>)}</select></Field>
            <div className="sm:col-span-3"><Field label="נוסח ההסכם"><textarea className="input" rows={2} value={ag.text} onChange={e => setAg({ ...ag, text: e.target.value })} /></Field></div></div>
          <Btn className="mt-2" onClick={() => { if (mutate(s => { addAgreement(s, { category: ag.category, text: ag.text, partyId: ag.partyId || null, tag: TAG[ag.category] }); return 'ההסכם נשמר' })) setAg({ ...ag, text: '' }) }}><Plus size={14} />הוספת הסכם</Btn>
          <p className="text-[11px] text-tx2 mt-2">הסכמים בתחומי דת ומשפט ותקציב מקושרים לאירועים עתידיים: אי-יישום מפחית את שביעות רצון השותפים.</p></Card>
      </div>
      <div className="space-y-4 min-w-0">
        {inForm && <Card title="הקמת הממשלה"><div className="text-sm space-y-1">{check.errors.map(e => <p key={e} className="text-red-300">• {e}</p>)}{check.warnings.map(e => <p key={e} className="text-orange-300">• {e}</p>)}{check.ok && check.warnings.length === 0 && <p className="text-emerald-300">הכול מוכן להקמת הממשלה.</p>}</div>
          <p className="text-xs text-tx2 my-2">חלוקת תיקים בעמוד "ממשלה". לאחר האישור תיווצר דוח הקמה והסימולציה תתחיל.</p>
          <Btn variant="primary" disabled={!check.ok} onClick={() => act(s => { confirmGovernment(s); return { state: s, message: 'הממשלה הוקמה! הסימולציה החלה.' } }) && go('overview')}>אישור והקמת הממשלה</Btn>
          <Btn className="ms-2" onClick={() => go('government')}>חלוקת תיקים</Btn></Card>}
        {(report || (inForm && check.ok)) && <Card title="דוח הקמת ממשלה">{(() => { const r = report ?? buildFormationReport(g); return <div className="text-sm space-y-2">
          <div>קואליציה: <b className="num">{r.coalitionSeats}</b> · אופוזיציה: <b className="num">{r.oppositionSeats}</b> · יציבות: <b className="num">{Math.round(r.stability)}</b></div>
          <div><b>הרכב: </b>{r.composition.join(', ')}</div>
          {r.disagreements.length > 0 && <div><b>מחלוקות אידיאולוגיות: </b><ul className="list-disc ps-5 text-tx2">{r.disagreements.map(x => <li key={x}>{x}</li>)}</ul></div>}
          {r.expectedConflicts.length > 0 && <div><b>קונפליקטים צפויים: </b><ul className="list-disc ps-5 text-tx2">{r.expectedConflicts.map(x => <li key={x}>{x}</li>)}</ul></div>}
          <div><b>אסטרטגיית אופוזיציה: </b><span className="text-tx2">{r.oppositionStrategy}</span></div><div><b>תגובת הציבור: </b><span className="text-tx2">{r.publicReaction}</span></div><div><b>הערכה: </b><span className="text-tx2">{r.assessment}</span></div>
          <details><summary className="cursor-pointer text-tx2">חלוקת משרדים ({r.ministerial.length})</summary><ul className="mt-1 text-xs">{r.ministerial.map(x => <li key={x.ministry}>{x.ministry}: {x.holder} ({x.party})</li>)}</ul></details></div> })()}</Card>}
        <Card title="מפת קואליציה"><SeatBar parties={g.parties.filter(p => inCoalition(g, p.id))} /></Card>
      </div>
    </div>)}
  </>)
}
