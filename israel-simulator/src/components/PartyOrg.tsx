import { Megaphone, Landmark, MapPin, Sparkles, Heart, FileText, Coins, Lock, Flag } from 'lucide-react'
import type { ReactNode } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn } from './ui'
import { BUILDINGS, capitalRegen, nationOf, ncfg } from '../engine/nation'
import { partyAccess } from '../engine/access'
import { fmtMoney } from '../utils/money'
import { GovBadge } from './Realism2'
import { go } from '../utils/useRoute'
/** Party area (mockup style): a header with capital / campaign power / active institutions, and institution cards with 3-step level bars. */
/** signed number isolated left-to-right so the plus stays in front of the digits inside Hebrew text */

const D = ({ children }: { children: ReactNode }) => <span className="num" dir="ltr">{children}</span>
const n = (v: number) => <D>+{v}</D>
const META: Record<string, { icon: typeof Landmark; tone: string; text: string; gain: (o: typeof ncfg.organization) => ReactNode }> = {
  hq: { icon: Landmark, tone: 'text-sky-300 bg-sky-500/10 border-sky-500/30', text: 'ניהול מרכזי של המפלגה, גיוס תרומות ותיאום קמפיין ארצי.', gain: o => <>הון/חודש {n(o.hq)}</> },
  region: { icon: MapPin, tone: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', text: 'נוכחות קבועה בפריפריה ובערים הגדולות לחיזוק התמיכה האזורית.', gain: o => <>הון/חודש {n(o.region)}</> },
  youth: { icon: Sparkles, tone: 'text-violet-300 bg-violet-500/10 border-violet-500/30', text: 'מגדילה תמיכה בקרב צעירים ומזינה את רשת הפעילים והדיגיטל.', gain: o => <>כוח קמפיין {n(o.youth)}</> },
  volunteers: { icon: Heart, tone: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', text: 'פעילי שטח ליום הבחירות, דוכנים וגיוס מצביעים מתלבטים.', gain: o => <>הון/חודש {n(o.volunteers)} · כוח קמפיין {n(o.volunteers)}</> },
  policy: { icon: FileText, tone: 'text-amber-300 bg-amber-500/10 border-amber-500/30', text: 'מכינים מצע מקצועי והצעות חוק שמחזקות את אמינות המפלגה.', gain: o => <>הון/חודש {n(o.policy)}</> },
}
const roleLabel = (leader: boolean) => (leader ? 'יו״ר המפלגה' : 'ח״כ בסיעה')
export function PartyHeader({ collapsed }: { collapsed?: boolean }) {
  const { game: g } = useGame(); const n = nationOf(g); const o = ncfg.organization; const p = g.parties.find(x => x.id === g.career?.partyId)
  const active = Object.values(n.org).filter(v => v > 0).length; const boost = n.campaignBoost[p?.id ?? ''] ?? 0
  const name = p?.hebrewName ?? 'ללא מפלגה'; const k = g.career61; const lead = !!p && p.leaderId === g.career?.personId
  if (collapsed) return <div className="rounded-xl border border-line bg-black/20 px-3 min-h-[36px] flex items-center text-xs text-tx2 gap-1.5 overflow-hidden whitespace-nowrap" data-testid="party-header">
    <b className="text-tx1 truncate min-w-0">{name}</b>{p && <span className="shrink-0">· <span className="num">{p.seats}</span> מנדטים</span>}{k && <span className="shrink-0">· {roleLabel(lead)}</span>}{p && <span className="shrink-0 ms-auto"><GovBadge party={p} /></span>}
    {!k && <> · הון <b className="text-tx1" data-testid="capital"><D>{n.capital}/{o.capitalMax}</D></b> · מוסדות <D>{active}/{Object.keys(BUILDINGS).length}</D></>}</div>
  const cell = (icon: ReactNode, label: string, val: ReactNode, extra?: ReactNode, tid?: string) => <div className="grid gap-1 min-w-0"><span className="inline-flex items-center gap-1 text-tx2 whitespace-nowrap">{icon}{label}</span><span className="flex items-center gap-1.5"><b className="text-sm" data-testid={tid}>{val}</b>{extra}</span></div>
  return (
    <div className="card p-3 grid gap-2 border-t-2 border-t-accent" data-testid="party-header">
      <div className="flex items-center justify-between gap-2"><b className="text-lg leading-tight truncate">{name}</b><span className="flex items-center gap-1.5 shrink-0">{k && <Badge tone={lead ? 'ok' : 'mute'}>{roleLabel(lead)}</Badge>}{p && <Badge tone="info"><span className="num">{p.seats}</span> מנדטים</Badge>}</span></div>
      <div className="grid grid-cols-3 gap-2 items-end text-xs">
        {k
          ? cell(<Coins size={13} className="text-amber-300" aria-hidden />, 'קופת המפלגה', <D>{fmtMoney(k.funds)}</D>, undefined, 'party-funds')
          : <div className="grid gap-1"><span className="inline-flex items-center gap-1 text-tx2"><Coins size={13} className="text-amber-300" aria-hidden />הון פוליטי</span><span className="flex items-center gap-1.5"><b className="text-sm" data-testid="capital"><D>{n.capital}/{o.capitalMax}</D></b><b className="text-emerald-300"><D>+{capitalRegen(g).toFixed(1)}</D></b></span>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-label="הון פוליטי" aria-valuemin={0} aria-valuemax={o.capitalMax} aria-valuenow={n.capital}><div className="h-full bg-gradient-to-l from-sky-400 to-blue-600" style={{ width: `${Math.min(100, (n.capital / o.capitalMax) * 100)}%` }} /></div></div>}
        {cell(<Landmark size={13} aria-hidden />, 'מוסדות', <D>{active}/{Object.keys(BUILDINGS).length}</D>)}
        {cell(<Megaphone size={13} aria-hidden />, 'כוח קמפיין', <span className="text-sky-300"><D>{boost >= 0 ? '+' : ''}{boost.toFixed(1)}</D></span>)}</div>
    </div>)
}
export function OrgTab({ onCamp }: { onCamp?: () => void }) {
  const { game: g, apply } = useGame(); const n = nationOf(g); const o = ncfg.organization
  const k = g.career61; const pid = g.career?.partyId; const acc = pid ? partyAccess(g, pid) : null
  const locked = !!k && !!acc && !acc.open; const canAct = !!k && k.actionsLeft > 0 && !g.career?.legacy
  return (
    <div className="grid gap-2.5" data-testid="org-tab">
      {locked && <div className="card p-3 grid gap-2 border-amber-500/40 bg-amber-500/5" data-testid="org-locked"><p className="flex items-start gap-2 text-sm"><Lock size={16} strokeWidth={1.75} className="text-amber-300 shrink-0 mt-0.5" aria-hidden />הקמת ושדרוג מוסדות המפלגה פתוחים ליו״ר המפלגה בלבד.</p>
        <div className="grid grid-cols-2 gap-2"><button type="button" className="min-h-[44px] rounded-xl border border-accent/50 text-accent text-sm font-bold flex items-center justify-center gap-1.5" onClick={() => onCamp?.()} data-testid="org-to-camp"><Flag size={15} strokeWidth={1.75} aria-hidden />המחנה שלך</button>
          <button type="button" className="min-h-[44px] rounded-xl border border-line text-sm font-bold flex items-center justify-center gap-1.5" onClick={() => go('m-bureau')} data-testid="org-to-bureau"><Landmark size={15} strokeWidth={1.75} aria-hidden />לשכת המפלגה</button></div></div>}
      <div className="grid grid-cols-2 gap-2.5">
      {Object.entries(BUILDINGS).map(([id, label], i, all) => {
        const m = META[id]; const Icon = m.icon; const lvl = n.org[id] ?? 0; const maxed = lvl >= o.maxLevel
        const cost = k ? o.buildingFunds * (lvl + 1) : o.buildingCost * (lvl + 1); const have = k ? k.funds : n.capital; const lack = Math.max(0, cost - have)
        const wide = all.length % 2 === 1 && i === all.length - 1
        const money = ['hq', 'region', 'volunteers', 'policy'].includes(id); const camp = id === 'youth' || id === 'volunteers'
        const w = (o as unknown as Record<string, number>)[id]
        const gain = k ? <>{money && <span className="block">קופה/חודש <D>+{fmtMoney(w * o.fundsPerPoint)}</D></span>}{camp && <span className="block">כוח קמפיין <D>+{w}</D></span>}</> : m.gain(o)
        return (
          <div key={id} data-testid="org-card" data-level={lvl} className={`card p-3 grid gap-2 ${wide ? 'col-span-2' : ''}`}>
            <div className="flex items-start gap-2.5"><span className={`w-10 h-10 rounded-xl grid place-items-center border shrink-0 ${m.tone}`} aria-hidden><Icon size={20} /></span>
              <div className="min-w-0 flex-1"><b className="text-[15px] leading-tight block">{label}</b>
                <span className="flex items-center gap-1 mt-1 text-[11px] text-tx2" aria-label={`רמה ${lvl} מתוך ${o.maxLevel}`}>{Array.from({ length: o.maxLevel }, (_, j) => <i key={j} className={`w-2.5 h-2.5 rounded-full border ${j < lvl ? 'bg-accent border-accent' : 'border-slate-500'}`} aria-hidden />)}<span className="ms-1">רמה <span className="num">{lvl}/{o.maxLevel}</span></span></span></div></div>
            <p className="text-[11px] text-tx2 leading-snug">{maxed ? 'רמה מקסימלית' : gain}{!maxed && k && <span className="block">עולה פעולה <D>1</D></span>}</p>
            <Btn size="sm" variant={maxed || lack > 0 || locked ? 'default' : 'primary'} className="min-h-[44px] w-full" disabled={maxed || lack > 0 || locked || (!!k && !canAct)} onClick={() => apply({ type: 'NATION_ACT', act: 'build', target: id }, label)}>{maxed ? 'מקסימום' : <span className="whitespace-nowrap">{lvl === 0 ? 'הקם' : 'שדרג'} · <D>{k ? fmtMoney(cost) : cost}</D></span>}</Btn>
            {!maxed && lack > 0 && !locked && <b className="text-[11px] text-amber-300" data-testid="lack">חסרים <D>{k ? fmtMoney(Number(lack.toFixed(1))) : Number(lack.toFixed(1))}</D>{k ? '' : ' הון'}</b>}
          </div>)
      })}</div>
    </div>)
}
