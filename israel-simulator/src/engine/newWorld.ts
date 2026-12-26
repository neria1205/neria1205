import type { GameState } from '../types'
import { newDefaultGame } from './scenario38'
import { newGame } from './init'
import { applyPreset } from './cabinet'
import { formGovernmentDirect } from './omni'

/** the starting world of a new career/game: 'gov38' (the 38th government), 'blank' (empty elections) or 'unity' (national-unity preset) */
export function buildWorld(scenario: 'gov38' | 'blank' | 'unity', name: string, seed: number): GameState {
  const g = scenario === 'blank' ? newGame(name, seed) : newDefaultGame(name, seed)
  if (scenario === 'blank') g.scenario = 'בחירות ריקות'
  if (scenario === 'unity') { try { applyPreset(g, 'unity'); formGovernmentDirect(g, { coalitionPartyIds: g.government.coalitionPartyIds, primeMinisterId: g.government.primeMinisterId }); g.scenario = 'ממשלת אחדות לאומית' } catch { /* keep the 38th government when the preset cannot be applied */ } }
  return g
}
