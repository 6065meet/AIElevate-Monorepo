import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePostMagicLinkEmailMutation } from '../usePostMagicLinkEmailQuery'

describe('usePostMagicLinkEmailMutation', () => {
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

  test('should successfully send magic link email', async () => {
    const mockRequest: LoginDomain.MagicLinkEmailCreateRequest = {
      email: 'test@example.com'
    }
    const mockResponse: LoginDomain.MagicLinkEmailCreateResponse = {
      message: 'Magic link email sent successfully',
      success: true
    }

    const postMagicLinkEmailSpy =
      environment.spies.restService.spyFor('postMagicLinkEmail')
    postMagicLinkEmailSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePostMagicLinkEmailMutation(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(postMagicLinkEmailSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
      expect(result.current.isError).toBe(false)
    })
  })

  test('should handle error when sending magic link email fails', async () => {
    const mockRequest: LoginDomain.MagicLinkEmailCreateRequest = {
      email: 'test@example.com'
    }
    const mockError = new Error('Failed to send magic link email')

    const postMagicLinkEmailSpy =
      environment.spies.restService.spyFor('postMagicLinkEmail')
    postMagicLinkEmailSpy.mockRejectedValue(mockError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostMagicLinkEmailMutation(), {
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
      'Failed to send magic link email:',
      mockError
    )

    consoleErrorSpy.mockRestore()
  })

  test('should handle isPending state during mutation', async () => {
    const mockRequest: LoginDomain.MagicLinkEmailCreateRequest = {
      email: 'test@example.com'
    }
    const mockResponse: LoginDomain.MagicLinkEmailCreateResponse = {
      message: 'Magic link email sent successfully',
      success: true
    }

    const postMagicLinkEmailSpy =
      environment.spies.restService.spyFor('postMagicLinkEmail')
    postMagicLinkEmailSpy.mockImplementation(
      () =>
        new Promise<LoginDomain.MagicLinkEmailCreateResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => usePostMagicLinkEmailMutation(), {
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
    const mockRequest: LoginDomain.MagicLinkEmailCreateRequest = {
      email: 'test@example.com'
    }
    const mockStringError = 'String error message'

    const postMagicLinkEmailSpy =
      environment.spies.restService.spyFor('postMagicLinkEmail')
    postMagicLinkEmailSpy.mockRejectedValue(mockStringError)

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => usePostMagicLinkEmailMutation(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toBe(
      mockStringError
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to send magic link email:',
      mockStringError
    )

    consoleErrorSpy.mockRestore()
  })
})
