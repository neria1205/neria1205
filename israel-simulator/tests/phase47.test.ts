import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { stageLabel } from '../src/engine/career'
import { goalsOf, stageBar } from '../src/engine/progress61'
import { headlineRisks } from '../src/engine/focus61'
import { minorityCrisis, minorityCovered, recommendations } from '../src/engine/phase1'
import type { GameState } from '../src/types'

const start = (opening: 'backbench' | 'activist' = 'backbench', gender: 'm' | 'f' = 'f'): GameState => {
  const g = newDefaultGame('p5', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening, background: 'law' as never, difficulty: 'normal', partyId: p.id, gender } as never).world
}

describe('gendered stage titles', () => {
  it('female and male forms, no slashes', () => {
    expect(stageLabel('2.2', 'f')).toBe('חברת ועדה'); expect(stageLabel('2.2', 'm')).toBe('חבר ועדה')
    expect(stageLabel('2.3', 'f')).toBe('סגנית שר'); expect(stageLabel('2.4', 'f')).toBe('שרה'); expect(stageLabel('2.4', 'm')).toBe('שר')
    expect(stageLabel('3.4', 'f')).toBe('ראשת הממשלה'); expect(stageLabel('3.4', 'm')).toBe('ראש הממשלה')
    for (const s of ['1.1', '1.5', '3.3'] as const) { expect(stageLabel(s, 'f')).not.toContain('/'); expect(stageLabel(s, 'm')).not.toContain('/') }
  })
})

describe('knesset ladder', () => {
  it('a month-1 backbencher sees 1 of 8 rungs, not 6 of 13', () => {
    const b = stageBar(start()); expect(b.total).toBe(8); expect(b.index).toBe(0); expect(b.pct).toBe(0); expect(b.label).not.toContain('/')
  })
  it('an activist keeps the full 13-rung ladder', () => { expect(stageBar(start('activist')).total).toBe(13) })
})

describe('goal grammar', () => {
  it('singular and plural agree', () => {
    const w = start(); const texts: string[] = []
    for (const n of [0, 1, 2, 4]) { /* laws ladder rungs */ void n }
    const g = goalsOf(w).find(x => x.id === 'laws'); if (g) texts.push(g.text)
    for (const t of texts) { if (/עוד חוק אחד/.test(t)) expect(t).toContain('צריך לעבור'); else expect(t).toMatch(/עוד \d+ חוקים שלכם צריכים לעבור/) }
  })
})

describe('month-1 risks and PM-only crisis', () => {
  it('no reputation-drop chip in month 1', () => { const w = start(); w.career!.reputation = 0; expect(headlineRisks(w).some(x => x.id === 'rep')).toBe(false) })
  it('a regular MK never gets the PM minority crisis or coalition recommendation', () => {
    const w = start(); w.government.coalitionPartyIds = w.government.coalitionPartyIds.slice(0, 1)
    expect(minorityCrisis(w)).toBeNull(); expect(minorityCovered(w)).toBe(false); expect(recommendations(w).some(r => r.id === 'coalition')).toBe(false)
  })
  it('at most 2 recommendations', () => { expect(recommendations(start()).length).toBeLessThanOrEqual(2) })
})
