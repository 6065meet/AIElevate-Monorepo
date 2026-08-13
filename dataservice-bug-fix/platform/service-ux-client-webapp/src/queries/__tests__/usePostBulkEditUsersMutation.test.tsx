import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostBulkEditUsersMutation } from '../usePostBulkEditUsersMutation'

describe('usePostBulkEditUsersMutation', () => {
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

  it('should call postBulkEditUsers with the correct parameters', async () => {
    const mockRequest: UserDomain.UsersBulkUpdateRequest = {
      emails: ['user1@example.com', 'user2@example.com'],
      properties: {
        active: true,
        roles: ['role_contributor']
      }
    }

    const mockResponse: UserDomain.UsersBulkUpdateResponse = {
      success: true,
      updated: 2,
      failed: 0,
      message: 'Users updated successfully'
    }

    const postBulkEditUsersSpy =
      environment.spies.restService.spyFor('postBulkEditUsers')
    postBulkEditUsersSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostBulkEditUsersMutation(), {
      wrapper
    })

    result.current.mutate(mockRequest)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(postBulkEditUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  it('should handle partial success with errors', async () => {
    const mockRequest: UserDomain.UsersBulkUpdateRequest = {
      emails: [
        'user1@example.com',
        'user2@example.com',
        'nonexistent@example.com'
      ],
      properties: {
        active: true,
        roles: ['role_contributor']
      }
    }

    const mockResponse: UserDomain.UsersBulkUpdateResponse = {
      success: false,
      updated: 2,
      failed: 1,
      errors: [
        {
          email: 'nonexistent@example.com',
          reason: 'User not found'
        }
      ],
      message: 'Some users could not be updated'
    }

    const postBulkEditUsersSpy =
      environment.spies.restService.spyFor('postBulkEditUsers')
    postBulkEditUsersSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostBulkEditUsersMutation(), {
      wrapper
    })

    result.current.mutate(mockRequest)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(postBulkEditUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.data).toEqual(mockResponse)
  })

  it('should handle errors when bulk update fails', async () => {
    const mockRequest: UserDomain.UsersBulkUpdateRequest = {
      emails: ['user1@example.com', 'user2@example.com'],
      properties: {
        active: true,
        roles: ['role_admin']
      }
    }

    const mockError = new Error('Failed to update users')
    const postBulkEditUsersSpy =
      environment.spies.restService.spyFor('postBulkEditUsers')
    postBulkEditUsersSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostBulkEditUsersMutation(), {
      wrapper
    })

    result.current.mutate(mockRequest)

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(postBulkEditUsersSpy).toHaveBeenCalledWith(mockRequest)
    expect(result.current.error).toEqual(mockError)
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to bulk update users:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  it('should handle loading state during mutation execution', async () => {
    const mockRequest: UserDomain.UsersBulkUpdateRequest = {
      emails: ['user1@example.com', 'user2@example.com'],
      properties: {
        active: true,
        roles: ['role_contributor']
      }
    }

    const mockResponse: UserDomain.UsersBulkUpdateResponse = {
      success: true,
      updated: 2,
      failed: 0,
      message: 'Users updated successfully'
    }

    const postBulkEditUsersSpy =
      environment.spies.restService.spyFor('postBulkEditUsers')
    postBulkEditUsersSpy.mockImplementation(
      () =>
        new Promise<UserDomain.UsersBulkUpdateResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePostBulkEditUsersMutation(), {
      wrapper
    })

    const mutationPromise = result.current.mutateAsync(mockRequest)

    await waitFor(() => {
      expect(result.current.isPending).toBe(true)
    })

    await mutationPromise

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.isPending).toBe(false)
  })
})
