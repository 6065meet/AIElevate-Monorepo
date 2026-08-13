import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { HeathCheckDomain } from '@/library-common-resources/validators/domains/HealthCheck'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetHealthStatusQuery } from '../useGetHealthStatusQuery'

describe('useGetHealthStatusQuery', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()

    // Set up default axios mocks for common endpointsnpm
    environment.spies.axiosMockAdapter
      .onGet('/api/organizations')
      .reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.axiosMockAdapter
      .onAny()
      .reply(404, { error: 'Not mocked' })
  })

  test('should return health status successfully', async () => {
    const mockRequest: HeathCheckDomain.HeathCheckStatusGetRequest = {}

    const mockResponse: HeathCheckDomain.HeathCheckStatusGetResponse = {
      status: 'healthy',
      service: 'service-ux-api-webapp'
    }

    const getHealthStatusDataSpy = environment.spies.restService.spyFor(
      'getHealthStatusData'
    )
    getHealthStatusDataSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetHealthStatusQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getHealthStatusDataSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle unhealthy status', async () => {
    const mockRequest: HeathCheckDomain.HeathCheckStatusGetRequest = {}

    const mockResponse: HeathCheckDomain.HeathCheckStatusGetResponse = {
      status: 'unhealthy',
      service: 'service-ux-api-webapp'
    }

    const getHealthStatusDataSpy = environment.spies.restService.spyFor(
      'getHealthStatusData'
    )
    getHealthStatusDataSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetHealthStatusQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle errors gracefully', async () => {
    const mockRequest: HeathCheckDomain.HeathCheckStatusGetRequest = {}

    const mockError = new Error('Health check failed')
    const getHealthStatusDataSpy = environment.spies.restService.spyFor(
      'getHealthStatusData'
    )
    getHealthStatusDataSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetHealthStatusQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getHealthStatusDataSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: HeathCheckDomain.HeathCheckStatusGetRequest = {}

    const mockResponse: HeathCheckDomain.HeathCheckStatusGetResponse = {
      status: 'healthy',
      service: 'service-ux-api-webapp'
    }

    const getHealthStatusDataSpy = environment.spies.restService.spyFor(
      'getHealthStatusData'
    )
    getHealthStatusDataSpy.mockImplementation(
      () =>
        new Promise<HeathCheckDomain.HeathCheckStatusGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetHealthStatusQuery(mockRequest), {
      wrapper
    })

    // Initially should be loading
    expect(result.current.isLoading).toBe(true)
    expect(result.current.data).toBeUndefined()
    expect(result.current.isError).toBe(false)

    // Wait for the query to resolve
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    // Verify final state
    expect(result.current.isSuccess).toBe(true)
    expect(result.current.data).toEqual(mockResponse)
    expect(result.current.isError).toBe(false)
  })
})
