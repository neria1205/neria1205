import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { frontPage } from '../src/engine/frontpage'
import type { GameState, NewsItem } from '../src/types'

const item = (id: string, date: string, severity: NewsItem['severity'], category: NewsItem['category'] = 'politics'): NewsItem => ({ id, date, headline: `כותרת ${id}`, summary: 'תקציר', category, severity, partyIds: [], outlet: 'בדיוני' })
const world = (): GameState => { const g = newDefaultGame('p3', 4); g.news = []; return g }

describe('phase 3: front page', () => {
  it('is empty when nothing big happened', () => { const g = world(); g.news = [item('a', g.currentDate, 'moderate')]; expect(frontPage(g)).toBeNull() })
  it('picks the most severe, then newest, recent story and ignores old ones', () => {
    const g = world(); const day = (d: number) => new Date(Date.parse(g.currentDate) - d * 864e5).toISOString().slice(0, 10)
    g.news = [item('old', day(120), 'critical'), item('mid', day(10), 'high'), item('new', day(2), 'high'), item('crit', day(20), 'critical'), item('small', day(1), 'moderate')]
    const fp = frontPage(g)!; expect(fp.lead.id).toBe('crit'); expect(fp.subs.map(x => x.id)).not.toContain('old'); expect(fp.subs.length).toBeLessThanOrEqual(2)
    g.news = g.news.filter(n => n.id !== 'crit'); expect(frontPage(g)!.lead.id).toBe('new')
  })
  it('is deterministic and labels the section by category', () => {
    const g = world(); g.news = [item('x', g.currentDate, 'high', 'security')]
    expect(frontPage(g)).toEqual(frontPage(g)); expect(frontPage(g)!.kicker).toBe('ביטחון')
  })
})
