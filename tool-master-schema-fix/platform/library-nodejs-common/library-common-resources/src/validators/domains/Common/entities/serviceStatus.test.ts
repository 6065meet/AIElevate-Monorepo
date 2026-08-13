import { describe, expect, it } from 'vitest'
import { isServiceDenied, isServicePaid } from './serviceStatus'

describe('isServiceDenied', () => {
  it('is true only when denied_amount > 0', () => {
    expect(isServiceDenied({ payment: { denied_amount: 50 } })).toBe(true)
    expect(isServiceDenied({ payment: { denied_amount: 0 } })).toBe(false)
    expect(isServiceDenied({ payment: { denied_amount: null } })).toBe(false)
    expect(isServiceDenied({})).toBe(false)
    expect(isServiceDenied({ payment: null })).toBe(false)
  })
})

describe('isServicePaid', () => {
  it('is true only when there is no denial and a positive paid_amount', () => {
    expect(
      isServicePaid({ payment: { denied_amount: 0, paid_amount: 100 } })
    ).toBe(true)
    // Denied takes precedence — a denied service is never "paid".
    expect(
      isServicePaid({ payment: { denied_amount: 25, paid_amount: 100 } })
    ).toBe(false)
    // Adjusted-only (no denial, no positive paid) is not paid.
    expect(
      isServicePaid({ payment: { denied_amount: 0, paid_amount: 0 } })
    ).toBe(false)
    expect(isServicePaid({})).toBe(false)
  })
})
