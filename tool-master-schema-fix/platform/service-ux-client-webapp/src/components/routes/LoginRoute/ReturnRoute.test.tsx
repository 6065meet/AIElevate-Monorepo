import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterContextProvider
} from '@tanstack/react-router'
import { act, render, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { useToast } from '@/src/hooks/useToast'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import ReturnRoute from './ReturnRoute'

describe('ReturnRoute', () => {
  const testContext = createTestContext()

  let stores: Stores<TestEnvironment>
  let environment: TestEnvironment

  const renderWithRouter = (initialEntry: string) => {
    window.history.replaceState({}, '', initialEntry)

    const rootRoute = createRootRoute()
    const homeRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/',
      component: () => null
    })
    const loginRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/login',
      component: () => null
    })
    const loginReturnRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/login/return',
      component: () => null
    })

    const routeTree = rootRoute.addChildren([
      homeRoute,
      loginRoute,
      loginReturnRoute
    ])

    const router = createRouter({
      routeTree,
      history: createMemoryHistory({
        initialEntries: [initialEntry]
      })
    })

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <RouterContextProvider router={router}>
            <ReturnRoute />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    return router
  }

  beforeEach(() => {
    testContext.restoreAll()
    localStorage.clear()
    sessionStorage.clear()

    const toastState = renderHook(() => useToast())
    act(() => {
      toastState.result.current.dismiss()
    })
    toastState.unmount()

    stores = testContext.createStores()
    environment = stores.rootStore.environment

    environment.spies.fetchClientMock.onGet('/api/organizations').reply(200, [])
    environment.spies.fetchClientMock
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.fetchClientMock
      .onAny()
      .reply(404, { error: 'Not mocked' })
  })

  it('disables auto-login and shows a toast when callback resolves without user data', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')
    getUserProfileSpy.mockResolvedValue(null)

    const toastObserver = renderHook(() => useToast())

    const router = renderWithRouter('/login/return')

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(stores.userStore.isAutoLoginDisabled).toBe(true)
    expect(localStorage.getItem('disableAutoLogin')).toBe('true')

    await waitFor(() => {
      expect(toastObserver.result.current.toasts).toHaveLength(1)
    })

    const [errorToast] = toastObserver.result.current.toasts
    expect(errorToast.variant).toBe('destructive')
    expect(errorToast.title).toBe('Login Failed')

    toastObserver.unmount()
  })

  it('disables auto-login when callback contains an auth error parameter', async () => {
    const getUserProfileSpy =
      environment.spies.restService.spyFor('getUserProfile')
    getUserProfileSpy.mockResolvedValue(null)

    const toastObserver = renderHook(() => useToast())

    const router = renderWithRouter(`${'/login/return'}?error=access_denied`)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    expect(stores.userStore.isAutoLoginDisabled).toBe(true)
    expect(localStorage.getItem('disableAutoLogin')).toBe('true')

    toastObserver.unmount()
  })
})
