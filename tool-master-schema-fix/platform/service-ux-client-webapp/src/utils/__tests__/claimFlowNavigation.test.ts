import { describe, expect, it, vi } from 'vitest'
import {
  getClaimDetailLocationByFlags,
  getClaimFlowDashboardDrilldownLocation,
  getClaimFlowEntryLocationWithSearch,
  getClaimFlowServicesDenialDrilldownLocation
} from '../claimFlowNavigation'
import {
  CLAIM_FLOW_VERSION_FLAG_KEY,
  type ClaimFlowVersionFlagValue
} from '../claimFlowVersioning'

function createVersionedFeatureFlagReader(
  flagValue: ClaimFlowVersionFlagValue
) {
  return {
    getFeatureFlagValue: vi.fn().mockReturnValue(flagValue)
  }
}

const v2EnabledReader = createVersionedFeatureFlagReader({
  versions: [
    { value: 1, enabled: true },
    { value: 2, enabled: true }
  ],
  defaultVersion: 2
})

describe('getClaimDetailLocationByFlags', () => {
  it('returns the v2 claim detail route when version 2 is the default', () => {
    const featureFlagReader = createVersionedFeatureFlagReader({
      versions: [
        { value: 1, enabled: true },
        { value: 2, enabled: true }
      ],
      defaultVersion: 2
    })

    expect(
      getClaimDetailLocationByFlags('claim-123', featureFlagReader)
    ).toEqual({
      to: '/claim-flow/2/claims/$claimId/details',
      params: { claimId: 'claim-123' }
    })
    expect(featureFlagReader.getFeatureFlagValue).toHaveBeenCalledWith(
      CLAIM_FLOW_VERSION_FLAG_KEY
    )
  })

  it('returns the v1 claim detail route when version 1 is the default even if version 2 is also enabled', () => {
    const featureFlagReader = createVersionedFeatureFlagReader({
      versions: [
        { value: 1, enabled: true },
        { value: 2, enabled: true }
      ],
      defaultVersion: 1
    })

    expect(
      getClaimDetailLocationByFlags('claim-123', featureFlagReader)
    ).toEqual({
      to: '/claim-flow/1/$id',
      params: { id: 'claim-123' }
    })
  })

  it('returns the v1 claim detail route when no versions are enabled', () => {
    const featureFlagReader = createVersionedFeatureFlagReader({
      versions: [
        { value: 1, enabled: false },
        { value: 2, enabled: false }
      ],
      defaultVersion: 2
    })

    expect(
      getClaimDetailLocationByFlags('claim-123', featureFlagReader)
    ).toEqual({
      to: '/claim-flow/1/$id',
      params: { id: 'claim-123' }
    })
  })

  it('returns the v1 claim detail route when the version flag is undefined', () => {
    const featureFlagReader = createVersionedFeatureFlagReader(undefined)

    expect(
      getClaimDetailLocationByFlags('claim-123', featureFlagReader)
    ).toEqual({
      to: '/claim-flow/1/$id',
      params: { id: 'claim-123' }
    })
  })
})

describe('getClaimFlowServicesDenialDrilldownLocation', () => {
  it('routes to the v2 services tab pre-filtered by denialCodes when v2 is default', () => {
    const result = getClaimFlowServicesDenialDrilldownLocation(
      'CO-45',
      v2EnabledReader
    )

    expect(result).toEqual({
      to: '/claim-flow/2/services',
      search: { denialCodes: ['CO-45'] }
    })
  })

  it('falls back to the v1 claims entry with denialCodes when v1 is the default', () => {
    const v1Reader = createVersionedFeatureFlagReader({
      versions: [
        { value: 1, enabled: true },
        { value: 2, enabled: true }
      ],
      defaultVersion: 1
    })

    const result = getClaimFlowServicesDenialDrilldownLocation(
      'CO-45',
      v1Reader
    )

    expect(result).toEqual({
      to: '/claim-flow',
      search: { denialCodes: ['CO-45'] }
    })
  })

  it('falls back to the v1 claims entry when no feature flag reader is provided', () => {
    const result = getClaimFlowServicesDenialDrilldownLocation('CO-45')

    expect(result).toEqual({
      to: '/claim-flow',
      search: { denialCodes: ['CO-45'] }
    })
  })

  it('falls back to the v1 claims entry when the feature flag is undefined', () => {
    const noFlagReader = createVersionedFeatureFlagReader(undefined)

    const result = getClaimFlowServicesDenialDrilldownLocation(
      'CO-45',
      noFlagReader
    )

    expect(result).toEqual({
      to: '/claim-flow',
      search: { denialCodes: ['CO-45'] }
    })
  })
})

