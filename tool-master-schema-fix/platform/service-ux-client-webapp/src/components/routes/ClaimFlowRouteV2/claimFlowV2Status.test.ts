import { describe, expect, it } from 'vitest'
import { getClaimFlowV2StatusVariant } from './claimFlowV2Status'

describe('getClaimFlowV2StatusVariant', () => {
  it('returns active for mixed status', () => {
    expect(getClaimFlowV2StatusVariant('mixed')).toBe('active')
  })
})
