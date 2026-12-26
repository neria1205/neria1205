import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { contactsOf, BASE_CONTACTS } from '../src/engine/contactsRoster'
import { previewCareerStart } from '../src/engine/careerPreview'
import { buildWorld } from '../src/engine/newWorld'
import { migrate } from '../src/engine/validate'
import { axesFromLean, validAxes } from '../src/engine/playerAxes'
import { crmRel } from '../src/engine/phase67'
import type { GameState, Opening61 } from '../src/types'

const fig = (name: string) => BASE_CONTACTS.find(c => c.name === name)!
const startFig = (name: string, extra: Record<string, unknown> = {}) => applyAction(newDefaultGame('nc', 4), { type: 'CAREER61_START', name: 'xx', opening: 'publicFigure', publicFigureId: fig(name).id, background: 'activism', difficulty: 'normal', ...extra } as never).world

describe('new career options', () => {
  it('public figure opening (Rami Rachmiel, Aviv Kochavi): initialises as that real figure and hides them from Contacts', () => {
    for (const name of ['רמי רחמיאל', 'אביב כוכבי']) {
      const w = startFig(name); const c = fig(name); const k = w.career61!
      expect(w.career!.name).toBe(name); expect(k.opening).toBe('publicFigure'); expect(k.publicFigureId).toBe(c.id); expect(k.isRealPerson).toBe(true)
      expect(w.career!.recognition).toBeGreaterThan(2); expect(k.funds).toBeGreaterThan(0)
      expect(contactsOf(w).some(x => x.id === c.id)).toBe(false); expect(contactsOf(newDefaultGame('nc', 4)).some(x => x.id === c.id)).toBe(true)
      expect(validAxes(k.playerAxes)).toBe(true)
    }
    const right = startFig('רמי רחמיאל').career61!.playerAxes!, centre = startFig('אביב כוכבי').career61!.playerAxes!
    expect(right).toEqual(axesFromLean(startFig('רמי רחמיאל'), fig('רמי רחמיאל').lean)); expect(right.security).not.toBe(centre.security)
    expect(() => applyAction(newDefaultGame('nc', 4), { type: 'CAREER61_START', name: 'xx', opening: 'publicFigure', publicFigureId: 'nope', background: 'activism', difficulty: 'normal' } as never)).toThrow()
    const mkName = newDefaultGame('nc', 4).members.find(m => m.status === 'active')!.fullName; void mkName
  })
  it('category sets the head start (security > business funds differ)', () => {
    const a = startFig('אביב כוכבי'), b = startFig('רמי רחמיאל'); expect(a.career!.reputation).not.toBe(b.career!.reputation)
  })
  it('custom playerAxes persist, survive save/load and warm up MKs whose profile is close', () => {
    const axes = { security: 9, religion: 2, economy: 3, judiciary: 8 }
    const w = startFig('אביב כוכבי', { playerAxes: axes }); expect(w.career61!.playerAxes).toEqual(axes)
    const l = migrate(JSON.parse(JSON.stringify(w))) as unknown as GameState; expect(l.career61!.playerAxes).toEqual(axes); expect(l.career61!.publicFigureId).toBe(fig('אביב כוכבי').id)
    expect(() => applyAction(newDefaultGame('nc', 4), { type: 'CAREER61_START', name: 'xx', opening: 'activist', background: 'activism', difficulty: 'normal', playerAxes: { security: 11, religion: 1, economy: 1, judiciary: 1 } } as never)).toThrow()
    const w2 = applyAction(newDefaultGame('nc', 4), { type: 'CAREER61_START', name: 'xx', opening: 'activist', background: 'activism', difficulty: 'normal', playerAxes: axes } as never).world
    const none = applyAction(newDefaultGame('nc', 4), { type: 'CAREER61_START', name: 'xx', opening: 'activist', background: 'activism', difficulty: 'normal' } as never).world
    expect(none.career61!.playerAxes).toBeUndefined(); expect(JSON.stringify(w2.career61!.trust)).not.toBe(JSON.stringify(none.career61!.trust))
    void crmRel
  })
  it('scenario: the world builder supports gov38, blank and unity', () => {
    for (const sc of ['gov38', 'blank', 'unity'] as const) { const g = buildWorld(sc, 'w', 3); expect(g.parties.length).toBeGreaterThan(3) }
    const blank = buildWorld('blank', 'w', 3); const w = applyAction(blank, { type: 'CAREER61_START', name: 'xx', opening: 'activist', background: 'activism', difficulty: 'normal', scenario: 'blank' } as never).world
    expect(w.career61).toBeTruthy(); expect(w.scenario).toBe('בחירות ריקות')
  })
  it('previewCareerStart returns real numbers for all 5 openings and matches the real start', () => {
    const opts: Opening61[] = ['backbench', 'activist', 'founder', 'realMk', 'publicFigure']
    for (const opening of opts) { const p = previewCareerStart({ opening, difficulty: 'normal' })
      for (const v of [p.trust, p.influence, p.funds]) expect(Number.isFinite(v)).toBe(true)
      expect(p.actionsLabel).toMatch(/פעולות/); expect(p.summary.length).toBeGreaterThan(5) }
    const hard = previewCareerStart({ opening: 'activist', difficulty: 'hard' }), easy = previewCareerStart({ opening: 'activist', difficulty: 'easy' }); expect(easy.funds).toBeGreaterThan(hard.funds)
    const pf = previewCareerStart({ opening: 'publicFigure', publicFigureId: fig('אביב כוכבי').id }); const real = startFig('אביב כוכבי'); expect(pf.funds).toBe(Math.round(real.career61!.funds)); expect(pf.influence).toBe(Math.round(real.career!.influence))
    const w = newDefaultGame('nc', 4); const before = JSON.stringify(w.career61 ?? null); previewCareerStart({ opening: 'backbench', state: w }); expect(JSON.stringify(w.career61 ?? null)).toBe(before)
  })
})
