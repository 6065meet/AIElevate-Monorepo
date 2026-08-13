import { describe, expect, it } from 'vitest'
import type { Schemas } from '@/library-common-resources/schemas'
import {
  computeLegacyClaimDenialCodeCounts,
  extractLegacyServiceDenialCodes
} from '../legacyDenialCodes'

/**
 * These helpers preserve pre-refactor v1 semantics — the shared `ClaimEntity`
 * no longer aggregates raw CARC/RARC codes from `service.adjustments`. Assert
 * the pre-refactor behaviour so we don't accidentally drift v1's badges or
 * the "Most Frequent Denial Codes" panel.
 */

function buildAdjustment(
  overrides?: Partial<Schemas.Adjustment>
): Schemas.Adjustment {
  return {
    nature: 'denial',
    type: 'payment',
    created_at: '2026-04-01T09:00:00.000Z',
    amount: 100,
    ...overrides
  }
}

function buildService(overrides?: Partial<Schemas.Service>): Schemas.Service {
  return {
    id: 'svc',
    dates: { start: '2026-04-01', end: '2026-04-01' },
    procedure: { value: '99213', type: 'CPT', description: 'Visit' },
    diagnosis: [],
    payment: { billed_amount: 100, denied_amount: 100, paid_amount: 0 },
    adjustments: [],
    ...overrides
  }
}

describe('extractLegacyServiceDenialCodes', () => {
  it('reads the flat carc_code / rarc_code pair on each adjustment', () => {
    expect(
      extractLegacyServiceDenialCodes([
        buildAdjustment({ carc_code: 'CO45', rarc_code: 'N56' }),
        buildAdjustment({ carc_code: 'CO16' })
      ])
    ).toEqual(['CO45', 'N56', 'CO16'])
  })

  it('does not read carcs[] / rarcs[] array entries (v1 pre-refactor behavior)', () => {
    expect(
      extractLegacyServiceDenialCodes([
        buildAdjustment({
          carc_code: 'CO45',
          carcs: [{ code: 'CO96', description: 'Non-covered' }],
          rarcs: [{ code: 'N211', description: 'Alert' }]
        })
      ])
    ).toEqual(['CO45'])
  })

  it('drops undefined and empty-string codes', () => {
    expect(
      extractLegacyServiceDenialCodes([
        buildAdjustment({ carc_code: '', rarc_code: undefined }),
        buildAdjustment({ carc_code: 'CO45' })
      ])
    ).toEqual(['CO45'])
  })

  it('handles undefined / empty adjustments', () => {
    expect(extractLegacyServiceDenialCodes(undefined)).toEqual([])
    expect(extractLegacyServiceDenialCodes([])).toEqual([])
  })
})

describe('computeLegacyClaimDenialCodeCounts', () => {
  it('counts flat CARC/RARC codes across denied services only', () => {
    const services: Schemas.Service[] = [
      buildService({
        id: 'denied-1',
        payment: { billed_amount: 100, denied_amount: 100, paid_amount: 0 },
        adjustments: [buildAdjustment({ carc_code: 'CO45', rarc_code: 'N56' })]
      }),
      buildService({
        id: 'denied-2',
        payment: { billed_amount: 100, denied_amount: 100, paid_amount: 0 },
        adjustments: [buildAdjustment({ carc_code: 'CO45' })]
      }),
      // Paid service — excluded.
      buildService({
        id: 'paid',
        payment: { billed_amount: 100, denied_amount: 0, paid_amount: 100 },
        adjustments: [buildAdjustment({ carc_code: 'CO97' })]
      }),
      // Adjusted service (neither denied nor paid) — also excluded, matching
      // the pre-refactor `servicesDenied` filter used by v1's overview.
      buildService({
        id: 'adjusted',
        payment: { billed_amount: 100, denied_amount: 0, paid_amount: 0 },
        adjustments: [buildAdjustment({ carc_code: 'CO253' })]
      })
    ]

    expect(computeLegacyClaimDenialCodeCounts(services)).toEqual({
      CO45: 2,
      N56: 1
    })
  })

  it('returns an empty map when the claim has no services', () => {
    expect(computeLegacyClaimDenialCodeCounts(undefined)).toEqual({})
    expect(computeLegacyClaimDenialCodeCounts([])).toEqual({})
  })

  it('returns an empty map when no services are denied', () => {
    const services: Schemas.Service[] = [
      buildService({
        id: 'paid',
        payment: { billed_amount: 100, denied_amount: 0, paid_amount: 100 },
        adjustments: [buildAdjustment({ carc_code: 'CO97' })]
      })
    ]
    expect(computeLegacyClaimDenialCodeCounts(services)).toEqual({})
  })
})
