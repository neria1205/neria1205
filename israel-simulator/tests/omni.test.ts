import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { checkConsistency, majorityInfo } from '../src/engine/coalition'
import { clone } from '../src/utils/misc'
import { setPartySeats, setSeatDistribution, formGovernmentDirect, replaceAllMinisters, setElectionIn, cancelElections, createCrisis, setThreshold, setPublicSupport, shiftTime, appointPmDirect } from '../src/engine/omni'
import { parseCommand, dryRun } from '../src/engine/nlcommand'
import { advanceTurn } from '../src/engine/turn'

const g0 = () => newDefaultGame('t')
const run = (s: ReturnType<typeof g0>, text: string) => { const r = parseCommand(s, text); expect(r.clarify, text).toBeUndefined(); expect(r.unrecognised, text).toEqual([]); const d = dryRun(s, r.commands); expect(d.error, text).toBeUndefined(); return d.state! }

describe('direct control (never refused)', () => {
  it('assigns exactly 35 seats to a party and keeps 120 total', () => {
    const s = clone(g0()); const p = s.parties.find(x => x.seats > 0 && x.seats < 20)!
    setPartySeats(s, p.id, 35)
    expect(s.parties.find(x => x.id === p.id)!.seats).toBe(35)
    expect(s.parties.reduce((t, x) => t + x.seats, 0)).toBe(120)
    expect(s.members.filter(m => m.status === 'active' && m.currentPartyId === p.id).length).toBe(35)
    expect(checkConsistency(s)).toEqual([])
  })
  it('sets the full distribution and 0 seats removes a party from the coalition', () => {
    const s = clone(g0()); const live = s.parties.filter(p => p.seats > 0)
    const t: Record<string, number> = {}; live.forEach(p => { t[p.id] = 0 }); t[live[0].id] = 60; t[live[1].id] = 60
    setSeatDistribution(s, t)
    expect(s.parties.filter(p => p.seats > 0).length).toBe(2); expect(checkConsistency(s)).toEqual([])
    for (const id of s.government.coalitionPartyIds) expect(s.parties.find(p => p.id === id)!.seats).toBeGreaterThan(0)
  })
  it('forms an arbitrary (minority) government and accepts it', () => {
    const s = clone(g0()); const a = s.parties.filter(p => p.seats > 0).sort((x, y) => x.seats - y.seats)
    formGovernmentDirect(s, { coalitionPartyIds: [a[0].id, a[1].id] })
    expect(s.government.coalitionPartyIds).toContain(a[0].id); expect(majorityInfo(s).minority).toBe(true)
    expect(s.phase).toBe('simulation'); expect(checkConsistency(s)).toEqual([])
  })
  it('replaces every minister', () => {
    const s = clone(g0()); const before = s.government.ministries.map(m => m.ministerId)
    replaceAllMinisters(s)
    const after = s.government.ministries.filter(m => m.active).map(m => m.ministerId)
    expect(after.filter(Boolean).length).toBeGreaterThan(5); expect(after).not.toEqual(before)
    expect(checkConsistency(s)).toEqual([])
  })
  it('PM can be anyone, even from the opposition', () => {
    const s = clone(g0()); const opp = s.parties.find(p => p.seats > 0 && !s.government.coalitionPartyIds.includes(p.id))!
    appointPmDirect(s, opp.leaderId!); expect(s.government.primeMinisterId).toBe(opp.leaderId); expect(s.government.coalitionPartyIds).toContain(opp.id)
  })
  it('scheduled elections open a campaign when the date arrives; can be cancelled', () => {
    const s = clone(g0()); setElectionIn(s, 1)
    const r = advanceTurn(s, { force: true }).state; expect(r.phase).toBe('campaign')
    const s2 = clone(g0()); setElectionIn(s2, 1); cancelElections(s2); expect(advanceTurn(s2, { force: true }).state.phase).toBe('simulation')
  })
  it('misc direct setters', () => {
    const s = clone(g0()); setThreshold(s, 5); expect(s.settings.threshold).toBe(5)
    setPublicSupport(s, 77); expect(s.indicators.publicSupport).toBe(77)
    const d = s.currentDate; shiftTime(s, -3); expect(s.currentDate < d).toBe(true)
    const n = s.events.length; createCrisis(s, { between: ['א', 'ב'] }); expect(s.events.length).toBe(n + 1)
  })
  it('simulateOverrides=false skips reactions but still executes', () => {
    const s = clone(g0()); s.settings.simulateOverrides = false; const a = s.parties.filter(p => p.seats > 0)
    formGovernmentDirect(s, { coalitionPartyIds: [a[0].id] }); expect(s.government.coalitionPartyIds).toEqual([a[0].id])
  })
})

describe('Hebrew natural-language commands', () => {
  const s = g0()
  it('seats', () => {
    const r = run(s, 'תן ליש עתיד 25 מנדטים ותחשב מחדש את חלוקת המנדטים'); const p = r.parties.find(x => x.hebrewName.includes('יש עתיד'))!
    expect(p.seats).toBe(25); expect(r.parties.reduce((t, x) => t + x.seats, 0)).toBe(120)
  })
  it('replace all ministers', () => { const r = run(s, 'החלף את כל שרי הממשלה'); expect(r.timeline.at(-1)!.text).toContain('כל השרים') })
  it('new elections in three months', () => { const r = run(s, 'ערוך בחירות חדשות בעוד שלושה חודשים'); expect(r.settings.electionDate).toBeTruthy() })
  it('unity-style government with parties', () => {
    const r = run(s, 'הקם ממשלה בראשות גדי איזנקוט עם הדמוקרטים וישראל ביתנו'); expect(r.government.primeMinisterId).toBe(s.politicians.find(p => p.name === 'גדי איזנקוט')!.id)
    expect(r.government.coalitionPartyIds.length).toBeGreaterThanOrEqual(3)
  })
  it('split a party in two with named leaders', () => {
    const big = s.parties.filter(p => p.seats >= 8)[0]; const n = s.parties.length
    const r = run(s, `פצל את ${big.hebrewName} לשתי מפלגות`); expect(r.parties.length).toBe(n + 1)
    expect(r.parties.find(p => p.id === big.id)!.seats + r.parties.at(-1)!.seats).toBe(big.seats)
  })
  it('move all MKs to a new faction', () => {
    const p = s.parties.find(x => x.seats >= 3 && x.seats < 10)!; const r = run(s, `העבר את כל חברי הכנסת של ${p.hebrewName} לסיעה חדשה בשם המורדים`)
    expect(r.parties.find(x => x.id === p.id)!.seats).toBe(0); expect(r.parties.find(x => x.hebrewName === 'המורדים')!.seats).toBe(p.seats)
  })
  it('crisis between PM and defense minister', () => { const n = s.events.length; const r = run(s, 'צור משבר פוליטי בין ראש הממשלה לשר הביטחון'); expect(r.events.length).toBe(n + 1); expect(r.events.at(-1)!.title).toContain('בין') })
  it('asks for clarification instead of guessing', () => {
    expect(parseCommand(s, 'פצל את').clarify).toBeTruthy(); expect(parseCommand(s, 'הקם ממשלה').clarify).toBeTruthy()
  })
  it('unknown text is reported as unrecognised', () => { expect(parseCommand(s, 'בלה בלה בלה').unrecognised.length).toBe(1) })
  it('multi-statement command', () => { const r = run(s, 'קבע את אחוז החסימה ל-5. החלף את כל השרים'); expect(r.settings.threshold).toBe(5) })
})
