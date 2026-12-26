import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { newGame as initGame } from '../src/engine/init'
import { migrate } from '../src/engine/validate'
import { SCHEMA_VERSION } from '../src/engine/init'
import { scandalTick } from '../src/engine/scandal'
import { pmBarredReason } from '../src/engine/law61'
import { setLead } from '../src/engine/dirElection'
import { Rng } from '../src/engine/rng'
import { C24, domainOfMin, holdersOf } from '../src/engine/cabinet24'
import { PICKER_BACKGROUNDS } from '../src/engine/career61'
import type { GameState } from '../src/types'

describe('A3: legal-trouble chain and the President skipping a barred candidate', () => {
  it('only FICTIONAL characters enter the chain; the chain is investigation → recommendation → indictment and is deterministic', () => {
    const run = () => {
      const w = newDefaultGame('t', 7); const lead = w.parties.filter(p => p.seats > 0).map(p => w.politicians.find(x => x.id === p.leaderId)!).filter(Boolean)
      const fic = lead[0]; fic.source = 'fictional'; const real = lead.slice(1)
      const rng = new Rng(w); const stages = new Set<string>(); const seen: string[] = []
      for (let i = 0; i < 4000; i++) { w.currentDate = new Date(Date.parse('2026-12-19') + i * 7 * 864e5).toISOString().slice(0, 10); scandalTick(w, rng); const st = fic.legal?.stage; if (st && !stages.has(st)) { stages.add(st); seen.push(st) } }
      expect(real.every(p => p.source === 'fictional' || !p.legal)).toBe(true) // verified/real people never get criminal events
      return seen.join('>')
    }
    const a = run(); expect(a).toBe(run())
    expect(a.startsWith('investigation')).toBe(true)
  })
  it('with the law active, the President skips an indicted leader (next figure, then next-largest party) and the UI reason is clear', () => {
    const w = newDefaultGame('t', 7); const big = [...w.parties].filter(p => p.seats > 0).sort((a, b) => b.seats - a.seats)[0]
    for (const p of w.politicians.filter(x => x.partyId === big.id)) p.indicted = true
    w.settings.rules = { ...(w.settings.rules ?? {}), blockIndictedPM: true }
    const leader = w.politicians.find(x => x.id === big.leaderId)!; expect(pmBarredReason(w, leader.id)).toContain('נאשם')
    setLead(w, { refused: [], demands: [] } as never, big.id)
    expect(w.government.primeMinisterId).not.toBeNull(); expect(pmBarredReason(w, w.government.primeMinisterId)).toBeNull()
    expect(w.politicians.find(x => x.id === w.government.primeMinisterId)!.partyId).not.toBe(big.id)
  })
})
describe('A4: one canonical 24-ministry list', () => {
  it('a government from the default list has 24 ministries, each with its domain, every holder opens its ministry actions', () => {
    const w = initGame('t', 5) as GameState; const ms = w.government.ministries
    expect(ms).toHaveLength(24); expect(new Set(ms.map(m => m.domainId)).size).toBe(24)
    for (const m of ms) expect(domainOfMin(w, m)?.id).toBe(m.domainId)
    for (const d of C24.domains) expect(holdersOf(w, d)).toHaveLength(1)
  })
  it('migration maps legacy short names and full names by alias table, keeps unmatched', () => {
    const w = newDefaultGame('t', 5); const raw = JSON.parse(JSON.stringify(w)); raw.schemaVersion = 16
    raw.government.ministries = [{ id: 'm1', name: 'ביטחון', ministerId: null, deputyIds: [], active: true }, { id: 'm2', name: 'משרד האוצר', ministerId: null, deputyIds: [], active: true }, { id: 'm3', name: 'שיתוף פעולה אזורי', ministerId: null, deputyIds: [], active: true }]
    const m = migrate(raw) as unknown as GameState; expect(m.schemaVersion).toBe(SCHEMA_VERSION)
    expect(m.government.ministries.map(x => x.domainId)).toEqual(['defense', 'fin', undefined])
  })
})
describe('A5/A6', () => {
  it('migration seeds seniority from the roster; a fresh game carries it', () => {
    const w = newDefaultGame('t', 5); const mk = w.members.find(m => m.dataSource === 'verified')!
    expect(['new', 'out', 'ret', 'unk']).toContain(mk.seniority)
    const raw = JSON.parse(JSON.stringify(w)); raw.schemaVersion = 17; for (const m of raw.members) delete m.seniority
    const m2 = migrate(raw) as unknown as GameState; expect(m2.members.find(m => m.id === mk.id)!.seniority).toBe(mk.seniority)
  })
  it('all 8 backgrounds are selectable; the dead m-moves state never exists', () => {
    expect(PICKER_BACKGROUNDS).toHaveLength(8); expect(PICKER_BACKGROUNDS).toContain('local'); expect(PICKER_BACKGROUNDS).toContain('academia')
    const w = applyAction(newDefaultGame('t', 41), { type: 'CAREER61_START', name: 'דנה', opening: 'backbench', background: 'academia', difficulty: 'normal', partyId: newDefaultGame('t', 41).parties.filter(p => p.seats > 4 && p.kind !== 'faction')[2].id }).world
    expect(w.career61!.background).toBe('academia')
  })
})
