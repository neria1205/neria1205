import { OUTLETS } from '../src/data/world'
import { REAL_OUTLETS } from '../src/data/realMedia'
import { attitudeTo } from '../src/engine/media'
import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { projectVote, holdVote, parliamentTick } from '../src/engine/parliament'
import { conflictOf, judicialTick, reviewOnPass } from '../src/engine/judicial'
import { Rng } from '../src/engine/rng'
import type { Bill, GameState } from '../src/types'

const begin = (opening: 'backbench' | 'founder' = 'backbench') => {
  const g = newDefaultGame('t', 31)
  const party = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'דנה כהן', opening, background: 'law', difficulty: 'normal', partyId: party.id }).world
}
const write = (w: GameState, over: Partial<{ topic: 'economy' | 'security' | 'religion' | 'judiciary' | 'society'; title: string; position: number; cost: number }> = {}) =>
  applyAction(w, { type: 'CAREER61_BILL', topic: 'economy', title: 'חוק בדיקה לתמיכה בעסקים', position: 40, cost: 0.2, ...over }).world
const mine = (w: GameState) => w.bills.find(b => b.author === 'player')!

describe('phase 61-C: bill wizard', () => {
  it('writes a player bill: free drafting, player-controlled stage, stance/effects/conflict from the wizard', () => {
    const w0 = begin(); const a0 = w0.career61!.actionsLeft; const w = write(w0, { topic: 'judiciary', position: -80, title: 'חוק לשינוי הרכב הוועדה' })
    const b = mine(w); expect(w.career61!.actionsLeft).toBe(a0); expect(b.mode).toBe('player'); expect(b.sponsorId).toBe(w.career!.personId)
    expect(b.stance.judiciary).toBe(-80); expect(b.effects.some(e => e.key === 'deficit')).toBe(true); expect(b.conflict).toBeGreaterThan(20)
    expect(() => write(w, { title: 'קצר' })).toThrow(); expect(() => write(w0, { title: 'חוק בדיקה לתמיכה בעסקים' }) && write(write(w0), {})).toThrow(/כבר/)
    expect(() => write(begin('founder'))).toThrow(/ח"כ|חבר/)
  })
  it('a player bill waits for the player: weekly ticks do not vote on it; stepping moves it on and costs an action', () => {
    let w = write(begin()); const id = mine(w).id; const rng = new Rng(w)
    for (let i = 0; i < 6; i++) parliamentTick(w, rng)
    expect(mine(w).stage).toBe('proposed'); expect(mine(w).votes.length).toBe(0)
    const a0 = w.career61!.actionsLeft; w = applyAction(w, { type: 'CAREER61_BILL_STEP', billId: id }).world
    expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(mine(w).votes.length).toBe(1)
    expect(() => applyAction(w, { type: 'CAREER61_BILL_STEP', billId: 'nope' })).toThrow()
  })
  it('stale player bills are withdrawn after six months', () => {
    let w = write(begin()); w.bills.find(b => b.author === 'player')!.createdDate = '2020-01-01'
    w = applyAction(w, { type: 'CAREER61_END_MONTH' }).world; expect(mine(w).stage).toBe('withdrawn')
  })
})

describe('phase 61-C: the free plenum vote', () => {
  it('a declared vote changes the forecast by one seat, is logged, and breaking the party line costs closeness', () => {
    let w = write(begin()); const b = mine(w); const me = w.career!.personId!
    const line = projectVote(w, b).members.find(m => m.memberId === me)!.vote
    const other = line === 'for' ? 'against' : 'for'
    const f0 = projectVote(w, b); const a0 = w.career61!.actionsLeft
    w = applyAction(w, { type: 'CAREER61_VOTE', billId: b.id, vote: other }).world
    expect(w.career61!.actionsLeft).toBe(a0) // free
    const f1 = projectVote(w, b); expect(f1.members.find(m => m.memberId === me)!.vote).toBe(other)
    expect(f1[other]).toBe(f0[other] + 1)
    w.career!.closeness = 30; holdVote(w, b.id, new Rng(w))
    expect(w.career61!.voteLog[0]).toMatchObject({ billId: b.id, vote: other, declared: true }); expect(w.career!.closeness).toBe(28)
    expect(w.career61!.votes[b.id]).toBeUndefined()
  })
  it('without a declared vote the player follows the party line (and the log says so)', () => {
    const w = write(begin()); holdVote(w, mine(w).id, new Rng(w)); expect(w.career61!.voteLog[0].declared).toBe(false)
  })
  it('a promise to back someone\'s bill is kept only if the player voted for it', () => {
    for (const vote of ['for', 'against'] as const) {
      let w = write(begin()); const b = mine(w); const t = w.members.find(m => m.status === 'active' && m.id !== w.career!.personId)!
      w.career61!.pledges.push({ id: 'pl-v', memberId: t.id, dir: 'mine', kind: 'vote', billId: b.id, text: 'x', madeOn: w.currentDate, dueDate: '2099-01-01', status: 'open', reliable: true })
      w = applyAction(w, { type: 'CAREER61_VOTE', billId: b.id, vote }).world; holdVote(w, b.id, new Rng(w))
      expect(w.career61!.pledges.find(p => p.id === 'pl-v')!.status).toBe(vote === 'for' ? 'kept' : 'broken')
    }
  })
})

describe('phase 61-C: judicial review', () => {
  const passed = (w: GameState, topic: Bill['topic'], pos: number) => {
    const b = mine(w); b.topic = topic; b.stance = { [topic === 'society' ? 'economy' : topic]: pos }; b.stage = 'passed'; return b
  }
  const file = (w: GameState, b: Bill) => { for (let i = 0; i < 60 && !b.review; i++) { w.rngState = (w.rngState + 977 * (i + 1)) >>> 0; reviewOnPass(w, b, new Rng(w)) } return b.review }
  it('conflict depends on topic and extremity; basic laws add to it', () => {
    const w = begin(); const j = conflictOf(w, { topic: 'judiciary', stance: { judiciary: 90 } }).score, e = conflictOf(w, { topic: 'economy', stance: { economy: 90 } }).score
    expect(j).toBeGreaterThan(e); expect(conflictOf(w, { topic: 'judiciary', stance: { judiciary: 20 } }).score).toBeLessThan(j)
    w.settings.rules = { basicLaws: ['חוק יסוד: בדיקה'] }; expect(conflictOf(w, { topic: 'judiciary', stance: { judiciary: 90 } }).score).toBeGreaterThan(j)
  })
  it('a petition can be filed after passing; the ruling strikes the law (effects reversed, news) or dismisses it', () => {
    const w = write(begin()); const b = passed(w, 'judiciary', 95); const r = file(w, b)!
    expect(r.status).toBe('pending'); expect(r.factors.length).toBeGreaterThan(3); expect(w.news[0].headline).toContain('עתירה')
    const def0 = w.economy.deficit
    judicialTick(w, new Rng(w)); expect(b.review!.status).toBe('pending') // not yet the hearing date
    r.rulingOn = w.currentDate; r.probability = 100; judicialTick(w, new Rng(w))
    expect(b.review!.status).toBe('struck'); expect(b.stage).toBe('failed'); expect(w.news[0].headline).toContain('ביטל')
    expect(w.economy.deficit).not.toBeGreaterThan(def0 + 1e-9)
    const w2 = write(begin()); const b2 = passed(w2, 'judiciary', 95); const r2 = file(w2, b2)!; r2.rulingOn = w2.currentDate; r2.probability = 0; judicialTick(w2, new Rng(w2))
    expect(b2.review!.status).toBe('dismissed'); expect(b2.stage).toBe('passed')
  })
  it('an override clause in the world lowers the strike probability; non-career worlds are unaffected', () => {
    const w = write(begin()); const b = passed(w, 'judiciary', 95); const p0 = file(w, b)!.probability
    const w2 = write(begin()); w2.settings.rules = { basicLaws: ['פסקת התגברות'] }; const b2 = passed(w2, 'judiciary', 95); const p1 = file(w2, b2)!.probability
    expect(p1).toBeLessThan(p0)
    const g = newDefaultGame('t', 5); const nb: Bill = { ...b, id: 'x', review: undefined, stage: 'passed' }; reviewOnPass(g, nb, new Rng(g)); expect(nb.review).toBeUndefined()
  })
})

describe('phase 61-C: public actions', () => {
  const pub = (w: GameState, kind: 'post' | 'interview' | 'tour', outletId?: string) => applyAction(w, { type: 'CAREER61_PUBLIC', kind, outletId }).world
  it('each costs one action and moves the stats; an interview needs an outlet', () => {
    for (const kind of ['post', 'interview', 'tour'] as const) {
      const w0 = begin(); const r0 = w0.career!.recognition; const a0 = w0.career61!.actionsLeft
      const w = pub(w0, kind, 'r-n12'); expect(w.career61!.actionsLeft).toBe(a0 - 1); expect(w.career!.recognition).toBeGreaterThan(r0)
    }
    expect(() => pub(begin(), 'interview')).toThrow(/כלי תקשורת/)
    const w = begin(); w.career61!.actionsLeft = 0; expect(() => pub(w, 'post')).toThrow()
  })
  it('a hostile outlet is riskier than a friendly one and results are deterministic', () => {
    const w = begin(); const a = pub(w, 'post'), b = pub(w, 'post'); expect(a.career).toEqual(b.career)
    const sum = (id: string) => { let n = 0; for (let i = 0; i < 40; i++) { const x = begin(); x.rngState = (x.rngState + i * 7919) >>> 0; if (pub(x, 'interview', id).career!.reputation < x.career!.reputation) n++ } return n }
    const w0 = begin(); const big = OUTLETS.filter(o => o.reach >= 60).map(o => ({ id: o.id, att: attitudeTo(w0, REAL_OUTLETS.find(r => r.id === o.id)!) }))
    const fr = big.find(o => o.att === 'friendly'); const ho = big.find(o => o.att === 'hostile')
    if (fr && ho) expect(sum(ho.id)).toBeGreaterThanOrEqual(sum(fr.id))
  })
})
