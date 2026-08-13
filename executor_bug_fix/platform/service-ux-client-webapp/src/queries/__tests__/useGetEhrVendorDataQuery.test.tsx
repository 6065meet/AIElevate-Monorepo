import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetEhrVendorDataQuery } from '../useGetEhrVendorDataQuery'

describe('useGetEhrVendorDataQuery', () => {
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

  test('should fetch EHR vendor data successfully', async () => {
    const mockRequest: EHRVendorDomain.EHRVendorsListGetRequest = {}

    const mockResponse: EHRVendorDomain.EHRVendorsListGetResponse = [
      { id: 'epic', name: 'Epic Systems' },
      { id: 'cerner', name: 'Cerner' },
      { id: 'allscripts', name: 'Allscripts' }
    ]

    const getEhrVendorDataSpy =
      environment.spies.restService.spyFor('getEhrVendorData')
    getEhrVendorDataSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetEhrVendorDataQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(mockResponse)
    expect(getEhrVendorDataSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle errors gracefully', async () => {
    const mockRequest: EHRVendorDomain.EHRVendorsListGetRequest = {}

    const mockError = new Error('Failed to fetch EHR vendor data')
    const getEhrVendorDataSpy =
      environment.spies.restService.spyFor('getEhrVendorData')
    getEhrVendorDataSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetEhrVendorDataQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getEhrVendorDataSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle empty response', async () => {
    const mockRequest: EHRVendorDomain.EHRVendorsListGetRequest = {}

    const emptyResponse: EHRVendorDomain.EHRVendorsListGetResponse = []

    const getEhrVendorDataSpy =
      environment.spies.restService.spyFor('getEhrVendorData')
    getEhrVendorDataSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(() => useGetEhrVendorDataQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(emptyResponse)
    expect(Array.isArray(result.current.data)).toBe(true)
    expect(result.current.data?.length).toBe(0)
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: EHRVendorDomain.EHRVendorsListGetRequest = {}

    const mockResponse: EHRVendorDomain.EHRVendorsListGetResponse = [
      { id: 'loading-vendor', name: 'Loading Vendor' }
    ]

    const getEhrVendorDataSpy =
      environment.spies.restService.spyFor('getEhrVendorData')
    getEhrVendorDataSpy.mockImplementation(
      () =>
        new Promise<EHRVendorDomain.EHRVendorsListGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetEhrVendorDataQuery(mockRequest), {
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

  test('should handle refetch correctly', async () => {
    const mockRequest: EHRVendorDomain.EHRVendorsListGetRequest = {}

    const initialResponse: EHRVendorDomain.EHRVendorsListGetResponse = [
      { id: 'epic', name: 'Epic Systems' }
    ]

    const refetchResponse: EHRVendorDomain.EHRVendorsListGetResponse = [
      { id: 'epic', name: 'Epic Systems' },
      { id: 'cerner', name: 'Cerner' }
    ]

    const getEhrVendorDataSpy =
      environment.spies.restService.spyFor('getEhrVendorData')
    getEhrVendorDataSpy
      .mockResolvedValueOnce(initialResponse)
      .mockResolvedValueOnce(refetchResponse)

    const { result } = renderHook(() => useGetEhrVendorDataQuery(mockRequest), {
      wrapper
    })

    // Wait for initial fetch
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(initialResponse)

    // Trigger refetch
    result.current.refetch()

    // Wait for refetch to complete
    await waitFor(() => expect(result.current.data).toEqual(refetchResponse))

    // Verify both calls were made
    expect(getEhrVendorDataSpy).toHaveBeenCalledTimes(2)
  })
})
