import { describe, it, expect } from 'vitest'
import { readStyle } from '../src/engine/decision'

describe('phase 63-D: free text is read locally into a style (used by the inbox free-text reply)', () => {
  it('reads the style from keywords', () => {
    expect(readStyle('אני עומד מאחורי העבודה שלי, לא אשנה').style).toBe('firm')
    expect(readStyle('אשמח לשבת ולדבר, בואו נדבר').style).toBe('conciliatory')
    expect(readStyle('אין לי מה להוסיף, נבדוק').style).toBe('evasive')
    expect(readStyle('xyz').hits).toBe(0)
  })
})
