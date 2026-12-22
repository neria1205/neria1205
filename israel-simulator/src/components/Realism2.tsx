import { Handshake, Layers, Landmark, Users, Vote } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { GOV_LABEL, governanceOf } from '../engine/realism2'
import type { GovernanceType, Party } from '../types'

const ICON = { primaries: Vote, leader_party: Users, council_haredi: Landmark } as const
const HINT: Record<GovernanceType, string> = { primaries: 'פריימריז פתוחים: ראשי רשויות, פעילים וקבלנים משפיעים על המקום ברשימה', leader_party: 'היו"ר בוחר את הרשימה: הקרבה אליו קובעת, ומהפכות פנימיות נדירות', council_haredi: 'מועצת חכמים מכוונת: קווים אדומים בדת וגיוס, כמעט בלי מרידות' }
export function GovBadge({ party, withHint }: { party: Party; withHint?: boolean }) {
  const t = governanceOf(party); const I = ICON[t]
  return (<span className="inline-flex items-center gap-1.5 flex-wrap" data-testid="gov-type"><span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-line text-[11px] font-bold text-sky-300 whitespace-nowrap" data-gov={t}><I size={12} strokeWidth={1.75} aria-hidden />{GOV_LABEL[t]}</span>{withHint && <span className="text-[11px] text-tx2">{HINT[t]}</span>}</span>)
}
/** the agreements the parties signed during the campaign (surplus-vote agreements and technical blocs) */
export function DealsCard() {
  const { game: g } = useGame(); const d = g.campaign?.deals; const nm = (id: string) => g.parties.find(p => p.id === id)?.shortName ?? id
  if (!d || (!d.surplus.length && !d.blocs.length)) return <p className="text-xs text-tx2" data-testid="deals-empty">עדיין לא נחתמו הסכמי עודפים או בלוקים טכניים.</p>
  return (<div className="grid gap-1.5" data-testid="deals-list">
    {d.blocs.map(b => <p key={b.label} className="flex items-center gap-2 text-sm"><Layers size={14} strokeWidth={1.75} className="text-sky-300 shrink-0" aria-hidden /><span>{b.label}</span></p>)}
    {d.surplus.map(([a, b]) => <p key={a + b} className="flex items-center gap-2 text-sm"><Handshake size={14} strokeWidth={1.75} className="text-emerald-300 shrink-0" aria-hidden /><span>הסכם עודפים: {nm(a)} + {nm(b)}</span></p>)}</div>)
}
/** election night: seats flipped by a Bader-Ofer agreement and the blocs that split back */
export function NightDeals() {
  const { game: g } = useGame(); const d = g.campaign?.deals; const nm = (id: string) => g.parties.find(p => p.id === id)?.shortName ?? id
  const gains = Object.entries(d?.gains ?? {}); const split = d?.split ?? []
  if (!gains.length && !split.length) return null
  return (<section className="card p-3 grid gap-2 mb-3" data-testid="night-deals"><h3 className="font-extrabold text-sm flex items-center gap-2"><Handshake size={16} strokeWidth={1.75} className="text-emerald-300" aria-hidden />הסכמים ותוצאותיהם</h3>
    {gains.map(([id, n]) => <p key={id} className="text-sm flex items-center justify-between gap-2"><span>{nm(id)}</span><b className="num text-emerald-300" dir="ltr">+{n} מנדט מהסכם עודפים</b></p>)}
    {split.map(sp => <p key={sp.label} className="text-xs text-tx2">{sp.label} התפצלה: {Object.entries(sp.seats).map(([id, n]) => `${nm(id)} ${n}`).join(' · ')}</p>)}</section>)
}
