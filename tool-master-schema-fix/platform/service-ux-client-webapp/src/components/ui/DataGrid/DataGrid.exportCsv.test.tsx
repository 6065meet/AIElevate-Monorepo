// @vitest-environment happy-dom

import { act, render, waitFor } from '@testing-library/react'
import {
  AllCommunityModule,
  type ColDef,
  type CsvExportParams,
  type GridApi,
  ModuleRegistry
} from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import { DateTime } from 'luxon'
import { createRef, type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGrid } from './DataGrid'
import { exportDataGridCsv } from './DataGrid.handlers'
import { DataGridTestStore } from './DataGrid.test-utils'

// Real AG Grid (NOT mocked) so these exercise the actual grid api, selection,
// and CSV generation rather than a hand-rolled stub.
ModuleRegistry.registerModules([AllCommunityModule])

function Passthrough({ children }: PropsWithChildren) {
  return <>{children}</>
}

// Peripheral mocks only — the grid and its api stay real.
// Keep dark-mode deterministic so AG Grid theme setup does not affect CSV output.
vi.mock('@/service-design-system', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/service-design-system')>()

  return {
    ...actual,
    useDarkMode: () => false
  }
})

// Keep Loader mocked so the real grid mounts immediately for API assertions.
vi.mock('@/src/components/ui/Loader', () => ({
  Loader: ({ children }: Record<string, unknown>) => {
    if (typeof children === 'function') {
      return children({ isLoading: false, isError: false, error: null })
    }

    return children ?? null
  }
}))

// Keep locale generation mocked; localized labels are unrelated to CSV content.
vi.mock('@/src/utils/agGridLocale', () => ({
  createAgGridGetLocaleText: () => () => ''
}))

// Keep theme/sidebar setup mocked because this test exercises CSV export, not
// AG Grid visual configuration.
vi.mock('@/service-design-system/lib/agGridTheme', () => ({
  createAgGridColumnsSidebar: () => undefined,
  createAgGridTheme: () => undefined
}))

// Keep toolbar filters out of this test so only AG Grid row/column export
// behavior affects the assertions.
vi.mock('./DataGridFilters', () => ({
  DataGridFilters: () => null
}))

// Keep the skeleton mocked to avoid loading markup around the real grid.
vi.mock('./DataGridSkeleton', () => ({
  DataGridSkeleton: () => null
}))

// Keep the no-rows overlay inert; empty-state UI is outside CSV export scope.
vi.mock('./DataGridNoRowsOverlay', () => ({
  DataGridNoRowsOverlay: Passthrough
}))

