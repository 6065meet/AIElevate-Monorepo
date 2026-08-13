// @vitest-environment happy-dom

import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetUserAccountsQuery } from '../useGetUserAccountsQuery'

describe('useGetUserAccountsQuery', () => {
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

  test('should return normalized user accounts data successfully', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const mockResponse: UserDomain.UserAccountsGetResponse = {
      accounts: [
        {
          name: 'Admin User',
          email: 'admin@example.com',
          roles: ['role_admin'],
          active: true,
          authTypes: ['MICROSOFT', 'MAGICLINK'],
          lastSignIn: '2024-01-15T10:30:00Z'
        },
        {
          name: 'Regular User',
          email: 'user@example.com',
          roles: ['role_contributor'],
          active: true,
          authTypes: ['MAGICLINK'],
          lastSignIn: '2024-01-10T14:20:00Z'
        },
        {
          name: 'Viewer User',
          email: 'viewer@example.com',
          roles: ['role_viewer'],
          active: false,
          authTypes: ['MICROSOFT']
        }
      ]
    }

    const expectedNormalizedData: UserDomain.UserAccount[] = [
      {
        name: 'Admin User',
        email: 'admin@example.com',
        roles: ['role_admin'],
        active: true,
        authTypes: ['MICROSOFT', 'MAGICLINK'],
        lastSignIn: '2024-01-15T10:30:00.000Z'
      },
      {
        name: 'Regular User',
        email: 'user@example.com',
        roles: ['role_contributor'],
        active: true,
        authTypes: ['MAGICLINK'],
        lastSignIn: '2024-01-10T14:20:00.000Z'
      },
      {
        name: 'Viewer User',
        email: 'viewer@example.com',
        roles: ['role_viewer'],
        active: false,
        authTypes: ['MICROSOFT'],
        lastSignIn: undefined
      }
    ]

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(expectedNormalizedData)
    expect(getUserAccountsSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle errors when fetching user accounts', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const mockError = new Error('Failed to fetch user accounts')
    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.data).toBeUndefined()
    expect(getUserAccountsSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle empty user accounts response', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const emptyResponse: UserDomain.UserAccountsGetResponse = {
      accounts: []
    }

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual([])
    expect(Array.isArray(result.current.data)).toBe(true)
    expect(result.current.data?.length).toBe(0)
  })

  test('should handle user accounts with missing optional fields', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const minimalResponse: UserDomain.UserAccountsGetResponse = {
      accounts: [
        {
          name: 'Minimal User',
          email: 'minimal@example.com',
          roles: ['role_viewer'],
          active: true,
          authTypes: ['MAGICLINK']
        }
      ]
    }

    const expectedNormalizedData: UserDomain.UserAccount[] = [
      {
        name: 'Minimal User',
        email: 'minimal@example.com',
        roles: ['role_viewer'],
        active: true,
        authTypes: ['MAGICLINK'] as any,
        lastSignIn: undefined
      }
    ]

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockResolvedValue(minimalResponse)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(expectedNormalizedData)
    expect(result.current.data?.[0].lastSignIn).toBeUndefined()
  })

  test('should normalize lastSignIn dates correctly', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const mockResponse: UserDomain.UserAccountsGetResponse = {
      accounts: [
        {
          name: 'Admin User',
          email: 'user1@example.com',
          roles: ['role_admin'],
          active: true,
          authTypes: ['MICROSOFT'],
          lastSignIn: '2024-01-15T10:30:00Z'
        },
        {
          name: 'Regular User',
          email: 'user2@example.com',
          roles: ['role_contributor'],
          active: true,
          authTypes: ['MAGICLINK'],
          lastSignIn: '2023-12-25T08:15:30.123Z'
        }
      ]
    }

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data?.[0].lastSignIn).toBe('2024-01-15T10:30:00.000Z')
    expect(result.current.data?.[1].lastSignIn).toBe('2023-12-25T08:15:30.123Z')
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const mockResponse: UserDomain.UserAccountsGetResponse = {
      accounts: [
        {
          name: 'Admin User',
          email: 'test@example.com',
          roles: ['role_admin'],
          active: true,
          authTypes: ['MICROSOFT']
        }
      ]
    }

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UserAccountsGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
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
    expect(result.current.data).toBeDefined()
    expect(result.current.data?.length).toBe(1)
  })

  test('should handle refetch correctly', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const initialResponse: UserDomain.UserAccountsGetResponse = {
      accounts: [
        {
          name: 'Admin User',
          email: 'user1@example.com',
          roles: ['role_admin'],
          active: true,
          authTypes: ['MICROSOFT']
        }
      ]
    }

    const refetchResponse: UserDomain.UserAccountsGetResponse = {
      accounts: [
        {
          name: 'Admin User',
          email: 'user1@example.com',
          roles: ['role_admin'],
          active: true,
          authTypes: ['MICROSOFT']
        },
        {
          name: 'Regular User',
          email: 'user2@example.com',
          roles: ['role_contributor'],
          active: true,
          authTypes: ['MAGICLINK']
        }
      ]
    }

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy
      .mockResolvedValueOnce(initialResponse)
      .mockResolvedValueOnce(refetchResponse)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    // Wait for initial data
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.length).toBe(1)

    // Trigger refetch
    await result.current.refetch()

    // Wait for refetch to complete
    await waitFor(() => expect(result.current.data?.length).toBe(2))

    // Verify both calls were made
    expect(getUserAccountsSpy).toHaveBeenCalledTimes(2)
  })

  test('should handle network timeout errors', async () => {
    const mockRequest: UserDomain.UserAccountsGetRequestSchema = {}

    const timeoutError = new Error('Request timeout')
    timeoutError.name = 'TimeoutError'

    const getUserAccountsSpy =
      environment.spies.restService.spyFor('getUserAccounts')
    getUserAccountsSpy.mockRejectedValue(timeoutError)

    const { result } = renderHook(() => useGetUserAccountsQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.error?.message).toBe('Request timeout')
    expect(result.current.data).toBeUndefined()
  })
})
