// @vitest-environment happy-dom

import { act, render } from '@testing-library/react'
import { memo, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { DataGridFilterConfig } from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGridTestStore } from './DataGrid.test-utils'
import { DataGridFilters } from './DataGridFilters'

const dataGridFilterSpy = vi.fn()
const dataGridFiltersSkeletonSpy = vi.fn()
const loaderSpy = vi.fn()

// Keep design-system controls mocked: this file verifies DataGridFilters
// orchestration and render stability, not popover/field implementations.
// FilterPopover renders its rows' controls so the filters under test actually
// mount; the real component only renders them once opened.
vi.mock('@/service-design-system', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/service-design-system')>()

  return {
    ...actual,
    FilterPopover: ({
      rows
    }: {
      rows?: Array<{ key: string; control: ReactNode }>
    }) => (
      <>
        {rows?.map(row => (
          <div key={row.key}>{row.control}</div>
        ))}
      </>
    ),
    TextField: () => null
  }
})

// Keep Loader mocked so loading/error branches can be driven synchronously.
vi.mock('@/src/components/ui/Loader', () => ({
  Loader: ({
    children,
    forceLoading,
    loadingComponent
  }: Record<string, unknown>) => {
    loaderSpy({ forceLoading, loadingComponent })

    if (forceLoading) {
      return loadingComponent ?? null
    }

    if (typeof children === 'function') {
      return children({
        isLoading: false,
        isError: false,
        error: null
      })
    }

    return children ?? null
  }
}))

// Keep child filters mocked so this test can assert parent prop wiring and
// render counts without pulling in each filter control implementation.
vi.mock('./DataGridFilter', () => ({
  DataGridFilter: memo((props: Record<string, unknown>) => {
    dataGridFilterSpy(props)
    return null
  })
}))

// Keep the skeleton mocked to assert loading handoff without layout markup.
vi.mock('./DataGridFiltersSkeleton', () => ({
  DataGridFiltersSkeleton: (props: Record<string, unknown>) => {
    dataGridFiltersSkeletonSpy(props)
    return null
  }
}))

// Keep records count mocked; this file only needs to know it is composed.
vi.mock('./DataGridRecordsCount', () => ({
  DataGridRecordsCount: () => null
}))

describe('DataGridFilters', () => {
  const testContext = createTestContext()
  let rootStore: RootStore<TestEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
  })
  afterEach(() => {
    dataGridFilterSpy.mockClear()
    dataGridFiltersSkeletonSpy.mockClear()
    loaderSpy.mockClear()
  })

  function createStore(isReady = true) {
    type TestFilterKey = 'payerName' | 'claimStatus'

    const filterConfigs: Array<DataGridFilterConfig<TestFilterKey>> = [
      {
        filterKey: 'payerName',
        lang: {
          placeholder: 'Payer',
          selectedCountLabel: 'selected',
          totalCountLabel: 'total',
          activeFilterLabel: 'Payer'
        },
        staticOptions: [{ label: 'Aetna', value: 'Aetna' }]
      },
      {
        filterKey: 'claimStatus',
        lang: {
          placeholder: 'Status',
          selectedCountLabel: 'selected',
          totalCountLabel: 'total',
          activeFilterLabel: 'Status'
        },
        staticOptions: [{ label: 'Denied', value: 'Denied' }]
      }
    ]

    rootStore = testContext.createStores().rootStore
    const store = new DataGridTestStore(rootStore, {
      filterConfigs,
      rowModelType: 'clientSide'
    })

    if (isReady) {
      store.setClientRows([])
    }

    return store
  }

  function renderFilters(ui: ReactElement) {
    return render(ui, {
      wrapper: ({ children }) => (
        <ContextStores.Provider value={rootStore}>
          {children}
        </ContextStores.Provider>
      )
    })
  }

  it('shows the filters skeleton until the filter UI is ready', () => {
    const store = createStore(false)

    renderFilters(<DataGridFilters store={store} />)

    expect(loaderSpy.mock.lastCall?.[0]?.forceLoading).toBe(true)
    expect(dataGridFiltersSkeletonSpy).toHaveBeenCalledTimes(1)
    expect(dataGridFilterSpy).not.toHaveBeenCalled()
  })

  it('keeps sibling filter props stable when another filter value changes', async () => {
    const store = createStore()

    renderFilters(<DataGridFilters store={store} />)

    const rendersBeforeChange = dataGridFilterSpy.mock.calls.length
    expect(rendersBeforeChange).toBeGreaterThan(0)

    await act(async () => {
      store.setSelectedFilterValues('payerName', ['Aetna'])
      await Promise.resolve()
    })

    expect(dataGridFilterSpy).toHaveBeenCalledTimes(rendersBeforeChange)
  })

  it('does not rerender filter controls when grid loading changes', async () => {
    const store = createStore()

    renderFilters(<DataGridFilters store={store} />)

    const rendersBeforeChange = dataGridFilterSpy.mock.calls.length
    expect(rendersBeforeChange).toBeGreaterThan(0)

    await act(async () => {
      store.setGridLoading(true)
      await Promise.resolve()
    })

    expect(dataGridFilterSpy).toHaveBeenCalledTimes(rendersBeforeChange)
  })
})
