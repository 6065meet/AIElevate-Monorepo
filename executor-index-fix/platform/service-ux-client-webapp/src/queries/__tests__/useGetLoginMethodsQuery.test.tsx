import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, test } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { useGetLoginMethodsQuery } from '../useGetLoginMethodsQuery'

describe('useGetLoginMethodsQuery', () => {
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

  test('should return a list of login methods', async () => {
    const fakeLoginMethods = [
      {
        id: 'saml',
        name: 'Inactive Login Name',
        description: 'Inactive Desc',
        active: false
      },
      {
        id: 'email',
        name: 'Active Login Name',
        description: 'Active Desc',
        active: true
      }
    ] satisfies LoginDomain.LoginMethod[]
    const fakeLoginMethodsGetResponse: LoginDomain.LoginMethodsGetResponse = {
      login_methods: fakeLoginMethods
    }

    const getLoginMethodsSpy =
      environment.spies.restService.spyFor('getLoginMethods')
    getLoginMethodsSpy.mockResolvedValue(fakeLoginMethodsGetResponse)

    const { result } = renderHook(() => useGetLoginMethodsQuery(), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(fakeLoginMethods)
    expect(getLoginMethodsSpy).toHaveBeenCalled()
  })

  test('should handle errors gracefully', async () => {
    const mockError = new Error('Failed to fetch login methods')
    const getLoginMethodsSpy =
      environment.spies.restService.spyFor('getLoginMethods')
    getLoginMethodsSpy.mockRejectedValue(mockError)

    const { result } = renderHook(() => useGetLoginMethodsQuery(), {
      wrapper
    })

    await waitFor(() => expect(result.current.isError).toBe(true))

    expect(result.current.error).toBeDefined()
    expect(result.current.data).toBeUndefined()
  })

  test('should handle empty login methods list', async () => {
    const emptyResponse: LoginDomain.LoginMethodsGetResponse = {
      login_methods: []
    }

    const getLoginMethodsSpy =
      environment.spies.restService.spyFor('getLoginMethods')
    getLoginMethodsSpy.mockResolvedValue(emptyResponse)

    const { result } = renderHook(() => useGetLoginMethodsQuery(), {
      wrapper
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual([])
  })

  test('should handle loading state correctly', async () => {
    const mockResponse: LoginDomain.LoginMethodsGetResponse = {
      login_methods: [
        {
          id: 'email',
          name: 'Loading Test Method',
          description: 'Loading test description',
          active: true
        }
      ]
    }

    const getLoginMethodsSpy =
      environment.spies.restService.spyFor('getLoginMethods')
    getLoginMethodsSpy.mockImplementation(
      () =>
        new Promise<LoginDomain.LoginMethodsGetResponse>(resolve =>
          setTimeout(() => resolve(mockResponse), 100)
        )
    )

    const { result } = renderHook(() => useGetLoginMethodsQuery(), {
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
    expect(result.current.data).toEqual(mockResponse.login_methods)
    expect(result.current.isError).toBe(false)
  })
})
