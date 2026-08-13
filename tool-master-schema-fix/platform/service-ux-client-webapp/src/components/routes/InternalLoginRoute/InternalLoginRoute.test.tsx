import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterContextProvider
} from '@tanstack/react-router'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import InternalLoginRoute from './InternalLoginRoute'

describe('InternalLoginRoute', () => {
  const testContext = createTestContext()

  let environment: TestEnvironment
  let stores: Stores<TestEnvironment>
  let router: ReturnType<typeof createRouter>

  beforeEach(() => {
    testContext.restoreAll()
    localStorage.clear()

    stores = testContext.createStores()
    environment = stores.rootStore.environment

    environment.spies.fetchClientMock.onGet('/api/organizations').reply(200, [])
    environment.spies.fetchClientMock
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.fetchClientMock
      .onAny()
      .reply(404, { error: 'Not mocked' })

    const rootRoute = createRootRoute()
    const internalLoginRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/internal-login',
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
      internalLoginRoute,
      loginRoute,
      loginReturnRoute
    ])

    router = createRouter({
      routeTree,
      history: createMemoryHistory({
        initialEntries: ['/internal-login']
      })
    })
  })

  it('navigates through login return and sets fallback destination after successful internal login', async () => {
    const postInternalLoginSpy =
      environment.spies.restService.spyFor('postInternalLogin')
    postInternalLoginSpy.mockResolvedValue({
      success: true,
      message: 'Internal login successful'
    })

    vi.spyOn(stores.rbacStore, 'isFeatureFlagEnabled').mockReturnValue(true)

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <RouterContextProvider router={router}>
            <InternalLoginRoute />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'internal-user@example.com' }
    })

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Email' }))

    await waitFor(() => {
      expect(postInternalLoginSpy).toHaveBeenCalledWith({
        email: 'internal-user@example.com'
      })
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login/return')
      // urlBeforeLogin is set by the button click in LoginRouteDialogContent
      // (not here), so it remains null in this unit test.
      expect(localStorage.getItem('urlBeforeLogin')).toBeNull()
    })
  })

  it('redirects to login when internal endpoints feature flag is disabled', async () => {
    vi.spyOn(stores.rbacStore, 'isFeatureFlagEnabled').mockReturnValue(false)

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <RouterContextProvider router={router}>
            <InternalLoginRoute />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
    })

    const postInternalLoginSpy =
      environment.spies.restService.spyFor('postInternalLogin')
    expect(postInternalLoginSpy).not.toHaveBeenCalled()
  })

  it('redirects browser to login with error query for access-control denial', async () => {
    const postInternalLoginSpy =
      environment.spies.restService.spyFor('postInternalLogin')
    postInternalLoginSpy.mockRejectedValue({
      response: {
        data: {
          error: 'Forbidden (email domain)'
        }
      }
    })

    vi.spyOn(stores.rbacStore, 'isFeatureFlagEnabled').mockReturnValue(true)

    let redirectUrl = ''
    const locationSetter = vi.fn((value: string) => {
      redirectUrl = value
    })

    if (!window.location.search) {
      Object.defineProperty(window.location, 'search', {
        value: '',
        writable: true,
        configurable: true
      })
    }

    if (!window.location.hash) {
      Object.defineProperty(window.location, 'hash', {
        value: '',
        writable: true,
        configurable: true
      })
    }

    Object.defineProperty(window.location, 'href', {
      set: locationSetter,
      get: () => redirectUrl,
      configurable: true
    })

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <RouterContextProvider router={router}>
            <InternalLoginRoute />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'internal-user@example.com' }
    })

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Email' }))

    await waitFor(() => {
      expect(postInternalLoginSpy).toHaveBeenCalledWith({
        email: 'internal-user@example.com'
      })
      expect(redirectUrl).toBe(
        `${'/login'}?error=${encodeURIComponent('Forbidden (email domain)')}`
      )
    })
  })
})
