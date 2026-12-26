import { CounterOfferCard } from './Extras61'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { Briefcase, Building2, FileText, GraduationCap, HandCoins, Handshake, Info, Megaphone, Newspaper, Send, Shield, TrendingDown, TrendingUp, UserCheck, Users, X, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { CAT_LABEL, MR, roomOf, roomTarget, turnsLeft, type RoomCat, type RoomMsg } from '../engine/meetingroom'
import { requestLiveMeetingReply } from '../services/meetingAi'

/** PHASE 95 – the live 1-on-1 meeting room (full screen, blueprint). Free text from the first message; the commitment and the quick chips are optional.
 *  Replies come from the live AI (device-local key) or the dynamic local fallback; trust / outcomes go through the validated MEETING_TURN action. */
const ICON: Record<RoomCat, LucideIcon> = { mk: Users, mayor: Building2, journalist: Newspaper, donor: HandCoins, business: Briefcase, union: Users, influencer: Megaphone, former_mk: UserCheck, security: Shield, academia: GraduationCap }
const CHIPS: Record<RoomCat, [string, string][]> = {
  mk: [['לבקש תמיכה בחוק', 'אשמח לתמיכה שלך בהצעת החוק שלי. מה יעזור לך להצביע בעד?'], ['להציע ברית', 'אני מציע/ה שנעבוד יחד ונבנה ברית סביב מה שחשוב לשנינו.'], ['להפעיל לחץ', 'אני צריך/ה תשובה ברורה עכשיו, אחרת אאלץ לפעול אחרת.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע מה חשוב לך.']],
  mayor: [['להבטיח תקציב עירוני', 'אני מוכן/ה לדחוף תקציב לעיר שלך. מה הפרויקט הכי דחוף?'], ['לגייס תמיכה אזורית', 'אשמח לתמיכה שלך באזור. איך נוכל לעבוד יחד מול התושבים?'], ['לתאם ביקור בעיר', 'אשמח לבקר בעיר ולראות מקרוב. מתי נוח לך?'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע מה חשוב לך בעיר.']],
  journalist: [['להדליף סקופ', 'יש לי סקופ שאשמח לתת לך ראשון/ה. מה היית צריך/ה כדי לפרסם?'], ['לתאם ראיון בלעדי', 'אשמח לתאם ראיון בלעדי. על מה היית רוצה לדבר?'], ['לתדרך ברקע', 'אשמח לתדרך אותך ברקע על מה שקורה.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע על מה אתה/את עובד/ת.']],
  donor: [['לבקש תרומה לקמפיין', 'אשמח לתרומה לקמפיין שלנו. מה היה משכנע אותך לתמוך?'], ['להציג תוכנית פעולה', 'אני רוצה להציג לך תוכנית פעולה ברורה ולשמוע מה חסר בה.'], ['לגייס לתמיכה', 'אשמח לגייס אותך לתמיכה מתמשכת בדרך שלנו.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע מה חשוב לך.']],
  business: [['הפחתת רגולציה', 'אני מתכוון/ת לקדם הפחתת רגולציה. איזו רגולציה הכי מכבידה עליך?'], ['תוכנית צמיחה', 'יש לי תוכנית צמיחה לענף. אשמח לשמוע מה חסר בה מבחינתך.'], ['שיתוף פעולה כלכלי', 'אשמח לשתף פעולה בנושא כלכלי. מה אפשרי בעיניך?'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע על העסק.']],
  union: [['שמירה על זכויות עובדים', 'אני מחויב/ת לשמור על זכויות העובדים. מה העדיפות שלכם?'], ['תקציב למגזר הציבורי', 'אני רוצה לדבר על תקציב למגזר הציבורי. מה הכי דחוף לחברים?'], ['תיאום עמדות', 'בוא נתאם עמדות לפני שהדברים מגיעים להצבעה.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע מה חשוב לעובדים שלך.']],
  former_mk: [['להציע חזרה לפוליטיקה', 'אני רואה בך חלק מהדרך שלנו. מה יגרום לך לשקול חזרה לזירה?'], ['לבקש סיוע וייעוץ', 'אשמח לייעוץ מניסיונך. מה למדת בשנים בפוליטיקה?'], ['לתאם עמדות', 'בוא נתאם עמדות לפני שהדברים מתחילים להתגלגל.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע מה אתה/את עושה היום.']],
  security: [['להתייעץ בנושאי ביטחון', 'אשמח לשמוע את הערכתך בנושא הביטחוני. מה הכי מדאיג אותך?'], ['להציע תפקיד ציבורי', 'אני רוצה לשמוע אם תשקול/י תפקיד ציבורי לצידנו.'], ['לתאם מסר ביטחוני', 'בוא נתאם מסר ביטחוני אחראי לציבור.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע על הרקע שלך.']],
  academia: [['להתייעץ על מדיניות', 'אשמח לשמוע המלצת מדיניות מקצועית. מה הנתונים מראים?'], ['להזמין לייעוץ קבוע', 'אשמח להזמין אותך לייעוץ קבוע לצוות שלנו.'], ['לבדוק הצעת חוק', 'אשמח שתעבור/י על הצעת החוק שלי ותגיב/י.'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע על המחקר שלך.']],
  influencer: [['קמפיין משותף ברשת', 'אשמח לקמפיין משותף ברשת. איזה פורמט עובד אצל הקהל שלך?'], ['ראיון פודקאסט', 'אשמח להתארח אצלך בפודקאסט. על מה הקהל שלך רוצה לשמוע?'], ['מסר לצעירים', 'אני רוצה להעביר מסר לצעירים. איך אפשר לעשות את זה אמיתי?'], ['סתם להכיר', 'שלום, רציתי סתם להכיר ולשמוע על מה אתה/את עובד/ת.']],
}
const COMMITS: Record<RoomCat, string[]> = {
  mk: ['להצביע בעד הצעת החוק שלו/ה', 'לתת עדיפות לתקציב בתחום שלו/ה', 'לתמוך במינוי שלו/ה לוועדה'], mayor: ['להעדיף תקציב לעיר', 'לבקר בעיר', 'לקדם פרויקט עירוני'],
  journalist: ['ראיון בלעדי', 'סקופ ראשון', 'תדרוך רקע שוטף'], donor: ['דיווח שקוף על ההוצאות', 'קידום מדיניות שחשובה לתורם', 'מפגש קבוע'], business: ['הפחתת רגולציה', 'תנאי השקעה יציבים', 'ועדת היגוי משותפת'],
  union: ['הגנה על זכויות עובדים', 'תקציב למגזר הציבורי', 'התייעצות לפני חקיקה'], influencer: ['קמפיין משותף', 'ראיון בלעדי בפודקאסט', 'מסר לצעירים'],
  former_mk: ['ייעוץ פוליטי שוטף', 'תמיכה פומבית', 'תפקיד ברשימה'], security: ['התייעצות ביטחונית', 'מסר ביטחוני משותף', 'תפקיד ציבורי'], academia: ['ייעוץ מדיניות', 'סקירה מקצועית של הצעות חוק', 'מחקר משותף'],
}
const OPENING: Record<RoomCat, (n: string, city?: string, outlet?: string) => string> = {
  mk: n => `אתה בלשכתו של ${n} בכנסת.`, mayor: (_n, city) => `אתה בלשכת ראש עיריית ${city ?? 'העיר'}.`, journalist: (n, _c, o) => `אתה בפגישה מול ${n}${o ? ` (${o})` : ''}.`,
  donor: n => `אתה בחדר הישיבות מול ${n}.`, business: n => `אתה בחדר הישיבות מול ${n}.`, union: n => `אתה בחדר הישיבות של הוועד מול ${n}.`, influencer: n => `אתה פוגש את ${n} באולפן.`,
  former_mk: n => `אתה נפגש עם ${n} בבית קפה בתל אביב.`, security: n => `אתה נפגש עם ${n} בשיחה סגורה.`, academia: n => `אתה נפגש עם ${n} בקמפוס.`,
}
const moodLine: Record<string, string> = { warm: 'חם', neutral: 'ניטרלי', skeptical: 'סקפטי', impressed: 'מתרשם', offended: 'נעלב' }
const Delta = ({ d }: { d: number }) => <span dir="ltr" className={`num inline-flex items-center gap-0.5 rounded-full px-2 min-h-[22px] text-[11px] font-bold ${d >= 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>{d >= 0 ? <TrendingUp size={11} aria-hidden /> : <TrendingDown size={11} aria-hidden />}{d >= 0 ? '+' : '−'}{Math.abs(d)}</span>

export function MeetingRoomModal({ targetId, onClose }: { targetId: string; onClose: () => void }) {
  const { game: g, apply } = useGame(); const k = g.career61
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [bg, setBg] = useState(false); const [pick, setPick] = useState(false); const [com, setCom] = useState<{ kind: string; text: string } | null>(null)
  const feed = useRef<HTMLDivElement>(null); const input = useRef<HTMLTextAreaElement>(null)
  const t = roomTarget(g, targetId); const room = roomOf(g, targetId)
  useEffect(() => { if (!roomOf(useGame.getState().game, targetId)) apply({ type: 'MEETING_OPEN', targetId }, 'הפגישה נפתחה') }, [targetId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: 'smooth' }) }, [room?.msgs.length, busy])
  if (!t || !k) return null
  const left = turnsLeft(room); const noActions = (room?.used ?? 0) === 0 && k.actionsLeft <= 0; const locked = !!room?.locked
  const can = !busy && !locked && !noActions && left > 0 && text.trim().length > 0
  const lastChar = [...(room?.msgs ?? [])].reverse().find((m): m is RoomMsg => m.role === 'char'); const lastDelta = lastChar?.delta
  const trust = room?.trustNow ?? t.trust; const Icon = ICON[t.cat]; const pledges = k.pledges.filter(p => p.memberId === t.id && p.status === 'open')
  const send = async () => {
    if (!can) return; setBusy(true); setErr(''); const line = text.trim(); const commitment = com ?? undefined
    const r = await requestLiveMeetingReply({ game: useGame.getState().game, targetId, text: line, commitment })
    if ('error' in r) { setErr(r.error); setBusy(false); return }
    const ok = apply({ type: 'MEETING_TURN', targetId, text: line, reply: r.reply, trustDelta: r.trustDelta, mood: r.mood, tags: r.tags.slice(0, 2), outcome: r.outcome, commitment, source: r.source }, 'ההודעה נשלחה')
    if (ok) { setText(''); setCom(null); setPick(false); if (r.note) setErr(r.note) } else setErr('לא ניתן לשלוח את ההודעה.')
    setBusy(false)
  }
  const end = () => { apply({ type: 'MEETING_END', targetId }, 'הפגישה הסתיימה'); onClose() }
  const body = (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0b1120] text-tx" role="dialog" aria-modal="true" aria-label={`פגישה עם ${t.name}`} data-testid="meeting-room" style={{ backgroundImage: 'linear-gradient(rgba(56,189,248,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,.045) 1px,transparent 1px)', backgroundSize: '28px 28px' }}>
      <header className="shrink-0 bg-[#131c31] border-b border-[#1e293b] px-3 pt-[max(8px,env(safe-area-inset-top))] pb-2 grid gap-2">
        <div className="flex items-center gap-2">
          <span className="w-11 h-11 rounded-full bg-[#38bdf8]/15 border border-[#38bdf8]/40 grid place-items-center shrink-0 text-sm font-extrabold" aria-hidden>{t.cat === 'mk' ? t.initials : <Icon size={20} strokeWidth={1.75} className="text-[#38bdf8]" />}</span>
          <div className="min-w-0 flex-1"><h2 className="font-extrabold text-base leading-tight truncate">{t.name}</h2><p className="text-[11px] text-tx2 truncate">{t.subtitle}</p></div>
          <button type="button" data-testid="room-bg" onClick={() => setBg(true)} className="min-h-[44px] px-3 rounded-full border border-[#1e293b] bg-[#0b1120] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"><FileText size={15} aria-hidden />רקע</button>
          <button type="button" data-testid="room-end" onClick={end} className="min-h-[44px] px-3 rounded-full border border-[#1e293b] bg-[#0b1120] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"><X size={15} aria-hidden />סיום</button>
        </div>
        <div className="flex items-center gap-2" data-testid="trust-gauge"><span className="text-[11px] text-tx2 whitespace-nowrap">מדד אמון</span><span dir="ltr" className="num text-sm font-extrabold" data-testid="trust-value">{Math.round(trust)}<span className="text-tx2 text-[11px]">/100</span></span>
          {lastDelta !== undefined && <Delta d={lastDelta} />}<div className="flex-1 h-2 rounded-full bg-[#1e293b] overflow-hidden" role="progressbar" aria-valuenow={Math.round(trust)} aria-valuemin={0} aria-valuemax={100} aria-label="מדד אמון"><div className={`h-full rounded-full transition-[width] motion-reduce:transition-none ${trust >= 60 ? 'bg-emerald-400' : trust >= 35 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${trust}%` }} /></div></div>
      </header>
      <p className="shrink-0 px-3 py-1.5 bg-[#0b1120]/90 border-b border-[#1e293b] text-[11px] text-tx2 flex items-start gap-1.5" data-testid="room-notice"><Info size={13} className="shrink-0 mt-0.5" aria-hidden />{t.isReal ? 'דמות סאטירית לצורכי סימולציה בלבד · התגובות נוצרות בסימולציה ואינן דברי האדם האמיתי' : `דמות בדיונית · רוצה: ${t.wants}`}</p>
      <div ref={feed} className="flex-1 min-h-0 overflow-y-auto px-3 py-3 grid content-start gap-2.5" role="log" aria-live="polite" data-testid="room-feed">
        <div className="rounded-xl border border-[#1e293b] bg-[#131c31]/90 px-3 py-2 text-xs text-tx2 flex gap-2"><Info size={15} className="shrink-0 mt-0.5 text-[#38bdf8]" aria-hidden /><span>{OPENING[t.cat](t.name, t.city, t.outlet)} אפשר לפתוח בשיחה חופשית בלי התחייבות או לבחור פעולה למטה.</span></div>
        {locked && <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200" data-testid="room-locked">כבר נפגשתם החודש. אפשר לחזור בחודש הבא.</p>}
        {room?.msgs.map((m, i) => m.role === 'player'
          ? <div key={i} className="max-w-[88%] me-auto rounded-2xl rounded-es-sm border border-[#38bdf8]/40 bg-[#0ea5e9]/20 px-3 py-2 text-sm" data-role="player">{m.text}</div>
          : <div key={i} className="max-w-[92%] ms-auto rounded-2xl rounded-ee-sm border border-[#1e293b] bg-[#131c31] px-3 py-2 text-sm grid gap-1.5" data-role="char"><p>{m.text}</p>
            <div className="flex flex-wrap gap-1.5">{m.delta !== undefined && <Delta d={m.delta} />}{m.mood && <span className="rounded-full border border-[#1e293b] px-2 min-h-[22px] inline-flex items-center text-[11px] text-tx2">{moodLine[m.mood]}</span>}
              {(m.tags ?? []).map(tg => <span key={tg} className="rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-2 min-h-[22px] inline-flex items-center text-[11px] font-bold">{tg}</span>)}
              {m.outcome && <span className="rounded-full bg-[#38bdf8]/10 border border-[#38bdf8]/40 text-[#7dd3fc] px-2 min-h-[22px] inline-flex items-center text-[11px] font-bold" data-testid="room-outcome">{m.outcome.label}</span>}
              {m.source === 'local' && <span className="rounded-full border border-[#1e293b] px-2 min-h-[22px] inline-flex items-center text-[10px] text-tx2" data-testid="room-local">תגובה מקומית</span>}</div></div>)}
        {busy && <div className="max-w-[80%] ms-auto rounded-2xl border border-[#1e293b] bg-[#131c31] px-3 py-2 text-xs text-tx2 flex items-center gap-2" data-testid="room-typing" role="status">{t.name} חושב/ת על תשובה<span className="inline-flex gap-1" aria-hidden>{[0, 1, 2].map(i => <i key={i} className="w-1.5 h-1.5 rounded-full bg-[#38bdf8] animate-pulse motion-reduce:animate-none" style={{ animationDelay: `${i * 160}ms` }} />)}</span></div>}
      </div>
      <footer className="shrink-0 bg-[#131c31] border-t border-[#1e293b] px-3 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] grid gap-2">
        {err && <p className="text-[11px] text-amber-300" role="alert" data-testid="room-err">{err}</p>}
        {t.kind === 'member' && (room?.used ?? 0) > 0 && <CounterOfferCard targetId={t.id} />}
        {com ? <div className="min-h-[44px] rounded-xl border border-[#38bdf8]/50 bg-[#38bdf8]/10 px-3 flex items-center gap-2 text-sm font-bold" data-testid="room-commit-chip"><Handshake size={17} className="text-[#38bdf8] shrink-0" aria-hidden /><span className="flex-1 truncate">התחייבות: {com.kind}</span><button type="button" aria-label="הסר התחייבות" className="min-h-[44px] min-w-[44px] grid place-items-center" onClick={() => setCom(null)}><X size={16} aria-hidden /></button></div>
          : room?.commitment ? <div className="min-h-[44px] rounded-xl border border-[#1e293b] px-3 flex items-center gap-2 text-xs text-tx2"><Handshake size={16} aria-hidden />התחייבת: {room.commitment.kind}</div>
          : <button type="button" data-testid="room-commit" onClick={() => setPick(v => !v)} aria-expanded={pick} className="min-h-[44px] rounded-xl border border-[#38bdf8]/50 bg-[#38bdf8]/10 px-3 flex items-center gap-2 text-sm font-bold text-start"><Handshake size={17} className="text-[#38bdf8] shrink-0" aria-hidden />להתחייב בתמורה (אופציונלי)</button>}
        {pick && !com && <div className="grid gap-1.5" data-testid="room-commit-picker">{COMMITS[t.cat].map(c => <button key={c} type="button" className="min-h-[44px] rounded-lg border border-[#1e293b] bg-[#0b1120] px-3 text-sm text-start" onClick={() => { setCom({ kind: c, text: `התחייבתי ל${t.name}: ${c}` }); setPick(false) }}>{c}</button>)}</div>}
        <div className="relative"><div className="flex gap-2 overflow-x-auto pb-1 ps-1 pe-8 [scrollbar-width:none]" data-testid="room-chips">{CHIPS[t.cat].map(([label, line]) => <button key={label} type="button" disabled={locked} className="min-h-[44px] shrink-0 rounded-xl border border-[#1e293b] bg-[#0b1120] px-3 text-sm whitespace-nowrap disabled:opacity-40" onClick={() => { setText(line); input.current?.focus() }}>{label}</button>)}</div>
          <span className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#131c31] to-transparent" aria-hidden /></div>
        <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); void send() }}>
          <button type="submit" data-testid="room-send" disabled={!can} className="min-h-[48px] px-4 rounded-xl bg-[#38bdf8] text-[#0b1120] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"><Send size={16} aria-hidden className="-scale-x-100" />שליחה</button>
          <textarea ref={input} data-testid="room-input" rows={1} dir="auto" maxLength={MR.maxPlayerChars} value={text} disabled={locked || left <= 0} onChange={e => setText(e.target.value)} aria-label="הודעה לדמות" placeholder={left > 0 ? `כתבו הודעה חופשית (${left} נשארו)...` : 'נגמרו ההודעות בפגישה. אפשר לסיים.'}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() } }} className="flex-1 min-h-[48px] max-h-[96px] rounded-xl border border-[#1e293b] bg-[#0b1120] px-3 py-3 text-sm outline-none focus:border-[#38bdf8] disabled:opacity-50" />
        </form>
        {noActions && <p className="text-[11px] text-amber-300">אין פעולות החודש. הודעה ראשונה עולה פעולה אחת.</p>}
      </footer>
      {bg && <div className="absolute inset-0 z-10 flex items-end bg-black/60" onClick={() => setBg(false)}><div className="w-full max-h-[80%] overflow-y-auto rounded-t-2xl bg-[#131c31] border-t border-[#1e293b] p-4 grid gap-2.5" onClick={e => e.stopPropagation()} role="dialog" aria-label="רקע על הדמות" data-testid="room-bg-sheet">
        <div className="flex items-center justify-between"><h3 className="font-extrabold text-sm">רקע: {t.name}</h3><button type="button" aria-label="סגירה" className="min-h-[44px] min-w-[44px] grid place-items-center" onClick={() => setBg(false)}><X size={18} aria-hidden /></button></div>
        <dl className="grid gap-2 text-sm"><div><dt className="text-[11px] text-tx2">סוג</dt><dd>{CAT_LABEL[t.cat]}{t.party ? ` · ${t.party}` : ''}{t.city ? ` · ${t.city}` : ''}{t.outlet ? ` · ${t.outlet}` : ''}</dd></div>
          {t.politicalAffinity && <div><dt className="text-[11px] text-tx2">קרבה פוליטית</dt><dd>{t.politicalAffinity}</dd></div>}
          <div><dt className="text-[11px] text-tx2">רוצה</dt><dd>{t.wants}</dd></div><div><dt className="text-[11px] text-tx2">איך משכנעים</dt><dd>{t.persuasion}</dd></div>
          <div><dt className="text-[11px] text-tx2">התחייבויות פעילות</dt><dd>{pledges.length || room?.commitment ? <ul className="grid gap-1">{room?.commitment && <li>{room.commitment.text}</li>}{pledges.map(p => <li key={p.id}>{p.text} <span className="text-tx2 text-[11px]">(עד <span dir="ltr" className="num">{p.dueDate}</span>)</span></li>)}</ul> : 'אין'}</dd></div></dl>
      </div></div>}
    </div>)
  return createPortal(body, document.body)
}

/** One room for the whole app: any screen calls `useRoom.getState().open(id)`; `MeetingRoomHost` (mounted once in App) renders it. */
export const useRoom = create<{ id: string | null; open: (id: string) => void; close: () => void }>(set => ({ id: null, open: id => set({ id }), close: () => set({ id: null }) }))
export function MeetingRoomHost() { const { id, close } = useRoom(); return id ? <MeetingRoomModal key={id} targetId={id} onClose={close} /> : null }
