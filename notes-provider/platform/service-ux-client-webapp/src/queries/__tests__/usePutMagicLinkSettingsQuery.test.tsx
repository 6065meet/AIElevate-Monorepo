import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { usePutMagicLinkSettingsQuery } from '../usePutMagicLinkSettingsQuery'

describe('usePutMagicLinkSettingsQuery', () => {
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

  test('should successfully update magic link settings', async () => {
    const mockRequest: LoginDomain.MagicLinkSettingsGetRequest = {
      signupEnabled: true,
      activateNewAccount: true,
      linkExpiryTime: 1800,
      emailSubject: 'Welcome to Revenue Recovery',
      defaultRoleId: 'role_contributor'
    }

    const mockResponse: LoginDomain.MagicLinkSettingsGetResponse = {
      name: 'Magic Link',
      description: 'Use email for Magic Link',
      active: true,
      type: 'magiclink',
      protocol: 'Ailevate',
      ...mockRequest
    }

    const putMagicLinkSettingsSpy = environment.spies.restService.spyFor(
      'putMagicLinkSettings'
    )
    putMagicLinkSettingsSpy.mockResolvedValue(mockResponse)

    const { result } = renderHook(() => usePutMagicLinkSettingsQuery(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequest)

    expect(putMagicLinkSettingsSpy).toHaveBeenCalledWith(mockRequest)
    expect(mutationResult).toEqual(mockResponse)

    await waitFor(() => {
      expect(result.current.data).toEqual(mockResponse)
    })
  })

  test('should handle errors when updating magic link settings', async () => {
    const mockRequest: LoginDomain.MagicLinkSettingsGetRequest = {
      signupEnabled: true,
      activateNewAccount: true,
      linkExpiryTime: 1800,
      emailSubject: 'Welcome to Revenue Recovery',
      defaultRoleId: 'role_contributor'
    }

    const mockError = new Error('Failed to update settings')
    const putMagicLinkSettingsSpy = environment.spies.restService.spyFor(
      'putMagicLinkSettings'
    )
    putMagicLinkSettingsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => usePutMagicLinkSettingsQuery(), {
      wrapper
    })

    await expect(result.current.mutateAsync(mockRequest)).rejects.toThrow(
      'Failed to update magic link settings'
    )

    expect(putMagicLinkSettingsSpy).toHaveBeenCalledWith(mockRequest)
  })
})
