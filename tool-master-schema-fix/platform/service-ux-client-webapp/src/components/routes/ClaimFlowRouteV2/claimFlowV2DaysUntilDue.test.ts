import type { RowClassParams } from 'ag-grid-community'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import {
  type ClaimFlowV2DaysUntilDueRow,
  formatClaimFlowV2DaysUntilDue,
  getClaimFlowV2ExpiredRowClass,
  isClaimFlowV2Expired
} from './claimFlowV2DaysUntilDue'

// getClaimFlowV2ExpiredRowClass only reads `data`, so a `Pick` is the whole
// contract — no need to fabricate a full RowClassParams.
const rowParams = (
  daysUntilDue: number | null
): Pick<RowClassParams<ClaimFlowV2DaysUntilDueRow>, 'data'> => ({
  data: { daysUntilDue }
})

describe('isClaimFlowV2Expired', () => {
  it('treats a passed appeal deadline as expired', () => {
    expect(isClaimFlowV2Expired(-1)).toBe(true)
    expect(isClaimFlowV2Expired(-999)).toBe(true)
  })

  it('does not treat a deadline due today as expired', () => {
    expect(isClaimFlowV2Expired(0)).toBe(false)
  })

  it('is false when there is no usable day count', () => {
    expect(isClaimFlowV2Expired(5)).toBe(false)
    expect(isClaimFlowV2Expired(null)).toBe(false)
    expect(isClaimFlowV2Expired(undefined)).toBe(false)
    expect(isClaimFlowV2Expired(Number.NaN)).toBe(false)
    expect(isClaimFlowV2Expired('-3')).toBe(false)
  })
})

describe('formatClaimFlowV2DaysUntilDue', () => {
  // Use the real translation function so the assertions cover the actual copy
  // and its pluralization, not a re-implementation of it.
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  const getT = () => testContext.createEnvironment().i18n.i18nHelpers.t

  it('reports how long ago an expired deadline passed, without the minus sign', () => {
    const t = getT()
    expect(formatClaimFlowV2DaysUntilDue(-14, t)).toBe('Expired 14 days ago')
    expect(formatClaimFlowV2DaysUntilDue(-1, t)).toBe('Expired 1 day ago')
  })

  it('counts down the remaining days while the deadline is still ahead', () => {
    const t = getT()
    expect(formatClaimFlowV2DaysUntilDue(0, t)).toBe('0 days')
    expect(formatClaimFlowV2DaysUntilDue(1, t)).toBe('1 day')
    expect(formatClaimFlowV2DaysUntilDue(30, t)).toBe('30 days')
  })

  it('falls back to the empty placeholder when there is no deadline', () => {
    const t = getT()
    expect(formatClaimFlowV2DaysUntilDue(null, t)).toBe('--')
    expect(formatClaimFlowV2DaysUntilDue(undefined, t)).toBe('--')
  })
})

describe('getClaimFlowV2ExpiredRowClass', () => {
  it('dims inherited text with the neutral token and greyscales the payer logo once the deadline has passed', () => {
    const className = getClaimFlowV2ExpiredRowClass(rowParams(-3))

    // Neutral (AA-readable), not the lighter disabled token — the row stays clickable.
    expect(className).toContain('text-token-neutral-text')
    expect(className).toContain('[&_img]:grayscale')
    expect(className).toContain('[&_img]:opacity-50')
  })

  it('leaves still-actionable and deadline-less rows untouched', () => {
    expect(getClaimFlowV2ExpiredRowClass(rowParams(0))).toBe('')
    expect(getClaimFlowV2ExpiredRowClass(rowParams(12))).toBe('')
    expect(getClaimFlowV2ExpiredRowClass(rowParams(null))).toBe('')
    // Group / loading rows can have no data at all.
    expect(getClaimFlowV2ExpiredRowClass({ data: undefined })).toBe('')
  })
})
