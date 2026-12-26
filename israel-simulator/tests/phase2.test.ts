import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { applyAction } from '../src/engine/actions'
import { P2, stanceLine, bandOf, opinionOf, promiseKindOf, promisesTick, makePromise, recordPromiseAct } from '../src/engine/phase2'
import { templateReply } from '../src/ai/template'
import { buildChatContext } from '../src/ai/context'
import type { GameState } from '../src/types'

const start = (seed = 5): GameState => {
  const g = newDefaultGame('p2', seed); const p = g.parties.filter(x => x.seats > 4 && x.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))[0]
  return applyAction(g, { type: 'CAREER61_START', name: 'בדיקה', opening: 'backbench', background: 'law' as never, difficulty: 'normal', partyId: p.id }).world
}
const other = (w: GameState) => w.members.find(m => m.currentPartyId !== w.career!.partyId && m.status === 'active')!

describe('phase 2: party-aware templates', () => {
  it('covers 6 domains x 3 bands x 2 phrasings', () => {
    expect(Object.keys(P2.domains)).toHaveLength(6)
    for (const d of Object.values(P2.domains)) for (const b of ['low', 'mid', 'high'] as const) expect(d[b].length).toBeGreaterThanOrEqual(2)
  })
  it('the same domain sounds different for a dove and a hawk party, and is deterministic', () => {
    const dove = { security: -70, economy: 0, religion: 0, judiciary: 0 }; const hawk = { ...dove, security: 70 }
    const a = stanceLine(dove, 'א', 'security', 'x'); const b = stanceLine(hawk, 'א', 'security', 'x')
    expect(a).not.toBe(b); expect(a).toBe(stanceLine(dove, 'א', 'security', 'x')); expect(bandOf(-70)).toBe('low'); expect(bandOf(70)).toBe('high'); expect(bandOf(0)).toBe('mid')
  })
  it('a reply about the economy uses the character party stance', () => {
    const w = start(); const m = other(w); const ctx = buildChatContext(w, m.id, 'מה דעתך על הכלכלה והמסים?')!
    expect(ctx.card.positions).toBeTruthy()
    const lo = JSON.parse(JSON.stringify(ctx)); lo.card.positions.economy = -80; const hi = JSON.parse(JSON.stringify(ctx)); hi.card.positions.economy = 80
    expect(templateReply(lo, 0)).not.toBe(templateReply(hi, 0))
    expect(templateReply(lo, 0)).toBe(templateReply(lo, 0))
  })
})

describe('phase 2: what the character thinks', () => {
  it('is derived from trust, promises and ideological distance', () => {
    const w = start(); const m = other(w)
    const a = opinionOf(w, m.id)!; expect(a.lines.length).toBeGreaterThan(0)
    w.career61!.trust[m.id] = 90; expect(opinionOf(w, m.id)!.verdict).toBe('warm')
    w.career61!.trust[m.id] = 10; expect(opinionOf(w, m.id)!.verdict).toBe('cold')
    makePromise(w, m.id, 'אני מבטיח לא אעלה מסים'); w.promises![0].status = 'broken'
    expect(opinionOf(w, m.id)!.lines.join(' ')).toContain('הפרת')
  })
})

describe('phase 2: binding promises', () => {
  it('classifies promise text into measurable kinds', () => {
    expect(promiseKindOf('אני מבטיח שלא אעלה מסים')).toBe('no_tax_rise'); expect(promiseKindOf('אני מבטיח להפחית מסים'.replace('להפחית', 'אפחית'))).toBe('tax_cut')
    expect(promiseKindOf('אני מבטיח שאתמוך בך')).toBe('support'); expect(promiseKindOf('אני מבטיח משהו')).toBe('stay_in_touch')
  })
  it('a chat promise is counted once in the opinion (pledge + binding promise are one)', () => {
    const w = start(); const m = other(w)
    const r = applyAction(w, { type: 'AI_CHAT', op: 'turn', charId: m.id, player: 'אני מבטיח לא אעלה מסים', reply: 'טוב.', source: 'template', memories: [], promise: 'אני מבטיח לא אעלה מסים' }).world
    recordPromiseAct(r, 'taxRise'); promisesTick(r)
    expect(opinionOf(r, m.id)!.lines.join(' ')).toContain('הפרת הבטחה אחת')
  })
  it('a promise made in chat is recorded, judged monthly, and breaks when the player does the opposite', () => {
    const w = start(); const m = other(w)
    const r = applyAction(w, { type: 'AI_CHAT', op: 'turn', charId: m.id, player: 'אני מבטיח שלא אעלה מסים', reply: 'טוב.', source: 'template', memories: [], promise: 'אני מבטיח שלא אעלה מסים' }).world
    expect(r.promises).toHaveLength(1); expect(r.promises![0].status).toBe('pending')
    const trust0 = r.career61!.trust[m.id] ?? 25
    recordPromiseAct(r, 'taxRise')
    expect(promisesTick(r).map(p => p.status)).toEqual(['broken'])
    expect(r.career61!.trust[m.id]).toBeLessThan(trust0); expect(r.career!.integrity).toBeLessThanOrEqual(w.career!.integrity)
    expect(r.log.some(e => e.text.includes('הפרת הבטחה'))).toBe(true)
  })
  it('is kept when the player does what was promised, or when the "no" promise survives to its due month', () => {
    const w = start(); const m = other(w)
    makePromise(w, m.id, 'אפחית מסים'); recordPromiseAct(w, 'taxCut'); expect(promisesTick(w)[0].status).toBe('kept')
    makePromise(w, m.id, 'לא אעלה מסים'); expect(promisesTick(w)).toHaveLength(0)
    w.career61!.month = w.promises![0].dueMonth; expect(promisesTick(w)[0].status).toBe('kept')
  })
  it('an unfulfilled "support" promise breaks at its due month; a vote for keeps it', () => {
    const w = start(); const m = other(w); makePromise(w, m.id, 'אתמוך בך')
    const w2 = JSON.parse(JSON.stringify(w)) as GameState
    w.career61!.month = w.promises![0].dueMonth; expect(promisesTick(w)[0].status).toBe('broken')
    w2.career61!.voteLog.unshift({ date: w2.currentDate, billId: 'b', title: 't', vote: 'for', declared: true }); expect(promisesTick(w2)[0].status).toBe('kept')
  })
})
