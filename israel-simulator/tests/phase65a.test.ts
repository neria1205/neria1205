import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { validateState } from '../src/engine/validate'
import { SCHEMA_VERSION } from '../src/engine/init'
import { clone } from '../src/utils/misc'

describe('phase 65-A: legacy weekly career becomes a monthly career (schema 13)', () => {
  it('a v12 save with a weekly career and no career61 gains a valid career61 block, nothing else changes', () => {
    const g = applyAction(newDefaultGame('legacy', 3), { type: 'CAREER_START', name: 'ישן' }).world
    expect(g.career).toBeDefined(); expect(g.career61).toBeUndefined()
    const raw = JSON.parse(JSON.stringify(g)); raw.schemaVersion = 12
    const m = validateState(raw)
    expect(m.schemaVersion).toBe(SCHEMA_VERSION); expect(m.career61?.migratedFromWeekly).toBe(true)
    expect(m.career61!.actionsLeft).toBe(m.career61!.actionsMax); expect(m.career!.name).toBe('ישן'); expect(m.career!.subStage).toBe(g.career!.subStage)
    // the converted save can run a month
    const w = applyAction(m, { type: 'CAREER61_END_MONTH' }).world; expect(w.career61!.month).toBe(1)
  })
  it('saves without a career or with a career61 are untouched; migration is idempotent', () => {
    const g = newDefaultGame('free', 3); const raw = clone(g) as unknown as Record<string, unknown>; raw.schemaVersion = 12
    expect(validateState(raw).career61).toBeUndefined()
    const c = applyAction(newDefaultGame('c', 3), { type: 'CAREER61_START', name: 'חדש', opening: 'activist', background: 'media', difficulty: 'normal' } as never).world
    const before = JSON.stringify(c.career61); const r2 = JSON.parse(JSON.stringify(c)); r2.schemaVersion = 12
    expect(JSON.stringify(validateState(r2).career61)).toBe(before)
  })
})
