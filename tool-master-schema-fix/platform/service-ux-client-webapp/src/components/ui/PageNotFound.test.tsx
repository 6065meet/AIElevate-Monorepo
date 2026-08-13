import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterContextProvider
} from '@tanstack/react-router'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import PageNotFound from './PageNotFound'

describe('PageNotFound', () => {
  const testContext = createTestContext()

  let stores: Stores<TestEnvironment>
  let environment: TestEnvironment

  beforeEach(() => {
    vi.useRealTimers()
    vi.useFakeTimers()
    testContext.restoreAll()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {}))
    )

    stores = testContext.createStores()
    environment = stores.rootStore.environment

    environment.spies.logger.spyFor('warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  function renderWithRouter(ui: React.ReactNode, initialEntry = '/missing') {
    const rootRoute = createRootRoute()
    const missingRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/missing',
      component: () => null
    })
    const dashboardRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/dashboard',
      component: () => null
    })

    const router = createRouter({
      routeTree: rootRoute.addChildren([missingRoute, dashboardRoute]),
      history: createMemoryHistory({ initialEntries: [initialEntry] })
    })

    const view = render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={environment.queryClient}>
          <RouterContextProvider router={router}>{ui}</RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    return { router, ...view }
  }

  it('renders the default not-found copy from i18n', () => {
    const { t } = environment.i18n.i18nHelpers

    renderWithRouter(<PageNotFound embedded />)

    expect(screen.getByText(t('routes.pageNotFound.title'))).toBeInTheDocument()
    expect(
      screen.getByText(t('routes.pageNotFound.subtitle'))
    ).toBeInTheDocument()
  })

  it('resets the error boundary after the pathname changes', async () => {
    const infoSpy = environment.spies.logger
      .spyFor('info')
      .mockImplementation(() => {})
    const resetErrorBoundary = vi.fn()
    const { router } = renderWithRouter(
      <PageNotFound embedded resetErrorBoundary={resetErrorBoundary} />
    )

    await act(async () => {
      await router.navigate({ to: '/dashboard' })
    })

    expect(resetErrorBoundary).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(300)
    })

    expect(resetErrorBoundary).toHaveBeenCalledTimes(1)
    expect(infoSpy).toHaveBeenCalledWith(
      'Resetting not-found error boundary due to route change'
    )
  })

  it('does not reset the error boundary without a pathname change', () => {
    const resetErrorBoundary = vi.fn()

    renderWithRouter(
      <PageNotFound embedded resetErrorBoundary={resetErrorBoundary} />
    )

    expect(resetErrorBoundary).not.toHaveBeenCalled()
  })
})
