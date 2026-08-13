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
import { EmbeddedNotFoundError } from '@/src/errors/EmbeddedNotFoundError'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import { AppErrorFallback } from './AppErrorFallback'

describe('AppErrorFallback', () => {
  const testContext = createTestContext()

  let stores: Stores<TestEnvironment>
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()
    vi.useRealTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {}))
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})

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

  it('renders page not found for 404-shaped route errors', () => {
    const { t } = environment.i18n.i18nHelpers
    const error = Object.assign(new Error('Claim not found'), { status: 404 })

    renderWithRouter(
      <AppErrorFallback error={error} resetErrorBoundary={vi.fn()} />
    )

    expect(screen.getByText(t('routes.pageNotFound.title'))).toBeInTheDocument()
    expect(
      screen.getByText(t('routes.pageNotFound.subtitle'))
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: t('routes.pageNotFound.goBack') })
    ).toBeInTheDocument()
  })

  it('renders custom embedded copy for loader-scoped not-found errors', () => {
    const error = new EmbeddedNotFoundError(new Error('Claim missing'), {
      title: 'Claim unavailable',
      description: 'This claim no longer exists.',
      buttonText: 'Back to claims'
    })

    renderWithRouter(
      <AppErrorFallback error={error} resetErrorBoundary={vi.fn()} />
    )

    expect(screen.getByText('Claim unavailable')).toBeInTheDocument()
    expect(screen.getByText('This claim no longer exists.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to claims' })
    ).toBeInTheDocument()
  })

  it('resets the error boundary after navigation on the embedded not-found path', async () => {
    vi.useFakeTimers()

    const resetErrorBoundary = vi.fn()
    const error = Object.assign(new Error('Claim not found'), { status: 404 })

    const { router } = renderWithRouter(
      <AppErrorFallback error={error} resetErrorBoundary={resetErrorBoundary} />
    )

    await act(async () => {
      await router.navigate({ to: '/dashboard' })
    })

    expect(router.state.location.pathname).toBe('/dashboard')
    expect(resetErrorBoundary).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(300)
    })

    expect(resetErrorBoundary).toHaveBeenCalledTimes(1)
  })

  it('keeps lazy route load errors on the server error path', () => {
    const { t } = environment.i18n.i18nHelpers
    const error = new Error(
      'Failed to fetch dynamically imported module: https://example.com/assets/route-xyz.js'
    )

    renderWithRouter(
      <AppErrorFallback error={error} resetErrorBoundary={vi.fn()} />
    )

    expect(
      screen.getByText(t('routes.serverError.applicationUpdated.title'))
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: t('common.labels.reloadPage') })
    ).toBeInTheDocument()
  })
})
