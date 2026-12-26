import { useEffect, useState } from 'react'
import { Bell, Briefcase, Landmark, MessageSquareQuote, UserCircle2, Users } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal } from './ui'
import { DEC } from '../engine/decision'
import { loadNarrativeSettings } from '../narrative/store'
import type { DecisionState } from '../types'

const KIND = { mk: { label: 'ח"כ', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40', I: Landmark }, contact: { label: 'איש קשר', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', I: Users }, advisor: { label: 'יועץ', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40', I: Briefcase }, party_leader: { label: 'יו"ר מפלגה', cls: 'bg-purple-500/15 text-purple-300 border-purple-500/40', I: UserCircle2 } } as const
const initials = (n: string) => n.replace(/[^\u0590-\u05ffA-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('')
const TONE = { primary: 'border-accent/70 bg-accent/10', default: 'border-line bg-white/[.03]', danger: 'border-rose-500/60 bg-rose-500/5' } as const

/** the card of the inbox in the career home: sender, reason and a way in */
export function InboxCard({ d, onOpen }: { d: DecisionState; onOpen: () => void }) {
  const { game: g } = useGame(); const more = g.career61?.inboxQueue?.length ?? 0
  return (<button type="button" className="card p-3 text-start min-h-[56px] border-warn/60 w-full" data-testid="decision-open" onClick={onOpen}>
    <div className="text-[11px] text-warn inline-flex items-center gap-1"><Bell size={12} strokeWidth={1.75} aria-hidden />פניות והחלטות{more ? ` · עוד ${more}` : ''}</div>
    <div className="font-bold text-sm">{d.title}</div><div className="text-xs text-tx2">{d.senderName} · {d.senderRole}</div></button>)
}

/** the open message: sender header, context, body, real-consequence choices, optional free text, and "not now" */
export function DecisionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { game: g, apply } = useGame(); const d = g.career61?.decision; const [text, setText] = useState(''); const [free, setFree] = useState(false); const [ai, setAi] = useState(false); const [res, setRes] = useState<{ text: string; lines: string[] } | null>(null)
  useEffect(() => { let on = true; loadNarrativeSettings().then(s => { if (on) setAi(!!s.enabled && !!s.apiKey) }).catch(() => undefined); return () => { on = false } }, [])
  const funds = g.career61?.funds ?? 0
  const send = (a: { choiceId?: string; text?: string }) => { if (apply({ type: 'CAREER61_INBOX', ...a })) { setText(''); setFree(false); const l = useGame.getState().game.career61?.decisionLog?.[0]; setRes(l ? { text: l.text, lines: l.lines } : { text: '', lines: [] }) } }
  const close = () => { setRes(null); onClose() }
  if (!d?.triggerType && !res) return <Modal open={open} onClose={close} title="פניות והחלטות"><p className="text-sm text-tx2">אין פניות פתוחות.</p></Modal>
  if (res) return (<Modal open={open} onClose={close} title="התוצאה"><div className="grid gap-3" data-testid="decision-result"><p className="text-sm">{res.text}</p>
    {res.lines.length > 0 && <ul className="grid gap-1 text-sm" dir="rtl">{res.lines.map((l, i) => <li key={i} className="text-tx2">{l}</li>)}</ul>}
    <Btn variant="primary" className="min-h-[48px]" onClick={() => { setRes(null); if (!useGame.getState().game.career61?.decision) onClose() }}>{g.career61?.decision ? 'להודעה הבאה' : 'סגירה'}</Btn></div></Modal>)
  const kd = KIND[d!.senderType ?? 'mk']; const I = kd.I
  return (<Modal open={open} onClose={close} title={d!.title ?? 'פנייה'}>
    <div className="grid gap-3" data-testid="decision-modal" data-trigger={d!.triggerType}>
      <div className="flex items-center gap-3 min-w-0" data-testid="sender-header">
        <span className={`shrink-0 h-12 w-12 rounded-full border flex items-center justify-center font-black text-base ${kd.cls}`} aria-hidden>{initials(d!.senderName ?? '') || <I size={20} />}</span>
        <div className="min-w-0 flex-1"><b className="block truncate">{d!.senderName}</b><span className="block text-xs text-tx2 truncate">{d!.senderRole}{d!.senderOrg ? ` · ${d!.senderOrg}` : ''}</span></div>
        {d!.senderTrust !== undefined && <span className="shrink-0 px-2.5 py-1 rounded-full border border-line text-[11px] font-bold whitespace-nowrap">אמון <b className="num" dir="ltr">{d!.senderTrust}/100</b></span>}</div>
      {d!.isRealPerson && <p className="text-[11px] text-amber-300" data-testid="satire">דמות ציבורית אמיתית · אירוע סימולציה בדיוני</p>}
      {d!.contextReason && <span className="inline-flex items-center gap-1.5 w-fit max-w-full px-2.5 py-1 rounded-full border border-sky-500/40 bg-sky-500/10 text-[11px] font-bold text-sky-300" data-testid="context-reason"><MessageSquareQuote size={12} aria-hidden /><span className="truncate">{d!.contextReason}</span></span>}
      <p className="text-sm leading-relaxed" data-testid="message-body">{d!.body}</p>
      <div className="grid gap-2" data-testid="decision-choices">{d!.choices?.map(c => <button key={c.id} type="button" disabled={!!c.costFunds && funds < c.costFunds} data-testid={`choice-${c.id}`} className={`min-h-[48px] w-full rounded-xl border px-3 py-2 text-start grid gap-0.5 disabled:opacity-40 ${TONE[c.tone ?? 'default']}`} onClick={() => send({ choiceId: c.id })}><b className="text-sm">{c.label}</b><span className="text-[11px] text-tx2 leading-snug">{c.hint}{c.costFunds ? ` · עלות ₪${c.costFunds}K` : ''}</span></button>)}</div>
      {ai && <div className="grid gap-2"><button type="button" className="min-h-[44px] text-xs font-bold text-accent text-start" aria-expanded={free} data-testid="free-toggle" onClick={() => setFree(v => !v)}>תגובה חופשית</button>
        {free && <div className="grid gap-2"><textarea aria-label="התגובה שלך" className="input min-h-[90px]" maxLength={DEC.maxText} value={text} onChange={e => setText(e.target.value)} placeholder="מה אתם עונים?" /><Btn variant="primary" className="min-h-[48px]" disabled={text.trim().length < 2} onClick={() => send({ text })}>שליחה</Btn></div>}</div>}
      <Btn className="min-h-[44px]" data-testid="defer" onClick={close}>לא עכשיו</Btn></div></Modal>)
}
