import { describe, expect, it } from 'vitest'
import { getTabFromPathname } from './ClaimFlowRouteV2'

describe('getTabFromPathname', () => {
  it('defaults to claims for the claims list and claim child routes', () => {
    expect(getTabFromPathname('/claim-flow/2/claims')).toBe('claims')
    expect(getTabFromPathname('/claim-flow/2/claims/CLM-123/details')).toBe(
      'claims'
    )
  })

  it('returns encounters for the encounters list and encounter child routes', () => {
    expect(getTabFromPathname('/claim-flow/2/encounters')).toBe('encounters')
    expect(getTabFromPathname('/claim-flow/2/encounters/ENC-123/details')).toBe(
      'encounters'
    )
  })

  it('returns services for the services list and service child routes', () => {
    expect(getTabFromPathname('/claim-flow/2/services')).toBe('services')
    expect(getTabFromPathname('/claim-flow/2/services/SL-123/details')).toBe(
      'services'
    )
  })

  it('does not treat later path segments as the active tab', () => {
    expect(getTabFromPathname('/claim-flow/2/services/encounters')).toBe(
      'services'
    )
    expect(getTabFromPathname('/claim-flow/2/other/services')).toBe('claims')
  })
})
