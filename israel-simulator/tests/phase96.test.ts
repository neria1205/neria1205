import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { endMonth, trustOf } from '../src/engine/career61'
import { contactsOf, contactById } from '../src/engine/contactsRoster'
import { AL, allyMonth, allyOf, allyTier, allyBenefits, partiesOfAffinity, segmentOfOutlet, fieldBoostOf } from '../src/engine/allies'
import { followersOf } from '../src/engine/social'
import { crmAction } from '../src/engine/phase67'
import type { GameState } from '../src/types'

const begin = (seed = 96): GameState => { const g = newDefaultGame('t', seed); const party = g.parties.filter(p => p.seats > 8 && p.kind !== 'faction' && g.government.coalitionPartyIds.includes(p.id))[0]
  const w = applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: party.id }).world; w.career61!.funds = 100; return w }
const setRel = (w: GameState, id: string, v: number) => { const k = w.career61!; (k.crm ??= { rel: {}, callsMonth: k.month, callsUsed: 0, lastMeet: {} }).rel[id] = v }
const first = (w: GameState, cat: string, f: (c: ReturnType<typeof contactsOf>[number]) => boolean = () => true) => contactsOf(w).find(c => c.cat === cat && f(c))!

describe('phase 96: 120 contacts + ally rewards', () => {
  it('roster: 25 mayors + 40 journalists + the 149 real public figures (148 visible: Redman sits as an MK); unique ids and names; none are sitting MKs', () => {
    const w = begin(); const all = contactsOf(w); const n = (c: string) => all.filter(x => x.cat === c).length
    expect(all.length).toBe(213); expect([n('mayor'), n('journalist'), n('union_civic'), n('business'), n('influencer'), n('former_mk'), n('security'), n('academia')]).toEqual([25, 40, 39, 13, 13, 40, 15, 28])
    expect(all.filter(x => x.real).length).toBe(213); expect(new Set(all.map(x => x.id)).size).toBe(213); expect(new Set(all.map(x => x.name)).size).toBe(213)
    const taken = new Set(w.members.filter(m => m.status === 'active').map(m => m.fullName)); expect(all.filter(x => taken.has(x.name))).toEqual([])
    expect(all.some(x => x.cat === 'chair' || x.cat === 'donor')).toBe(false)
  })
  it('דני קושמרו: real, חדשות 12, with the requested role / beat / want / persuasion', () => {
    const k = contactsOf(begin()).find(c => c.name === 'דני קושמרו')!
    expect(k).toMatchObject({ real: true, isRealPerson: true, cat: 'journalist', outletName: 'חדשות 12', beat: 'אקטואליה, ביטחון ופוליטיקה', want: 'ראיון מרכזי ובלעדי לשישי בערב', persuade: 'כנות ישירה, נתונים ברורים ועמידה בשאלות קשות' })
    expect(k.role).toContain('מגיש אולפן שישי והמהדורה המרכזית'); expect(segmentOfOutlet(k.outletId)).toBe('mainstream')
  })
  it('tiers: 50 = תמיכה פעילה, 75 = בעל ברית אסטרטגי; below 50 pays nothing', () => {
    expect([allyTier(49), allyTier(50), allyTier(74), allyTier(75)]).toEqual([0, 1, 1, 2])
    const w = begin(); const d = first(w, 'business'); setRel(w, d.id, 49); const f0 = w.career61!.funds; allyMonth(w); expect(w.career61!.funds).toBe(f0); expect(allyOf(w).last!.allies).toBe(0)
  })
  it('mayor: regional support in the mayor\'s region (+1.5 / +3) and warmth with the affinity party\'s MKs even for a non-member', () => {
    const w = begin(); const m = first(w, 'mayor', c => c.politicalAffinity === 'ליכוד'); const ps = partiesOfAffinity(w, m.politicalAffinity); expect(ps.length).toBeGreaterThan(0)
    expect(w.career!.partyId).not.toBe(ps[0].id)
    const mk = w.members.find(x => x.status === 'active' && x.currentPartyId === ps[0].id)!; const t0 = trustOf(w, mk.id)
    setRel(w, m.id, 60); allyMonth(w); expect(w.career61!.regionBonus![m.regionId!]).toBe(1.5); expect(trustOf(w, mk.id)).toBeGreaterThan(t0); expect(trustOf(w, mk.id) - t0).toBeLessThanOrEqual(1)
    setRel(w, m.id, 80); allyMonth(w); expect(w.career61!.regionBonus![m.regionId!]).toBe(4.5); expect(allyOf(w).last!.warmth).toBeGreaterThan(0)
    expect(partiesOfAffinity(w, 'עצמאי')).toEqual([]); expect(partiesOfAffinity(w, 'דתי-לאומי / ליכוד').length).toBeGreaterThanOrEqual(2)
  })
  it('journalist: outlet audience support + media trust (and the interview odds that use it)', () => {
    const w = begin(); const j = first(w, 'journalist', c => c.outletId === 'o-n12'); setRel(w, j.id, 55); allyMonth(w)
    const gb = w.career61!.groupBonus!; expect(gb['sg-traditional']).toBeCloseTo(AL.journalist.segment[0], 1); expect(allyOf(w).mediaTrust).toBeCloseTo(AL.journalist.mediaTrust[0], 1)
    setRel(w, j.id, 80); allyMonth(w); expect(allyOf(w).mediaTrust).toBeCloseTo(AL.journalist.mediaTrust[0] + AL.journalist.mediaTrust[1], 1)
    const h = first(w, 'journalist', c => c.outletId === 'o-kikar'); setRel(w, h.id, 80); allyMonth(w); expect(w.career61!.groupBonus!['sg-haredi']).toBeGreaterThan(0)
  })
  it('business (absorbs donors): monthly cash (+8 / +18) and the warm introduction (≥60, 3-month cooldown, business +12 / MK +10)', () => {
    const w = begin(); const d = first(w, 'business'); setRel(w, d.id, 55); let f = w.career61!.funds; allyMonth(w); expect(w.career61!.funds - f).toBe(AL.business.cash[0])
    expect(() => applyAction(w, { type: 'CAREER61_ALLY', contactId: d.id, act: 'intro', target: 'donor' })).toThrow()
    setRel(w, d.id, 80); f = w.career61!.funds; allyMonth(w); expect(w.career61!.funds - f).toBe(AL.business.cash[1])
    const other = contactsOf(w).filter(c => c.cat === 'business' && c.id !== d.id).map(c => c.id)
    const a = applyAction(w, { type: 'CAREER61_ALLY', contactId: d.id, act: 'intro', target: 'donor' }).world
    expect(other.map(id => a.career61!.crm!.rel[id] ?? 30).filter(v => v === 30 + AL.business.intro.donorTrust).length).toBe(1)
    expect(() => applyAction(a, { type: 'CAREER61_ALLY', contactId: d.id, act: 'intro', target: 'mk' })).toThrow() // cooldown
    const m = applyAction(w, { type: 'CAREER61_ALLY', contactId: d.id, act: 'intro', target: 'mk' }).world; const before = w.members.map(x => trustOf(w, x.id)); const diffs = m.members.map((x, i) => trustOf(m, x.id) - before[i]).filter(v => v !== 0); expect(diffs).toEqual([AL.business.intro.mkTrust])
    const later = structuredClone(a); later.career61!.month += AL.business.intro.cooldownMonths; expect(() => applyAction(later, { type: 'CAREER61_ALLY', contactId: d.id, act: 'intro', target: 'donor' })).not.toThrow()
  })
  it('new categories pay: former MK (MK warmth + network), security (public trust), academia (reputation)', () => {
    const w = begin(); const f = first(w, 'former_mk'), s = first(w, 'security'), a = first(w, 'academia')
    for (const c of [f, s, a]) setRel(w, c.id, 55)
    const n0 = w.career!.network, r0 = w.career!.reputation, p0 = w.indicators.publicTrust; allyMonth(w)
    expect(w.career!.network).toBeGreaterThan(n0); expect(w.indicators.publicTrust).toBeGreaterThan(p0); expect(w.career!.reputation).toBeGreaterThan(r0); expect(allyOf(w).last!.allies).toBe(3)
    for (const c of [f, s, a]) expect(allyBenefits(w, c)!.tiers.length).toBe(2)
  })
  it('business: slower trust (×0.75), big cash (+8 / +18), demands that can be accepted or refused, optional big donation', () => {
    const w = begin(); const b = first(w, 'business'); expect(allyOf(w)).toBeTruthy()
    const slow = begin(); const norm = begin(); const dn = first(norm, 'union_civic'); const bz = first(slow, 'business'); for (const [x, c] of [[slow, bz], [norm, dn]] as const) { x.career61!.actionsLeft = 5; crmAction(x, { contactId: c.id, act: 'meet' }) }
    expect((slow.career61!.crm!.rel[bz.id] - 30)).toBeLessThan(norm.career61!.crm!.rel[dn.id] - 30 + 0.001)
    setRel(w, b.id, 55); let f = w.career61!.funds; allyMonth(w); expect(w.career61!.funds - f).toBe(8); expect(allyOf(w).demands[b.id]).toBeTruthy()
    const t0 = w.indicators.publicTrust; const ok = applyAction(w, { type: 'CAREER61_ALLY', contactId: b.id, act: 'accept' }).world
    expect(ok.indicators.publicTrust).toBeLessThanOrEqual(t0 - 2); expect(ok.indicators.publicTrust).toBeGreaterThanOrEqual(t0 - 4); expect(allyOf(ok).demands[b.id]).toBeUndefined()
    const no = applyAction(w, { type: 'CAREER61_ALLY', contactId: b.id, act: 'refuse' }).world; expect(no.career61!.crm!.rel[b.id]).toBe(55 + AL.business.refuseTrust)
    expect(() => applyAction(w, { type: 'CAREER61_ALLY', contactId: b.id, act: 'big' })).toThrow()
    setRel(w, b.id, 80); f = w.career61!.funds; allyMonth(w); expect(w.career61!.funds - f).toBe(18); const big = applyAction(w, { type: 'CAREER61_ALLY', contactId: b.id, act: 'big' }).world
    expect(big.career61!.funds - w.career61!.funds).toBe(AL.business.big.funds); expect(() => applyAction(big, { type: 'CAREER61_ALLY', contactId: b.id, act: 'big' })).toThrow()
    const ig = structuredClone(w); allyOf(ig).demands[b.id] = { id: 'x', text: 'x', month: ig.career61!.month - AL.business.demandExpireMonths }; allyMonth(ig); expect(ig.career61!.crm!.rel[b.id]).toBe(80 + AL.business.refuseTrust); expect(allyOf(ig).demands[b.id]).toBeUndefined() // ignored demand expires
  })
  it('union / civic: members, field bonus (+10% / +20%), small donors, followers, internal standing', () => {
    const w = begin(); const u = first(w, 'union_civic'); setRel(w, u.id, 55); const f0 = w.career61!.funds; const fl0 = followersOf(w, AL.followersNet); const cp0 = w.career61!.camp?.power ?? 0; allyMonth(w)
    expect(allyOf(w).partyMembers).toBe(AL.union_civic.members[0]); expect(fieldBoostOf(w)).toBe(0.1); expect(w.career61!.funds - f0).toBe(2); expect(followersOf(w, AL.followersNet) - fl0).toBe(AL.union_civic.followers[0]); expect(w.career61!.camp!.power).toBeGreaterThan(cp0)
    setRel(w, u.id, 80); allyMonth(w); expect(fieldBoostOf(w)).toBe(0.2); expect(allyOf(w).partyMembers).toBe(AL.union_civic.members[0] + AL.union_civic.members[1])
  })
  it('influencer: followers (+500 / +1500), public trust (+1 / +2), small donors', () => {
    const w = begin(); const i = first(w, 'influencer'); setRel(w, i.id, 55); const fl0 = followersOf(w, AL.followersNet); const pt0 = w.indicators.publicTrust; const f0 = w.career61!.funds; allyMonth(w)
    expect(followersOf(w, AL.followersNet) - fl0).toBe(500); expect(w.indicators.publicTrust - pt0).toBeCloseTo(1, 1); expect(w.career61!.funds - f0).toBe(1)
    setRel(w, i.id, 80); allyMonth(w); expect(followersOf(w, AL.followersNet) - fl0).toBe(2000); expect(w.indicators.publicTrust - pt0).toBeCloseTo(3, 1)
  })
  it('endMonth processes the payoffs and shows "תרומת הקשרים החודש" in the report; the benefits preview exists for all 8 categories; deterministic', () => {
    const run = () => { let w = begin(); setRel(w, first(w, 'business').id, 80); setRel(w, first(w, 'influencer').id, 80); const f = w.career61!.funds; w = endMonth(w); return { w, gain: w.career61!.funds - f } }
    const a = run(); const b = run(); expect(a.gain).toBe(b.gain); expect(allyOf(a.w).last!.followers).toBe(1500)
    const card = a.w.career61!.report!.cards.find(c => c.kind === 'allies'); expect(card?.title).toBe('תרומת הקשרים החודש'); expect(card!.lines.join(' ')).toContain('עוקבים')
    const w = begin(); for (const c of ['mayor', 'journalist', 'business', 'union_civic', 'influencer', 'former_mk', 'security', 'academia']) { const ct = first(w, c); const bf = allyBenefits(w, ct); expect(bf!.summary.length).toBeGreaterThan(5); expect(bf!.tiers.length).toBe(2) }
    expect(allyBenefits(w, first(w, 'business'))!.summary).toBe('מימון גבוה · דרישות גדולות · אמון איטי יותר'); expect(allyBenefits(w, first(w, 'union_civic'))!.summary).toBe('מתפקדים + שטח + תורמים קטנים + עוקבים')
    expect(contactById(w, 'c-chair-11')).toBeUndefined() // removed fictional id: ignored, no throw
  })
})
