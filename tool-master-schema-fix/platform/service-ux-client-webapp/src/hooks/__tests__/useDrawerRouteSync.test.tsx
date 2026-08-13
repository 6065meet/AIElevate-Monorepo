import { RouterContextProvider } from '@tanstack/react-router'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import { useDrawerRouteSync } from '../useDrawerRouteSync'

describe('useDrawerRouteSync', () => {
  const testContext = createTestContext()
  const setOpenFromRoute = vi.fn()
  const setOnRequestClose = vi.fn()
  const getBaseSearchSnapshot = vi.fn<() => Record<string, unknown> | null>()

  let stores: Stores<TestEnvironment>
  let drawerStore: {
    type: 'drawer'
    closeRoute: string
    isOpen: boolean
    setOnRequestClose: typeof setOnRequestClose
    setOpenFromRoute: typeof setOpenFromRoute
  }

  beforeEach(async () => {
    testContext.restoreAll()
    stores = testContext.createStores()

    drawerStore = {
      type: 'drawer',
      closeRoute: '/ehr-connection/2',
      isOpen: false,
      setOnRequestClose,
      setOpenFromRoute
    }

    getBaseSearchSnapshot.mockReturnValue({
      sort: 'name',
      sortOrder: 'asc'
    })

    await stores.rootStore.environment.router.navigate({
      to: '/ehr-connection/2',
      search: {
        sort: 'name',
        sortOrder: 'asc',
        names: ['Dev Organization']
      }
    })

    stores.rootStore.environment.spies.router.spyFor('navigate').mockClear()
  })

  function wrapper({ children }: { children: ReactNode }) {
    return (
      <RouterContextProvider router={stores.rootStore.environment.router}>
        {children}
      </RouterContextProvider>
    )
  }

  it('prefers an explicit base-route search snapshot when drawer navigation races with filter clearing', async () => {
    const { rerender } = renderHook(
      () =>
        useDrawerRouteSync(
          // Assertion required: the fixture stubs only the DrawerStore members
          // this hook touches (type, closeRoute, isOpen, setOnRequestClose,
          // setOpenFromRoute); constructing a real DrawerStore would drag in
          // the full store graph for no behavioral gain.
          drawerStore as unknown as DrawerStore,
          '/ehr-connection/2',
          undefined,
          {
            getBaseSearchSnapshot,
            includeRoutes: [
              '/ehr-connection/2/organization/$organizationId/edit'
            ]
          }
        ),
      { wrapper }
    )

    await act(async () => {
      await stores.rootStore.environment.router.navigate({
        to: '/ehr-connection/2',
        search: {
          sort: 'name',
          sortOrder: 'asc'
        },
        replace: true
      })
      rerender()

      await stores.rootStore.environment.router.navigate({
        to: '/ehr-connection/2/organization/$organizationId/edit',
        params: {
          organizationId: '123'
        },
        search: {
          details: true
        }
      })
      rerender()
    })

    await waitFor(() => {
      expect(
        stores.rootStore.environment.spies.router.spyFor('navigate')
      ).toHaveBeenCalledWith({
        to: '/ehr-connection/2/organization/123/edit',
        search: {
          details: true,
          savedSearch: encodeURIComponent(
            JSON.stringify({
              sort: 'name',
              sortOrder: 'asc'
            })
          )
        },
        replace: true
      })
    })

    expect(getBaseSearchSnapshot).toHaveBeenCalledTimes(1)
  })
})
