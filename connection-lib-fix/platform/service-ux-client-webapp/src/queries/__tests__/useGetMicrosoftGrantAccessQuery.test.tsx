import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetMicrosoftGrantAccessQuery } from '../useGetMicrosoftGrantAccessQuery'

describe('useGetMicrosoftGrantAccessQuery', () => {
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

  test('should fetch Microsoft grant access URL successfully', async () => {
    const fakeMicrosoftGrantAccessResponse: LoginDomain.MicrosoftGrantAccessResponse =
      {
        url: 'https://login.microsoftonline.com/grant-access'
      }

    const getMicrosoftGrantAccessUrlSpy = environment.spies.restService.spyFor(
      'getMicrosoftGrantAccessUrl'
    )
    getMicrosoftGrantAccessUrlSpy.mockResolvedValue(
      fakeMicrosoftGrantAccessResponse
    )

    const { result } = renderHook(() => useGetMicrosoftGrantAccessQuery(), {
      wrapper
    })

    expect(result.current.isLoading).toBe(true)
    expect(result.current.data).toBeUndefined()

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
      expect(result.current.data).toEqual(fakeMicrosoftGrantAccessResponse)
    })
  })

  test('should handle error state', async () => {
    const error = new Error('Failed to fetch Microsoft grant access URL')

    const getMicrosoftGrantAccessUrlSpy = environment.spies.restService.spyFor(
      'getMicrosoftGrantAccessUrl'
    )
    getMicrosoftGrantAccessUrlSpy.mockRejectedValue(error)

    const { result } = renderHook(() => useGetMicrosoftGrantAccessQuery(), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isError).toBe(true)
      expect(result.current.error).toBeDefined()
    })
  })
})
