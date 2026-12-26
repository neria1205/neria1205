import raw from '../../config/world1219.json'
import type { NewsItem } from '../types'

/** Opening world as of 19.12.2026 (user-supplied briefing; verified:false). */
export type ChronCat = 'politics' | 'economy' | 'society' | 'security'
export interface LiveBrew { id: string; title: string; blurb: string; kind: 'crisis' | 'chance'; eruptIn: number; act: string; erupt: Record<string, number>; defuse: Record<string, number> }
export const W1219 = raw as unknown as {
  asOf: string; source: string
  fiscal: { interestRate: number; defenseBudgetBn: number; ratings: { fitch: string; sp: string; moodys: string }; budgetMode: string; submitBy: string; approveBy: string; dissolveOn: string; economy: { inflation: number; unemployment: number; deficit: number; defenseSpend: number } }
  openingNews: { date: string; category: NewsItem['category']; severity: NewsItem['severity']; headline: string; summary: string }[]
  chronicle: { date: string; cat: ChronCat; text: string }[]
  institutions: { speaker: { name: string; party: string }; oppositionLeader: { name: string; party: string }; committees: { name: string; chair: string }[]; securityCabinet: string[]; deputies: { name: string; role: string }[] }
  foreignPosture: string[]; foreignBoost: Record<string, Record<string, number>>; liveBrews: LiveBrew[]
}
export const CHRON_LABEL: Record<ChronCat | 'all', string> = { all: 'הכול', politics: 'פוליטי', economy: 'כלכלי', society: 'חברתי', security: 'ביטחוני' }
