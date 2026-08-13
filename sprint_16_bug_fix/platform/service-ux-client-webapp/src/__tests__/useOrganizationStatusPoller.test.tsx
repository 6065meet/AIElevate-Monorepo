import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useOrganizationStatusPoller } from '../hooks/useOrganizationStatusPoller'

describe('useOrganizationStatusPoller', () => {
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

  test('should fetch organization status successfully', async () => {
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
      () => useOrganizationStatusPoller({ request: mockRequest }),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should use custom polling interval', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-456'
    }

    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: true,
      errorCount: 2,
      totalOrganizations: 8,
      error: 'Some configuration issues detected'
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(mockResponse)

    // Use very short interval for testing (10ms)
    const { result } = renderHook(
      () =>
        useOrganizationStatusPoller({ request: mockRequest, intervalMs: 10 }),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle empty request object', async () => {
    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: false,
      errorCount: 0,
      totalOrganizations: 10
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useOrganizationStatusPoller(), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith({})
    expect(result.current.data).toEqual(mockResponse)
  })

  test('should handle API errors gracefully', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-error'
    }

    const mockError = new Error('API Error: Organization not found')
    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useOrganizationStatusPoller({ request: mockRequest }),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.data).toBeUndefined()
    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle null response from API', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-null'
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(null)

    const { result } = renderHook(
      () => useOrganizationStatusPoller({ request: mockRequest }),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toBeNull()
    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-loading'
    }

    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: false,
      errorCount: 0,
      totalOrganizations: 4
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
      () => useOrganizationStatusPoller({ request: mockRequest }),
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

  test('should not fetch when disabled', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-disabled'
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
      () =>
        useOrganizationStatusPoller({ request: mockRequest, enabled: false }),
      { wrapper }
    )

    // Wait a bit to ensure the query doesn't execute
    await new Promise(resolve => setTimeout(resolve, 50))

    expect(getOrganizationStatusCheckSpy).not.toHaveBeenCalled()
    expect(result.current.isPending).toBe(true)
    expect(result.current.data).toBeUndefined()
  })

  test('should use options object with custom intervals and requests', async () => {
    const mockRequest: OrganizationDomain.OrganizationStatusCheckRequest = {
      id: 'org-custom'
    }

    const mockResponse: OrganizationDomain.OrganizationStatusCheckResponse = {
      hasErrors: true,
      errorCount: 1,
      totalOrganizations: 3
    }

    const getOrganizationStatusCheckSpy = environment.spies.restService.spyFor(
      'getOrganizationStatusCheck'
    )
    getOrganizationStatusCheckSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () =>
        useOrganizationStatusPoller({
          request: mockRequest,
          intervalMs: 10,
          enabled: true
        }),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(getOrganizationStatusCheckSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })
})
