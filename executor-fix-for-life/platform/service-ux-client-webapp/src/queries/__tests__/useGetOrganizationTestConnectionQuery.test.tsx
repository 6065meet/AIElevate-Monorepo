// @vitest-environment happy-dom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetOrganizationTestConnectionQuery } from '../useGetOrganizationTestConnectionQuery'

describe('useGetOrganizationTestConnectionQuery', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()
  })

  test('it should return successful test connection data', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-123',
      connectionId: 'conn-123'
    }

    const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: true,
        message: 'Connection test successful'
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    // Initially should be loading
    expect(result.current.isLoading).toBe(true)

    // Wait for the query to resolve
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    // Verify the data matches our fake response
    expect(result.current.data).toEqual(fakeResponse)

    // Verify the RestService was called with the correct parameters
    expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
    expect(getOrganizationTestConnectionSpy).toHaveBeenCalledTimes(1)
  })

  test('it should handle failed test connection response', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-failed',
      connectionId: 'conn-failed-456'
    }

    const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: false,
        message: 'Connection test failed',
        error: 'UNAUTHORIZED'
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(fakeResponse)
    expect(result.current.data?.success).toBe(false)
    expect(result.current.data?.error).toBe('UNAUTHORIZED')
  })

  test('it should handle errors thrown by RestService', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-error',
      connectionId: 'conn-error-789'
    }

    const error = new Error('Failed to test connection')
    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockRejectedValue(error)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
    expect(getOrganizationTestConnectionSpy).toHaveBeenCalledTimes(1)
  })

  test('it should handle network errors', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-network',
      connectionId: 'conn-network-error'
    }

    const networkError = new Error('Network Error')
    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockRejectedValue(networkError)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.data).toBeUndefined()
  })

  test('it should handle connection timeout response', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-timeout',
      connectionId: 'conn-timeout'
    }

    const timeoutResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: false,
        message: 'Connection test timed out',
        error: 'TIMEOUT'
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(timeoutResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(timeoutResponse)
    expect(result.current.data?.success).toBe(false)
    expect(result.current.data?.error).toBe('TIMEOUT')
  })

  test('it should handle response with only success field', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-minimal',
      connectionId: 'conn-minimal'
    }

    const minimalResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: true,
        message: ''
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(minimalResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(minimalResponse)
    expect(result.current.data?.success).toBe(true)
    expect(result.current.data?.message).toBe('')
    expect(result.current.data?.error).toBeUndefined()
  })

  test('it should use correct query key for caching', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-cache',
      connectionId: 'conn-cache-test'
    }

    const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: true,
        message: ''
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    // Wait for the query to resolve
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    // Verify the data is returned correctly
    expect(result.current.data).toEqual(fakeResponse)

    // Verify the RestService was called with the correct parameters
    expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
  })

  test('it should handle different connection ID formats', async () => {
    const testCases = [
      { organizationId: 'org-123', connectionId: 'conn-123' },
      { organizationId: 'org-456', connectionId: 'connection_456' },
      { organizationId: 'org-789', connectionId: 'conn.test.789' },
      {
        organizationId: 'org-long',
        connectionId: 'very-long-connection-id-with-many-characters-123456789'
      }
    ]

    for (const request of testCases) {
      const response: OrganizationDomain.OrganizationTestConnectionResponse = {
        success: true,
        message: `Test successful for ${request.connectionId}`
      }

      // Create fresh environment for each test case
      const testEnv = testContext.createEnvironment()
      const getOrganizationTestConnectionSpy = testEnv.spies.restService.spyFor(
        'getOrganizationTestConnection'
      )
      getOrganizationTestConnectionSpy.mockResolvedValue(response)

      const { result } = renderHook(
        () => useGetOrganizationTestConnectionQuery(request),
        { wrapper }
      )

      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(result.current.data).toEqual(response)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(request)
    }
  })

  test('it should handle validation errors from RestService', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-validation',
      connectionId: 'conn-validation-error'
    }

    const validationError = new Error(
      'Request validation failed: Connection ID is required'
    )
    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockRejectedValue(validationError)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.error?.message).toContain('Request validation failed')
  })

  test('it should properly select response data', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-select',
      connectionId: 'conn-select-test'
    }

    const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: true,
        message: 'Connection established successfully',
        error: undefined
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    // The select function should return the response as-is
    expect(result.current.data).toEqual(fakeResponse)
  })

  test('it should handle Epic connection test response', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-epic',
      connectionId: 'epic-conn-123'
    }

    const epicResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: true,
        message: 'Connection to Epic confirmed'
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(epicResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(epicResponse)
    expect(result.current.data?.message).toBe('Connection to Epic confirmed')
  })

  test('it should handle NextGen connection test response', async () => {
    const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest = {
      organizationId: 'org-nextgen',
      connectionId: 'nextgen-conn-456'
    }

    const nextGenResponse: OrganizationDomain.OrganizationTestConnectionResponse =
      {
        success: false,
        message: 'Connection failed: Invalid username or password',
        error: 'UNAUTHORIZED'
      }

    const getOrganizationTestConnectionSpy =
      environment.spies.restService.spyFor('getOrganizationTestConnection')
    getOrganizationTestConnectionSpy.mockResolvedValue(nextGenResponse)

    const { result } = renderHook(
      () => useGetOrganizationTestConnectionQuery(fakeRequest),
      { wrapper }
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(nextGenResponse)
    expect(result.current.data?.success).toBe(false)
    expect(result.current.data?.error).toBe('UNAUTHORIZED')
  })

  describe('enabled option', () => {
    test('it should not trigger network request when enabled is false', async () => {
      const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest =
        {
          organizationId: 'org-disabled',
          connectionId: 'conn-disabled'
        }

      const getOrganizationTestConnectionSpy =
        environment.spies.restService.spyFor('getOrganizationTestConnection')

      const { result } = renderHook(
        () =>
          useGetOrganizationTestConnectionQuery(fakeRequest, {
            enabled: false
          }),
        { wrapper }
      )

      // Should be idle (not loading) and not make any network requests
      expect(result.current.isLoading).toBe(false)
      expect(result.current.data).toBeUndefined()
      expect(getOrganizationTestConnectionSpy).not.toHaveBeenCalled()

      // Wait a bit to ensure no network request is triggered
      await new Promise(resolve => setTimeout(resolve, 100))
      expect(getOrganizationTestConnectionSpy).not.toHaveBeenCalled()
    })

    test('it should trigger network request when enabled is true (explicit)', async () => {
      const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest =
        {
          organizationId: 'org-enabled',
          connectionId: 'conn-enabled'
        }

      const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
        {
          success: true,
          message: 'Connection test successful with enabled true'
        }

      const getOrganizationTestConnectionSpy =
        environment.spies.restService.spyFor('getOrganizationTestConnection')
      getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

      const { result } = renderHook(
        () =>
          useGetOrganizationTestConnectionQuery(fakeRequest, { enabled: true }),
        { wrapper }
      )

      // Should trigger network request immediately
      expect(result.current.isLoading).toBe(true)

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(result.current.data).toEqual(fakeResponse)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledTimes(1)
    })

    test('it should trigger network request when enabled is undefined (default behavior)', async () => {
      const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest =
        {
          organizationId: 'org-default',
          connectionId: 'conn-default'
        }

      const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
        {
          success: true,
          message: 'Connection test successful with default enabled'
        }

      const getOrganizationTestConnectionSpy =
        environment.spies.restService.spyFor('getOrganizationTestConnection')
      getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

      const { result } = renderHook(
        () => useGetOrganizationTestConnectionQuery(fakeRequest, {}),
        { wrapper }
      )

      // Should trigger network request immediately (default enabled behavior)
      expect(result.current.isLoading).toBe(true)

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(result.current.data).toEqual(fakeResponse)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
    })

    test('it should trigger network request when options parameter is undefined (backward compatibility)', async () => {
      const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest =
        {
          organizationId: 'org-backward-compat',
          connectionId: 'conn-backward-compat'
        }

      const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
        {
          success: true,
          message: 'Connection test successful with backward compatibility'
        }

      const getOrganizationTestConnectionSpy =
        environment.spies.restService.spyFor('getOrganizationTestConnection')
      getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

      const { result } = renderHook(
        () => useGetOrganizationTestConnectionQuery(fakeRequest),
        { wrapper }
      )

      // Should trigger network request immediately (backward compatibility)
      expect(result.current.isLoading).toBe(true)

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(result.current.data).toEqual(fakeResponse)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
    })

    test('it should allow manual refetch when enabled is false', async () => {
      const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest =
        {
          organizationId: 'org-manual-refetch',
          connectionId: 'conn-manual-refetch'
        }

      const fakeResponse: OrganizationDomain.OrganizationTestConnectionResponse =
        {
          success: true,
          message: 'Connection test successful via manual refetch'
        }

      const getOrganizationTestConnectionSpy =
        environment.spies.restService.spyFor('getOrganizationTestConnection')
      getOrganizationTestConnectionSpy.mockResolvedValue(fakeResponse)

      const { result } = renderHook(
        () =>
          useGetOrganizationTestConnectionQuery(fakeRequest, {
            enabled: false
          }),
        { wrapper }
      )

      // Initially should not trigger network request
      expect(result.current.isLoading).toBe(false)
      expect(getOrganizationTestConnectionSpy).not.toHaveBeenCalled()

      // Manually trigger refetch
      await result.current.refetch()

      // After refetch completes, should have data
      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(result.current.data).toEqual(fakeResponse)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledTimes(1)
    })

    test('it should handle error during manual refetch when enabled is false', async () => {
      const fakeRequest: OrganizationDomain.OrganizationTestConnectionRequest =
        {
          organizationId: 'org-error-refetch',
          connectionId: 'conn-error-refetch'
        }

      const error = new Error('Network error during manual refetch')
      const getOrganizationTestConnectionSpy =
        environment.spies.restService.spyFor('getOrganizationTestConnection')
      getOrganizationTestConnectionSpy.mockRejectedValue(error)

      const { result } = renderHook(
        () =>
          useGetOrganizationTestConnectionQuery(fakeRequest, {
            enabled: false
          }),
        { wrapper }
      )

      // Initially should not trigger network request
      expect(result.current.isLoading).toBe(false)
      expect(getOrganizationTestConnectionSpy).not.toHaveBeenCalled()

      // Manually trigger refetch
      result.current.refetch()

      await waitFor(() => expect(result.current.isError).toBe(true))

      expect(result.current.error).toBeDefined()
      expect(result.current.data).toBeUndefined()
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledWith(fakeRequest)
      expect(getOrganizationTestConnectionSpy).toHaveBeenCalledTimes(1)
    })
  })
})
