import type { Request, Response } from 'express'
import { TestUtils } from '@/src/lib/tests/TestUtils'
import {
  requireClaimFlowv2FeatureFlag,
  requireFeatureFlag,
  requireInternalEndpointsFeatureFlag,
  requireOnboardingv2FeatureFlag
} from '../../middlewares/requireFeatureFlag'

describe('requireFeatureFlag middleware', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const mockNext = vi.fn()
  const mockStatus = vi.fn()
  const mockJson = vi.fn()
  const mockGetFeatureFlagsCache =
    testEnvironment.spies.launchDarklyClient.spyFor('getFeatureFlagsCache')

  const mockReq = {} as Request
  const mockRes = {
    locals: {
      environment: testEnvironment.getEnvironment()
    },
    status: mockStatus,
    json: mockJson
  } as unknown as Response

  beforeEach(() => {
    testEnvironment.mockClear()
    mockStatus.mockReturnValue(mockRes)
  })

  it('calls next() when checkFn returns true', () => {
    mockGetFeatureFlagsCache.mockReturnValue(true)

    const middleware = requireFeatureFlag(
      'permanent-ux-ai-12497-enable-internal-endpoints',
      false,
      value => value === true
    )

    middleware(mockReq, mockRes, mockNext)

    expect(mockGetFeatureFlagsCache).toHaveBeenCalledWith(
      'permanent-ux-ai-12497-enable-internal-endpoints',
      false
    )
    expect(mockNext).toHaveBeenCalled()
    expect(mockStatus).not.toHaveBeenCalled()
  })

  it('returns 404 when checkFn returns false', () => {
    mockGetFeatureFlagsCache.mockReturnValue(false)

    const middleware = requireFeatureFlag(
      'permanent-ux-ai-12497-enable-internal-endpoints',
      false,
      value => value === true
    )

    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).not.toHaveBeenCalled()
    expect(mockStatus).toHaveBeenCalledWith(404)
    expect(mockJson).toHaveBeenCalledWith({ error: 'Not found' })
  })

  it('passes object flag values to custom checkFn', () => {
    mockGetFeatureFlagsCache.mockReturnValue({
      versions: [{ value: 2, enabled: true }],
      defaultVersion: 2
    })

    const middleware = requireFeatureFlag(
      'release-ux-ai-8166-enable-claimflow-version',
      {
        versions: [],
        defaultVersion: 1
      },
      value => value?.defaultVersion === 2
    )

    middleware(mockReq, mockRes, mockNext)

    expect(mockNext).toHaveBeenCalled()
    expect(mockStatus).not.toHaveBeenCalled()
  })

  describe('requireInternalEndpointsFeatureFlag', () => {
    it('allows route when flag is strictly true', () => {
      mockGetFeatureFlagsCache.mockReturnValue(true)

      const middleware = requireInternalEndpointsFeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockGetFeatureFlagsCache).toHaveBeenCalledWith(
        'permanent-ux-ai-12497-enable-internal-endpoints',
        false
      )
      expect(mockNext).toHaveBeenCalled()
    })

    it('blocks route when flag is truthy but not boolean true', () => {
      mockGetFeatureFlagsCache.mockReturnValue('true')

      const middleware = requireInternalEndpointsFeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockNext).not.toHaveBeenCalled()
      expect(mockStatus).toHaveBeenCalledWith(404)
    })
  })

  describe('requireClaimFlowv2FeatureFlag', () => {
    it('allows route when claim flow version 2 is default and enabled', () => {
      mockGetFeatureFlagsCache.mockReturnValue({
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 2
      })

      const middleware = requireClaimFlowv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockGetFeatureFlagsCache).toHaveBeenCalledWith(
        'release-ux-ai-8166-enable-claimflow-version',
        undefined
      )
      expect(mockNext).toHaveBeenCalled()
    })

    it('allows route when claim flow version 2 is enabled but not default', () => {
      mockGetFeatureFlagsCache.mockReturnValue({
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 1
      })

      const middleware = requireClaimFlowv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockNext).toHaveBeenCalled()
      expect(mockStatus).not.toHaveBeenCalled()
    })

    it('blocks route when claim flow version flag is missing', () => {
      mockGetFeatureFlagsCache.mockReturnValue(undefined)

      const middleware = requireClaimFlowv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockNext).not.toHaveBeenCalled()
      expect(mockStatus).toHaveBeenCalledWith(404)
    })

    it('blocks route when claim flow version 2 is disabled', () => {
      mockGetFeatureFlagsCache.mockReturnValue({
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: false }
        ],
        defaultVersion: 2
      })

      const middleware = requireClaimFlowv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockNext).not.toHaveBeenCalled()
      expect(mockStatus).toHaveBeenCalledWith(404)
    })
  })

  describe('requireOnboardingv2FeatureFlag', () => {
    it('allows route when onboarding version 2 is enabled', () => {
      mockGetFeatureFlagsCache.mockReturnValue({
        versions: [{ value: 2, enabled: true }],
        defaultVersion: 2
      })

      const middleware = requireOnboardingv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockGetFeatureFlagsCache).toHaveBeenCalledWith(
        'release-ux-ai-12884-onboarding-version',
        undefined
      )
      expect(mockNext).toHaveBeenCalled()
    })

    it('allows route when onboarding version 2 is enabled but not default', () => {
      mockGetFeatureFlagsCache.mockReturnValue({
        versions: [
          { value: 1, enabled: true },
          { value: 2, enabled: true }
        ],
        defaultVersion: 1
      })

      const middleware = requireOnboardingv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockNext).toHaveBeenCalled()
      expect(mockStatus).not.toHaveBeenCalled()
    })

    it('blocks route when onboarding version 2 is not enabled', () => {
      mockGetFeatureFlagsCache.mockReturnValue({
        versions: [{ value: 1, enabled: true }],
        defaultVersion: 1
      })

      const middleware = requireOnboardingv2FeatureFlag()
      middleware(mockReq, mockRes, mockNext)

      expect(mockNext).not.toHaveBeenCalled()
      expect(mockStatus).toHaveBeenCalledWith(404)
    })
  })
})
