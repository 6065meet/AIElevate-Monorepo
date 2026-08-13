import { describe, expect, it } from 'vitest'
import { CLAIM_FLOW_VERSION_ROUTE_TARGETS } from '@/src/utils/claimFlowVersioning'
import {
  mapClaimFlowV1ToFallback,
  mapClaimFlowV2ToFallback
} from './-urlMapper'

const claimFlowV1Target = CLAIM_FLOW_VERSION_ROUTE_TARGETS[0]
const claimFlowV2Target = CLAIM_FLOW_VERSION_ROUTE_TARGETS[1]

describe('claim flow URL mapper', () => {
  it('maps v1 services and files tabs to v2 claim routes', () => {
    expect(
      mapClaimFlowV1ToFallback(
        '/claim-flow/1/claim-123/services',
        claimFlowV2Target
      )
    ).toEqual({
      to: '/claim-flow/2/claims/$claimId/services',
      params: { claimId: 'claim-123' }
    })

    expect(
      mapClaimFlowV1ToFallback(
        '/claim-flow/1/claim-123/files',
        claimFlowV2Target
      )
    ).toEqual({
      to: '/claim-flow/2/claims/$claimId/files',
      params: { claimId: 'claim-123' }
    })
  })

  it('maps v1 routes without a direct v2 tab to v2 claim details', () => {
    expect(
      mapClaimFlowV1ToFallback('/claim-flow/1/claim-123/log', claimFlowV2Target)
    ).toEqual({
      to: '/claim-flow/2/claims/$claimId/details',
      params: { claimId: 'claim-123' }
    })

    expect(
      mapClaimFlowV1ToFallback(
        '/claim-flow/1/claim-123/recommendation',
        claimFlowV2Target
      )
    ).toEqual({
      to: '/claim-flow/2/claims/$claimId/details',
      params: { claimId: 'claim-123' }
    })
  })

  it('maps v2 claim routes to v1 details and tabs', () => {
    expect(
      mapClaimFlowV2ToFallback(
        '/claim-flow/2/claims/claim-123/details',
        claimFlowV1Target
      )
    ).toEqual({
      to: '/claim-flow/1/$id',
      params: { id: 'claim-123' }
    })

    expect(
      mapClaimFlowV2ToFallback(
        '/claim-flow/2/claims/claim-123/services',
        claimFlowV1Target
      )
    ).toEqual({
      to: '/claim-flow/1/$id/$tab',
      params: { id: 'claim-123', tab: 'services' }
    })

    expect(
      mapClaimFlowV2ToFallback(
        '/claim-flow/2/claims/claim-123/files',
        claimFlowV1Target
      )
    ).toEqual({
      to: '/claim-flow/1/$id/$tab',
      params: { id: 'claim-123', tab: 'files' }
    })
  })

  it('maps v2 non-claim routes to the v1 base route', () => {
    expect(
      mapClaimFlowV2ToFallback(
        '/claim-flow/2/encounters/encounter-123/claims',
        claimFlowV1Target
      )
    ).toEqual({
      to: '/claim-flow/1',
      params: {}
    })
  })
})
