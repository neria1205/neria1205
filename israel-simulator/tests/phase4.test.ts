import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { exportSave, parseSaveFile, previewSaveFile, MAX_SAVE_BYTES, SaveError } from '../src/engine/validate'
import { saveFileName } from '../src/components/SaveTransfer'
import { availableActions61 } from '../src/engine/career61'
import targets from '../config/balanceTargets.json'

const career = () => { const g = newDefaultGame('p4', 6); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world }

describe('phase 4: save export / import', () => {
  it('round-trips a career without losing anything', () => {
    const w = career(); const back = parseSaveFile(exportSave(w, '2030-01-01'))
    expect(back.id).toBe(w.id); expect(back.career61!.month).toBe(w.career61!.month); expect(back.parties.length).toBe(w.parties.length); expect(back.career!.name).toBe('בדיקה')
  })
  it('never carries an API key or other secret (keys live only in the narrative settings store)', () => {
    const text = exportSave(career(), '2030-01-01')
    expect(text).not.toMatch(/apiKey|api_key|sk-ant|x-api-key|authorization/i)
  })
  it('previews a file without importing it and flags old schemas', () => {
    const w = career(); const p = previewSaveFile(exportSave(w, '2030-01-01'))
    expect(p.name).toBe(w.name); expect(p.date).toBe(w.currentDate); expect(p.month).toBe(w.career61!.month); expect(p.migrated).toBe(false); expect(p.kb).toBeGreaterThan(10)
    const old = JSON.parse(exportSave(w, '2030-01-01')); old.schemaVersion = 1
    expect(previewSaveFile(JSON.stringify(old)).migrated).toBe(true)
  })
  it('rejects broken, foreign and oversized files with a readable message', () => {
    expect(() => previewSaveFile('not json')).toThrow(SaveError)
    expect(() => previewSaveFile('{"format":"other"}')).toThrow(/אינו קובץ שמירה/)
    expect(() => previewSaveFile('[]')).toThrow(SaveError)
    expect(() => previewSaveFile('x'.repeat(MAX_SAVE_BYTES + 1))).toThrow(/גדול מדי/)
    const w = career(); const bad = JSON.parse(exportSave(w, '2030-01-01')); bad.state.parties = 'nope'
    expect(() => previewSaveFile(JSON.stringify(bad))).toThrow(SaveError)
  })
  it('builds a safe ASCII file name (Hebrew names stay inside the file)', () => {
    expect(saveFileName('משחק חדש!', '2027-03-13')).toBe('israel-sim-save-2027-03-13.json'); expect(saveFileName('My game 2', '2027-03-13')).toBe('israel-sim-My-game-2-2027-03-13.json'); expect(saveFileName('///', '2027-03-13')).toBe('israel-sim-save-2027-03-13.json')
  })
})

describe('phase 4: balance guard', () => {
  it('an activist who does public actions (not the test bot) reaches party life within 30 months (routine-only play now has fewer actions: Phase 3B split)', () => {
    let s = newDefaultGame('act', 3); const p = s.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]
    s = applyAction(s, { type: 'CAREER61_START', name: 'פעיל', opening: 'activist', background: 'activism', difficulty: 'normal', partyId: p.id }).world
    const order = ['oped', 'demo', 'ngo', 'post', 'joinMovement', 'talk']; let month = 0
    for (; month < 30 && s.career!.subStage === '1.1'; month++) {
      for (let i = 0; i < s.career61!.actionsMax; i++) { const open = availableActions61(s).filter(a => !a.blocked).map(a => a.id as string); const pick = order.find(o => open.includes(o)); if (!pick) break; try { s = applyAction(s, { type: 'CAREER61_ACT', act: pick }).world } catch { break } }
      s = applyAction(s, { type: 'CAREER61_END_MONTH' }).world
    }
    expect(s.career!.subStage).not.toBe('1.1')
  })
})

describe('phase 4: balance targets', () => {
  it('are well-formed bands with a reason', () => {
    expect(targets.games).toBeGreaterThanOrEqual(100)
    for (const b of Object.values(targets.bands)) { expect(b.min).toBeLessThanOrEqual(b.max); expect(b.why.length).toBeGreaterThan(10) }
  })
})
