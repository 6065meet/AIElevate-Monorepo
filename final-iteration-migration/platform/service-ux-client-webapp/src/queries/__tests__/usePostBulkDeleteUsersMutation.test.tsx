import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostBulkDeleteUsersMutation } from '../usePostBulkDeleteUsersMutation'

describe('usePostBulkDeleteUsersMutation', () => {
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

  it('should call postBulkDeleteUsers with the correct parameters', async () => {
    const mockRequest: UserDomain.UsersBulkDeleteRequest = {
      emails: ['user1@example.com', 'user2@example.com']
    }

    const mockResponse: UserDomain.UsersBulkDeleteResponse = {
      success: true,
      deleted: 2,
      failed: 0,
      message: 'Users deleted successfully'
    }

    const postBulkDeleteUsersSpy = environment.spies.restService.spyFor(
      'postBulkDeleteUsers'
    )
    postBulkDeleteUsersSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostBulkDeleteUsersMutation(), {
      wrapper
    })

    result.current.mutate(mockRequest)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(postBulkDeleteUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  it('should handle partial success with errors', async () => {
    const mockRequest: UserDomain.UsersBulkDeleteRequest = {
      emails: [
        'user1@example.com',
        'user2@example.com',
        'nonexistent@example.com'
      ]
    }

    const mockResponse: UserDomain.UsersBulkDeleteResponse = {
      success: false,
      deleted: 2,
      failed: 1,
      errors: [
        {
          email: 'nonexistent@example.com',
          reason: 'User not found'
        }
      ],
      message: 'Some users could not be deleted'
    }

    const postBulkDeleteUsersSpy = environment.spies.restService.spyFor(
      'postBulkDeleteUsers'
    )
    postBulkDeleteUsersSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostBulkDeleteUsersMutation(), {
      wrapper
    })

    result.current.mutate(mockRequest)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(postBulkDeleteUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  it('should handle errors when bulk deletion fails', async () => {
    const mockRequest: UserDomain.UsersBulkDeleteRequest = {
      emails: ['user1@example.com', 'user2@example.com']
    }

    const mockError = new Error('Failed to delete users')
    const postBulkDeleteUsersSpy = environment.spies.restService.spyFor(
      'postBulkDeleteUsers'
    )
    postBulkDeleteUsersSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => usePostBulkDeleteUsersMutation(), {
      wrapper
    })

    result.current.mutate(mockRequest)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(postBulkDeleteUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.error).toEqual(mockError)
  })

  it('should handle isPending state during mutation', async () => {
    const mockRequest: UserDomain.UsersBulkDeleteRequest = {
      emails: ['user1@example.com', 'user2@example.com']
    }

    const mockResponse: UserDomain.UsersBulkDeleteResponse = {
      success: true,
      deleted: 2,
      failed: 0,
      message: 'Users deleted successfully'
    }

    const postBulkDeleteUsersSpy = environment.spies.restService.spyFor(
      'postBulkDeleteUsers'
    )
    postBulkDeleteUsersSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UsersBulkDeleteResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePostBulkDeleteUsersMutation(), {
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
})
