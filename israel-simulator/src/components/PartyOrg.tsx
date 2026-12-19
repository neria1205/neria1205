import { Flag, Landmark, MapPin, Sparkles, Heart, FileText, Coins } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn } from './ui'
import { BUILDINGS, capitalRegen, nationOf, ncfg } from '../engine/nation'

/** Party area (mockup style): a header with capital / campaign power / active institutions, and institution cards with 3-step level bars. */
const META: Record<string, { icon: typeof Landmark; tone: string; text: string; gain: (o: typeof ncfg.organization) => string }> = {
  hq: { icon: Landmark, tone: 'text-sky-300 bg-sky-500/10 border-sky-500/30', text: 'ניהול מרכזי של המפלגה, גיוס תרומות ותיאום קמפיין ארצי.', gain: o => `+${o.hq} הון/חודש` },
  region: { icon: MapPin, tone: 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', text: 'נוכחות קבועה בפריפריה ובערים הגדולות לחיזוק התמיכה האזורית.', gain: o => `+${o.region} הון/חודש` },
  youth: { icon: Sparkles, tone: 'text-violet-300 bg-violet-500/10 border-violet-500/30', text: 'מגדילה תמיכה בקרב צעירים ומזינה את רשת הפעילים והדיגיטל.', gain: o => `+${o.youth} כוח קמפיין` },
  volunteers: { icon: Heart, tone: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', text: 'פעילי שטח ליום הבחירות, דוכנים וגיוס מצביעים מתלבטים.', gain: o => `+${o.volunteers} הון/חודש · +${o.volunteers} כוח קמפיין` },
  policy: { icon: FileText, tone: 'text-amber-300 bg-amber-500/10 border-amber-500/30', text: 'מכינים מצע מקצועי והצעות חוק שמחזקות את אמינות המפלגה.', gain: o => `+${o.policy} הון/חודש` },
}
export function PartyHeader() {
  const { game: g } = useGame(); const n = nationOf(g); const o = ncfg.organization; const p = g.parties.find(x => x.id === g.career?.partyId)
  const active = Object.values(n.org).filter(v => v > 0).length; const boost = n.campaignBoost[p?.id ?? ''] ?? 0
  return (
    <div className="card p-3 grid gap-3 border-t-2 border-t-accent" data-testid="party-header">
      <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-xl grid place-items-center bg-accent/15 border border-accent/40 text-accent shrink-0" aria-hidden><Flag size={22} /></span>
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-lg leading-tight">{p?.hebrewName ?? 'ללא מפלגה'}</b>{p && <Badge tone="info">{p.seats} מנדטים</Badge>}</div>
          <p className="text-xs text-tx2">ניהול מוסדות המפלגה, המחנה הפנימי והסברה</p></div></div>
      <div className="rounded-xl border border-line bg-white/[0.03] p-3 grid gap-2">
        <div className="flex items-center justify-between text-sm"><span className="inline-flex items-center gap-1.5 font-bold"><Coins size={16} className="text-amber-300" aria-hidden />הון פוליטי</span>
          <span className="inline-flex items-center gap-2"><Badge tone="ok">+{capitalRegen(g).toFixed(1)} לחודש</Badge><b className="tabular-nums" dir="ltr" data-testid="capital">{n.capital} / {o.capitalMax}</b></span></div>
        <div className="h-2 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-label="הון פוליטי" aria-valuemin={0} aria-valuemax={o.capitalMax} aria-valuenow={n.capital}><div className="h-full bg-gradient-to-l from-sky-400 to-blue-600" style={{ width: `${Math.min(100, (n.capital / o.capitalMax) * 100)}%` }} /></div>
        <div className="flex justify-between text-xs text-tx2"><span>מוסדות פעילים: <b className="text-tx1">{active}/{Object.keys(BUILDINGS).length}</b></span><span>כוח קמפיין ארגוני: <b className="text-sky-300 tabular-nums">{boost >= 0 ? '+' : ''}{boost.toFixed(1)}</b></span></div>
      </div>
    </div>)
}
export function OrgTab() {
  const { game: g, apply } = useGame(); const n = nationOf(g); const o = ncfg.organization
  return (
    <div className="grid gap-2.5" data-testid="org-tab">
      <div><h2 className="font-extrabold text-base">מוסדות המפלגה</h2><p className="text-xs text-tx2">השקעה במוסדות מגדילה חודשית הכנסה של הון פוליטי וכוח שטח</p></div>
      {Object.entries(BUILDINGS).map(([id, label]) => {
        const m = META[id]; const Icon = m.icon; const lvl = n.org[id] ?? 0; const cost = o.buildingCost * (lvl + 1); const maxed = lvl >= o.maxLevel; const lack = Math.max(0, cost - n.capital)
        return (
          <div key={id} data-testid="org-card" data-level={lvl} className={`rounded-2xl border p-3 grid gap-2 ${lvl > 0 ? 'border-accent/50 bg-accent/5' : 'border-line bg-white/[0.03]'}`}>
            <div className="flex items-start gap-3"><span className={`w-11 h-11 rounded-xl grid place-items-center border shrink-0 ${m.tone}`} aria-hidden><Icon size={22} /></span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-base">{label}</b><Badge tone={lvl > 0 ? 'info' : 'mute'}>רמה {lvl}/{o.maxLevel}</Badge></div><p className="text-xs text-tx2 leading-snug mt-0.5">{m.text}</p></div>
              <Btn size="sm" variant={maxed || lack > 0 ? 'default' : 'primary'} className="min-h-[44px] shrink-0" disabled={maxed || lack > 0} onClick={() => apply({ type: 'NATION_ACT', act: 'build', target: id }, label)}>{maxed ? 'מקסימום' : `${lvl === 0 ? 'הקם' : 'שדרג'} (${cost})`}</Btn></div>
            <div className="grid grid-cols-3 gap-1.5" aria-hidden>{Array.from({ length: o.maxLevel }, (_, i) => <span key={i} className={`h-1.5 rounded-full ${i < lvl ? 'bg-accent shadow-[0_0_8px_rgba(59,130,246,.6)]' : 'bg-white/10'}`} />)}</div>
            <div className="flex justify-between gap-2 text-[11px]"><span className="text-tx2">{maxed ? 'הושלם' : `רמה ${lvl + 1} תיתן: ${m.gain(o)}`}</span>{!maxed && (lack > 0 ? <b className="text-amber-300" data-testid="lack">חסרים {Number(lack.toFixed(1))} הון</b> : <b className="text-emerald-300">אפשר לבצע עכשיו</b>)}</div>
          </div>)
      })}
    </div>)
}
