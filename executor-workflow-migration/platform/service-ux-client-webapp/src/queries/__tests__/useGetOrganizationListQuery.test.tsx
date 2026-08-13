import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import { testsFixtures } from '@/library-common-resources/testing/fixtures'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetOrganizationListQuery } from '../useGetOrganizationListQuery'

describe('useGetOrganizationListQuery', () => {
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

  test('should return organization list data', async () => {
    const fakeRequest: OrganizationDomain.OrganizationsSummaryGetRequest = {}

    // Use organization fixtures instead of static data
    const [baseOrg1, baseOrg2] = testsFixtures.organization.dataset.default

    const fakeResponse: OrganizationDomain.OrganizationsSummaryGetResponse = [
      {
        ...baseOrg1,
        frequency: 'daily',
        time: '08:00:00',
        last_processed_at: null
      },
      {
        ...baseOrg2,
        frequency: 'hourly',
        time: '12:00:00',
        last_processed_at: null
      }
    ]

    const getOrganizationListSpy = environment.spies.restService.spyFor(
      'getOrganizationList'
    )
    getOrganizationListSpy.mockResolvedValue(fakeResponse)

    const { result } = renderHook(
      () => useGetOrganizationListQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(fakeResponse)
    expect(getOrganizationListSpy).toHaveBeenCalledWith(fakeRequest)
  })

  test('should handle errors gracefully', async () => {
    const fakeRequest: OrganizationDomain.OrganizationsSummaryGetRequest = {}

    const mockError = new Error('Failed to fetch organizations')
    const getOrganizationListSpy = environment.spies.restService.spyFor(
      'getOrganizationList'
    )
    getOrganizationListSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetOrganizationListQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getOrganizationListSpy).toHaveBeenCalledWith(fakeRequest)
  })

  test('should handle empty response', async () => {
    const fakeRequest: OrganizationDomain.OrganizationsSummaryGetRequest = {}

    const emptyResponse: OrganizationDomain.OrganizationsSummaryGetResponse = []

    const getOrganizationListSpy = environment.spies.restService.spyFor(
      'getOrganizationList'
    )
    getOrganizationListSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(
      () => useGetOrganizationListQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(emptyResponse)
    expect(result.current.data).toEqual([])
  })

  test('should handle loading state correctly', async () => {
    const fakeRequest: OrganizationDomain.OrganizationsSummaryGetRequest = {}

    // Use organization fixture instead of static data
    const [baseOrg] = testsFixtures.organization.dataset.default

    const mockResponse: OrganizationDomain.OrganizationsSummaryGetResponse = [
      {
        ...baseOrg,
        frequency: 'daily',
        time: '08:00:00',
        last_processed_at: null
      }
    ]

    const getOrganizationListSpy = environment.spies.restService.spyFor(
      'getOrganizationList'
    )
    getOrganizationListSpy.mockImplementation(
      () =>
        new Promise<OrganizationDomain.OrganizationsSummaryGetResponse>(
          resolve => setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(
      () => useGetOrganizationListQuery(fakeRequest),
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
