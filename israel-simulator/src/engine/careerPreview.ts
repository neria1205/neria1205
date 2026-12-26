import type { Background61, Difficulty61, GameState, Opening61 } from '../types'
import { startCareer61, OPENINGS, C61, publicTrust } from './career61'
import { newDefaultGame } from './scenario38'
import { BASE_CONTACTS } from './contactsRoster'
import { defaultStrategicMax } from './pools61'

export interface PreviewOpts { opening: Opening61; difficulty?: Difficulty61; background?: Background61; partyId?: string; personId?: string; publicFigureId?: string; playerAxes?: { security: number; religion: number; economy: number; judiciary: number }; state?: GameState }
let BASE: GameState | undefined
const base = () => (BASE ??= newDefaultGame('preview', 1))
/** Pure, read-only: what the chosen opening would start with (public trust, influence, funds, actions), computed by running the real start on a throwaway copy. */
export function previewCareerStart(o: PreviewOpts): { trust: number; influence: number; funds: number; actionsLabel: string; summary: string } {
  const w = structuredClone(o.state ?? base()); const difficulty = o.difficulty ?? 'normal'; const background = o.background ?? 'activism'
  const biggest = w.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats || a.id.localeCompare(b.id))[0]
  const mk = w.members.find(m => m.status === 'active' && m.currentPartyId === biggest.id)
  const fig = BASE_CONTACTS.find(c => c.isRealPerson && !['mayor', 'journalist'].includes(c.cat))
  const name = o.opening === 'publicFigure' ? (BASE_CONTACTS.find(c => c.id === o.publicFigureId)?.name ?? fig!.name) : o.opening === 'realMk' ? (w.members.find(m => m.id === (o.personId ?? mk!.id))?.fullName ?? 'שחקן') : 'שחקן'
  const r = startCareer61s(w, { opening: o.opening, difficulty, background, name, partyId: o.partyId ?? (o.opening === 'backbench' ? biggest.id : undefined), personId: o.personId ?? (o.opening === 'realMk' ? mk!.id : undefined), publicFigureId: o.opening === 'publicFigure' ? (o.publicFigureId ?? fig!.id) : undefined, playerAxes: o.playerAxes })
  const k = r.career61!; const c = r.career!; const strat = defaultStrategicMax(k.actionsMax)
  const trust = Math.round(publicTrust(r)); const influence = Math.round(c.influence); const funds = Math.round(k.funds)
  const label = OPENINGS.find(x => x.id === o.opening)!.label
  return { trust, influence, funds, actionsLabel: `${k.actionsMax} פעולות בחודש (${k.actionsMax - strat} שוטפות, ${strat} אסטרטגיות)`, summary: `${label}: אמון ${trust}, השפעה ${influence}, ${funds}K בקופה. ${C61.backgrounds[background]?.label ?? ''}`.trim() }
}
function startCareer61s(w: GameState, o: Parameters<typeof startCareer61>[1]): GameState { startCareer61(w, o); return w }
