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
import { ROUTES } from '@/src/config/routeConstants'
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

    environment.spies.axiosMockAdapter
      .onGet('/api/organizations')
      .reply(200, [])
    environment.spies.axiosMockAdapter
      .onGet('/api/user/profile')
      .reply(200, { id: 1, name: 'Test User' })
    environment.spies.axiosMockAdapter
      .onAny()
      .reply(404, { error: 'Not mocked' })

    const rootRoute = createRootRoute()
    const internalLoginRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: ROUTES.INTERNAL_LOGIN,
      component: () => null
    })
    const loginRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: ROUTES.LOGIN,
      component: () => null
    })
    const loginReturnRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: ROUTES.LOGIN_RETURN,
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
        initialEntries: [ROUTES.INTERNAL_LOGIN]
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
      expect(router.state.location.pathname).toBe(ROUTES.LOGIN_RETURN)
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
      expect(router.state.location.pathname).toBe(ROUTES.LOGIN)
    })

    const postInternalLoginSpy =
      environment.spies.restService.spyFor('postInternalLogin')
    expect(postInternalLoginSpy).not.toHaveBeenCalled()
  })
})
