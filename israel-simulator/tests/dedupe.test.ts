import { describe, it, expect } from 'vitest'
import { EVENT_TEMPLATES, TEMPLATE_BY_ID, TEMPLATE_ALIAS, templateOf } from '../src/data/events'
import { CHAINS } from '../src/engine/chains'

describe('event template dedupe', () => {
  it('removed ids are gone and every alias resolves to a live template', () => {
    for (const [old, to] of Object.entries(TEMPLATE_ALIAS)) { expect(TEMPLATE_BY_ID[old]).toBeUndefined(); expect(TEMPLATE_BY_ID[to]).toBeDefined(); expect(templateOf(old)?.id).toBe(to) }
    expect(EVENT_TEMPLATES.length).toBeGreaterThanOrEqual(145)
  })
  it('chain rules only name existing templates', () => {
    for (const c of CHAINS) { expect(TEMPLATE_BY_ID[c.when], c.when).toBeDefined(); expect(TEMPLATE_BY_ID[c.then], c.then).toBeDefined() }
  })
})
