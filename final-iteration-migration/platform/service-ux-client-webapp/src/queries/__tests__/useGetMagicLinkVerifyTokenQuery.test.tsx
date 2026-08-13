import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetMagicLinkVerifyTokenQuery } from '../useGetMagicLinkVerifyTokenQuery'

describe('useGetMagicLinkVerifyTokenQuery', () => {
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

  test('should verify magic link token successfully', async () => {
    const mockToken = '123456'
    const mockResponse = {
      success: true,
      message: 'Token verified successfully'
    }

    const getMagicLinkVerifySpy =
      environment.spies.restService.spyFor('getMagicLinkVerify')
    getMagicLinkVerifySpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(
      () => useGetMagicLinkVerifyTokenQuery(mockToken, { enabled: true }),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(result.current.data).toEqual(mockResponse)
    expect(getMagicLinkVerifySpy).toHaveBeenCalledWith(mockToken)
  })

  test('should handle verification errors', async () => {
    const mockToken = '123456'
    const mockError = new Error('Failed to verify token')

    const getMagicLinkVerifySpy =
      environment.spies.restService.spyFor('getMagicLinkVerify')
    getMagicLinkVerifySpy.mockRejectedValue(mockError)

    const { result } = renderHook(
      () => useGetMagicLinkVerifyTokenQuery(mockToken, { enabled: true }),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(result.current.error).toBeDefined()
  })

  test('should not make a request if token length is not 6', async () => {
    const mockToken = '12345' // Only 5 digits

    const getMagicLinkVerifySpy =
      environment.spies.restService.spyFor('getMagicLinkVerify')

    renderHook(
      () => useGetMagicLinkVerifyTokenQuery(mockToken, { enabled: true }),
      { wrapper }
    )

    expect(getMagicLinkVerifySpy).not.toHaveBeenCalled()
  })

  test('should handle pending state during verification', async () => {
    const mockToken = '123456'
    const mockResponse = {
      success: true,
      message: 'Token verified successfully'
    }

    const getMagicLinkVerifySpy =
      environment.spies.restService.spyFor('getMagicLinkVerify')
    getMagicLinkVerifySpy.mockImplementation(
      () => new Promise(resolve => setTimeout(() => resolve(mockResponse), 100))
    )

    const { result } = renderHook(
      () => useGetMagicLinkVerifyTokenQuery(mockToken, { enabled: true }),
      { wrapper }
    )

    expect(result.current.isPending).toBe(true)

    await waitFor(() => {
      expect(result.current.isPending).toBe(false)
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should not make a request if enabled is false', async () => {
    const mockToken = '123456'
    const getMagicLinkVerifySpy =
      environment.spies.restService.spyFor('getMagicLinkVerify')

    renderHook(
      () => useGetMagicLinkVerifyTokenQuery(mockToken, { enabled: false }),
      { wrapper }
    )

    expect(getMagicLinkVerifySpy).not.toHaveBeenCalled()
  })

  test('should handle non-Error objects in error handling', async () => {
    const mockToken = '123456'
    const stringError = 'String error message'
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {})

    const getMagicLinkVerifySpy =
      environment.spies.restService.spyFor('getMagicLinkVerify')
    getMagicLinkVerifySpy.mockRejectedValue(stringError)

    const { result } = renderHook(
      () => useGetMagicLinkVerifyTokenQuery(mockToken, { enabled: true }),
      { wrapper }
    )

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Failed to verify magic link token:',
      stringError
    )

    consoleErrorSpy.mockRestore()
  })
})
