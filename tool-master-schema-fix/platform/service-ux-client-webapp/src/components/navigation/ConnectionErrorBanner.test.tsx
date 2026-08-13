import { RouterContextProvider } from '@tanstack/react-router'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConnectionErrorBannerSelectors } from '@/library-common-resources/testing/selectors/webapp'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import ConnectionErrorBanner from './ConnectionErrorBanner'

describe('ConnectionErrorBanner', () => {
  const testContext = createTestContext()
  let stores: Stores<TestEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
    stores = testContext.createStores()
    setRouterPathname('/dashboard')
    setCanAccessRoute(true)
  })

  function setRouterPathname(pathname: string) {
    stores.rootStore.environment.router.state.location.pathname = pathname
  }

  function setCanAccessRoute(canAccessRoute: boolean) {
    vi.spyOn(stores.rbacStore, 'userCanAccessRoute').mockReturnValue(
      canAccessRoute
    )
  }

  async function loadOrganizations(hasErrors: boolean) {
    stores.rootStore.environment.spies.restService
      .spyFor('getOrganizationList')
      .mockResolvedValueOnce(
        hasErrors
          ? [
              {
                id: 'org-1',
                name: 'Org One',
                status: 'error' as const,
                error_code: 'orphaned_connection',
                ehr_vendor_id: 'v1',
                created_at: '',
                updated_at: ''
              }
            ]
          : [
              {
                id: 'org-1',
                name: 'Org One',
                status: 'healthy' as const,
                ehr_vendor_id: 'v1',
                created_at: '',
                updated_at: ''
              }
            ]
      )

    await act(async () => {
      await stores.organizationsStore.init()
    })
  }

  function renderConnectionErrorBanner() {
    return render(
      <ContextStores.Provider value={stores.rootStore}>
        <RouterContextProvider router={stores.rootStore.environment.router}>
          <ConnectionErrorBanner />
        </RouterContextProvider>
      </ContextStores.Provider>
    )
  }

  it('renders when at least one organization is in error status', async () => {
    await loadOrganizations(true)

    renderConnectionErrorBanner()

    expect(
      screen.getByTestId(ConnectionErrorBannerSelectors.container)
    ).toBeInTheDocument()
  })

  it('does not render for poller-only errors when organization statuses are healthy', async () => {
    await loadOrganizations(false)
    stores.dataPollerStore.recordOrganizationStatusError('Network error')

    renderConnectionErrorBanner()

    expect(
      screen.queryByTestId(ConnectionErrorBannerSelectors.container)
    ).not.toBeInTheDocument()
  })

  it('does not render when user cannot access EHR connection route', async () => {
    await loadOrganizations(true)
    setCanAccessRoute(false)

    renderConnectionErrorBanner()

    expect(
      screen.queryByTestId(ConnectionErrorBannerSelectors.container)
    ).not.toBeInTheDocument()
  })

  it('shows Go to Connections button outside EHR connection route and navigates on click', async () => {
    await loadOrganizations(true)
    setRouterPathname('/dashboard')

    renderConnectionErrorBanner()

    const goToConnectionsButton = screen.getByRole('button', {
      name: 'Go to Connections'
    })
    expect(goToConnectionsButton).toBeInTheDocument()

    fireEvent.click(goToConnectionsButton)

    expect(
      stores.rootStore.environment.spies.router.spyFor('navigate')
    ).toHaveBeenCalledWith({ to: '/ehr-connection', from: undefined })
  })

  it('uses a responsive flow layout without absolute positioning', async () => {
    await loadOrganizations(true)
    setRouterPathname('/dashboard')

    renderConnectionErrorBanner()

    const container = screen.getByTestId(
      ConnectionErrorBannerSelectors.container
    )
    const notice = screen.getByTestId(
      ConnectionErrorBannerSelectors.errorNotice
    )
    const goToConnectionsButton = screen.getByRole('button', {
      name: 'Go to Connections'
    })

    expect(container).not.toHaveClass('relative')
    expect(notice).toHaveClass('flex-col')
    expect(notice).toHaveClass('md:flex-row')
    expect(goToConnectionsButton.parentElement).not.toHaveClass('absolute')
  })

  it('hides Go to Connections button on EHR connection routes', async () => {
    await loadOrganizations(true)
    setRouterPathname(`${'/ehr-connection'}/2`)

    renderConnectionErrorBanner()

    expect(
      screen.queryByRole('button', { name: 'Go to Connections' })
    ).not.toBeInTheDocument()
  })
})
