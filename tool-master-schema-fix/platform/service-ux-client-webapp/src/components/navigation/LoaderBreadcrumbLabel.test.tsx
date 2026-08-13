import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import ContextStores from '@/src/contexts/ContextStores'
import { LoaderStore } from '@/src/stores/LoaderStore'
import { createTestContext } from '@/src/test/createTestContext'
import {
  canRenderLoaderBreadcrumbItem,
  LoaderBreadcrumbLabel
} from './LoaderBreadcrumbLabel'
import MainBreadcrumbs from './MainBreadcrumbs'

const originalResizeObserver = globalThis.ResizeObserver

class ImmediateResizeObserver implements ResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe() {
    queueMicrotask(() => {
      this.callback([], this)
    })
  }

  unobserve() {}

  disconnect() {}
}

describe('LoaderBreadcrumbLabel', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    globalThis.ResizeObserver = ImmediateResizeObserver
  })

  afterEach(() => {
    if (originalResizeObserver) {
      globalThis.ResizeObserver = originalResizeObserver
    } else {
      // Reflect avoids asserting ResizeObserver optional on globalThis just to
      // satisfy the delete operator; runtime behavior is identical.
      Reflect.deleteProperty(globalThis, 'ResizeObserver')
    }
  })

  it('renders the resolved label when the loader is idle', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'CLM-123'
    }

    render(
      <LoaderBreadcrumbLabel
        store={store}
        renderResolvedLabel={displayId => `Claim ${displayId}`}
        renderLoadingLabel={() => 'Loading claim'}
        fallbackLabel="Claim not found"
        minLoadTime={0}
      />
    )

    expect(screen.getByText('Claim CLM-123')).toBeInTheDocument()
  })

  it('renders the loading label while the loader is active', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'CLM-123'
    }

    store.loader.setIsLoading(true)

    render(
      <LoaderBreadcrumbLabel
        store={store}
        renderResolvedLabel={displayId => `Claim ${displayId}`}
        renderLoadingLabel={() => 'Loading claim'}
        fallbackLabel="Claim not found"
        minLoadTime={0}
      />
    )

    expect(screen.getByText('Loading claim')).toBeInTheDocument()
  })

  it('renders the fallback label for not-found errors', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'CLM-123'
    }

    store.loader.setError(new NotFoundError('Claim not found'))

    render(
      <LoaderBreadcrumbLabel
        store={store}
        renderResolvedLabel={displayId => `Claim ${displayId}`}
        renderLoadingLabel={() => 'Loading claim'}
        fallbackLabel="Claim not found"
        minLoadTime={0}
      />
    )

    expect(screen.getByText('Claim not found')).toBeInTheDocument()
  })

  it('renders nothing for non-not-found loader errors', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'CLM-123'
    }

    store.loader.setError(new Error('Claim request failed'))

    const { container } = render(
      <LoaderBreadcrumbLabel
        store={store}
        renderResolvedLabel={displayId => `Claim ${displayId}`}
        renderLoadingLabel={() => 'Loading claim'}
        fallbackLabel="Claim not found"
        minLoadTime={0}
      />
    )

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByText('Claim CLM-123')).not.toBeInTheDocument()
    expect(screen.queryByText('Claim not found')).not.toBeInTheDocument()
  })

  it('does not register a breadcrumb item when the loader has a non-not-found error', () => {
    const stores = testContext.createStores()
    const store = {
      loader: new LoaderStore(stores.rootStore),
      breadcrumbDisplayId: 'CLM-123'
    }

    store.loader.setError(new Error('Claim request failed'))

    stores.breadcrumbStore.setOverride([
      ...(canRenderLoaderBreadcrumbItem(store)
        ? [
            {
              href: '__breadcrumb-0',
              label: (
                <LoaderBreadcrumbLabel
                  store={store}
                  renderResolvedLabel={displayId => `Claim ${displayId}`}
                  renderLoadingLabel={() => 'Loading claim'}
                  fallbackLabel="Claim not found"
                  minLoadTime={0}
                />
              ),
              order: 1
            }
          ]
        : [])
    ])

    const { container } = render(
      <ContextStores.Provider value={stores.rootStore}>
        <MainBreadcrumbs homeDisplay="none" />
      </ContextStores.Provider>
    )

    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByText('Claim CLM-123')).not.toBeInTheDocument()
  })
})
