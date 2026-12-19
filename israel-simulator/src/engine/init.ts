import { defaultNation } from './nation'
import type { GameState } from '../types'
import { defaultParties, defaultPoliticians } from '../data/parties'
import { defaultMinistries, GROUPS } from '../data/world'
import { defaultEconomy, defaultIndicators } from './economy'
import { uid } from '../utils/misc'
import { initMembers } from './members'
import { ensureIntl } from './context'

export const SCHEMA_VERSION = 12
export const START_DATE = '2026-12-15'

export function newGame(name: string, seed: number): GameState {
  const parties = defaultParties()
  const groups: Record<string, number> = {}
  for (const g of GROUPS) groups[g.id] = g.id === 'coalitionVoters' ? 55 : g.id === 'oppositionVoters' ? 35 : 45
  const state: GameState = {
    schemaVersion: SCHEMA_VERSION, id: uid('game'), name, phase: 'election', currentDate: START_DATE, currentTurn: 0, currentKnesset: 26,
    seed, rngState: seed >>> 0,
    settings: { threshold: 3.25, turnLength: 'month', omnipotent: false, simulateOverrides: true, paused: false, difficulty: 'normal' },
    parties, politicians: defaultPoliticians(),
    government: {
      id: uid('gov'), primeMinisterId: null, coalitionPartyIds: [], externalSupportPartyIds: [], ministries: defaultMinistries(),
      extraPositions: [
        { id: 'pos-coalchair', kind: 'coalitionChair', title: 'יו"ר הקואליציה', holderId: null },
        { id: 'pos-whip', kind: 'whip', title: 'שוט הקואליציה', holderId: null },
        { id: 'pos-finance-cmte', kind: 'committeeChair', title: 'יו"ר ועדת הכספים', holderId: null },
        { id: 'pos-fa-cmte', kind: 'committeeChair', title: 'יו"ר ועדת החוץ והביטחון', holderId: null },
        { id: 'pos-nofolio', kind: 'withoutPortfolio', title: 'שר בלי תיק', holderId: null },
      ],
      agreements: [], formationDate: null, minorityAccepted: false,
    },
    events: [], currentEventId: null, lastReport: null,
    economy: defaultEconomy(), indicators: defaultIndicators(), publicOpinion: { groups }, scheduled: [],
    news: [], polls: [], indicatorHistory: [], historicalDecisions: [], electionHistory: [], timeline: [
      { id: uid('tl'), date: START_DATE, kind: 'system', text: 'נפתח משחק חדש. נתוני הפתיחה הם הנחות משחק ניתנות לעריכה, לא תוצאות מאומתות.' },
    ], campaign: null, formationReport: null, nation: defaultNation(seed, START_DATE), createdAt: START_DATE + 'T00:00:00.000Z',
    members: [], factions: [], govDraft: null, govProfile: null, intl: {}, storylines: [], bills: [], committees: [], log: [],
  }
  // the Knesset database replaces the old fictional MPs; party leaders come from the verified roster when listed
  state.politicians = state.politicians.filter(p => p.source !== 'fictional')
  initMembers(state)
  ensureIntl(state)
  state.politicians = state.politicians.filter(p => state.members.some(m => m.id === p.id) || state.parties.some(x => x.leaderId === p.id))
  return state
}
