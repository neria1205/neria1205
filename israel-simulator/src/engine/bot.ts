import type { GameState } from '../types'
import { Rng } from './rng'
import { applyAction } from './actions'
import { availableActions, type CareerActionId } from './career'

/** Test bot player (docs/PHASES.md Phase 3). It uses only public actions (applyAction) and a fixed style per seed,
 *  so some seeds climb to PM and others stall or fall. */
export type BotStyle = 'loyalist' | 'challenger' | 'founder'
export const botStyleFor = (seed: number): BotStyle => (['loyalist', 'challenger', 'founder'] as const)[Math.abs(seed) % 3]

export interface BotState { style: BotStyle; rng: Rng; chosenParty?: string }
export const newBot = (seed: number): BotState => ({ style: botStyleFor(seed), rng: new Rng({ rngState: (seed * 2654435761) >>> 0 }) })

function wanted(s: GameState, bot: BotState): CareerActionId[] {
  const c = s.career!
  switch (c.subStage) {
    case '1.1': return c.network < 14 ? ['ngo', 'joinMovement', 'demo', 'post'] : ['demo', 'oped', 'post']
    case '1.2': return c.partyId ? [c.integrity > 60 ? 'struggle' : 'recruit', 'recruit', 'branch'] : ['joinParty']
    case '1.3': return c.localStanding >= 40 ? ['runCouncil', 'localAlliance'] : ['localAlliance', 'committee', 'ngo']
    case '1.4': return c.recognition >= 60 && c.closeness >= 30 ? ['primaries', 'meetLeader', 'media'] : c.closeness < 30 ? ['meetLeader', 'media', 'oped'] : ['media', 'book', 'oped']
    case '1.5': return ['listCampaign', 'meetLeader']
    case '2.1': case '2.2': case '2.3': case '2.4': {
      const out: CareerActionId[] = []
      if (bot.style === 'founder' && c.recognition >= 50) out.push('foundParty')
      if (bot.style === 'challenger' && c.influence >= 40) out.push('challengeLeader')
      if (c.activity < 30) out.push('speech', 'question', 'privateBill')
      out.push('ally', 'hearing', 'ministryWork', 'meetLeader', 'speech', 'post')
      if (bot.style !== 'loyalist' || c.recognition < 50) out.push('media', 'oped')
      return out
    }
    default: return ['rally', 'partyMedia', 'pressure']
  }
}

/** Spend this week's action points. Returns the new world. */
export function botTurn(s: GameState, bot: BotState): GameState {
  let w = s
  for (let guard = 0; guard < 6 && w.career && !w.career.legacy && w.career.apLeft > 0; guard++) {
    const avail = availableActions(w).filter(a => !a.blocked || (a.id === 'joinParty' && !w.career!.partyId && !a.blocked.includes('מפלגה פעילה')))
    const order = wanted(w, bot)
    const pick = order.map(id => avail.find(a => a.id === id)).find(a => a && w.career!.apLeft >= a.ap)
    if (!pick) break
    let partyId: string | undefined
    if (pick.id === 'joinParty') {
      const ps = w.parties.filter(p => p.seats > 0 && p.kind !== 'faction')
      partyId = bot.chosenParty && ps.some(p => p.id === bot.chosenParty) ? bot.chosenParty : bot.rng.pick(ps).id
      bot.chosenParty = partyId
    }
    try { w = applyAction(w, { type: 'CAREER_ACT', act: pick.id, partyId }).world } catch { break }
  }
  return w
}
