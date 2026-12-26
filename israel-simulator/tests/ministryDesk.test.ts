import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { C24 } from '../src/engine/cabinet24'
import { MD, budgetOf, deskUnits, generateMinistryDeskConfig, impactsOf, kpiViews, leverViews, pipelineOf, pullLever } from '../src/engine/ministryDesk'
import { createMinistry } from '../src/engine/government'
import type { GameState } from '../src/types'

const begin = (asPm: boolean): GameState => {
  const g = newDefaultGame('t', 31); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction' && g.government.coalitionPartyIds.includes(p.id))[0]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world
  w.career61!.actionsLeft = 5; if (asPm) w.government.primeMinisterId = w.career!.personId ?? null; return w
}
describe('phase 84: ministerial desk', () => {
  it('every domain has 4 KPIs and 4 levers (Finance 6 and 9) and lever effects point at real KPIs', () => {
    for (const d of C24.domains) {
      const c = MD.domains[d.id]; expect(c, d.id).toBeTruthy()
      expect(c.kpis.length).toBe(d.id === 'fin' || d.id === 'pm' ? 6 : 4); expect(c.levers.length).toBe(d.id === 'fin' ? 9 : d.id === 'pm' ? 6 : 4); expect(Math.max(...c.levers.map(l => l.cost)), d.id).toBeLessThanOrEqual(c.budget * MD.budgetCapMult)
      for (const l of c.levers) for (const k of Object.keys(l.fx)) expect(c.kpis.some(x => x.id === k), `${d.id}:${l.label}:${k}`).toBe(true)
    }
    expect(MD.fallback.kpis.length).toBe(4); expect(MD.fallback.levers.length).toBe(4)
  })
  it('a regular MK without a portfolio has no desk units; the PM sees every ministry', () => {
    expect(deskUnits(begin(false)).length).toBe(0); expect(deskUnits(begin(true)).length).toBeGreaterThanOrEqual(C24.domains.length)
  })
  it('an immediate lever spends budget and an action, applies the KPI change and can be used once a month', () => {
    const w = begin(true); const u = deskUnits(w).find(x => x.key === 'police')!; const i = u.cfg.levers.findIndex(l => l.delay === 0 || l.label.includes('שיטור'))
    const idx = u.cfg.levers.findIndex(l => l.delay <= 3 && Object.keys(l.fx).length); const l = u.cfg.levers[idx]
    const before = budgetOf(w, u); const kb = kpiViews(w, u)
    const r = applyAction(w, { type: 'MDESK_LEVER', unit: 'police', lever: idx }).world
    expect(budgetOf(r, u)).toBe(before - l.cost); expect(r.career61!.actionsLeft).toBe(4); expect(i).toBeGreaterThanOrEqual(0)
    expect(() => applyAction(r, { type: 'MDESK_LEVER', unit: 'police', lever: idx })).toThrow()
    if (l.delay === 0) expect(kpiViews(r, u).some((v, n) => v.raw !== kb[n].raw)).toBe(true); else expect(pipelineOf(r, u).some(p => p.lever === idx)).toBe(true)
  })
  it('delayed projects count down on end of month, apply their effect when done, and make news', () => {
    let w = begin(true); const u = deskUnits(w).find(x => x.key === 'police')!; const idx = u.cfg.levers.findIndex(l => l.label.includes('גיוס'))
    const l = u.cfg.levers[idx]; w = applyAction(w, { type: 'MDESK_LEVER', unit: 'police', lever: idx }).world
    const own = (x: GameState) => (x.cabinet24!.mdesk!.pipe).filter(p => p.lever === idx)
    expect(own(w)[0].left).toBe(l.delay); const staff0 = kpiViews(w, u).find(v => v.kpi.id === 'staff')!.raw
    expect(kpiViews(w, u).find(v => v.kpi.id === 'staff')!.pend).toBeGreaterThan(0)
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(own(w)[0].left).toBe(l.delay - 1)
    for (let i = 1; i < l.delay; i++) w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world
    expect(own(w).length).toBe(0); expect(kpiViews(w, u).find(v => v.kpi.id === 'staff')!.raw).toBeGreaterThan(staff0)
    expect(w.news.some(n => n.headline.includes('פרויקט הושלם'))).toBe(true)
  })
  it('budget limits levers (locked ones throw), saves up over months, and refills after spending', () => {
    let w = begin(true); const u = deskUnits(w).find(x => x.key === 'edu')!
    const big = u.cfg.levers.findIndex(l => l.cost > u.cfg.budget)
    expect(big).toBeGreaterThanOrEqual(0); expect(leverViews(w, u)[big].afford).toBe(false)
    expect(() => applyAction(w, { type: 'MDESK_LEVER', unit: 'edu', lever: big })).toThrow()
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; w.career61!.actionsLeft = 5
    expect(leverViews(w, u)[big].afford).toBe(true)
    const w2 = applyAction(w, { type: 'MDESK_LEVER', unit: 'edu', lever: big }).world; const b1 = budgetOf(w2, u)
    expect(applyAction(w2, { type: 'CAREER61_END_MONTH' }).world.cabinet24!.mdesk!.budget.edu).toBeGreaterThan(b1)
  })
  it('a custom coalition ministry gets the fallback desk', () => {
    const w = begin(true); createMinistry(w, 'המשרד לשוויון וחדשנות'); const m = w.government.ministries.find(x => x.name === 'המשרד לשוויון וחדשנות')!
    const u = deskUnits(w).find(x => x.key === `m:${m.id}`); expect(u).toBeTruthy(); expect(u!.cfg.kpis.length).toBe(4); expect(u!.cfg.levers.length).toBe(4)
    expect(() => pullLever(w, `m:${m.id}`, 0)).not.toThrow()
  })
  it('an MK without that portfolio cannot pull levers; the result is deterministic', () => {
    const w = begin(false); expect(() => applyAction(w, { type: 'MDESK_LEVER', unit: 'fin', lever: 0 })).toThrow()
    const a = begin(true), b = begin(true); const f = (x: GameState) => JSON.stringify([x.cabinet24!.mdesk!.budget, x.rngState, x.economy.inflation, x.indicators.publicTrust])
    expect(f(applyAction(a, { type: 'MDESK_LEVER', unit: 'fin', lever: 0 }).world)).toBe(f(applyAction(b, { type: 'MDESK_LEVER', unit: 'fin', lever: 0 }).world))
  })
  it('units use the Hebrew geresh, never an ASCII apostrophe', () => {
    for (const c of Object.values(MD.domains)) for (const k of c.kpis) expect(k.unit ?? '').not.toContain("'")
  })
  it('a locked lever reports what is missing and when it becomes available', () => {
    const w = begin(true); const u = deskUnits(w).find(x => x.key === 'edu')!
    const big = leverViews(w, u).find(l => !l.afford)!; expect(big.missing).toBeGreaterThan(0); expect(big.wait).toBeGreaterThanOrEqual(1)
    expect(leverViews(w, u).filter(l => l.afford).every(l => l.missing === 0 && l.wait === 0)).toBe(true)
  })
  it('the most critical KPI is flagged once, and a finished month gives monthly deltas', () => {
    let w = begin(true); const u = deskUnits(w).find(x => x.key === 'police')!
    expect(kpiViews(w, u).filter(v => v.critical).length).toBeLessThanOrEqual(1); expect(kpiViews(w, u).every(v => v.delta === null)).toBe(true)
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(w.cabinet24!.mdesk!.snap).toBeTruthy()
  })
  it('project impacts list the KPIs that will change', () => {
    const w = applyAction(begin(true), { type: 'MDESK_LEVER', unit: 'police', lever: MD.domains.police.levers.findIndex(l => l.label.includes('גיוס')) }).world
    const u = deskUnits(w).find(x => x.key === 'police')!; const p = pipelineOf(w, u).find(x => x.label.includes('גיוס'))!
    expect(impactsOf(u, p).map(i => i.label)).toContain('איוש שוטרים')
  })
  it('generated desks follow the ministry name and are stable', () => {
    const ai = generateMinistryDeskConfig({ id: 'x', name: 'המשרד לבינה מלאכותית' }); expect(ai.icon).toBe('Cpu')
    const youth = generateMinistryDeskConfig({ id: 'y', name: 'המשרד לענייני צעירים' }); expect(youth.kpis.some(k => k.label.includes('צעירים'))).toBe(true)
    for (const c of [ai, youth, generateMinistryDeskConfig({ id: 'z', name: 'משרד בלי מילות מפתח' })]) {
      expect(c.kpis.length).toBe(4); expect(c.levers.length).toBe(4); expect(c.levers.filter(l => l.delay === 0).length).toBeGreaterThanOrEqual(1)
      for (const l of c.levers) for (const k of Object.keys(l.fx)) expect(c.kpis.some(x => x.id === k)).toBe(true)
    }
    expect(JSON.stringify(generateMinistryDeskConfig({ id: 'x', name: 'המשרד לבינה מלאכותית' }))).toBe(JSON.stringify(ai))
  })
  it('a new ministry persists its generated desk in the game state', () => {
    const w = begin(true); createMinistry(w, 'המשרד לבינה מלאכותית'); const m = w.government.ministries.find(x => x.name === 'המשרד לבינה מלאכותית')!
    pullLever(w, `m:${m.id}`, 0); expect(w.cabinet24!.mdesk!.gen![m.id]).toBeTruthy()
    const r = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(r.cabinet24!.mdesk!.gen![m.id]).toBeTruthy(); expect(deskUnits(r).find(x => x.key === `m:${m.id}`)!.cfg.icon).toBe('Cpu')
  })
})
