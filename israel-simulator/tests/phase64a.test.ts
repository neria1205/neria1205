import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { SOC, NETS, followersOf, canPostOn, siteLock, regionSupport } from '../src/engine/social'
import { REG } from '../src/engine/regions'

const career = () => { const g = newDefaultGame('רשתות', 5); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction')[0]; return applyAction(g, { type: 'CAREER61_START', name: 'מתמודד', opening: 'backbench', background: 'media', difficulty: 'normal', partyId: p.id }).world }
const post = (w: ReturnType<typeof career>, net: string, topic = 'economy') => applyAction(w, { type: 'CAREER61_SOCIAL', net, format: Object.keys(SOC.networks[net].formats)[0], topic }).world

describe('phase 64-A: social networks, interviews, visits', () => {
  it('there are four networks, each with its own formats and group profile', () => {
    expect(NETS).toEqual(['x', 'tiktok', 'instagram', 'youtube'])
    for (const n of NETS) expect(Object.keys(SOC.networks[n].formats).length).toBeGreaterThanOrEqual(3)
    expect(Object.keys(SOC.networks.tiktok.groups)).toContain('sg-young'); expect(Object.keys(SOC.networks.instagram.groups)).toContain('sg-traditional')
  })
  it('the first post each month is free, later ones cost an action; once a month per network, records the post and grows followers', () => {
    let w = career(); const left = w.career61!.actionsLeft; const f0 = followersOf(w, 'x')
    w = post(w, 'x'); expect(w.career61!.actionsLeft).toBe(left); expect(w.career61!.posts![0].net).toBe('x')
    expect(followersOf(w, 'x')).toBeGreaterThanOrEqual(f0); expect(canPostOn(w, 'x').ok).toBe(false)
    expect(() => post(w, 'x')).toThrow(); w = post(w, 'instagram'); expect(w.career61!.posts!.length).toBe(2); expect(w.career61!.actionsLeft).toBe(left - 1)
  })
  it('the networks behave differently: tiktok moves the young, instagram builds local standing, x and tiktok are riskier than youtube', () => {
    const w = career(); w.career!.recognition = 60
    const t = post(JSON.parse(JSON.stringify(w)), 'tiktok'); const i = post(JSON.parse(JSON.stringify(w)), 'instagram')
    expect(t.career61!.groupBonus?.['sg-young'] ?? 0).toBeGreaterThan(i.career61!.groupBonus?.['sg-young'] ?? 0)
    expect(i.career61!.groupBonus?.['sg-traditional'] ?? 0).toBeGreaterThanOrEqual(t.career61!.groupBonus?.['sg-traditional'] ?? 0)
    expect(SOC.networks.x.variance).toBeGreaterThan(SOC.networks.instagram.variance); expect(SOC.networks.tiktok.variance).toBeGreaterThan(SOC.networks.youtube.variance)
  })
  it('youtube needs recognition; unknown network, format or topic are refused', () => {
    const w = career(); w.career!.recognition = 0; expect(() => post(w, 'youtube')).toThrow()
    expect(() => applyAction(career(), { type: 'CAREER61_SOCIAL', net: 'nope', format: 'x', topic: 'economy' })).toThrow()
    expect(() => applyAction(career(), { type: 'CAREER61_SOCIAL', net: 'x', format: 'nope', topic: 'economy' })).toThrow()
    expect(() => applyAction(career(), { type: 'CAREER61_SOCIAL', net: 'x', format: 'take', topic: 'nope' })).toThrow()
  })
  it('interview needs a big outlet and a known tone', () => {
    const w = career()
    const a = applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'interview', outletId: 'r-n12', tone: 'sharp' }).world; expect(a.career61!.actionsLeft).toBe(w.career61!.actionsLeft - 1)
    expect(() => applyAction(w, { type: 'CAREER61_PUBLIC', kind: 'interview', outletId: 'r-n12', tone: 'nope' })).toThrow()
  })
  it('region visit: bonus, cooldown, party share shown', () => {
    let w = career(); const r = REG.regions[0].id
    w = applyAction(w, { type: 'CAREER61_VISIT', kind: 'region', id: r }).world
    expect(() => applyAction(w, { type: 'CAREER61_VISIT', kind: 'region', id: r })).toThrow(); expect(regionSupport(w, r).party).toBeGreaterThanOrEqual(0)
    expect(() => applyAction(career(), { type: 'CAREER61_VISIT', kind: 'region', id: 'nope' })).toThrow()
  })
  it('sites: locked until recognition/reputation are enough, then work with a cooldown', () => {
    const iai = SOC.visit.sites.find(x => x.id === 'v-def-iai')!; let w = career(); w.career!.recognition = 5; w.career!.reputation = 5
    expect(siteLock(w, iai)).not.toBe(''); expect(() => applyAction(w, { type: 'CAREER61_VISIT', kind: 'site', id: iai.id })).toThrow()
    w.career!.recognition = 80; w.career!.reputation = 80; w = applyAction(w, { type: 'CAREER61_VISIT', kind: 'site', id: iai.id }).world
    expect(() => applyAction(w, { type: 'CAREER61_VISIT', kind: 'site', id: iai.id })).toThrow()
    const kinds = new Set(SOC.visit.sites.map(x => x.kind)); expect([...kinds].sort()).toEqual(['base', 'campus', 'defense', 'govcorp', 'health', 'infra', 'market', 'port', 'tech'])
  })
  it('deterministic', () => { const a = post(career(), 'tiktok').career!, b = post(career(), 'tiktok').career!; for (const k of Object.keys(a).filter(k => k !== 'personId')) expect([k, JSON.stringify((a as any)[k])]).toEqual([k, JSON.stringify((b as any)[k])]) })
})
