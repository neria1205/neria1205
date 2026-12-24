import type { GameState } from '../types'
import { fmtMoney } from '../utils/money'
import { GameError } from '../types'
import cfgRaw from '../../config/partylist.json'
import { partyAccess } from './access'
import { mergeParties } from './members'
import { normalizePopularity } from './campaign'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import { trustOf } from './career61'

/** Phase 63-E: what a party LEADER can do to the list: how it is chosen, buying fictional "star" candidates, and joining with small parties. */
export const PL = cfgRaw as unknown as {
  method: { cooldownMonths: number; leader: Record<string, number>; committee: Record<string, number>; label: Record<Method, string>; blurb: Record<Method, string>; primaries: Record<string, number> }
  star: { max: number; unityHit: number; pop: number; reputation: number }
  stars: { id: string; name: string; blurb: string; price: number; pop: number }[]
  merge: { smallSeats: number; base: number; spectrumWeight: number; influenceWeight: number; min: number; max: number; popBonus: number; trustUnion: number; trustSpectrum: number; alignSpectrum: number; trustWeight: number }
  bloc: { cost: number; popBonus: number }
}
export type Method = 'leader' | 'committee' | 'primaries'
export interface ListState { method: Method; changedMonth?: number; stars: string[]; merged: string[] }
export const listState = (s: GameState): ListState => (s.career61!.list ??= { method: 'leader', stars: [], merged: [] })
export const starOf = (id: string) => PL.stars.find(x => x.id === id)

export function leaderParty(s: GameState) {
  const c = s.career; if (!s.career61 || !c) return undefined
  const p = s.parties.find(x => x.leaderId === c.personId && x.id === c.partyId)
  return p ?? s.parties.find(x => x.leaderId === c.personId)
}
export function mergeChance(s: GameState, otherId: string): { p: number; factors: { label: string; d: number }[] } {
  const me = leaderParty(s); const o = s.parties.find(x => x.id === otherId); if (!me || !o) return { p: 0, factors: [] }
  const M = PL.merge; const c = s.career!
  const f = [{ label: 'סיכוי בסיס', d: M.base }, { label: 'קרבה אידיאולוגית', d: round1((30 - Math.abs(me.spectrum - o.spectrum)) * M.spectrumWeight) }, { label: 'השפעתך', d: round1((c.influence - 50) * M.influenceWeight) }]
  if (o.leaderId) f.push({ label: 'יחסים בין היו"רים', d: round1((trustOf(s, o.leaderId) - 50) * M.trustWeight) })
  return { p: clamp(f.reduce((a, x) => a + x.d, 0), M.min, M.max), factors: f }
}
/** Why a union with `o` is on the table: ideological alignment (<= 22), or a strong personal tie between the two leaders (trust >= 65) even across a moderate distance (<= 35). */
export function unionReason(s: GameState, o: { id: string; spectrum: number; leaderId: string | null }): 'align' | 'trust' | null {
  const me = leaderParty(s); if (!me || o.id === me.id) return null
  const d = Math.abs(me.spectrum - o.spectrum); const M = PL.merge
  if (d <= M.alignSpectrum) return 'align'
  if (o.leaderId && d <= M.trustSpectrum && trustOf(s, o.leaderId) >= M.trustUnion) return 'trust'
  return null
}
export const mergeCandidates = (s: GameState) => { const me = leaderParty(s); return s.parties.filter(p => me && p.id !== me.id && p.kind !== 'faction' && unionReason(s, p) !== null) }

