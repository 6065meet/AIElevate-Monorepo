import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetDashboardOverviewQuery } from '../useGetDashboardOverviewQuery'

describe('useGetDashboardOverviewQuery', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()

    // Set up default axios mocks for common endpoints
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

  test('should return dashboard data successfully', async () => {
    const mockRequest: DashboardDomain.DashboardOverviewGetRequest = {
      organizationIds: ['123'],
      start: '2023-01-01',
      end: '2023-12-31'
    }

    const mockResponse: DashboardDomain.DashboardOverviewGetResponse = {
      message: 'Success',
      index: 0,
      value: [234]
    }

    const getDashboardOverviewSpy = environment.spies.restService.spyFor(
      'getDashboardOverview'
    )
    getDashboardOverviewSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetDashboardOverviewQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getDashboardOverviewSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle errors gracefully', async () => {
    const mockRequest: DashboardDomain.DashboardOverviewGetRequest = {
      organizationIds: ['456'],
      start: '2023-01-01',
      end: '2023-12-31'
    }

    const mockError = new Error('Failed to fetch dashboard data')
    const getDashboardOverviewSpy = environment.spies.restService.spyFor(
      'getDashboardOverview'
    )
    getDashboardOverviewSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetDashboardOverviewQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getDashboardOverviewSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle multiple organization IDs', async () => {
    const mockRequest: DashboardDomain.DashboardOverviewGetRequest = {
      organizationIds: ['123', '456', '789'],
      start: '2023-01-01',
      end: '2023-12-31'
    }

    const mockResponse: DashboardDomain.DashboardOverviewGetResponse = {
      message: 'Success',
      index: 0,
      value: [100, 200, 300]
    }

    const getDashboardOverviewSpy = environment.spies.restService.spyFor(
      'getDashboardOverview'
    )
    getDashboardOverviewSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetDashboardOverviewQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getDashboardOverviewSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: DashboardDomain.DashboardOverviewGetRequest = {
      organizationIds: ['loading'],
      start: '2023-01-01',
      end: '2023-12-31'
    }

    const mockResponse: DashboardDomain.DashboardOverviewGetResponse = {
      message: 'Success',
      index: 0,
      value: [500]
    }

    const getDashboardOverviewSpy = environment.spies.restService.spyFor(
      'getDashboardOverview'
    )
    getDashboardOverviewSpy.mockImplementation(
      () =>
        new Promise<DashboardDomain.DashboardOverviewGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(
      () => useGetDashboardOverviewQuery(mockRequest),
      { wrapper }
    )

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
