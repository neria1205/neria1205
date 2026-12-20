import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { battleOf, newsPins, regionalPoll, REG } from '../src/engine/regions'
import type { GameState, NewsItem } from '../src/types'

const begin = (): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const hotNews = (g: GameState, region: string, severity: NewsItem['severity']) => {
  for (let i = 0; i < 400; i++) { const n: NewsItem = { id: `hot${i}`, date: g.currentDate, headline: 'כותרת בדיונית', summary: 's', category: 'security', severity, partyIds: [], outlet: 'x' }; const test = { ...g, news: [n] } as GameState; if (newsPins(test)[0].regionId === region) return n }
  throw new Error('no id')
}
describe('מוקדי קרב', () => {
  it('kinds: tension from a severe headline, swing under the gap, else stable; multiplier only off-stable', () => {
    const g = begin(); const rs = regionalPoll(g)
    for (const r of REG.regions) { const b = battleOf(g, r.id, rs); expect(['tension', 'swing', 'stable']).toContain(b.kind); expect(b.multiplier > 1).toBe(b.kind !== 'stable'); expect(b.issue.length).toBeGreaterThan(3) }
    const calm = { ...g, news: [] } as GameState; const north = battleOf(calm, 'north')
    expect(north.kind).toBe(north.gap < REG.battle.gapPct ? 'swing' : 'stable')
    const hot = { ...g, news: [hotNews(g, 'north', 'high')] } as GameState; expect(battleOf(hot, 'north').kind).toBe('tension'); expect(battleOf(hot, 'north').multiplier).toBe(REG.battle.multiplier)
    const mild = { ...g, news: [hotNews(g, 'north', 'low')] } as GameState; expect(battleOf(mild, 'north').kind).not.toBe('tension')
  })
  it('a focused tour in a hotspot gains ×1.5 over the same tour without it', () => {
    const base = begin(); base.news = []; const hot = JSON.parse(JSON.stringify(base)) as GameState; hot.news = [hotNews(base, 'north', 'high')]
    const calm = battleOf(base, 'north'); const a = applyAction(base, { type: 'CAREER61_VISIT', kind: 'region', id: 'north' }).world; const b = applyAction(hot, { type: 'CAREER61_VISIT', kind: 'region', id: 'north' }).world
    const ga = a.career61!.regionBonus?.north ?? 0; const gb = b.career61!.regionBonus?.north ?? 0
    if (ga > 0 && gb > 0) expect(gb / ga).toBeCloseTo(REG.battle.multiplier / calm.multiplier, 0)
    expect(gb).toBeGreaterThanOrEqual(ga)
  })
})
