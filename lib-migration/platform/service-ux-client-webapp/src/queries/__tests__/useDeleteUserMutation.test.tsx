import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useDeleteUserMutation } from '../useDeleteUserMutation'

describe('useDeleteUserMutation', () => {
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

  test('should successfully delete user', async () => {
    const mockRequest: UserDomain.UserDeleteRequest = {
      email: 'user.to.delete@example.com'
    }

    const mockResponse: UserDomain.UserDeleteResponse = {
      success: true,
      message: 'User deleted successfully'
    }

    const deleteUserSpy = environment.spies.restService.spyFor('deleteUser')
    deleteUserSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => useDeleteUserMutation(), { wrapper })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(deleteUserSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle errors when deleting user', async () => {
    const mockRequest: UserDomain.UserDeleteRequest = {
      email: 'user.to.delete@example.com'
    }

    const mockError = new Error('Failed to delete user')
    const deleteUserSpy = environment.spies.restService.spyFor('deleteUser')
    deleteUserSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => useDeleteUserMutation(), { wrapper })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toThrow(
      mockError
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to delete user:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: UserDomain.UserDeleteRequest = {
      email: 'user.to.delete@example.com'
    }

    const mockResponse: UserDomain.UserDeleteResponse = {
      success: true,
      message: 'User deleted successfully'
    }

    const deleteUserSpy = environment.spies.restService.spyFor('deleteUser')
    deleteUserSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UserDeleteResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useDeleteUserMutation(), { wrapper })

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
    const mockRequest: UserDomain.UserDeleteRequest = {
      email: 'user.to.delete@example.com'
    }

    const stringError = 'String error message'
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const deleteUserSpy = environment.spies.restService.spyFor('deleteUser')
    deleteUserSpy.mockRejectedValue(stringError)

    const { result } = renderHook(() => useDeleteUserMutation(), { wrapper })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toEqual(
      stringError
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to delete user:',
      stringError
    )

    consoleErrorSpy.mockRestore()
  })
})
