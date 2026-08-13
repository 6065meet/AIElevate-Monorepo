import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { USER_ROLES } from '@/src/constants/UserRoles'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetMagicLinkSettingsQuery } from '../useGetMagicLinkSettingsQuery'

describe('useGetMagicLinkSettingsQuery', () => {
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

  test('should return magic link settings data', async () => {
    const expectedResponse: LoginDomain.MagicLinkSettingsGetResponse = {
      name: 'Email',
      description: 'Use email for Magic Link',
      active: true,
      type: 'magiclink',
      protocol: 'Ailevate',
      signupEnabled: true,
      activateNewAccount: true,
      linkExpiryTime: 60 * 30,
      emailSubject: 'Welcome to Revenue Recovery',
      defaultRoleId: 'role_contributor'
    }

    const getMagicLinkSettingsSpy = environment.spies.restService.spyFor(
      'getMagicLinkSettings'
    )
    getMagicLinkSettingsSpy.mockResolvedValue(expectedResponse)

    const { result } = renderHook(() => useGetMagicLinkSettingsQuery(), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(expectedResponse)
    expect(getMagicLinkSettingsSpy).toHaveBeenCalled()
  })

  test('should handle errors gracefully', async () => {
    const mockError = new Error('Failed to fetch magic link settings')

    const getMagicLinkSettingsSpy = environment.spies.restService.spyFor(
      'getMagicLinkSettings'
    )
    getMagicLinkSettingsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetMagicLinkSettingsQuery(), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
    })

    expect(result.current.error).toBeDefined()
    expect(result.current.data).toBeUndefined()
  })

  test('should handle loading state correctly', async () => {
    const mockResponse: LoginDomain.MagicLinkSettingsGetResponse = {
      name: 'Loading Email',
      description: 'Loading magic link settings',
      active: false,
      type: 'magiclink',
      protocol: 'Ailevate',
      signupEnabled: false,
      activateNewAccount: false,
      linkExpiryTime: 1800,
      emailSubject: 'Loading...',
      defaultRoleId: USER_ROLES.VIEWER
    }

    const getMagicLinkSettingsSpy = environment.spies.restService.spyFor(
      'getMagicLinkSettings'
    )
    getMagicLinkSettingsSpy.mockImplementation(
      () =>
        new Promise<LoginDomain.MagicLinkSettingsGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetMagicLinkSettingsQuery(), {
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
    expect(result.current.data).toEqual(mockResponse)
    expect(result.current.isError).toBe(false)
  })
})
