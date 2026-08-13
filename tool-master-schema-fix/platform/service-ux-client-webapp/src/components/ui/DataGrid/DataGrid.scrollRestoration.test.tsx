// @vitest-environment happy-dom

import { act, render } from '@testing-library/react'
import {
  AllCommunityModule,
  type ColDef,
  ModuleRegistry
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import { createRef, type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGrid } from './DataGrid'
import { DataGridTestStore } from './DataGrid.test-utils'

// Real AG Grid (NOT mocked): these assertions are about how the grid reacts to
// what DataGrid tells it, not about our own call bookkeeping.
ModuleRegistry.registerModules([AllCommunityModule])

function Passthrough({ children }: PropsWithChildren) {
  return <>{children}</>
}

vi.mock('@/service-design-system', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/service-design-system')>()

  return { ...actual, useDarkMode: () => false }
})

vi.mock('@/src/components/ui/Loader', () => ({
  Loader: ({ children }: Record<string, unknown>) => {
    if (typeof children === 'function') {
      return children({ isLoading: false, isError: false, error: null })
    }
    return children ?? null
  }
}))

vi.mock('@/src/utils/agGridLocale', () => ({
  createAgGridGetLocaleText: () => () => ''
}))

vi.mock('@/service-design-system/lib/agGridTheme', () => ({
  createAgGridColumnsSidebar: () => undefined,
  createAgGridTheme: () => undefined
}))

vi.mock('./DataGridFilters', () => ({ DataGridFilters: () => null }))
vi.mock('./DataGridSkeleton', () => ({ DataGridSkeleton: () => null }))
vi.mock('./DataGridNoRowsOverlay', () => ({
  DataGridNoRowsOverlay: Passthrough
}))

const LAST_CLICKED_ROW_CLASS = 'data-grid-row--last-clicked'
const ROWS = [
  { id: 'alpha' },
  { id: 'beta' },
  { id: 'gamma' },
  { id: 'delta' },
  { id: 'epsilon' }
]

/**
 * Scroll restoration is verified here at the seam where DataGrid drives AG
 * Grid (`ensureIndexVisible` called with the remembered index), not by
 * asserting pixels: happy-dom performs no layout, so a grid rendered in it has
 * no scrollable height. The pixel-to-row-index maths that feeds this is
 * covered directly in dataGridScrollRestoration.test.ts, and the end-to-end
 * scroll needs a real browser.
 */
