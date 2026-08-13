import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { useGetMicrosoftAuthSettingsQuery } from '@/src/queries/useGetMicrosoftAuthSettingsQuery'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'

describe('useGetMicrosoftAuthSettingsQuery', () => {
  const testContext = createTestContext()
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    environment = testContext.createEnvironment()
  })

  test('returns settings on successful fetch', async () => {
    const fakeMicrosoftAuthSettingsResponse = {
      active: true,
      name: 'Microsoft Auth',
      description: 'Microsoft Authentication Settings',
      type: 'microsoft',
      protocol: 'oauth2',
      signupEnabled: true,
      autoLogin: false,
      activateNewAccount: true,
      profiles: [
        {
          groupName: 'default',
          role: 'user'
        }
      ]
    }

    const getMicrosoftAuthSettingsSpy = environment.spies.restService.spyFor(
      'getMicrosoftAuthSettings'
    )
    getMicrosoftAuthSettingsSpy.mockResolvedValue(
      fakeMicrosoftAuthSettingsResponse
    )

    const { result } = renderHook(() => useGetMicrosoftAuthSettingsQuery(), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.data).toBeDefined()
    })

    expect(getMicrosoftAuthSettingsSpy).toHaveBeenCalledTimes(1)
    expect(result.current.data).toEqual(fakeMicrosoftAuthSettingsResponse)
  })

  test('returns null when no settings exist', async () => {
    const getMicrosoftAuthSettingsSpy = environment.spies.restService.spyFor(
      'getMicrosoftAuthSettings'
    )
    getMicrosoftAuthSettingsSpy.mockResolvedValue(null)

    const { result } = renderHook(() => useGetMicrosoftAuthSettingsQuery(), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(getMicrosoftAuthSettingsSpy).toHaveBeenCalledTimes(1)
    expect(result.current.data).toBeNull()
  })

  test('should handle error state', async () => {
    const error = new Error('Failed to fetch Microsoft auth settings')
    const getMicrosoftAuthSettingsSpy = environment.spies.restService.spyFor(
      'getMicrosoftAuthSettings'
    )
    getMicrosoftAuthSettingsSpy.mockRejectedValue(error)

    const loggerSpy = environment.spies.logger
      .spyFor('error')
      .mockImplementation(() => {})

    const { result } = renderHook(() => useGetMicrosoftAuthSettingsQuery(), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.error).toBeDefined()
    })

    expect(loggerSpy).toHaveBeenCalledWith(
      'Failed to fetch Microsoft auth settings:',
      error
    )
    expect(getMicrosoftAuthSettingsSpy).toHaveBeenCalledTimes(1)
    expect(result.current.error).toBeDefined()
  })
})
