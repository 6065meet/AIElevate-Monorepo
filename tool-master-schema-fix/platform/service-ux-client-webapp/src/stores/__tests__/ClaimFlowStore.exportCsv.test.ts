import type { Column, GridApi, IRowNode } from 'ag-grid-community'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import type { ClaimSummaryEntity } from '../../entities/ClaimSummaryEntity'

describe('ClaimFlowStore.exportCsv', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  // AG Grid fixture stubs. The casts through `unknown` below are unavoidable:
  // Column, GridApi and IRowNode are large concrete classes/interfaces from
  // ag-grid-community that cannot be reasonably instantiated in tests, and
  // exportCsv only exercises the handful of members stubbed here.
  function makeColumn(colId: string): Column {
    return { getColId: () => colId } as unknown as Column
  }

  /**
   * Returns a minimal GridApi stub whose `exportDataAsCsv` records its call
   * arguments so tests can inspect `processCellCallback` in isolation.
   */
  function makeGridApi(
    columnIds: string[] = ['encounterId', 'id', 'patientName', 'actions']
  ): {
    gridApi: GridApi<ClaimSummaryEntity>
    getExportOptions: () => Parameters<GridApi['exportDataAsCsv']>[0]
  } {
    let capturedOptions: Parameters<GridApi['exportDataAsCsv']>[0]

    const gridApi = {
      getAllDisplayedColumns: vi.fn(() => columnIds.map(makeColumn)),
      exportDataAsCsv: vi.fn(
        (options: Parameters<GridApi['exportDataAsCsv']>[0]) => {
          capturedOptions = options
        }
      )
    } as unknown as GridApi<ClaimSummaryEntity>

    return {
      gridApi,
      getExportOptions: () => capturedOptions
    }
  }

  function makeRowNode(
    data: Partial<ClaimSummaryEntity>
  ): IRowNode<ClaimSummaryEntity> {
    return { data } as unknown as IRowNode<ClaimSummaryEntity>
  }

  /**
   * Returns a GridApi stub whose `exportDataAsCsv` always throws `thrown`,
   * for exercising the export failure path.
   */
  function makeThrowingGridApi(thrown: unknown): GridApi<ClaimSummaryEntity> {
    return {
      getAllDisplayedColumns: vi.fn(() => [makeColumn('id')]),
      exportDataAsCsv: vi.fn(() => {
        throw thrown
      })
    } as unknown as GridApi<ClaimSummaryEntity>
  }

  /**
   * Injects a mock `toastFunctions` into the environment so that `ui.toast`
   * dispatches to a spy rather than falling back to `console.log`.
   * Must be called before `testContext.createStores()`.
   */
  function injectToastSpy(): ReturnType<typeof vi.fn> {
    const toastSpy = vi
      .fn()
      .mockReturnValue({ id: 'test', dismiss: vi.fn(), update: vi.fn() })
    const environment = testContext.createEnvironment()
    // Directly assign toastFunctions since _setToastFunctions is a no-op in the
    // test environment. The cast through `unknown` is required to reach the
    // private `toastFunctions` backing field from outside the class.
    ;(environment as unknown as Record<string, unknown>).toastFunctions = {
      toast: toastSpy,
      dismiss: vi.fn(),
      toasts: []
    }
    return toastSpy
  }

  describe('successful export', () => {
    it('calls exportDataAsCsv with actions column excluded', () => {
      const { claimFlowStore } = testContext.createStores()
      const { gridApi, getExportOptions } = makeGridApi([
        'encounterId',
        'id',
        'patientName',
        'actions'
      ])

      claimFlowStore.exportCsv(gridApi)

      const opts = getExportOptions()
      expect(opts?.columnKeys).toEqual(['encounterId', 'id', 'patientName'])
      expect(opts?.columnKeys).not.toContain('actions')
    })

    it('generates a filename containing page, totalPages, totalRows and date', () => {
      const { claimFlowStore } = testContext.createStores()
      claimFlowStore.setTotalCount(150)

      const { gridApi, getExportOptions } = makeGridApi(['id'])

      const isoDate = new Date().toISOString().split('T')[0]
      claimFlowStore.exportCsv(gridApi)

      const opts = getExportOptions()
      const fileName = opts?.fileName

      // Page 1 of ceil(150/50)=3, 150 total rows, today's date
      expect(fileName).toContain('Page-1-of-3')
      expect(fileName).toContain('150-total-claims')
      expect(fileName).toContain(isoDate)
    })

    it('uses totalPages of 1 when totalCount is 0 (e.g. mid-filter-change)', () => {
      const { claimFlowStore } = testContext.createStores()
      // totalCount defaults to 0 — simulate state between a filter change and
      // the next query result arriving.

      const { gridApi, getExportOptions } = makeGridApi(['id'])

      claimFlowStore.exportCsv(gridApi)

      const opts = getExportOptions()
      const fileName = opts?.fileName

      // totalPages must be at least 1 so the filename is never "Page-1-of-0"
      expect(fileName).toContain('Page-1-of-1')
      expect(fileName).not.toContain('of-0')
    })

    it('sets allColumns: false and onlySelected: false', () => {
      const { claimFlowStore } = testContext.createStores()
      const { gridApi, getExportOptions } = makeGridApi(['id'])

      claimFlowStore.exportCsv(gridApi)

      const opts = getExportOptions()
      expect(opts?.allColumns).toBe(false)
      expect(opts?.onlySelected).toBe(false)
    })

    it('shows a success toast', () => {
      const toastSpy = injectToastSpy()
      const { claimFlowStore } = testContext.createStores()
      const { gridApi } = makeGridApi(['id'])

      claimFlowStore.exportCsv(gridApi)

      expect(toastSpy).toHaveBeenCalledOnce()
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'success' })
      )
    })
  })

  describe('processCellCallback', () => {
    function invokeCallback(
      claimFlowStore: ReturnType<
        typeof testContext.createStores
      >['claimFlowStore'],
      columnId: string,
      value: unknown,
      nodeData?: Partial<ClaimSummaryEntity>
    ) {
      const { gridApi, getExportOptions } = makeGridApi([columnId])
      claimFlowStore.exportCsv(gridApi)

      const opts = getExportOptions()
      const callback = opts?.processCellCallback
      if (!callback) throw new Error('processCellCallback not set')

      // Cast through `unknown`: ProcessCellForExportParams carries additional
      // AG Grid internals (accumulatedRowIndex, etc.) that the callback under
      // test never reads; stubbing them all would add noise without value.
      return callback({
        column: makeColumn(columnId),
        value,
        node: nodeData ? makeRowNode(nodeData) : null,
        api: gridApi,
        context: undefined,
        type: 'cell',
        parseValue: (v: string) => v,
        formatValue: (v: unknown) => String(v)
      } as unknown as Parameters<typeof callback>[0])
    }

    it('returns potentialAmountDisplay for the potentialAmount column when available', () => {
      const { claimFlowStore } = testContext.createStores()

      const result = invokeCallback(claimFlowStore, 'potentialAmount', 12345, {
        potentialAmountDisplay: '$12,345.00'
      })

      expect(result).toBe('$12,345.00')
    })

    it('returns empty string for potentialAmount column when potentialAmountDisplay is absent', () => {
      const { claimFlowStore } = testContext.createStores()

      const result = invokeCallback(
        claimFlowStore,
        'potentialAmount',
        undefined,
        {}
      )

      expect(result).toBe('')
    })

    it('returns claimStatusDisplay for the claimStatus column when available', () => {
      const { claimFlowStore } = testContext.createStores()

      const result = invokeCallback(claimFlowStore, 'claimStatus', 'denied', {
        claimStatusDisplay: 'Denied'
      })

      expect(result).toBe('Denied')
    })

    it('returns empty string for claimStatus column when claimStatusDisplay is absent', () => {
      const { claimFlowStore } = testContext.createStores()

      const result = invokeCallback(
        claimFlowStore,
        'claimStatus',
        undefined,
        {}
      )

      expect(result).toBe('')
    })

    it('passes raw value through for all other columns', () => {
      const { claimFlowStore } = testContext.createStores()

      const result = invokeCallback(
        claimFlowStore,
        'patientName',
        'John Doe',
        {}
      )

      expect(result).toBe('John Doe')
    })
  })

  describe('failed export', () => {
    it('shows a destructive toast when exportDataAsCsv throws', () => {
      const toastSpy = injectToastSpy()
      const { claimFlowStore } = testContext.createStores()

      const gridApi = makeThrowingGridApi(new Error('AG Grid internal error'))

      claimFlowStore.exportCsv(gridApi)

      expect(toastSpy).toHaveBeenCalledOnce()
      expect(toastSpy).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' })
      )
    })

    it('includes the exception message in the destructive toast description', () => {
      const toastSpy = injectToastSpy()
      const { claimFlowStore } = testContext.createStores()

      const errorMessage = 'Something went wrong during export'
      const gridApi = makeThrowingGridApi(new Error(errorMessage))

      claimFlowStore.exportCsv(gridApi)

      const [toastArgs] = toastSpy.mock.calls
      expect(String(toastArgs[0].description)).toContain(errorMessage)
    })

    it('falls back to the localised description when the error has no message', () => {
      const toastSpy = injectToastSpy()
      const { claimFlowStore } = testContext.createStores()

      const gridApi = makeThrowingGridApi('non-Error throw')

      claimFlowStore.exportCsv(gridApi)

      const [toastArgs] = toastSpy.mock.calls
      // getExceptionMessage falls back to the second argument for non-Error throws
      expect(String(toastArgs[0].description)).toBe(
        'The CSV export could not be completed. Please try again.'
      )
    })

    it('logs the error via the store logger', () => {
      const environment = testContext.createEnvironment()
      const { claimFlowStore } = testContext.createStores()

      const gridApi = makeThrowingGridApi(new Error('boom'))

      claimFlowStore.exportCsv(gridApi)

      expect(environment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        '[ClaimFlowStore] exportCsv failed:',
        expect.any(Error)
      )
    })

    it('does not show a success toast when export fails', () => {
      const toastSpy = injectToastSpy()
      const { claimFlowStore } = testContext.createStores()

      const gridApi = makeThrowingGridApi(new Error('fail'))

      claimFlowStore.exportCsv(gridApi)

      expect(toastSpy).not.toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'success' })
      )
    })
  })
})