describe('getClaimFlowDashboardDrilldownLocation', () => {
  it('builds v1 dashboard drilldown search params', () => {
    const result = getClaimFlowDashboardDrilldownLocation({
      denialCode: 'CO-45',
      payer: 'Aetna',
      startDate: '2026-05-01',
      endDate: '2026-05-14'
    })

    expect(result).toEqual({
      to: '/claim-flow',
      search: {
        denialCodes: ['CO-45'],
        payers: ['Aetna'],
        lastUpdatedFrom: '2026-05-01',
        lastUpdatedTo: '2026-05-14'
      }
    })
  })

  it('preserves the empty-string denial code sentinel for v1 drilldowns', () => {
    const result = getClaimFlowDashboardDrilldownLocation({
      denialCode: '',
      payer: 'Aetna'
    })

    expect(result).toEqual({
      to: '/claim-flow',
      search: {
        denialCodes: [''],
        payers: ['Aetna']
      }
    })
  })

  it('builds v2 dashboard drilldown search params with denial code and v2 date encoding from the versioned flag default', () => {
    const result = getClaimFlowDashboardDrilldownLocation(
      {
        denialCode: 'CO-45',
        payer: 'Aetna',
        startDate: '2026-05-01',
        endDate: '2026-05-14'
      },
      createVersionedFeatureFlagReader({
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 2
      })
    )

    expect(result).toEqual({
      to: '/claim-flow/2/claims',
      search: {
        denialCodes: ['CO-45'],
        payerNames: ['Aetna'],
        lastUpdatedDates: ['gte:2026-05-01', 'lt:2026-05-15']
      }
    })
  })

  it('converts the empty-string unknown sentinel to "(unknown)" for v2 drilldowns', () => {
    // V2 filter expressions require a non-empty value; the empty string used as
    // the V1 unknown sentinel is remapped to "(unknown)" so buildListParamsQuery
    // can serialize it as a valid filter expression without triggering a 400.
    const result = getClaimFlowDashboardDrilldownLocation(
      {
        denialCode: '',
        payer: 'Aetna'
      },
      v2EnabledReader
    )

    expect(result).toEqual({
      to: '/claim-flow/2/claims',
      search: {
        denialCodes: ['(unknown)'],
        payerNames: ['Aetna']
      }
    })
  })

  it('falls back to the v1 entry route when version 1 is the default even if version 2 is enabled', () => {
    const result = getClaimFlowDashboardDrilldownLocation(
      {
        denialCode: 'CO-45',
        payer: 'Aetna',
        startDate: '2026-05-01',
        endDate: '2026-05-14'
      },
      createVersionedFeatureFlagReader({
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 1
      })
    )

    expect(result).toEqual({
      to: '/claim-flow',
      search: {
        denialCodes: ['CO-45'],
        payers: ['Aetna'],
        lastUpdatedFrom: '2026-05-01',
        lastUpdatedTo: '2026-05-14'
      }
    })
  })

  it('omits v2 date filters when the date range is incomplete', () => {
    const result = getClaimFlowDashboardDrilldownLocation(
      {
        payer: 'Aetna',
        startDate: '2026-05-01'
      },
      v2EnabledReader
    )

    expect(result).toEqual({
      to: '/claim-flow/2/claims',
      search: {
        payerNames: ['Aetna']
      }
    })
  })

  it('omits v2 date filters when the start date is invalid', () => {
    const result = getClaimFlowDashboardDrilldownLocation(
      {
        payer: 'Aetna',
        startDate: 'not-a-date',
        endDate: '2026-05-14'
      },
      v2EnabledReader
    )

    expect(result).toEqual({
      to: '/claim-flow/2/claims',
      search: {
        payerNames: ['Aetna']
      }
    })
  })

  it('normalizes generic claim-flow search for v2 while preserving shared keys', () => {
    const result = getClaimFlowEntryLocationWithSearch(
      {
        claimIds: ['101', '102'],
        denialCodes: ['CO-45'],
        payers: ['Aetna'],
        lastUpdatedFrom: '2026-05-01',
        lastUpdatedTo: '2026-05-14',
        fromReport: true
      },
      v2EnabledReader
    )

    expect(result).toEqual({
      to: '/claim-flow/2/claims',
      search: {
        claimIds: ['101', '102'],
        denialCodes: ['CO-45'],
        payerNames: ['Aetna'],
        lastUpdatedDates: ['gte:2026-05-01', 'lt:2026-05-15'],
        fromReport: true
      }
    })
  })
})
