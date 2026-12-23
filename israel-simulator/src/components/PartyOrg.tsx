import { Megaphone, Landmark, MapPin, Sparkles, Heart, FileText, Coins } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn } from './ui'
import { BUILDINGS, capitalRegen, nationOf, ncfg } from '../engine/nation'
/** Party area (mockup style): a header with capital / campaign power / active institutions, and institution cards with 3-step level bars. */
/** signed number isolated left-to-right so the plus stays in front of the digits inside Hebrew text */

const n = (v: number) => `\u2066+${v}\u2069`
const META: Record<string, { icon: typeof Landmark; tone: string; text: string; gain: (o: typeof ncfg.organization) => string }> = {
  hq: { icon: Landmark, tone: 'text-sky-300 bg-sky-500/10 border-sky-500/30', text: 'ניהול מרכזי של המפלגה, גיוס תרומות ותיאום קמפיין ארצי.', gain: o => `הון/חודש ${n(o.hq)}` },
  region: { icon: MapPin, tone: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', text: 'נוכחות קבועה בפריפריה ובערים הגדולות לחיזוק התמיכה האזורית.', gain: o => `הון/חודש ${n(o.region)}` },
  youth: { icon: Sparkles, tone: 'text-violet-300 bg-violet-500/10 border-violet-500/30', text: 'מגדילה תמיכה בקרב צעירים ומזינה את רשת הפעילים והדיגיטל.', gain: o => `כוח קמפיין ${n(o.youth)}` },
  volunteers: { icon: Heart, tone: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', text: 'פעילי שטח ליום הבחירות, דוכנים וגיוס מצביעים מתלבטים.', gain: o => `הון/חודש ${n(o.volunteers)} · כוח קמפיין ${n(o.volunteers)}` },
  policy: { icon: FileText, tone: 'text-amber-300 bg-amber-500/10 border-amber-500/30', text: 'מכינים מצע מקצועי והצעות חוק שמחזקות את אמינות המפלגה.', gain: o => `הון/חודש ${n(o.policy)}` },
}
export function PartyHeader({ collapsed }: { collapsed?: boolean }) {
  const { game: g } = useGame(); const n = nationOf(g); const o = ncfg.organization; const p = g.parties.find(x => x.id === g.career?.partyId)
  const active = Object.values(n.org).filter(v => v > 0).length; const boost = n.campaignBoost[p?.id ?? ''] ?? 0
  const name = p?.hebrewName ?? 'ללא מפלגה'
  if (collapsed) return <div className="rounded-xl border border-line bg-black/20 px-3 min-h-[36px] flex items-center text-xs text-tx2 gap-1.5 flex-wrap" data-testid="party-header">{name}{p && <> · {p.seats} מנדטים</>} · הון <b className="text-tx1 tabular-nums" dir="ltr" data-testid="capital">{n.capital}/{o.capitalMax}</b> · מוסדות {active}/{Object.keys(BUILDINGS).length}</div>
  return (
    <div className="card p-3 grid gap-2 border-t-2 border-t-accent" data-testid="party-header">
      <div className="flex items-center justify-between gap-2"><b className="text-lg leading-tight truncate">{name}</b>{p && <Badge tone="info">{p.seats} מנדטים</Badge>}</div>
      <div className="grid grid-cols-3 gap-2 items-end text-xs">
        <div className="grid gap-1"><span className="inline-flex items-center gap-1 text-tx2"><Coins size={13} className="text-amber-300" aria-hidden />הון פוליטי</span><span className="flex items-center gap-1.5"><b className="tabular-nums text-sm" dir="ltr" data-testid="capital">{n.capital}/{o.capitalMax}</b><b className="text-emerald-300 tabular-nums" dir="ltr">+{capitalRegen(g).toFixed(1)}</b></span>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-label="הון פוליטי" aria-valuemin={0} aria-valuemax={o.capitalMax} aria-valuenow={n.capital}><div className="h-full bg-gradient-to-l from-sky-400 to-blue-600" style={{ width: `${Math.min(100, (n.capital / o.capitalMax) * 100)}%` }} /></div></div>
        <div className="grid gap-1"><span className="inline-flex items-center gap-1 text-tx2"><Landmark size={13} aria-hidden />מוסדות</span><b className="tabular-nums text-sm text-right" dir="ltr">{active}/{Object.keys(BUILDINGS).length}</b></div>
        <div className="grid gap-1"><span className="inline-flex items-center gap-1 text-tx2"><Megaphone size={13} aria-hidden />כוח קמפיין</span><b className="text-sky-300 tabular-nums text-sm text-right" dir="ltr">{boost >= 0 ? '+' : ''}{boost.toFixed(1)}</b></div></div>
    </div>)
}
export function OrgTab() {
  const { game: g, apply } = useGame(); const n = nationOf(g); const o = ncfg.organization
  return (
    <div className="grid grid-cols-2 gap-2.5" data-testid="org-tab">
      {Object.entries(BUILDINGS).map(([id, label], i, all) => {
        const m = META[id]; const Icon = m.icon; const lvl = n.org[id] ?? 0; const cost = o.buildingCost * (lvl + 1); const maxed = lvl >= o.maxLevel; const lack = Math.max(0, cost - n.capital)
        const wide = all.length % 2 === 1 && i === all.length - 1
        return (
          <div key={id} data-testid="org-card" data-level={lvl} className={`card p-3 grid gap-2 ${wide ? 'col-span-2' : ''}`}>
            <div className="flex items-start gap-2.5"><span className={`w-10 h-10 rounded-xl grid place-items-center border shrink-0 ${m.tone}`} aria-hidden><Icon size={20} /></span>
              <div className="min-w-0 flex-1"><b className="text-[15px] leading-tight block">{label}</b>
                <span className="flex items-center gap-1 mt-1 text-[11px] text-tx2" aria-label={`רמה ${lvl} מתוך ${o.maxLevel}`}>{Array.from({ length: o.maxLevel }, (_, j) => <i key={j} className={`w-2.5 h-2.5 rounded-full border ${j < lvl ? 'bg-accent border-accent' : 'border-slate-500'}`} aria-hidden />)}<span className="ms-1">רמה {lvl}/{o.maxLevel}</span></span></div></div>
            <p className="text-[11px] text-tx2 leading-snug">{maxed ? 'רמה מקסימלית' : m.gain(o)}</p>
            <Btn size="sm" variant={maxed || lack > 0 ? 'default' : 'primary'} className="min-h-[44px] w-full" disabled={maxed || lack > 0} onClick={() => apply({ type: 'NATION_ACT', act: 'build', target: id }, label)}>{maxed ? 'מקסימום' : `${lvl === 0 ? 'הקם' : 'שדרג'} \u2066(${cost})\u2069`}</Btn>
            {!maxed && lack > 0 && <b className="text-[11px] text-amber-300" data-testid="lack">חסרים {Number(lack.toFixed(1))} הון</b>}
          </div>)
      })}
    </div>)
}
