import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty } from './ui'
import { CHRON_LABEL, W1219, type ChronCat } from '../data/world1219'

const TONE: Record<ChronCat, 'info' | 'ok' | 'warn' | 'bad'> = { politics: 'info', economy: 'ok', society: 'warn', security: 'bad' }
const dmy = (d: string) => { const [y, m, dd] = d.split('-'); return `${+dd}.${+m}.${y}` }
const NOTE = 'מבוסס על תדריך שסופק למשחק. לא אומת מול מקורות רשמיים. המשחק סאטירי ובדיוני.'

/** "כרוניקת התקופה": filterable pre-game timeline (27.10–19.12.2026). */
export function ChronicleCard() {
  const [cat, setCat] = useState<ChronCat | 'all'>('all')
  const rows = [...W1219.chronicle].filter(c => cat === 'all' || c.cat === cat).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <Card title="כרוניקת התקופה (אוקטובר–דצמבר 2026)" id="chronicle">
      <div className="grid gap-2" data-testid="chronicle">
        <div className="chip-scroll" role="tablist" aria-label="סוג אירוע">{(Object.keys(CHRON_LABEL) as (ChronCat | 'all')[]).map(id => <Btn key={id} size="sm" role="tab" aria-selected={cat === id} data-testid={`chron-${id}`} variant={cat === id ? 'primary' : 'default'} className="min-h-[40px] shrink-0" onClick={() => setCat(id)}>{CHRON_LABEL[id]}</Btn>)}</div>
        {rows.length === 0 && <Empty>אין אירועים בקטגוריה.</Empty>}
        <ul className="grid gap-1.5">{rows.map((c, i) => <li key={i} className="border-b border-line/60 pb-1.5 text-sm" data-testid="chron-item"><div className="flex items-center gap-1.5"><Badge tone={TONE[c.cat]}>{CHRON_LABEL[c.cat]}</Badge><span className="text-[11px] text-tx2" dir="ltr">{dmy(c.date)}</span></div><p className="text-[13px] mt-0.5">{c.text}</p></li>)}</ul>
        <p className="text-[11px] text-tx2">{NOTE}</p>
      </div>
    </Card>)
}

/** Opening macro / fiscal snapshot (19.12.2026). */
export function FiscalCard() {
  const { game: g } = useGame(); const f = g.fiscal; const e = g.economy
  if (!f) return null
  const cell = (label: string, val: string, tid: string) => <div className="rounded-lg border border-line p-2 text-center"><div className="text-[11px] text-tx2">{label}</div><b className="text-base" dir="ltr" data-testid={tid}>{val}</b></div>
  return (
    <Card title="תמונת מצב כלכלית" id="fiscal">
      <div className="grid gap-2" data-testid="fiscal">
        <div className="grid grid-cols-2 gap-2">
          {cell('אינפלציה שנתית', `${e.inflation.toFixed(1)}%`, 'f-infl')}{cell('אבטלה', `${e.unemployment.toFixed(1)}%`, 'f-unemp')}
          {cell('גירעון (% תוצר)', `${e.deficit.toFixed(1)}%`, 'f-def')}{cell('ריבית בנק ישראל', `${f.interestRate.toFixed(2)}%`, 'f-rate')}
        </div>
        <div className="text-sm"><b>תקציב הביטחון:</b> ₪{f.defenseBudgetBn} מיליארד (כ-{e.defenseSpend.toFixed(0)}% מהתוצר). פער פיסקלי שהאוצר צריך לסגור בקיצוץ או במסים.</div>
        <div className="text-sm"><b>דירוג אשראי:</b><ul className="mt-0.5 grid gap-0.5"><li>Fitch: <bdi>{f.ratings.fitch}</bdi></li><li>S&amp;P: <bdi>{f.ratings.sp}</bdi></li><li>Moody's: <bdi>{f.ratings.moodys}</bdi></li></ul></div>
        <div className="text-sm"><b>מצב תקציב:</b> {f.budgetMode}. הגשה עד <bdi dir="ltr">{dmy(f.submitBy)}</bdi>, אישור סופי עד <bdi dir="ltr">{dmy(f.approveBy)}</bdi>, אחרת הכנסת מתפזרת ב-<bdi dir="ltr">{dmy(f.dissolveOn)}</bdi>.</div>
        <p className="text-[11px] text-tx2">{NOTE}</p>
      </div>
    </Card>)
}

/** Speaker, opposition leader, committee chairs, security cabinet, deputies. */
export function InstitutionsCard() {
  const I = W1219.institutions
  return (
    <Card title="הכנסת ה-26 והממשלה ה-38" id="institutions">
      <div className="grid gap-2 text-sm" data-testid="institutions">
        <div><b>יו"ר הכנסת:</b> {I.speaker.name} ({I.speaker.party})</div>
        <div><b>יו"ר האופוזיציה:</b> {I.oppositionLeader.name} ({I.oppositionLeader.party})</div>
        <div><b>יושבי ראש ועדות</b><ul className="mt-1 grid gap-0.5" data-testid="committee-chairs">{I.committees.map(c => <li key={c.name} className="flex justify-between gap-2 border-b border-line/50 py-0.5"><span>{c.name}</span><span className="text-tx2 text-end">{c.chair}</span></li>)}</ul></div>
        <div><b>הקבינט המדיני-ביטחוני ({I.securityCabinet.length})</b><div className="flex flex-wrap gap-1 mt-1" data-testid="sec-cabinet">{I.securityCabinet.map(n => <Badge key={n} tone="info">{n}</Badge>)}</div></div>
        <div><b>סגני שרים</b><ul className="mt-1 grid gap-0.5">{I.deputies.map(d => <li key={d.name}>{d.name} <span className="text-tx2">· {d.role}</span></li>)}</ul></div>
        <p className="text-[11px] text-tx2">{NOTE}</p>
      </div>
    </Card>)
}

export function ForeignPosture() {
  return <div className="grid gap-1 text-[13px] border-t border-line pt-2" data-testid="foreign-posture"><b className="text-sm">מצב יחסי החוץ בפתיחה</b><ul className="list-disc ps-5 grid gap-0.5">{W1219.foreignPosture.map(t => <li key={t}>{t}</li>)}</ul></div>
}
