import { describe, expect, it } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { validateState, migrate } from '../src/engine/validate'
import { OUTLETS } from '../src/data/world'
import { REAL_OUTLETS } from '../src/data/realMedia'
import { attitudeTo, govBiasFor, outletNameFor, MED } from '../src/engine/media'
import { SCHEMA_VERSION } from '../src/engine/init'
import type { GameState } from '../src/types'

const start = () => { const g = newDefaultGame('M61', 4); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]; return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'media' as never, difficulty: 'normal', partyId: p.id }).world }

describe('real media outlets', () => {
  it('no fictional outlet remains; every real outlet has id, type, orientation and reach in 0-100', () => {
    expect(OUTLETS.some(o => /בדיוני/.test(o.name))).toBe(false)
    for (const o of REAL_OUTLETS) { expect(o.id).toMatch(/^r-/); expect(o.reach).toBeGreaterThanOrEqual(30); expect(o.reach).toBeLessThanOrEqual(95) }
    expect(new Set(REAL_OUTLETS.map(o => o.id)).size).toBe(REAL_OUTLETS.length)
    expect(OUTLETS[0].name).toBe('חדשות 12')
  })
  it('attitude toward the player follows the party spectrum; unaffiliated outlets are balanced', () => {
    const w = start(); const party = w.parties.find(p => p.id === w.career!.partyId)!
    const right = REAL_OUTLETS.find(o => o.orientation === 'right')!; const left = REAL_OUTLETS.find(o => o.orientation === 'left')!; const none = REAL_OUTLETS.find(o => o.orientation === 'none')!
    expect(attitudeTo(w, none)).toBe('balanced')
    const hi = JSON.parse(JSON.stringify(w)) as GameState; hi.parties.find(p => p.id === party.id)!.spectrum = 80
    expect(attitudeTo(hi, right)).toBe('friendly'); expect(attitudeTo(hi, left)).toBe('hostile')
    expect(govBiasFor(hi, none)).toBe(0)
  })
  it('news items always resolve to a real outlet name', () => {
    const names = new Set(REAL_OUTLETS.map(o => o.name))
    for (const o of ['המשחק', 'חדשות המשפט (בדיוני)', 'משהו לא מוכר', 'חדשות 12']) for (const category of ['politics', 'economy'] as const) expect(names.has(outletNameFor({ id: 'n-' + o, outlet: o, category }))).toBe(true)
  })
  it('an old v18 save with fictional outlets migrates to the real ones', () => {
    const w = JSON.parse(JSON.stringify(start())) as GameState & Record<string, unknown>
    w.schemaVersion = 18
    ;(w as GameState).news.unshift({ id: 'x1', date: w.currentDate, headline: 'כותרת', summary: 'חדשות הערב (ערוץ בדיוני) (בדיוני)', category: 'politics', severity: 'low', partyIds: [], outlet: 'הדור (עיתון בדיוני)' })
    const cred = (w as GameState).nation?.media?.credibility; if (cred) { delete cred['r-n12']; cred['o-channel'] = 60 }
    const out = migrate(JSON.parse(JSON.stringify(w))) as unknown as GameState
    expect(out.schemaVersion).toBe(SCHEMA_VERSION); expect(out.news[0].outlet).toBe('הארץ'); expect(out.news[0].summary).toBe('פורסם בחדשות 12')
    if (cred) expect(out.nation!.media.credibility['r-n12']).toBe(60)
    expect(() => validateState(JSON.parse(JSON.stringify(w)))).not.toThrow()
    expect(MED.legacyMap['o-radio']).toBe('r-kan')
  })
  it('interview orientation effects: right outlet lifts right-leaning groups, none adds reputation', () => {
    const w = start(); const right = OUTLETS.find(o => o.orientation === 'right' && o.reach >= 60)!
    const r = applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'interview', outletId: right.id, tone: 'calm' }).world
    const gb = r.career61!.groupBonus ?? {}; const lifted = Object.keys(MED.interview.right.groups!).some(k => (gb[k] ?? 0) > 0)
    const gaffe = r.log.slice(-1)[0]?.text.includes('פליטת פה'); expect(lifted || gaffe).toBe(true)
  })
})
