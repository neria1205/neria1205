import type { GameState } from '../types'
import base from '../../config/rules.json'

/** World rules = config defaults, overridden by what the Architect set in this world. */
export const worldRules = (s: GameState) => ({
  termYears: s.settings.rules?.termYears ?? base.termYears,
  campaignWeeks: s.settings.rules?.campaignWeeks ?? base.campaignWeeks,
  budgetDeadlineMonths: s.settings.rules?.budgetDeadlineMonths ?? 3,
  norwegianLaw: s.settings.rules?.norwegianLaw ?? false,
  basicLaws: s.settings.rules?.basicLaws ?? [],
  localElectionYears: s.settings.rules?.localElectionYears ?? 5,
  thresholdPct: s.settings.threshold,
})
