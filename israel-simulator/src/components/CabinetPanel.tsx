import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Bar, Btn, Card, Confirm, Field, PartyChip } from './ui'
import { applyPreset, distribution, loadDraft, PRESETS, reviewCabinet, saveDraft } from '../engine/cabinet'
import { confirmGovernment } from '../engine/formation'
import { majorityInfo } from '../engine/coalition'
import { analyzeGovernment } from '../engine/context'
import { createPolitician } from '../engine/government'
import { clearGovernment } from '../engine/members'
import { applyGovernment38, GOV38_SOURCE } from '../engine/scenario38'
import { go } from '../utils/useRoute'

/** One-screen cabinet overview: composition, distribution, review, drafts, presets and confirmation. */
export function CabinetPanel() {
  const { game: g, mutate, act } = useGame()
  const [preset, setPreset] = useState('')
  const [outsider, setOutsider] = useState('')
  const [ask, setAsk] = useState<null | 'g38' | 'clear'>(null)
  const m = majorityInfo(g); const rev = reviewCabinet(g); const dist = distribution(g); const prof = analyzeGovernment(g)
  const forming = g.phase !== 'simulation'
  return (
    <Card title={forming ? 'בונה הקבינט' : 'ניהול הממשלה'} className="mb-4"
      actions={<div className="flex gap-1.5 flex-wrap"><Btn size="sm" onClick={() => mutate(s => { saveDraft(s); return 'טיוטת הממשלה נשמרה' })}>שמירת טיוטה</Btn>
        <Btn size="sm" disabled={!g.govDraft} onClick={() => mutate(s => { loadDraft(s); return 'הטיוטה נטענה' })}>טעינת טיוטה{g.govDraft ? ` (${g.govDraft.savedAt})` : ''}</Btn></div>}>
      <div className="flex flex-wrap gap-1.5 mb-3"><Badge tone={m.hasMajority ? 'ok' : 'bad'}>{m.hasMajority ? `רוב: ${m.paper}/120` : `מיעוט: ${m.paper}/120`}</Badge>
        <Badge tone="mute">אופוזיציה {m.opposition}</Badge>{prof.labels.map(l => <Badge key={l} tone="info">{l}</Badge>)}</div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div><div className="label">חלוקה לפי מפלגה</div>
          {dist.length === 0 && <p className="text-sm text-tx2">אין מפלגות בקואליציה.</p>}
          {dist.map(d => { const p = g.parties.find(x => x.id === d.partyId); return (
            <div key={d.partyId} className="flex items-center gap-2 py-1.5 border-b border-line/50 text-sm"><span className="w-28 shrink-0"><PartyChip party={p} /></span><span className="num text-tx2 w-8">{d.seats}</span>
              <div className="flex-1"><Bar value={d.ministries} max={Math.max(6, ...dist.map(x => x.ministries))} color={p?.color} showNum={false} /></div>
              <span className="num w-16 text-end">{d.ministries} משרדים{d.warn && <span title="פער מהיחס" aria-label="אזהרה"> ⚠</span>}</span></div>) })}</div>
        <div><div className="label">בדיקת הקבינט</div>
          {rev.errors.map(e => <p key={e} className="text-sm text-red-300">✗ {e}</p>)}{rev.warnings.map(e => <p key={e} className="text-sm text-orange-300">⚠ {e}</p>)}
          {!rev.errors.length && !rev.warnings.length && <p className="text-sm text-emerald-300">✓ אין בעיות.</p>}</div></div>
      <div className="grid sm:grid-cols-2 gap-3 mt-4 items-end">
        <Field label="תבנית קואליציה" hint="מחליפה את הרכב הקואליציה; שרים ממפלגות שיוצאות יוסרו. ניתן להמשיך לערוך ידנית."><select aria-label="תבנית קואליציה" className="input" value={preset} onChange={e => setPreset(e.target.value)}>
          <option value="">בחרו תבנית…</option>{PRESETS.map(p => <option key={p.id} value={p.id}>{p.name} – {p.desc}</option>)}</select></Field>
        <div className="flex gap-2 flex-wrap"><Btn disabled={!preset} onClick={() => { if (mutate(s => { applyPreset(s, preset); return 'התבנית הוחלה' })) setPreset('') }}>החלת תבנית</Btn>
          {forming && <Btn onClick={() => setAsk('g38')} title={GOV38_SOURCE}>טעינת הממשלה ה-38 (איזנקוט)</Btn>}
          <Btn variant="danger" onClick={() => setAsk('clear')}>{forming ? 'מחיקת הכול וסידור מחדש' : 'ניקוי כל המינויים'}</Btn>
          <Btn onClick={() => go('coalition')}>הסכמים ותפקידי מפלגות</Btn>
          {forming && <Btn variant="primary" disabled={rev.errors.length > 0} onClick={() => act(s => { confirmGovernment(s); return { state: s, message: 'הממשלה הוקמה! הסימולציה החלה.' } }) && go('overview')}>אישור הממשלה</Btn>}</div></div>
      <div className="flex gap-2 mt-4 items-end"><Field label="איש/אשת ציבור מחוץ לכנסת (למינוי כשר/ה)"><input aria-label="שם איש ציבור חיצוני" className="input" value={outsider} onChange={e => setOutsider(e.target.value)} placeholder="שם מלא (דמות שנוצרה על ידך)" /></Field>
        <Btn disabled={outsider.trim().length < 2} onClick={() => { if (mutate(s => { createPolitician(s, { name: outsider, partyId: null, position: 'מחוץ לכנסת' }); return 'הדמות נוספה וזמינה למינוי' })) setOutsider('') }}>הוספה</Btn></div>
      <Confirm open={ask === 'g38'} text="לטעון את הממשלה ה-38 (איזנקוט, 10.12.2026) לפי ויקיפדיה? הרכב הקואליציה, המשרדים והשרים הנוכחיים יוחלפו." onNo={() => setAsk(null)} onYes={() => { setAsk(null); mutate(s => { const r = applyGovernment38(s); return r.unresolved.length ? `הממשלה ה-38 נטענה (${r.unresolved.length} פריטים לא אותרו: ${r.unresolved.slice(0, 2).join('; ')})` : 'הממשלה ה-38 נטענה' }) }} />
      <Confirm open={ask === 'clear'} danger yes="מחיקה" text={forming ? 'למחוק את כל הממשלה (קואליציה, ראש ממשלה, שרים וסגנים) ולסדר מחדש?' : 'למחוק את כל המינויים (שרים, סגנים ותפקידים נוספים) ולמנות מחדש? הקואליציה וראש הממשלה נשארים.'} onNo={() => setAsk(null)} onYes={() => { setAsk(null); mutate(s => { clearGovernment(s, forming ? 'all' : 'posts'); return 'הממשלה נוקתה – אפשר לסדר מחדש' }) }} />
    </Card>)
}
