import { useState } from 'react'
import { BookOpen, FilePen, Landmark, Megaphone, MessageSquareText, Scale, UserRoundPlus, Users, Lock } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Empty, Modal } from './ui'
import { go } from '../utils/useRoute'
import { BILL_LIBRARY, adoptCandidates, amendDraft, billQuota, canGovernmentBill, commentable, openHearings, repealable, type LibBill } from '../engine/knesset61'
import { TOPIC_LABEL } from '../engine/parliament'

/** "מכסת חקיקה החודש" - monthly private-bill quota by career stage. */
export function QuotaBadge() {
  const { game: g } = useGame(); const q = billQuota(g)
  return (<div className="card px-3 py-2 flex items-center justify-between gap-2 text-sm" data-testid="quota-badge">
    <span className="flex items-center gap-2 font-bold"><Scale size={16} strokeWidth={1.75} className="text-accent" aria-hidden />{q.limit === null ? 'מכסת חקיקה: ללא מגבלה' : <>מכסת חקיקה החודש: <bdi dir="ltr" className="num">{q.used}/{q.limit}</bdi></>}</span>
    {q.left === 0 && <Badge tone="warn">המכסה נוצלה</Badge>}</div>)
}

/** Citizen mode: there is no popular legislative initiative in Israel, so the player works through four real channels. */
export function CitizenChannels() {
  const { game: g, apply } = useGame(); const k = g.career61!; const can = k.actionsLeft > 0 && !g.career?.legacy
  const [libCat, setLibCat] = useState(BILL_LIBRARY[0].id); const cat = BILL_LIBRARY.find(c => c.id === libCat)!; const [libId, setLibId] = useState(cat.bills[0].id); const mks = adoptCandidates(g); const [mkId, setMkId] = useState('')
  const comments = commentable(g); const hearings = openHearings(g); const doneH = k.citizen?.month === k.month ? k.citizen.hearings : []
  const sec = 'card p-3 grid gap-2'
  return (<div className="grid gap-3" data-testid="citizen-channels">
    <p className="card p-3 text-sm flex items-start gap-2 border-amber-400/40" data-testid="citizen-note"><Lock size={16} strokeWidth={1.75} className="text-amber-300 shrink-0 mt-0.5" aria-hidden />על פי תקנון הכנסת, רק ח"כים, הממשלה או ועדות יכולים להגיש הצעות חוק. אין בישראל יוזמה חקיקתית עממית, אז יש ארבעה ערוצים:</p>
    <section className={sec} data-testid="ch-adopt"><h3 className="font-extrabold text-sm flex items-center gap-2"><UserRoundPlus size={16} aria-hidden />יוזמה מול ח"כ</h3>
      <p className="text-[11px] text-tx2">ח"כ שסומך עליכם יאמץ הצעה ויגיש אותה בשמו (נדרש אמון {40}+ והתאמה לקו הסיעה).</p>
      <select className="input min-h-[44px]" aria-label="נושא" value={libCat} onChange={e => { setLibCat(e.target.value); setLibId(BILL_LIBRARY.find(c => c.id === e.target.value)!.bills[0].id) }}>{BILL_LIBRARY.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
      <select className="input min-h-[44px]" aria-label="הצעה" value={libId} onChange={e => setLibId(e.target.value)}>{cat.bills.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select>
      {mks.length === 0 ? <p className="text-[11px] text-tx2">אין עדיין ח"כ שסומך עליכם מספיק. בנו קשרים בפגישות.</p>
        : <><select className="input min-h-[44px]" aria-label="ח&quot;כ" value={mkId || mks[0].id} onChange={e => setMkId(e.target.value)}>{mks.map(m => <option key={m.id} value={m.id}>{m.fullName} · {g.parties.find(p => p.id === m.currentPartyId)?.shortName}</option>)}</select>
          <Btn variant="primary" className="min-h-[48px]" disabled={!can} data-testid="adopt-go" onClick={() => apply({ type: 'CAREER61_CITIZEN', act: 'adopt', mkId: mkId || mks[0].id, libId })}>בקשה מהח"כ (פעולה)</Btn></>}</section>
    <section className={sec} data-testid="ch-comment"><h3 className="font-extrabold text-sm flex items-center gap-2"><MessageSquareText size={16} aria-hidden />הערות לתזכיר חוק</h3>
      {comments.length === 0 ? <p className="text-[11px] text-tx2">אין כרגע תזכיר חוק ממשלתי פתוח להערות.</p> : comments.slice(0, 4).map(b => <div key={b.id} className="flex items-center gap-2"><span className="flex-1 min-w-0 text-sm truncate">{b.title}</span><Btn size="sm" className="min-h-[44px] shrink-0" disabled={!can} onClick={() => apply({ type: 'CAREER61_CITIZEN', act: 'comment', billId: b.id })} data-testid="comment-go">הגשת הערות</Btn></div>)}</section>
    <section className={sec} data-testid="ch-hearing"><h3 className="font-extrabold text-sm flex items-center gap-2"><Users size={16} aria-hidden />השתתפות בדיון ועדה</h3>
      <p className="text-[11px] text-tx2">דיון פתוח: אפשר להביע עמדה, בלי זכות הצבעה. דיונים חסויים סגורים לציבור.</p>
      {hearings.slice(0, 5).map(c => <div key={c.id} className="flex items-center gap-2"><span className="flex-1 min-w-0 text-sm truncate">{c.name}</span><Btn size="sm" className="min-h-[44px] shrink-0" disabled={!can || doneH.includes(c.id)} onClick={() => apply({ type: 'CAREER61_CITIZEN', act: 'hearing', committeeId: c.id })} data-testid="hearing-go">{doneH.includes(c.id) ? 'השתתפתם' : 'השתתפות'}</Btn></div>)}</section>
    <section className={sec} data-testid="ch-lobby"><h3 className="font-extrabold text-sm flex items-center gap-2"><Megaphone size={16} aria-hidden />לובינג ולחץ ציבורי</h3>
      <Btn className="min-h-[44px]" onClick={() => go('m-lobby')} data-testid="lobby-go">לשדולות ולחץ על ח"כים</Btn></section>
  </div>)
}

type Submit = { topic: LibBill['topic']; title: string; content?: string; position: number; cost: number; government?: boolean; ref?: { id: string; mode: 'repeal' | 'amend' } }
/** Ready-made bill library (by topic), repeal/amend of an enacted law, and the government-bill option for ministers. */
export function BillLibrarySheet({ open, onClose, blocked }: { open: boolean; onClose: () => void; blocked: boolean }) {
  const { game: g, apply } = useGame(); const [cat, setCat] = useState(BILL_LIBRARY[0].id); const [mode, setMode] = useState<'lib' | 'amend'>('lib'); const [gov, setGov] = useState(false)
  const exec = canGovernmentBill(g); const laws = repealable(g)
  const send = (d: Submit) => { if (apply({ type: 'CAREER61_BILL', ...d, government: gov && exec ? true : undefined })) onClose() }
  const seg = (on: boolean) => `min-h-[44px] rounded-xl border text-xs font-bold px-2 ${on ? 'border-accent bg-accent/20 text-tx' : 'border-line text-tx2'}`
  const cur = BILL_LIBRARY.find(c => c.id === cat)!
  return (<Modal open={open} onClose={onClose} title="הצעות חוק מוכנות" full>
    <div className="grid gap-3 text-sm pb-6" data-testid="library-modal">
      <div className="grid grid-cols-2 gap-1.5"><button type="button" className={seg(mode === 'lib')} aria-pressed={mode === 'lib'} onClick={() => setMode('lib')} data-testid="mode-lib"><BookOpen size={14} className="inline ms-1" aria-hidden />ספרייה לפי נושא</button><button type="button" className={seg(mode === 'amend')} aria-pressed={mode === 'amend'} onClick={() => setMode('amend')} data-testid="mode-amend"><FilePen size={14} className="inline ms-1" aria-hidden />ביטול או תיקון חוק קיים</button></div>
      {exec && <label className="flex items-center gap-2 min-h-[44px] text-xs card px-3" data-testid="gov-bill-toggle"><input type="checkbox" checked={gov} onChange={e => setGov(e.target.checked)} /><Landmark size={14} aria-hidden />הצעת חוק ממשלתית (מהמשרד או מהקבינט, ללא מכסה)</label>}
      {blocked && !gov && <p className="text-xs text-amber-300" data-testid="quota-block">מכסת החקיקה החודשית נוצלה. אפשר להגיש שוב בחודש הבא.</p>}
      {mode === 'lib' ? <>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="tablist" aria-label="נושאי חקיקה">{BILL_LIBRARY.map(c => <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className={`${seg(cat === c.id)} shrink-0 whitespace-nowrap`} onClick={() => setCat(c.id)} data-testid={`lib-cat-${c.id}`}>{c.label}</button>)}</div>
        <ul className="grid gap-2">{cur.bills.map(b => <li key={b.id} className="card p-3 grid gap-1.5" data-testid="lib-bill"><b className="text-[15px] leading-snug">{b.title}</b><p className="text-xs text-tx2">{b.content}</p><div className="flex items-center justify-between gap-2"><Badge tone="info">{TOPIC_LABEL[b.topic]}</Badge>
          <Btn variant="primary" className="min-h-[44px]" disabled={blocked && !gov} onClick={() => send({ topic: b.topic, title: b.title, content: b.content, position: b.position, cost: b.cost })} data-testid="lib-submit">הגשה</Btn></div></li>)}</ul></>
        : laws.length === 0 ? <Empty>עוד לא התקבלו חוקים.</Empty> : <ul className="grid gap-2">{laws.slice(0, 8).map(l => <li key={l.billId} className="card p-3 grid gap-2" data-testid="law-row"><b className="text-[15px] leading-snug">{l.title}</b>
          <div className="grid grid-cols-2 gap-1.5">{(['repeal', 'amend'] as const).map(m => <Btn key={m} className="min-h-[44px]" disabled={blocked && !gov} data-testid={`law-${m}`} onClick={() => { const d = amendDraft(g, l.billId, m); send({ topic: d.topic, title: d.title, position: d.position, cost: d.cost, ref: d.ref ? { id: d.ref.id, mode: m } : undefined }) }}>{m === 'repeal' ? 'ביטול החוק' : 'תיקון החוק'}</Btn>)}</div></li>)}</ul>}
    </div></Modal>)
}
