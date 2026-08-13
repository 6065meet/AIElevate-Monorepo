import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { usePutMicrosoftAuthSettingsQuery } from '@/src/queries/usePutMicrosoftAuthSettingsQuery'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { USER_ROLES } from '../constants/UserRoles'

describe('usePutMicrosoftAuthSettingsQuery', () => {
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

  it('should successfully update Microsoft auth settings', async () => {
    const mockRequestData: LoginDomain.MicrosoftAuthSettingsGetRequest = {
      signupEnabled: true,
      autoLogin: false,
      activateNewAccount: true,
      profiles: [
        {
          groupName: 'default',
          roleId: USER_ROLES.VIEWER
        }
      ],
      defaultRoleId: USER_ROLES.VIEWER
    }
    const mockResponseData = {
      name: 'Microsoft Auth',
      description: 'Microsoft Authentication Settings',
      active: true,
      type: 'microsoft',
      protocol: 'oauth2',
      ...mockRequestData
    }

    const putMicrosoftAuthSettingsSpy = environment.spies.restService.spyFor(
      'putMicrosoftAuthSettings'
    )
    putMicrosoftAuthSettingsSpy.mockResolvedValue(mockResponseData)

    const { result } = renderHook(() => usePutMicrosoftAuthSettingsQuery(), {
      wrapper
    })

    const mutationResult = await result.current.mutateAsync(mockRequestData)

    expect(putMicrosoftAuthSettingsSpy).toHaveBeenCalledWith(mockRequestData)
    expect(mutationResult).toEqual(mockResponseData)

    await waitFor(() => {
      expect(result.current.data).toEqual(mockResponseData)
    })
  })

  it('should handle errors when updating Microsoft auth settings', async () => {
    const mockError = new Error('Failed to update settings')

    const putMicrosoftAuthSettingsSpy = environment.spies.restService.spyFor(
      'putMicrosoftAuthSettings'
    )
    putMicrosoftAuthSettingsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => usePutMicrosoftAuthSettingsQuery(), {
      wrapper
    })

    const mockRequestData: LoginDomain.MicrosoftAuthSettingsGetRequest = {
      signupEnabled: true,
      autoLogin: false,
      activateNewAccount: true,
      profiles: [
        {
          groupName: 'default',
          roleId: USER_ROLES.VIEWER
        }
      ],
      defaultRoleId: USER_ROLES.VIEWER
    }
    await expect(result.current.mutateAsync(mockRequestData)).rejects.toThrow(
      'Failed to update settings'
    )

    expect(putMicrosoftAuthSettingsSpy).toHaveBeenCalledWith(mockRequestData)
  })
})
