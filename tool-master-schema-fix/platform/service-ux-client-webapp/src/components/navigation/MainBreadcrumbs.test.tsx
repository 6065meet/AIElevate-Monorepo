import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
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

describe('MainBreadcrumbs', () => {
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

  it('renders breadcrumbs without navigation as non-clickable text', async () => {
    const stores = testContext.createStores()

    stores.breadcrumbStore.setOverride([
      {
        href: '__breadcrumb-0',
        label: 'Encounter loading',
        order: 1
      }
    ])

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <MainBreadcrumbs />
      </ContextStores.Provider>
    )

    await waitFor(() => {
      expect(screen.getByText('Encounter loading')).toBeInTheDocument()
    })

    const breadcrumbPage = screen.getByRole('link', {
      name: 'Encounter loading'
    })

    expect(breadcrumbPage).toHaveAttribute('aria-disabled', 'true')
    expect(breadcrumbPage).not.toHaveAttribute('href')
  })

  it('still renders the home link when breadcrumbs without navigation are present', async () => {
    const stores = testContext.createStores()
    const { t } = stores.rootStore.environment.i18n.i18nHelpers

    stores.breadcrumbStore.setOverride([
      {
        href: '__breadcrumb-0',
        label: 'Encounter loading',
        order: 1
      }
    ])

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <MainBreadcrumbs homeDisplay="label" />
      </ContextStores.Provider>
    )

    await waitFor(() => {
      expect(
        screen.getByRole('link', { name: t('routes.root.title') })
      ).toHaveAttribute('href', '/')
    })
  })
})
