import type { CampaignDeals, GameState, GovernanceType, Party } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/realism2.json'
import { allocateSeats } from './seats'
import { distance } from './analysis'
import { contactsOf } from './contactsRoster'
import { logEvent } from './log'
import { uid } from '../utils/misc'

/** REALISM PHASE 2 – Bader-Ofer surplus agreements, technical blocs (joint runs) and party governance archetypes. */
export const R2 = cfgRaw as unknown as {
  surplus: { aiMaxDistance: number; max: number; playerMax: number }
  bloc: { maxPopPct: number; aiMaxDistance: number; minCombinedMargin: number }
  governance: { byId: Record<string, GovernanceType>; fallback: GovernanceType
    primaries: { contactCats: string[]; minRel: number; perAlly: number; boost: number; maxBonus: number; rallyBoost: number }
    leader_party: { closenessWeight: number; coupFactor: number }; council_haredi: { religionWeight: number; coupFactor: number } }
  labels: Record<GovernanceType, string>
}
export const GOV_LABEL = R2.labels
export const governanceOf = (p: Pick<Party, 'id' | 'governanceType'>): GovernanceType => p.governanceType ?? R2.governance.byId[p.id] ?? R2.governance.fallback
export function ensureGovernance(s: GameState) { for (const p of s.parties) if (!p.governanceType) p.governanceType = governanceOf(p) }
/** how likely an internal leadership revolt is, relative to the default */
export const coupFactor = (p: Party): number => { const g = governanceOf(p); return g === 'leader_party' ? R2.governance.leader_party.coupFactor : g === 'council_haredi' ? R2.governance.council_haredi.coupFactor : 1 }
/** religion/state weighs more in a council-guided party's vote */
export const religionWeight = (p: Party): number => (governanceOf(p) === 'council_haredi' ? R2.governance.council_haredi.religionWeight : 1)

