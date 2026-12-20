import { describe, it, expect, vi } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { remember, grievance } from '../src/engine/memory'
import { nemesisMonth, nemesisBook, nemesisView, nemesisContext, grudgesOf, NM } from '../src/engine/nemesis'
import { buildChatContext } from '../src/ai/context'
import { templateReply } from '../src/ai/template'
import type { GameState } from '../src/types'

const begin = (seed = 41): GameState => {
  const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const mks = (s: GameState) => s.members.filter(m => m.status === 'active' && m.id !== s.career!.personId && s.politicians.some(p => p.id === m.id))
const wrong = (s: GameState, id: string, text: string, w = 0.9) => remember(s, id, { kind: 'broken_promise', otherId: s.career!.personId, text, weight: w })
describe('phase 90: nemesis', () => {
  it('promotes at the threshold only, max 2, strongest first', () => {
    const s = begin(); const [a, b, c, d] = mks(s)
    wrong(s, a.id, 'א1', 0.9); s.politicians.find(p => p.id === a.id)!.memory!.unshift({ kind: 'dismissed', otherId: s.career!.personId, text: 'א2', weight: 0.3, date: '2020-01-01' })
    wrong(s, b.id, 'ב1', 2); wrong(s, c.id, 'ג1', 3); wrong(s, d.id, 'ד1', 0.4)
    nemesisMonth(s); const act = nemesisBook(s)!.active.map(x => x.id)
    expect(act).toHaveLength(NM.maxActive); expect(act).toEqual([c.id, b.id])
    expect(act).not.toContain(d.id)
  })
  it('levels, grudges (exact texts, heaviest first) and view', () => {
    const s = begin(); const [a] = mks(s)
    wrong(s, a.id, 'פיטרת אותי מהאוצר', 2); s.politicians.find(p => p.id === a.id)!.memory!.push({ kind: 'denied', otherId: s.career!.personId, text: 'דחית את הבקשה שלי', weight: 0.6, date: '2020-01-01' }, { kind: 'criticized', otherId: s.career!.personId, text: 'תקפת אותי בפומבי', weight: 1.1, date: '2020-01-02' })
    nemesisMonth(s); const v = nemesisView(s)[0]
    expect(v.id).toBe(a.id); expect(v.level).toBeGreaterThanOrEqual(2); expect(v.grudges).toEqual(['פיטרת אותי מהאוצר', 'תקפת אותי בפומבי', 'דחית את הבקשה שלי'])
    expect(grudgesOf(s, a.id, 1)).toEqual(['פיטרת אותי מהאוצר'])
  })
  it('reconciles when goodwill outweighs the grudge', () => {
    const s = begin(); const [a] = mks(s); wrong(s, a.id, 'טינה', 2); nemesisMonth(s); expect(nemesisBook(s)!.active).toHaveLength(1)
    remember(s, a.id, { kind: 'supported', otherId: s.career!.personId, text: 'עזרת לי', weight: 1.8 })
    nemesisMonth(s); expect(nemesisBook(s)!.active).toHaveLength(0); expect(nemesisBook(s)!.reconciled).toBe(1)
    wrong(s, a.id, 'עוד טינה', 3); nemesisMonth(s); expect(nemesisBook(s)!.active).toHaveLength(0) // cooldown before a repeat promotion
  })
  it('grudges cool slowly each month', () => {
    const s = begin(); const [a] = mks(s); wrong(s, a.id, 'טינה', 2); const g0 = grievance(s.politicians.find(p => p.id === a.id)!, s.career!.personId)
    nemesisMonth(s); const g1 = grievance(s.politicians.find(p => p.id === a.id)!, s.career!.personId); expect(g1).toBeLessThan(g0); expect(g1).toBeGreaterThan(g0 * 0.9)
  })
  it('takes hostile actions deterministically with news, trust loss and log', () => {
    const run = () => { const s = begin(); const [a] = mks(s); wrong(s, a.id, 'פיטרת אותי מהאוצר', 6)
      const kinds = new Set<string>(); let hostile = 0
      for (let i = 0; i < 40; i++) { s.career61!.month += 1; const before = s.log.length; nemesisMonth(s); for (const l of s.log.slice(before)) if (l.kind === 'nemesis' && l.text.startsWith('יריב מושבע:')) { hostile++; kinds.add(l.text.slice(0, 22)) } }
      return { hostile, kinds: kinds.size, news: s.news.filter(n => n.outlet === NM.newsOutlet).length, rep: s.career!.reputation, log: s.log.filter(l => l.kind === 'nemesis').map(l => l.text).join('|'), actions: nemesisBook(s)!.active[0].actions } }
    const r1 = run(); const r2 = run()
    expect(r1.hostile).toBeGreaterThan(3); expect(r1.news).toBeGreaterThan(3); expect(r1.log).toBe(r2.log); expect(r1.rep).toBe(r2.rep)
    expect(r1.actions).toBe(r1.hostile)
  })
  it('AI context carries nemesis status and the exact grudge; template cites it', () => {
    const s = begin(); const [a] = mks(s); wrong(s, a.id, 'פיטרת אותי מהאוצר', 3); nemesisMonth(s)
    expect(nemesisContext(s, a.id)!.grudges[0]).toBe('פיטרת אותי מהאוצר')
    const ctx = buildChatContext(s, a.id, 'שלום')!; expect(ctx.nemesis!.grudges).toContain('פיטרת אותי מהאוצר')
    expect(templateReply(ctx, 1)).toContain('אני לא שוכח/ת: פיטרת אותי מהאוצר')
    const other = mks(s)[1]; expect(buildChatContext(s, other.id, 'שלום')!.nemesis).toBeUndefined()
  })
  it('replacing a minister (cabinet) records a grudge by the old minister', async () => {
    const { grudge } = await import('../src/engine/nemesis'); const s = begin(); const [a] = mks(s)
    grudge(s, a.id, 'dismissed', 'פיטרת אותי מתפקיד שר האוצר', NM.grudges.dismissed); grudge(s, a.id, 'dismissed', 'פיטרת אותי מתפקיד שר האוצר', NM.grudges.dismissed)
    expect(grudgesOf(s, a.id)).toEqual(['פיטרת אותי מתפקיד שר האוצר'])
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
const holder = vi.hoisted(() => ({ game: null as unknown }))
vi.mock('../src/store/gameStore', () => ({ useGame: () => ({ game: holder.game }) }))
import { RivalsCard } from '../src/components/Rivals'
describe('phase 90: rivals card', () => {
  it('renders active rivals with level, exact grudges, last move; nothing when none', () => {
    const s = begin(); holder.game = s; expect(renderToStaticMarkup(createElement(RivalsCard))).toBe('')
    const [a, b] = mks(s); wrong(s, a.id, 'פיטרת אותי מהאוצר', 3); wrong(s, b.id, 'הפרת הבטחה לתמוך בחוק שלי', 1.7); nemesisMonth(s)
    nemesisBook(s)!.active[0].last = 'גייס/ה 3 ח"כים נגד ההצעות שלך'
    holder.game = s; const h = renderToStaticMarkup(createElement(RivalsCard))
    expect(h).toContain('יריבים פעילים'); expect(h).toContain('רמת איום'); expect(h).toContain('פיטרת אותי מהאוצר'); expect(h).toContain('מהלך אחרון'); expect(h.match(/data-testid="rival"/g)).toHaveLength(2)
  })
})