describe('DataGrid scroll restoration', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  /**
   * `seed` runs against the store *before* the grid mounts, because that is
   * the real sequence: the store is a RootStore singleton that already holds
   * the remembered position by the time the user navigates back and the grid
   * mounts against it.
   */
  const renderGrid = (seed?: (store: DataGridTestStore) => void) => {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide'
    })
    seed?.(store)

    const gridRef = createRef<AgGridReact<{ id: string }>>()
    const columnDefs: ColDef[] = [{ field: 'id' }]

    render(
      <ContextStores.Provider value={rootStore}>
        <DataGrid
          ref={gridRef}
          store={store}
          createColumnDefinitions={() => columnDefs}
        />
      </ContextStores.Provider>
    )

    return { store, gridRef }
  }

  const settle = async () => {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50))
    })
  }

  it('scrolls back to the remembered row once the row count covers it', async () => {
    const { store, gridRef } = renderGrid(s => s.rememberScrollPosition(3))
    await settle()

    const ensureIndexVisible = vi.spyOn(
      // biome-ignore lint/style/noNonNullAssertion: the grid is mounted by now.
      gridRef.current!.api,
      'ensureIndexVisible'
    )

    await act(async () => {
      store.setClientRows(ROWS)
    })
    await settle()

    expect(ensureIndexVisible).toHaveBeenCalledWith(3, 'top')
  })

  it('does not scroll back when the view changed while away', async () => {
    const { store, gridRef } = renderGrid(s => s.rememberScrollPosition(3))
    await settle()

    const ensureIndexVisible = vi.spyOn(
      // biome-ignore lint/style/noNonNullAssertion: the grid is mounted by now.
      gridRef.current!.api,
      'ensureIndexVisible'
    )

    await act(async () => {
      // Same grid, different data: row 3 is a different record under this
      // search, so starting at the top is the honest behavior.
      store.setSearchInput('gamma')
      store.setClientRows(ROWS)
    })
    await settle()

    expect(ensureIndexVisible).not.toHaveBeenCalled()
  })

  // The position is kept per view, so the row remembered under the filtered
  // view is still there when the user comes back to it.
  it('restores the position belonging to whichever view is on screen', async () => {
    const { store, gridRef } = renderGrid(s => {
      s.rememberScrollPosition(3)
      s.setSearchInput('gamma')
      s.rememberScrollPosition(1)
      s.setSearchInput('')
    })
    await settle()

    const ensureIndexVisible = vi.spyOn(
      // biome-ignore lint/style/noNonNullAssertion: the grid is mounted by now.
      gridRef.current!.api,
      'ensureIndexVisible'
    )

    await act(async () => {
      store.setClientRows(ROWS)
    })
    await settle()

    expect(ensureIndexVisible).toHaveBeenCalledWith(3, 'top')
  })

  // The sort restored from saved preferences or the URL on mount arrives as a
  // sortChanged too. Treating that as a user sort would scroll to the top and
  // undo the restoration this whole feature exists for. (The positive case —
  // a header click resetting to the top — is covered against handleSortChanged
  // directly in DataGrid.handlers.test.ts, since happy-dom does not drive AG
  // Grid's header sorting.)
  it('does not reset to the top for a sort the grid applies itself', async () => {
    const { gridRef } = renderGrid(s => s.setClientRows(ROWS))
    await settle()

    const ensureIndexVisible = vi.spyOn(
      // biome-ignore lint/style/noNonNullAssertion: the grid is mounted by now.
      gridRef.current!.api,
      'ensureIndexVisible'
    )

    await act(async () => {
      gridRef.current?.api.applyColumnState({
        state: [{ colId: 'id', sort: 'asc' }]
      })
      await new Promise(resolve => setTimeout(resolve, 50))
    })
    await settle()

    expect(ensureIndexVisible).not.toHaveBeenCalledWith(0, 'top')
  })

  it('restores only once per view, so a later refresh cannot yank the user back', async () => {
    const { store, gridRef } = renderGrid(s => s.rememberScrollPosition(3))
    await settle()

    const ensureIndexVisible = vi.spyOn(
      // biome-ignore lint/style/noNonNullAssertion: the grid is mounted by now.
      gridRef.current!.api,
      'ensureIndexVisible'
    )

    await act(async () => {
      store.setClientRows(ROWS)
    })
    await settle()
    expect(ensureIndexVisible).toHaveBeenCalledTimes(1)

    // A background refresh re-pushes rows; the user may have scrolled since.
    await act(async () => {
      store.setClientRows([...ROWS, { id: 'zeta' }])
    })
    await settle()

    expect(ensureIndexVisible).toHaveBeenCalledTimes(1)
  })
})

describe('DataGrid last-clicked row highlight', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function rowClassList(rowId: string): string[] {
    const row = document.querySelector(`[row-id="${rowId}"]`)
    return Array.from(row?.classList ?? [])
  }

  const renderGrid = async () => {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide'
    })
    const columnDefs: ColDef[] = [{ field: 'id' }]

    render(
      <ContextStores.Provider value={rootStore}>
        <DataGrid store={store} createColumnDefinitions={() => columnDefs} />
      </ContextStores.Provider>
    )

    await act(async () => {
      store.setClientRows(ROWS)
      await new Promise(resolve => setTimeout(resolve, 50))
    })

    return store
  }

  const settle = async () => {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50))
    })
  }

  it('marks the clicked row on a grid that is already rendered', async () => {
    const store = await renderGrid()
    expect(rowClassList('beta')).not.toContain(LAST_CLICKED_ROW_CLASS)

    await act(async () => {
      store.setLastClickedRow({ id: 'beta' })
    })
    await settle()

    expect(rowClassList('beta')).toContain(LAST_CLICKED_ROW_CLASS)
    expect(rowClassList('alpha')).not.toContain(LAST_CLICKED_ROW_CLASS)
  })

  // rowClassRules is used instead of getRowClass precisely for this: AG Grid
  // only ever adds classes produced by getRowClass, so the mark would stick to
  // the old row when it moved.
  it('moves the mark off the previous row', async () => {
    const store = await renderGrid()

    await act(async () => {
      store.setLastClickedRow({ id: 'beta' })
    })
    await settle()

    await act(async () => {
      store.setLastClickedRow({ id: 'gamma' })
    })
    await settle()

    expect(rowClassList('gamma')).toContain(LAST_CLICKED_ROW_CLASS)
    expect(rowClassList('beta')).not.toContain(LAST_CLICKED_ROW_CLASS)
  })

  it('takes the mark off when it is cleared', async () => {
    const store = await renderGrid()

    await act(async () => {
      store.setLastClickedRow({ id: 'beta' })
    })
    await settle()

    await act(async () => {
      store.clearLastClickedRow()
    })
    await settle()

    expect(rowClassList('beta')).not.toContain(LAST_CLICKED_ROW_CLASS)
  })
})
