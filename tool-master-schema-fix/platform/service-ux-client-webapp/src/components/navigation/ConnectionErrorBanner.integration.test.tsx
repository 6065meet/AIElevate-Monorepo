import { RouterContextProvider } from '@tanstack/react-router'
import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConnectionErrorBannerSelectors } from '@/library-common-resources/testing/selectors/webapp'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import ConnectionErrorBanner from './ConnectionErrorBanner'

describe('ConnectionErrorBanner integration', () => {
  const testContext = createTestContext()

  let stores: Stores<TestEnvironment>
  let environment: TestEnvironment

  beforeEach(() => {
    testContext.restoreAll()

    stores = testContext.createStores()
    environment = stores.rootStore.environment
    stores.rootStore.environment.router.state.location.pathname = '/dashboard'

    vi.spyOn(stores.rbacStore, 'userCanAccessRoute').mockReturnValue(true)
  })

  it('re-syncs banner visibility after each successful organizations reload cycle', async () => {
    const errorOrganizations = [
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

    const healthyOrganizations = [
      {
        id: 'org-1',
        name: 'Org One',
        status: 'healthy' as const,
        ehr_vendor_id: 'v1',
        created_at: '',
        updated_at: ''
      }
    ]

    environment.spies.restService
      .spyFor('getOrganizationList')
      .mockResolvedValueOnce(errorOrganizations)
      .mockResolvedValueOnce(healthyOrganizations)
      .mockResolvedValueOnce(errorOrganizations)

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <RouterContextProvider router={stores.rootStore.environment.router}>
          <ConnectionErrorBanner />
        </RouterContextProvider>
      </ContextStores.Provider>
    )

    // Before organizations load has completed, there should be no banner.
    expect(
      screen.queryByTestId(ConnectionErrorBannerSelectors.container)
    ).not.toBeInTheDocument()

    await act(async () => {
      await stores.organizationsStore.init()
    })

    await waitFor(() => {
      expect(
        screen.getByTestId(ConnectionErrorBannerSelectors.container)
      ).toBeInTheDocument()
    })

    await act(async () => {
      await stores.organizationsStore.refetchOrganizations()
    })

    await waitFor(() => {
      expect(
        screen.queryByTestId(ConnectionErrorBannerSelectors.container)
      ).not.toBeInTheDocument()
    })

    await act(async () => {
      await stores.organizationsStore.refetchOrganizations()
    })

    await waitFor(() => {
      expect(
        screen.getByTestId(ConnectionErrorBannerSelectors.container)
      ).toBeInTheDocument()
    })
  })
})
