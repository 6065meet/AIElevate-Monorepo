// @vitest-environment happy-dom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetOrganizationStatusCheckQuery } from '../useGetOrganizationStatusCheckQuery'

describe('useGetOrganizationStatusCheckQuery', () => {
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

  test('should return organization status check data successfully', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-123'
    }

    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: false,
      errorCount: 0,
      totalOrganizations: 5
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle organization status check with errors', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-456'
    }

    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: true,
      errorCount: 3,
      totalOrganizations: 10,
      error: 'Some organizations have configuration issues'
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(mockResponse)
    expect(result.current.data?.hasErrors).toBe(true)
    expect(result.current.data?.errorCount).toBe(3)
    expect(result.current.data?.error).toBe(
      'Some organizations have configuration issues'
    )
  })

  test('should handle network errors', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-789'
    }

    const mockError = new Error('Network Error')
    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.data).toBeUndefined()
    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle validation errors', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-invalid'
    }

    const validationError = new Error('Organization ID is required')
    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockRejectedValue(validationError)

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.error?.message).toBe('Organization ID is required')
    expect(result.current.data).toBeUndefined()
  })

  test('should handle empty response', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-empty'
    }

    const emptyResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: false,
      errorCount: 0,
      totalOrganizations: 0
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(emptyResponse)
    expect(result.current.data?.hasErrors).toBe(false)
    expect(result.current.data?.errorCount).toBe(0)
    expect(result.current.data?.totalOrganizations).toBe(0)
  })

  test('should handle refetch correctly', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-refetch-test'
    }

    const initialResponse: OrganizationDomain.OrganizationStatusCheckResponse =
      {
        hasErrors: false,
        errorCount: 0,
        totalOrganizations: 5
      }

    const refetchResponse: OrganizationDomain.OrganizationStatusCheckResponse =
      {
        hasErrors: true,
        errorCount: 2,
        totalOrganizations: 5,
        error: 'New configuration issues detected'
      }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy
      .mockResolvedValueOnce(initialResponse)
      .mockResolvedValueOnce(refetchResponse)

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
      { wrapper }
    )

    // Wait for initial data
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(initialResponse)

    // Trigger refetch
    await result.current.refetch()

    // Wait for refetch to complete
    await waitFor(() => expect(result.current.data).toEqual(refetchResponse))

    // Verify both calls were made
    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledTimes(2)
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-loading-test'
    }

    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: false,
      errorCount: 0,
      totalOrganizations: 3
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockImplementation(
      () =>
        new Promise<OrganizationDomain.OrganizationStatusCheckResponse>(
          resolve => setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(
      () => useGetOrganizationStatusCheckQuery(mockRequest),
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
