// @vitest-environment happy-dom

import { RouterContextProvider } from '@tanstack/react-router'
import { act, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { BaseDataGridStore, type BaseUrlState } from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGridUrlState } from './DataGridUrlState'

type TestColumnId = 'claimId' | 'daysUntilDue' | 'payerName'
type TestSortableColumnId = 'daysUntilDue' | 'payerName'
type TestEntity = { id: string }
type TestFilterKey = 'status'
type TestUrlState = BaseUrlState<TestSortableColumnId>

class TestStore extends BaseDataGridStore<
  TestEntity,
  TestColumnId,
  TestSortableColumnId,
  TestFilterKey,
  TestUrlState
> {
  constructor(rootStore: RootStore) {
    super(rootStore, {
      gridName: 'data-grid-url-state-test',
      rowModelType: 'serverSide',
      filterConfigs: [],
      searchAriaLabel: 'Search',
      showSearch: false,
      createColumnDefinitions: () => [],
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: 'No rows'
      },
      urlFilterPersistence: {
        filterKeyToUrlKey: {},
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      }
    })
  }

  protected async fetchRows(
    _startRow: number,
    _pageSize: number
  ): Promise<{ rows: TestEntity[]; totalRows: number }> {
    return { rows: [], totalRows: 0 }
  }
}

type TestComponentProps = {
  store: TestStore
  urlState: Partial<TestUrlState>
  routeParams?: Record<string, string>
}

function TestComponent({
  store,
  urlState,
  routeParams = {}
}: TestComponentProps) {
  return (
    <DataGridUrlState
      store={store}
      urlState={urlState}
      routePattern="/claim-flow/2/claims"
      routeParams={routeParams}
    />
  )
}

describe('DataGridUrlState', () => {
  const testContext = createTestContext()
  let rootStore: RootStore

  beforeEach(() => {
    testContext.restoreAll()
    rootStore = testContext.createStores().rootStore
    rootStore.environment.router.state.location.pathname =
      '/claim-flow/2/claims'
    rootStore.environment.router.state.location.hash = ''
  })

  function TestRouterWrapper({ children }: { children: ReactNode }) {
    return (
      <ContextStores.Provider value={rootStore}>
        <RouterContextProvider router={rootStore.environment.router}>
          {children}
        </RouterContextProvider>
      </ContextStores.Provider>
    )
  }

  it('does not reapply identical url state when rerendered with new object references', async () => {
    const store = new TestStore(rootStore)
    const applyUrlStateSpy = vi.spyOn(store, 'applyUrlState')

    const { rerender } = render(
      <TestComponent
        store={store}
        urlState={{ sort: 'daysUntilDue', sortOrder: 'desc' }}
      />,
      { wrapper: TestRouterWrapper }
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(applyUrlStateSpy).toHaveBeenCalledTimes(1)
    expect(applyUrlStateSpy).toHaveBeenLastCalledWith(
      { sort: 'daysUntilDue', sortOrder: 'desc' },
      expect.any(Function)
    )

    rerender(
      <TestComponent
        store={store}
        urlState={{ sort: 'daysUntilDue', sortOrder: 'desc' }}
      />
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(applyUrlStateSpy).toHaveBeenCalledTimes(1)

    rerender(
      <TestComponent
        store={store}
        urlState={{ sort: 'payerName', sortOrder: 'asc' }}
      />
    )

    await act(async () => {
      await Promise.resolve()
    })

    expect(applyUrlStateSpy).toHaveBeenCalledTimes(2)
    expect(applyUrlStateSpy).toHaveBeenLastCalledWith(
      { sort: 'payerName', sortOrder: 'asc' },
      expect.any(Function)
    )
  })
})
