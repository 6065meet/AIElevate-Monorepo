import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import {
  type UserRoleNormalized,
  useGetUserRolesQuery
} from '../useGetUserRolesQuery'

describe('useGetUserRolesQuery', () => {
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

  test('should return normalized roles data', async () => {
    const mockRequest: UserDomain.UserRolesGetRequest = {}
    const mockResponse: UserDomain.UserRolesGetResponse = [
      { roleId: 'role_admin', userCount: 3 },
      { roleId: 'role_contributor', userCount: 7 },
      { roleId: 'role_viewer', userCount: 15 }
    ]

    const expectedNormalizedData: UserRoleNormalized[] = [
      {
        id: 'role_admin' as const,
        name: 'Administrator',
        description:
          'Full access to all features, including user management, settings, and permissions. Can assign roles to users.',
        usersAssigned: 3
      },
      {
        id: 'role_contributor',
        name: 'Contributor',
        description:
          'Can create, edit, and manage content but cannot modify user roles or application settings.',
        usersAssigned: 7
      },
      {
        id: 'role_viewer',
        name: 'Viewer',
        description:
          'Read-only access to content. Can view projects but cannot make changes.',
        usersAssigned: 15
      }
    ]

    const getUserRolesSpy = environment.spies.restService.spyFor('getUserRoles')
    getUserRolesSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetUserRolesQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toEqual(expectedNormalizedData)
    expect(getUserRolesSpy).toHaveBeenCalledWith(mockRequest)
  })

  test('should handle zero userCount values', async () => {
    const mockRequest: UserDomain.UserRolesGetRequest = {}
    const mockResponse: UserDomain.UserRolesGetResponse = [
      { roleId: 'role_admin', userCount: 0 },
      { roleId: 'role_contributor', userCount: 0 }
    ]

    const expectedNormalizedData: UserRoleNormalized[] = [
      {
        id: 'role_admin',
        name: 'Administrator',
        description:
          'Full access to all features, including user management, settings, and permissions. Can assign roles to users.',
        usersAssigned: 0
      },
      {
        id: 'role_contributor',
        name: 'Contributor',
        description:
          'Can create, edit, and manage content but cannot modify user roles or application settings.',
        usersAssigned: 0
      }
    ]

    const getUserRolesSpy = environment.spies.restService.spyFor('getUserRoles')
    getUserRolesSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetUserRolesQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toEqual(expectedNormalizedData)
  })

  test('should handle error state', async () => {
    const mockRequest: UserDomain.UserRolesGetRequest = {}
    const mockError = new Error('Failed to fetch user roles')

    const getUserRolesSpy = environment.spies.restService.spyFor('getUserRoles')
    getUserRolesSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetUserRolesQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(result.current.error).toBeDefined()
  })

  test('should handle empty roles array', async () => {
    const mockRequest: UserDomain.UserRolesGetRequest = {}
    const mockResponse: UserDomain.UserRolesGetResponse = []

    const getUserRolesSpy = environment.spies.restService.spyFor('getUserRoles')
    getUserRolesSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useGetUserRolesQuery(mockRequest), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.data).toEqual([])
  })

  test('should handle loading state correctly', async () => {
    const mockRequest: UserDomain.UserRolesGetRequest = {}
    const mockResponse: UserDomain.UserRolesGetResponse = [
      { roleId: 'role_admin', userCount: 1 }
    ]

    const getUserRolesSpy = environment.spies.restService.spyFor('getUserRoles')
    getUserRolesSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UserRolesGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetUserRolesQuery(mockRequest), {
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
    expect(result.current.isError).toBe(false)
  })
})
