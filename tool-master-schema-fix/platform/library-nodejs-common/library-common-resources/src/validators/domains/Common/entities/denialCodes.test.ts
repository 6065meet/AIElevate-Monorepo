import { describe, expect, it } from 'vitest'
import {
  DenialCodeItemSchema,
  UNKNOWN_DENIAL_CODE_SENTINEL
} from './denialCodes'

// Denial-code AGGREGATION now lives entirely at ingest (service-ai-workflow and
// service-ai-claim build the canonical `denial_code_items` field; the read side
// only ever reads it). What remains here is the shape (derived from the
// JSON-backed generated schema) and the unknown sentinel value.

describe('DenialCodeItemSchema', () => {
  it('accepts the canonical { code, count, description? } shape', () => {
    expect(
      DenialCodeItemSchema.parse({ code: 'CO45', count: 2, description: 'x' })
    ).toEqual({ code: 'CO45', count: 2, description: 'x' })
    expect(DenialCodeItemSchema.parse({ code: 'CO45', count: 0 })).toEqual({
      code: 'CO45',
      count: 0
    })
    // The unknown sentinel is just an ordinary code value at this layer.
    expect(
      DenialCodeItemSchema.parse({
        code: UNKNOWN_DENIAL_CODE_SENTINEL,
        count: 1
      }).code
    ).toBe('(unknown)')
  })

  it('rejects a negative count', () => {
    expect(() =>
      DenialCodeItemSchema.parse({ code: 'CO45', count: -1 })
    ).toThrow()
  })
})
