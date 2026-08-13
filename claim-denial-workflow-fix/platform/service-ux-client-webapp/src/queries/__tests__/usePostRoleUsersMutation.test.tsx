import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostRoleUsersMutation } from '../usePostRoleUsersMutation'

describe('usePostRoleUsersMutation', () => {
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

  test('should successfully post role users', async () => {
    const mockRequest: UserDomain.UserRolesPostRequest = {
      roleId: 'role_admin',
      bookmark: 'page-token'
    }

    const mockResponse: UserDomain.UserRolesPostResponse = {
      users: ['user1@example.com', 'user2@example.com', 'user3@example.com'],
      bookmark: 'next-page-token'
    }

    const postRoleUsersSpy =
      environment.spies.restService.spyFor('postRoleUsers')
    postRoleUsersSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostRoleUsersMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postRoleUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle errors when posting role users', async () => {
    const mockRequest: UserDomain.UserRolesPostRequest = {
      roleId: 'role_admin'
    }

    const mockError = new Error('Failed to fetch user roles')
    const postRoleUsersSpy =
      environment.spies.restService.spyFor('postRoleUsers')
    postRoleUsersSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostRoleUsersMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toThrow(
      mockError
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to fetch user roles:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: UserDomain.UserRolesPostRequest = {
      roleId: 'role_admin'
    }

    const mockResponse: UserDomain.UserRolesPostResponse = {
      users: ['user1@example.com', 'user2@example.com'],
      bookmark: 'page-token'
    }

    const postRoleUsersSpy =
      environment.spies.restService.spyFor('postRoleUsers')
    postRoleUsersSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UserRolesPostResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePostRoleUsersMutation(), {
      wrapper
    })

    const mutationPromise = result.current.mutateAsync(mockRequest)

    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })

    await mutationPromise

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  test('should handle non-Error objects in error handling', async () => {
    const mockRequest: UserDomain.UserRolesPostRequest = {
      roleId: 'role_admin'
    }

    const stringError = 'String error message'
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const postRoleUsersSpy =
      environment.spies.restService.spyFor('postRoleUsers')
    postRoleUsersSpy.mockRejectedValue(stringError)

    const { result } = renderHook(() => usePostRoleUsersMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toEqual(
      stringError
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to fetch user roles:',
      stringError
    )

    consoleErrorSpy.mockRestore()
  })
})
