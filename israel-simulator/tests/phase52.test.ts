import { describe, it, expect } from 'vitest'
import { go, goBack } from '../src/utils/useRoute'
import { gnd } from '../src/utils/gender'
import { BG_BIO } from '../src/components/Phase73'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { Delta, MinReq } from '../src/components/Num'

describe('route history', () => {
  it('Back returns to the real previous screen, falls back when there is none', () => {
    go('month'); go('m-party'); go('m-split'); goBack('month'); expect(location.hash).toBe('#m-party')
    go('parties'); goBack('month'); expect(location.hash).toBe('#m-party'); goBack('month'); expect(location.hash).toBe('#month')
  })
})
describe('gender + numbers', () => {
  it('female gendering of slash forms', () => { expect(gnd('חבר/ה בוועדה', 'f')).toBe('חברה בוועדה'); expect(gnd('יועץ/ת', 'f')).toBe('יועצת'); expect(gnd('שר/ה', 'm')).toBe('שר') })
  it('Delta renders a range and keeps signs isolated; MinReq has no inequality symbol', () => {
    const h = renderToStaticMarkup(createElement(Delta, { value: [4, 6], unit: 'אמון' })); expect(h).toContain('+4'); expect(h).toContain('+6'); expect(h).toContain('עד'); expect(h).toContain('dir="ltr"')
    const m = renderToStaticMarkup(createElement(MinReq, { value: 10 })); expect(m).toContain('ומעלה'); expect(m).not.toMatch(/[≥≤]/)
  })
  it('every background has editable bio defaults', () => { for (const b of ['military', 'local', 'media', 'academia', 'business', 'activism', 'law', 'economist']) { expect(BG_BIO[b].education.length).toBeGreaterThan(3); expect(BG_BIO[b].job.length).toBeGreaterThan(3) } })
})