/* ───────── deals ───────── */
export const dealsOf = (s: GameState): CampaignDeals | null => { const c = s.campaign; if (!c) return null; return (c.deals ??= { surplus: [], blocs: [] }) }
const inSurplus = (d: CampaignDeals, id: string) => d.surplus.some(x => x.includes(id))
const inBloc = (d: CampaignDeals, id: string) => d.blocs.some(x => x.a === id || x.b === id)
const par = (s: GameState, id: string) => s.parties.find(p => p.id === id)
const name = (s: GameState, id: string) => par(s, id)?.shortName ?? id
export function canSurplus(s: GameState, a: string, b: string, byPlayer: boolean): string | null {
  const d = dealsOf(s); if (!d) return 'אין קמפיין פעיל.'
  if (a === b || !par(s, a) || !par(s, b)) return 'בחרו שתי מפלגות שונות.'
  if (inSurplus(d, a) || inSurplus(d, b)) return 'אחת המפלגות כבר חתומה על הסכם עודפים.'
  if (inBloc(d, a) || inBloc(d, b)) return 'מפלגה בבלוק טכני אינה חותמת בנפרד על הסכם עודפים.'
  if (byPlayer && d.surplus.length >= R2.surplus.max) return 'הגעתם למספר ההסכמים המרבי.'
  return null
}
export function addSurplus(s: GameState, a: string, b: string, byPlayer = true) {
  const why = canSurplus(s, a, b, byPlayer); if (why) throw new GameError(why, 'BAD_DEAL')
  dealsOf(s)!.surplus.push([a, b]); s.campaign!.log.push(`הסכם עודפים: ${name(s, a)} + ${name(s, b)}`)
  logEvent(s, byPlayer ? 'player' : 'ai', 'election', `הסכם עודפים נחתם: ${name(s, a)} ו${name(s, b)}`)
}
export const blocLabel = (s: GameState, a: string, b: string) => `רשימה משותפת: ${name(s, a)} + ${name(s, b)}`
export function canBloc(s: GameState, a: string, b: string): string | null {
  const d = dealsOf(s); if (!d) return 'אין קמפיין פעיל.'
  const pa = par(s, a), pb = par(s, b); if (!pa || !pb || a === b) return 'בחרו שתי מפלגות שונות.'
  if (pa.popularity >= R2.bloc.maxPopPct || pb.popularity >= R2.bloc.maxPopPct) return `בלוק טכני מיועד למפלגות קטנות (עד ${R2.bloc.maxPopPct}% בסקר).`
  if (inBloc(d, a) || inBloc(d, b) || inSurplus(d, a) || inSurplus(d, b)) return 'אחת המפלגות כבר חתומה על הסכם.'
  return null
}
export function addBloc(s: GameState, a: string, b: string, byPlayer = true, force = false) {
  const why = force ? (par(s, a) && par(s, b) && a !== b ? null : 'בחרו שתי מפלגות שונות.') : canBloc(s, a, b); if (why) throw new GameError(why, 'BAD_DEAL')
  const label = blocLabel(s, a, b); dealsOf(s)!.blocs.push({ a, b, label }); s.campaign!.log.push(`בלוק טכני: ${label}`)
  s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${label}: ריצה משותפת לקראת הבחירות`, summary: 'שתי מפלגות קטנות מאחדות רשימה כדי לעבור את אחוז החסימה.', category: 'politics', severity: 'moderate', partyIds: [a, b], outlet: 'הערכת מצב (בדיוני)' })
  logEvent(s, byPlayer ? 'player' : 'ai', 'election', `${label}`)
}
/** the AI parties strike realistic deals in the last stretch before election day */
export function aiDeals(s: GameState, threshold: number) {
  const d = dealsOf(s); if (!d) return
  for (const [a, b] of s.plannedBlocs ?? []) if (par(s, a) && par(s, b) && !inBloc(d, a) && !inBloc(d, b)) { d.surplus = d.surplus.filter(x => !x.includes(a) && !x.includes(b)); addBloc(s, a, b, true, true) } // blocs agreed in the inbox
  s.plannedBlocs = undefined
  const live = s.parties.filter(p => p.popularity > 0 && p.kind !== 'faction').sort((a, b) => b.popularity - a.popularity || a.id.localeCompare(b.id))
  // technical blocs: two close small lists, each under the threshold, that clear it together
  const small = live.filter(p => p.popularity < threshold && p.popularity >= threshold * 0.3 && !inBloc(d, p.id))
  for (const a of small) { if (inBloc(d, a.id) || inSurplus(d, a.id)) continue
    const b = small.filter(x => x.id !== a.id && !inBloc(d, x.id) && !inSurplus(d, x.id) && distance(a, x) <= R2.bloc.aiMaxDistance && a.popularity + x.popularity >= threshold + R2.bloc.minCombinedMargin).sort((x, y) => distance(a, x) - distance(a, y) || x.id.localeCompare(y.id))[0]
    if (b) addBloc(s, a.id, b.id, false) }
  // surplus agreements between lists that pass the threshold
  const pass = live.filter(p => p.popularity >= threshold && !inSurplus(d, p.id) && !inBloc(d, p.id))
  for (const a of pass) { if (inSurplus(d, a.id)) continue
    const b = pass.filter(x => x.id !== a.id && !inSurplus(d, x.id) && distance(a, x) <= R2.surplus.aiMaxDistance).sort((x, y) => distance(a, x) - distance(a, y) || x.id.localeCompare(y.id))[0]
    if (b) addSurplus(s, a.id, b.id, false) }
}
/** largest-remainder split of a bloc's seats by the pre-merger vote share (ties by id) */
function splitSeats(total: number, a: string, va: number, b: string, vb: number): Record<string, number> {
  const sum = va + vb || 1; const qa = (total * va) / sum; let sa = Math.floor(qa); let sb = Math.floor((total * vb) / sum)
  let left = total - sa - sb; const ra = qa - sa, rb = (total * vb) / sum - sb
  while (left-- > 0) { if (ra > rb || (ra === rb && a < b)) sa++; else sb++ }
  return { [a]: sa, [b]: sb }
}
/** the seat allocation with the campaign's deals: blocs run as one list and split back, surplus agreements join the Bader-Ofer count */
export function allocateWithDeals(s: GameState, shares: Record<string, number>, threshold: number): { alloc: Record<string, number>; gains: Record<string, number>; split: { label: string; seats: Record<string, number> }[] } {
  const d = dealsOf(s) ?? { surplus: [], blocs: [] }
  const merged: Record<string, number> = { ...shares }; const idOf = new Map<string, string>()
  const live = d.blocs.filter(b => (shares[b.a] ?? 0) > 0 && (shares[b.b] ?? 0) > 0)
  for (const b of live) { const id = `bloc:${b.a}+${b.b}`; merged[id] = (shares[b.a] ?? 0) + (shares[b.b] ?? 0); delete merged[b.a]; delete merged[b.b]; idOf.set(b.a, id); idOf.set(b.b, id) }
  const agreements = d.surplus.map(([x, y]) => [idOf.get(x) ?? x, idOf.get(y) ?? y] as [string, string]).filter(([x, y]) => x !== y)
  const run = (ag: [string, string][]) => { const raw = allocateSeats(merged, threshold, ag); const out: Record<string, number> = {}; const split: { label: string; seats: Record<string, number> }[] = []
    for (const [id, n] of Object.entries(raw)) { if (!id.startsWith('bloc:')) { out[id] = n; continue }
      const b = live.find(x => `bloc:${x.a}+${x.b}` === id)!; const sp = splitSeats(n, b.a, shares[b.a], b.b, shares[b.b]); out[b.a] = sp[b.a]; out[b.b] = sp[b.b]; split.push({ label: b.label, seats: sp }) }
    return { out, split } }
  const withD = run(agreements); const without = agreements.length ? run([]).out : withD.out
  const gains: Record<string, number> = {}
  for (const id of Object.keys(withD.out)) { const g = (withD.out[id] ?? 0) - (without[id] ?? 0); if (g > 0) gains[id] = g }
  return { alloc: withD.out, gains, split: withD.split }
}
/** after the vote: tell the player what the deals did */
export function announceDeals(s: GameState) {
  const d = s.campaign?.deals; if (!d) return
  for (const sp of d.split ?? []) { const t = Object.entries(sp.seats).map(([id, n]) => `${name(s, id)} ${n}`).join(', '); s.news.unshift({ id: uid('news'), date: s.currentDate, headline: `${sp.label} התפצלה לשתי סיעות בכנסת`, summary: t, category: 'politics', severity: 'low', partyIds: Object.keys(sp.seats), outlet: 'הערכת מצב (בדיוני)' }); logEvent(s, 'system', 'election', `הבלוק הטכני התפצל: ${t}`) }
  for (const [id, n] of Object.entries(d.gains ?? {})) logEvent(s, 'system', 'election', `${name(s, id)}: +${n} מנדט מהסכם עודפים`)
}

/* ───────── list-slot influence of the governance type ───────── */
export function slotGovernanceBonus(s: GameState, partyId: string): number {
  const p = par(s, partyId); if (!p || governanceOf(p) !== 'primaries') return 0
  const G = R2.governance.primaries; const rel = s.career61?.crm?.rel ?? {}
  const allies = contactsOf(s).filter(c => G.contactCats.includes(c.cat) && (rel[c.id] ?? 0) >= G.minRel).length
  const pa = Object.keys(s.career61?.crm?.pAlliance ?? {}).length // mutual primary alliances (inbox: contact_primary_alliance)
  return Math.min(G.maxBonus, Math.round((allies + pa) * G.perAlly * G.boost * 10) / 10)
}
