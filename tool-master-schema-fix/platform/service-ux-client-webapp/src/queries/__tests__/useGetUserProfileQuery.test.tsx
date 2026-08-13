import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { useGetUserProfileQuery } from '@/src/queries/useGetUserProfileQuery'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'

describe('useGetUserProfileQuery', () => {
  const testContext = createTestContext()

  let stores: Stores<TestEnvironment>
  let environment: TestEnvironment

  const wrapper = ({ children }: { children: ReactNode }) => (
    <ContextStores.Provider value={stores.rootStore}>
      <QueryClientProvider client={stores.rootStore.environment.queryClient}>
        {children}
      </QueryClientProvider>
    </ContextStores.Provider>
  )

  beforeEach(() => {
    testContext.restoreAll()

    stores = testContext.createStores()
    environment = stores.rootStore.environment
  })

  const mockUser: UserDomain.UserAccount = {
    name: 'Test User',
    email: 'test@example.com',
    roles: ['role_viewer'],
    active: true
  }

  it('fetches profile by default', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')
    getUserProfileSpy.mockResolvedValue(null)

    const { result } = renderHook(() => useGetUserProfileQuery({}), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(getUserProfileSpy).toHaveBeenCalledTimes(1)
  })

  it('clears validated session state when profile resolves without a user', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')

    stores.userStore.setUser(mockUser)
    stores.userStore.setHasValidatedAuthenticatedSession(true)
    getUserProfileSpy.mockResolvedValue(null)

    const { result } = renderHook(() => useGetUserProfileQuery({}), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(stores.userStore.user).toBeNull()
    expect(stores.userStore.hasValidatedAuthenticatedSession).toBe(false)
  })

  it('marks the session as validated when profile resolves with a user', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')
    const response: UserDomain.UserProfileGetResponse = {
      user: mockUser
    }

    getUserProfileSpy.mockResolvedValue(response)

    const { result } = renderHook(() => useGetUserProfileQuery({}), {
      wrapper
    })

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true)
    })

    expect(stores.userStore.user).toEqual(mockUser)
    expect(stores.userStore.hasValidatedAuthenticatedSession).toBe(true)
  })

  it('does not fetch profile when disabled by caller options', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')
    getUserProfileSpy.mockResolvedValue(null)

    renderHook(() => useGetUserProfileQuery({}, { enabled: false }), {
      wrapper
    })

    await waitFor(() => {
      expect(getUserProfileSpy).not.toHaveBeenCalled()
    })
  })

  it('refetches on mount when caller sets refetchOnMount to always', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')
    getUserProfileSpy.mockResolvedValue(null)

    const firstRender = renderHook(() => useGetUserProfileQuery({}), {
      wrapper
    })

    await waitFor(() => {
      expect(firstRender.result.current.isSuccess).toBe(true)
    })

    expect(getUserProfileSpy).toHaveBeenCalledTimes(1)

    firstRender.unmount()

    renderHook(() => useGetUserProfileQuery({}, { refetchOnMount: 'always' }), {
      wrapper
    })

    await waitFor(() => {
      expect(getUserProfileSpy).toHaveBeenCalledTimes(2)
    })
  })
})
