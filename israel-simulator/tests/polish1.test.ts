import { describe, it, expect } from 'vitest'
import { newDefaultGame } from '../src/engine/scenario38'
import { runWeeks } from '../src/engine/runWeeks'
import { runWeeksChunked } from '../src/engine/tickClient.chunked'
import { fmtMoney } from '../src/utils/money'
import { pollPoint } from '../src/engine/campaign'

describe('polish pass 1', () => {
  it('chunked fast-forward equals the synchronous run', async () => {
    const g = newDefaultGame('x', 7); const a = runWeeks(g, 5); const b = await runWeeksChunked(g, 5)
    expect(b.weeks).toBe(a.weeks); expect(b.state.currentDate).toBe(a.state.currentDate)
  })
  it('money formatter', () => { expect(fmtMoney(12)).toBe('₪12K'); expect(fmtMoney(40)).toBe('₪40K') })
  it('live poll seats sum to 120', () => { const g = newDefaultGame('x', 7); expect(Object.values(pollPoint(g).seats).reduce((a, b) => a + b, 0)).toBe(120) })
})
