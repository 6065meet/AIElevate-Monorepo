import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostUserUpsertMutation } from '../usePostUserUpsertMutation'

describe('usePostUserUpsertMutation', () => {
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

  test('should successfully upsert user', async () => {
    const mockRequest: UserDomain.UserUpsertRequest = {
      user: {
        email: 'new.user@example.com',
        active: true,
        roles: ['role_contributor']
      }
    }

    const mockResponse: UserDomain.UserUpsertResponse = {
      success: true,
      message: 'User created successfully'
    }

    const postUserUpsertSpy =
      environment.spies.restService.spyFor('postUserUpsert')
    postUserUpsertSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostUserUpsertMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postUserUpsertSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)
    await waitFor(() => {
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle errors when upserting user', async () => {
    const mockRequest: UserDomain.UserUpsertRequest = {
      user: {
        email: 'invalid.user@example.com',
        active: true,
        roles: ['role_contributor']
      }
    }

    const mockError = new Error('Failed to upsert user')
    const postUserUpsertSpy =
      environment.spies.restService.spyFor('postUserUpsert')
    postUserUpsertSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostUserUpsertMutation(), {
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
      'Failed to upsert user:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: UserDomain.UserUpsertRequest = {
      user: {
        email: 'new.user@example.com',
        active: true,
        roles: ['role_contributor']
      }
    }

    const mockResponse: UserDomain.UserUpsertResponse = {
      success: true,
      message: 'User created successfully'
    }

    const postUserUpsertSpy =
      environment.spies.restService.spyFor('postUserUpsert')
    postUserUpsertSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UserUpsertResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePostUserUpsertMutation(), {
      wrapper
    })

    // Start the mutation
    const mutationPromise = result.current.mutateAsync(mockRequest)

    // Verify the loading state
    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })

    // Wait for the mutation to complete
    await mutationPromise

    // Verify the loading state is now false
    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
    })
  })

  test('should handle non-Error objects in error handling', async () => {
    const mockRequest: UserDomain.UserUpsertRequest = {
      user: {
        email: 'new.user@example.com',
        active: true,
        roles: ['role_contributor']
      }
    }

    const stringError = 'String error message'
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const postUserUpsertSpy =
      environment.spies.restService.spyFor('postUserUpsert')
    postUserUpsertSpy.mockRejectedValue(stringError)

    const { result } = renderHook(() => usePostUserUpsertMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toEqual(
      stringError
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to upsert user:',
      stringError
    )

    consoleErrorSpy.mockRestore()
  })
})