export function listAction(s: GameState, a: { act: 'method' | 'star' | 'merge' | 'bloc'; method?: Method; starId?: string; partyId?: string }) {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  const me = leaderParty(s); if (!me) throw new GameError('רק יו"ר מפלגה בונה את הרשימה.', 'NOT_LEADER')
  if (!partyAccess(s, me.id).open) throw new GameError('רק יו"ר מפלגה בונה את הרשימה.', 'NOT_LEADER')
  const st = listState(s)
  if (a.act === 'method') {
    if (!a.method || !(a.method in PL.method.label)) throw new GameError('שיטה לא מוכרת.', 'BAD_METHOD')
    if (st.method === a.method) throw new GameError('זו השיטה הנוכחית.', 'SAME')
    if (st.changedMonth !== undefined && k.month - st.changedMonth < PL.method.cooldownMonths) throw new GameError(`אפשר לשנות שוב בעוד ${PL.method.cooldownMonths - (k.month - st.changedMonth)} חודשים.`, 'COOLDOWN')
    const fx = PL.method[a.method] as Record<string, number>; me.unity = clamp(me.unity + (fx.unity ?? 0)); c.influence = round1(clamp(c.influence + (fx.influence ?? 0)))
    if (a.method === 'primaries') { me.popularity = round1(me.popularity + (fx.pop ?? 0)); c.reputation = round1(clamp(c.reputation + (fx.reputation ?? 0))); normalizePopularity(s) }
    st.method = a.method; st.changedMonth = k.month
    logEvent(s, 'player', 'list', `שיטת בחירת הרשימה: ${PL.method.label[a.method]}`); return
  }
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (a.act === 'star') {
    const star = starOf(a.starId ?? ''); if (!star) throw new GameError('כוכב לא מוכר.', 'NO_TARGET')
    if (st.stars.includes(star.id)) throw new GameError('הכוכב כבר ברשימה.', 'ALREADY')
    if (st.stars.length >= PL.star.max) throw new GameError(`אפשר עד ${PL.star.max} כוכבים ברשימה.`, 'FULL')
    if (k.funds < star.price) throw new GameError(`אין מספיק כסף (נדרש ${fmtMoney(star.price)}).`, 'NO_FUNDS')
    k.funds = Math.max(0, k.funds - star.price); st.stars.push(star.id); k.actionsLeft -= 1
    me.popularity = round1(me.popularity + star.pop); normalizePopularity(s); me.unity = clamp(me.unity + PL.star.unityHit); for (const m of s.members) if (m.status === 'active' && m.currentPartyId === me.id && m.listPosition !== undefined && m.listPosition <= 10) m.listPosition += 1; c.reputation = round1(clamp(c.reputation + PL.star.reputation))
    logEvent(s, 'player', 'list', `${star.name} הצטרפה לרשימה של ${me.hebrewName} (+${star.pop} נק' בסקר)`); return
  }
  const other = mergeCandidates(s).find(p => p.id === a.partyId); if (!other) throw new GameError('אפשר להציע איחוד למפלגה קרובה אידיאולוגית, או כזו שיו"ר שלה סומך עליכם מאוד.', 'BAD_TARGET')
  if (a.act === 'bloc') {
    if ((s.plannedBlocs ?? []).some(b => b.includes(me.id) || b.includes(other.id))) throw new GameError('כבר נרשם בלוק טכני לאחת המפלגות.', 'ALREADY')
    k.actionsLeft -= PL.bloc.cost; const ch = mergeChance(s, other.id)
    if (new Rng(s).chance(Math.min(0.95, ch.p / 100 + 0.2))) { (s.plannedBlocs ??= []).push([me.id, other.id]); me.popularity = round1(me.popularity + PL.bloc.popBonus); normalizePopularity(s); logEvent(s, 'player', 'list', `בלוק טכני לבחירות נרשם: ${me.hebrewName} + ${other.hebrewName}`) }
    else logEvent(s, 'player', 'list', `${other.hebrewName} דחתה את הצעת הבלוק הטכני`)
    return
  }
  const ch = mergeChance(s, other.id); k.actionsLeft -= 1
  if (new Rng(s).chance(ch.p / 100)) {
    const name = other.hebrewName; mergeParties(s, me.id, other.id); st.merged.push(name); me.popularity = round1(me.popularity + PL.merge.popBonus); normalizePopularity(s)
    logEvent(s, 'player', 'list', `איחוד: ${name} הצטרפה לרשימה המשותפת של ${me.hebrewName}`)
  } else logEvent(s, 'player', 'list', `${other.hebrewName} דחתה את הצעת הרשימה המשותפת`)
}
