import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { isoWeek, weeklySetup } from '../src/engine/weekly'
import { C61 } from '../src/engine/career61'
import { narrate } from '../src/narrative'
import type { GameState } from '../src/types'

const startWeekly = (week: string) => {
  const su = weeklySetup(week); const g = newDefaultGame(`אתגר ${week}`, su.seed)
  const parties = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))
  const partyId = su.opening === 'backbench' ? parties[su.partyPick % parties.length].id : undefined
  return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: su.opening, background: su.background, difficulty: su.difficulty, partyId, weekly: week }).world
}
const play = (w: GameState, months: number) => { for (let i = 0; i < months && !w.career61!.ending; i++) { if (w.phase !== 'simulation') w = applyAction(w, { type: 'DIRECTOR_ELECTION', op: 'auto' }).world; else w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world } return w }

describe('phase 61-E: the weekly challenge', () => {
  it('the ISO week is computed correctly', () => {
    expect(isoWeek(new Date('2026-12-17T10:00:00Z'))).toBe('2026-W51')
    expect(isoWeek(new Date('2026-01-01T00:00:00Z'))).toBe('2026-W01')
    expect(isoWeek(new Date('2027-01-03T00:00:00Z'))).toBe('2026-W53')
  })
  it('the setup is fixed per week and differs between weeks', () => {
    expect(weeklySetup('2026-W51')).toEqual(weeklySetup('2026-W51'))
    const kinds = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify([weeklySetup(`2026-W${String(i + 1).padStart(2, '0')}`).seed])))
    expect(kinds.size).toBeGreaterThan(20)
  })
  it('everyone gets the same start and the same course for the same actions', () => {
    const a = startWeekly('2026-W51'); const b = startWeekly('2026-W51')
    expect(a.rngState).toBe(b.rngState); expect(a.career!.partyId).toBe(b.career!.partyId); expect(JSON.stringify(a.parties.map(p => [p.id, p.seats, p.popularity]))).toBe(JSON.stringify(b.parties.map(p => [p.id, p.seats, p.popularity])))
    const pa = play(a, 3), pb = play(b, 3); expect(pa.rngState).toBe(pb.rngState); expect(pa.career61!.funds).toBe(pb.career61!.funds); expect(pa.currentDate).toBe(pb.currentDate)
  })
  it('it ends after the fixed number of months with a score, a grade and a share text', () => {
    let w = startWeekly('2026-W51'); expect(w.career61!.weekly).toEqual({ week: '2026-W51', months: C61.weekly.months })
    w = play(w, 40)
    const en = w.career61!.ending!
    expect(en.reason).toBe('weekly'); expect(en.week).toBe('2026-W51'); expect(en.score).toBeGreaterThanOrEqual(0)
    expect(en.share).toContain('2026-W51'); expect(en.share).toContain(String(en.score))
    expect(w.career61!.month).toBeGreaterThanOrEqual(C61.weekly.months); expect(w.career!.legacy).toBeTruthy()
    expect(() => applyAction(w, { type: 'CAREER61_ACT', act: 'talk' })).toThrow()
  })
  it('a normal career has no weekly fields', () => {
    const g = newDefaultGame('t', 3); const p = g.parties.find(x => x.seats > 4 && x.kind !== 'faction')!
    const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: p.id }).world
    expect(w.career61!.weekly).toBeUndefined()
  })
})

describe('phase 61-E: meetings with a voice (LLM optional)', () => {
  const w = newDefaultGame('t', 4)
  const ctx = { npc: 'דנה', intent: 'בקשת תמיכה', outcome: 'סירב/ה', engineLine: 'לא הפעם. אני לא רואה בזה עניין.', playerLine: 'אני מבקש תמיכה' }
  it('offline the template voices the engine line', async () => {
    const r = await narrate('meeting', ctx, w, { settings: { enabled: false, apiKey: '', model: 'm' } })
    expect(r.source).toBe('template'); expect(r.text).toBe(ctx.engineLine)
  })
  it('with an LLM the text is voiced from the engine decision; invalid output falls back', async () => {
    const ok = await narrate('meeting', { ...ctx, playerLine: 'x1' }, w, { settings: { enabled: true, apiKey: 'k', model: 'm' }, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: '{"text":"תשובה בקול הדמות, בלי הבטחות."}' }] }) }) })
    expect(ok.source).toBe('llm'); expect(ok.text).toContain('בקול הדמות')
    const bad = await narrate('meeting', { ...ctx, playerLine: 'x2' }, w, { settings: { enabled: true, apiKey: 'k', model: 'm' }, fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: 'לא JSON' }] }) }) })
    expect(bad.source).toBe('template')
  })
  it('the narrative text never changes the world', async () => {
    const before = JSON.stringify(w); await narrate('meeting', { ...ctx, playerLine: 'x3' }, w, { settings: { enabled: false, apiKey: '', model: 'm' } }); expect(JSON.stringify(w)).toBe(before)
  })
})
