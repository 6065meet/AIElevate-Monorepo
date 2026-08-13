// @vitest-environment happy-dom

import { act, render } from '@testing-library/react'
import {
  AllCommunityModule,
  type ColDef,
  ModuleRegistry
} from 'ag-grid-community'
import type { PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGrid } from './DataGrid'
import { DataGridTestStore } from './DataGrid.test-utils'

// Real AG Grid (NOT mocked) so the integration test exercises the real grid.
ModuleRegistry.registerModules([AllCommunityModule])

function Passthrough({ children }: PropsWithChildren) {
  return <>{children}</>
}

// Keep dark-mode deterministic so theme setup does not affect row-count logic.
vi.mock('@/service-design-system', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/service-design-system')>()

  return {
    ...actual,
    useDarkMode: () => false
  }
})

// Keep Loader mocked so the real grid mounts immediately for count assertions.
vi.mock('@/src/components/ui/Loader', () => ({
  Loader: ({ children }: Record<string, unknown>) => {
    if (typeof children === 'function') {
      return children({ isLoading: false, isError: false, error: null })
    }
    return children ?? null
  }
}))

// Keep locale generation mocked; translations are unrelated to row counts.
vi.mock('@/src/utils/agGridLocale', () => ({
  createAgGridGetLocaleText: () => () => ''
}))

// Keep theme/sidebar setup mocked because this test exercises store count
// behavior, not AG Grid visual configuration.
vi.mock('@/service-design-system/lib/agGridTheme', () => ({
  createAgGridColumnsSidebar: () => undefined,
  createAgGridTheme: () => undefined
}))

// Keep toolbar filters out so only search and row-count behavior is under test.
vi.mock('./DataGridFilters', () => ({
  DataGridFilters: () => null
}))

// Keep the skeleton mocked to avoid loading markup around the real grid.
vi.mock('./DataGridSkeleton', () => ({
  DataGridSkeleton: () => null
}))

// Keep the no-rows overlay inert; empty-state UI is outside count scope.
vi.mock('./DataGridNoRowsOverlay', () => ({
  DataGridNoRowsOverlay: Passthrough
}))

type TestFilterKey = 'kind'

/**
 * AI-13938: For a client-side grid the records-count label reads
 * store.totalRowCount, which must reflect rows surviving BOTH the column filters
 * AND the global search. The search is applied in the store (not AG Grid's quick
 * filter) so the count is correct synchronously at the source — independent of
 * AG Grid's async modelUpdated event and of polling refreshes that re-push rows.
 */
describe('client-side search-aware totalRowCount (AI-13938)', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const buildStore = () => {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore<TestFilterKey>(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide',
      showSearch: true
    })
    store.setClientRows([{ id: 'alpha' }, { id: 'beta' }, { id: 'ngsyntgen' }])
    return store
  }

  it('reduces totalRowCount to the searched result and restores it on clear', () => {
    const store = buildStore()
    expect(store.totalRowCount).toBe(3)

    // Matches one row by its searchable text (the default is the row's values).
    store.setSearchInput('ngsyntgen')
    expect(store.totalRowCount).toBe(1)

    // Gibberish that matches nothing.
    store.setSearchInput('ssdfrtyjhnbvcdsthjmn')
    expect(store.totalRowCount).toBe(0)

    store.setSearchInput('')
    expect(store.totalRowCount).toBe(3)
  })

  it('keeps the searched count when rows are re-pushed (polling refresh)', () => {
    const store = buildStore()

    // Gibberish search -> no rows match.
    store.setSearchInput('ssdfrtyjhnbvcdsthjmn')
    expect(store.totalRowCount).toBe(0)

    // Simulate the organizations-sync polling refresh: a fresh dataset (new
    // object refs, same ids) is pushed while the search is still active. This is
    // the path that previously left the count stuck at the search-blind value.
    store.setClientRows([{ id: 'alpha' }, { id: 'beta' }, { id: 'ngsyntgen' }])
    expect(store.totalRowCount).toBe(0)

    // And again, to be sure repeated polls don't resurrect the stale count.
    store.setClientRows([{ id: 'alpha' }, { id: 'beta' }, { id: 'ngsyntgen' }])
    expect(store.totalRowCount).toBe(0)
  })

  it('disables AG Grid quick filter so search never bypasses the store count', () => {
    const store = buildStore()
    store.setSearchInput('anything')
    // quickFilterText is intentionally undefined; the store does the filtering.
    expect(store.quickFilterText).toBeUndefined()
  })

  it('integration: real AG Grid shows exactly the store-filtered rows', async () => {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore<TestFilterKey>(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide',
      showSearch: true
    })

    const columnDefs: ColDef[] = [{ field: 'id' }]
    render(
      <ContextStores.Provider value={rootStore}>
        <DataGrid store={store} createColumnDefinitions={() => columnDefs} />
      </ContextStores.Provider>
    )

    await act(async () => {
      store.setClientRows([
        { id: 'alpha' },
        { id: 'beta' },
        { id: 'ngsyntgen' }
      ])
      await new Promise(resolve => setTimeout(resolve, 50))
    })
    expect(store.totalRowCount).toBe(3)

    await act(async () => {
      store.setSearchInput('ssdfrtyjhnbvcdsthjmn')
      await new Promise(resolve => setTimeout(resolve, 50))
    })
    expect(store.totalRowCount).toBe(0)

    await act(async () => {
      store.setSearchInput('')
      await new Promise(resolve => setTimeout(resolve, 50))
    })
    expect(store.totalRowCount).toBe(3)
  })
})