describe('exportDataGridCsv (real AG Grid)', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // Renders a real client-side grid with id/role/actions columns and three
  // rows, then resolves once the grid api and rows are available.
  async function renderGrid() {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide'
    })

    const gridRef = createRef<AgGridReact<{ id: string }>>()

    const columnDefs: ColDef[] = [
      { field: 'id' },
      { colId: 'role', valueGetter: () => 'viewer' },
      { colId: 'actions', valueGetter: () => '' }
    ]

    render(
      <ContextStores.Provider value={rootStore}>
        <DataGrid
          ref={gridRef}
          store={store}
          createColumnDefinitions={() => columnDefs}
          rowSelection="multiple"
        />
      </ContextStores.Provider>
    )

    await act(async () => {
      store.setClientRows([{ id: 'alpha' }, { id: 'beta' }, { id: 'gamma' }])
      await new Promise(resolve => setTimeout(resolve, 50))
    })

    await waitFor(() => {
      expect(gridRef.current?.api).toBeTruthy()
      expect(gridRef.current?.api.getDisplayedRowCount()).toBe(3)
    })

    return { store, gridRef }
  }

  function getApi(
    gridRef: React.RefObject<AgGridReact<{ id: string }> | null>
  ): GridApi<{ id: string }> {
    const api = gridRef.current?.api

    if (!api) {
      throw new Error('Expected the grid api to be available')
    }

    return api
  }

  function selectRowById(api: GridApi<{ id: string }>, id: string): void {
    api.forEachNode(node => {
      if (node.data?.id === id) {
        node.setSelected(true)
      }
    })
  }

  // Captures the options exportDataGridCsv passes to the grid (without
  // triggering a real download), then re-runs them through the real
  // `getDataAsCsv` so tests can assert the actual CSV output.
  function exportAndRead(
    gridRef: React.RefObject<AgGridReact<{ id: string }> | null>,
    options?: Parameters<typeof exportDataGridCsv>[1]
  ): { params: CsvExportParams; csv: string } {
    const api = getApi(gridRef)

    let captured: CsvExportParams | undefined
    vi.spyOn(api, 'exportDataAsCsv').mockImplementation(params => {
      captured = params
    })

    exportDataGridCsv(gridRef, options)

    if (!captured) {
      throw new Error('exportDataGridCsv did not call exportDataAsCsv')
    }

    return { params: captured, csv: api.getDataAsCsv(captured) ?? '' }
  }

  describe('columns', () => {
    it('excludes the actions column from the export', async () => {
      const { gridRef } = await renderGrid()

      const { params, csv } = exportAndRead(gridRef)

      expect(params.columnKeys).toContain('id')
      expect(params.columnKeys).not.toContain('actions')
      expect(csv).toContain('alpha')
      expect(csv).not.toContain('Actions')
    })

    it('excludes additional excludeColumnIds alongside actions', async () => {
      const { gridRef } = await renderGrid()

      const { params } = exportAndRead(gridRef, { excludeColumnIds: ['role'] })

      expect(params.columnKeys).toContain('id')
      expect(params.columnKeys).not.toContain('role')
      expect(params.columnKeys).not.toContain('actions')
    })
  })

  describe('file name', () => {
    it('derives "<base>_<local date>.csv" from fileNameBase', async () => {
      const { gridRef } = await renderGrid()
      const today = DateTime.now().toFormat('yyyy-MM-dd')

      const { params } = exportAndRead(gridRef, { fileNameBase: 'Accounts' })

      expect(params.fileName).toBe(`Accounts_${today}.csv`)
    })

    it('uses an explicit fileName verbatim, overriding fileNameBase', async () => {
      const { gridRef } = await renderGrid()

      const { params } = exportAndRead(gridRef, {
        fileNameBase: 'Accounts',
        fileName: 'custom.csv'
      })

      expect(params.fileName).toBe('custom.csv')
    })

    it('leaves fileName unset when neither is provided', async () => {
      const { gridRef } = await renderGrid()

      const { params } = exportAndRead(gridRef)

      expect(params.fileName).toBeUndefined()
    })
  })

  describe('selection', () => {
    it('auto: exports only the selected rows when a selection exists', async () => {
      const { gridRef } = await renderGrid()
      selectRowById(getApi(gridRef), 'alpha')

      const { csv } = exportAndRead(gridRef)

      expect(csv).toContain('alpha')
      expect(csv).not.toContain('beta')
      expect(csv).not.toContain('gamma')
    })

    it('auto: exports every row when nothing is selected', async () => {
      const { gridRef } = await renderGrid()

      const { csv } = exportAndRead(gridRef)

      expect(csv).toContain('alpha')
      expect(csv).toContain('beta')
      expect(csv).toContain('gamma')
    })

    it('onlySelected=false: exports every row even when some are selected', async () => {
      const { gridRef } = await renderGrid()
      selectRowById(getApi(gridRef), 'alpha')

      const { csv } = exportAndRead(gridRef, { onlySelected: false })

      expect(csv).toContain('alpha')
      expect(csv).toContain('beta')
      expect(csv).toContain('gamma')
    })

    it('onlySelected=true: exports no data rows when nothing is selected', async () => {
      const { gridRef } = await renderGrid()

      const { csv } = exportAndRead(gridRef, { onlySelected: true })

      expect(csv).not.toContain('alpha')
      expect(csv).not.toContain('beta')
      expect(csv).not.toContain('gamma')
    })
  })
})
