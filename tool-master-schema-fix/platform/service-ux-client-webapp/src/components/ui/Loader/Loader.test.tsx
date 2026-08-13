import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterContextProvider
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { EmbeddedNotFoundError } from '@/src/errors/EmbeddedNotFoundError'
import { LoaderStore } from '@/src/stores/LoaderStore'
import { createTestContext } from '@/src/test/createTestContext'
import { Loader } from './Loader'

describe('Loader', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  function createLoaderStore(setup?: (store: LoaderStore) => void) {
    const stores = testContext.createStores()
    const loaderStore = new LoaderStore(stores.rootStore)

    setup?.(loaderStore)

    return { stores, loaderStore }
  }

  function renderWithProviders(
    stores: ReturnType<typeof testContext.createStores>,
    ui: React.ReactNode,
    initialEntry = '/loader-test'
  ) {
    const rootRoute = createRootRoute()
    const loaderTestRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/loader-test',
      component: () => null
    })

    const router = createRouter({
      routeTree: rootRoute.addChildren([loaderTestRoute]),
      history: createMemoryHistory({ initialEntries: [initialEntry] })
    })

    return render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={stores.rootStore.environment.queryClient}>
          <RouterContextProvider router={router}>{ui}</RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )
  }

  it('always rethrows errors when throwOnError is enabled', () => {
    const error = new Error('Unexpected failure')
    const { stores, loaderStore } = createLoaderStore(store => {
      store.setError(error)
    })

    expect(() => {
      renderWithProviders(
        stores,
        <Loader stores={loaderStore} throwOnError>
          <div>content</div>
        </Loader>
      )
    }).toThrow('Unexpected failure')
  })

  it('renders the embedded not-found UI for 404-shaped errors when ignore404 is enabled', () => {
    const { stores, loaderStore } = createLoaderStore(store => {
      store.setError(
        Object.assign(new Error('Encounter not found'), { status: 404 })
      )
    })
    const { t } = stores.rootStore.environment.i18n.i18nHelpers

    renderWithProviders(
      stores,
      <Loader stores={loaderStore} ignore404>
        <div>content</div>
      </Loader>
    )

    expect(screen.getByText(t('routes.pageNotFound.title'))).toBeInTheDocument()
    expect(
      screen.getByText(t('routes.pageNotFound.goBack'))
    ).toBeInTheDocument()
  })

  it('renders custom not-found page options when provided', () => {
    const { stores, loaderStore } = createLoaderStore(store => {
      store.setError(
        Object.assign(new Error('Claim not found'), { status: 404 })
      )
    })

    renderWithProviders(
      stores,
      <Loader
        stores={loaderStore}
        ignore404
        notFoundPageOptions={{
          title: 'Claim unavailable',
          description: 'This claim could not be found.',
          buttonText: 'Back to claims'
        }}
      >
        <div>content</div>
      </Loader>
    )

    expect(screen.getByText('Claim unavailable')).toBeInTheDocument()
    expect(
      screen.getByText('This claim could not be found.')
    ).toBeInTheDocument()
    expect(screen.getByText('Back to claims')).toBeInTheDocument()
  })

  it('rethrows the not-found error when ignore404ShouldRethrowError is enabled', () => {
    const { stores, loaderStore } = createLoaderStore(store => {
      store.setError(
        Object.assign(new Error('Encounter not found'), { status: 404 })
      )
    })

    expect(() => {
      renderWithProviders(
        stores,
        <Loader stores={loaderStore} ignore404 ignore404ShouldRethrowError>
          <div>content</div>
        </Loader>
      )
    }).toThrow(EmbeddedNotFoundError)
  })
})
