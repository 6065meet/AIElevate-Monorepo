import { describe, expect, it } from 'vitest'
import { BaseDataGridStore } from './BaseDataGridStore'

class TestBaseDataGridStore extends BaseDataGridStore<Record<string, unknown>> {
  protected async fetchRows(
    _startRow: number,
    _pageSize: number
  ): Promise<{ rows: Record<string, unknown>[]; totalRows: number }> {
    return { rows: [], totalRows: 0 }
  }

  static exposeResolveRowCountForServerSideBlock(args: {
    startRow: number
    rowsLength: number
    estimatedTotalRows: number
    contiguousLoadedRows: number
  }): number {
    return TestBaseDataGridStore.resolveRowCountForServerSideBlock(args)
  }

  static exposeIsSparseFirstPageCompactionCandidate(args: {
    isFirstPage: boolean
    pageSize: number
    rowsLength: number
    totalRows: number
  }): boolean {
    return TestBaseDataGridStore.isSparseFirstPageCompactionCandidate(args)
  }

  static exposeShouldCompactSparseFirstPage(args: {
    isFirstPage: boolean
    pageSize: number
    rowsLength: number
    totalRows: number
    probeRowsLength: number
  }): boolean {
    return TestBaseDataGridStore.shouldCompactSparseFirstPage(args)
  }

  static exposeFetchListParamsRows<TRow>(args: {
    startRow: number
    pageSize: number
    fetchPage: (pageStartRow: number) => Promise<{
      rows: TRow[]
      paginationMetadata:
        | {
            type: string
            hasMore?: boolean
            total?: number
            filtering?: {
              totalItemsOnPage: number
              validItems: number
              filteredOut: number
            }
          }
        | undefined
    }>
    maxAutoAdvancePages?: number
  }): Promise<{ rows: TRow[]; totalRows: number }> {
    const instance = Object.create(
      TestBaseDataGridStore.prototype
    ) as TestBaseDataGridStore
    return instance.fetchListParamsRows(args)
  }
}

describe('BaseDataGridStore.resolveRowCountForServerSideBlock', () => {
  it('returns 0 when first page is empty', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 0,
        rowsLength: 0,
        estimatedTotalRows: 25,
        contiguousLoadedRows: 0
      })

    expect(rowCount).toBe(0)
  })

  it('preserves already traversed rows for empty non-first page', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 50,
        rowsLength: 0,
        estimatedTotalRows: 0,
        contiguousLoadedRows: 16
      })

    expect(rowCount).toBe(16)
  })

  it('never returns less than requested range for non-empty page', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 100,
        rowsLength: 20,
        estimatedTotalRows: 17,
        contiguousLoadedRows: 80
      })

    expect(rowCount).toBe(120)
  })

  it('keeps higher estimated total when available', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 50,
        rowsLength: 10,
        estimatedTotalRows: 300,
        contiguousLoadedRows: 45
      })

    expect(rowCount).toBe(300)
  })

  it('does not clamp when empty block starts exactly at contiguous boundary', () => {
    const rowCount =
      TestBaseDataGridStore.exposeResolveRowCountForServerSideBlock({
        startRow: 50,
        rowsLength: 0,
        estimatedTotalRows: 0,
        contiguousLoadedRows: 50
      })

    expect(rowCount).toBe(50)
  })
})

describe('BaseDataGridStore sparse first-page compaction', () => {
  it('treats sparse first page as a compaction candidate', () => {
    const isCandidate =
      TestBaseDataGridStore.exposeIsSparseFirstPageCompactionCandidate({
        isFirstPage: true,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120
      })

    expect(isCandidate).toBe(true)
  })

  it('compacts sparse first page when probe page is empty', () => {
    const shouldCompact =
      TestBaseDataGridStore.exposeShouldCompactSparseFirstPage({
        isFirstPage: true,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120,
        probeRowsLength: 0
      })

    expect(shouldCompact).toBe(true)
  })

  it('does not compact when probe page has rows', () => {
    const shouldCompact =
      TestBaseDataGridStore.exposeShouldCompactSparseFirstPage({
        isFirstPage: true,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120,
        probeRowsLength: 8
      })

    expect(shouldCompact).toBe(false)
  })

  it('does not compact non-first pages', () => {
    const shouldCompact =
      TestBaseDataGridStore.exposeShouldCompactSparseFirstPage({
        isFirstPage: false,
        pageSize: 50,
        rowsLength: 16,
        totalRows: 120,
        probeRowsLength: 0
      })

    expect(shouldCompact).toBe(false)
  })
})

describe('BaseDataGridStore.fetchListParamsRows', () => {
  it('auto-advances through leading empty pages and compacts exhausted total', async () => {
    const requests: number[] = []
    const responsesByStartRow = new Map<
      number,
      {
        rowsLength: number
        paginationMetadata: {
          type: string
          hasMore: boolean
          total: number
          filtering?: {
            totalItemsOnPage: number
            validItems: number
            filteredOut: number
          }
        }
      }
    >([
      [
        0,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 180,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        50,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 180,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        100,
        {
          rowsLength: 24,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 180,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 24,
              filteredOut: 26
            }
          }
        }
      ],
      [
        150,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: false,
            total: 180,
            filtering: {
              totalItemsOnPage: 30,
              validItems: 0,
              filteredOut: 30
            }
          }
        }
      ]
    ])

    const result = await TestBaseDataGridStore.exposeFetchListParamsRows({
      startRow: 0,
      pageSize: 50,
      fetchPage: async pageStartRow => {
        requests.push(pageStartRow)
        const response = responsesByStartRow.get(pageStartRow)
        if (!response) {
          throw new Error(`Missing mock response for start row ${pageStartRow}`)
        }

        return {
          rows: Array.from({ length: response.rowsLength }, (_, index) => ({
            id: `${pageStartRow}-${index}`
          })),
          paginationMetadata: response.paginationMetadata
        }
      }
    })

    expect(requests).toEqual([0, 50, 100, 150])
    expect(result.rows).toHaveLength(24)
    expect(result.totalRows).toBe(24)
  })

  it('bridges middle-page gaps and compacts when trailing pages are exhausted', async () => {
    const requests: number[] = []
    const responsesByStartRow = new Map<
      number,
      {
        rowsLength: number
        paginationMetadata: {
          type: string
          hasMore: boolean
          total: number
          filtering?: {
            totalItemsOnPage: number
            validItems: number
            filteredOut: number
          }
        }
      }
    >([
      [
        100,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        150,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        200,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 0,
              filteredOut: 50
            }
          }
        }
      ],
      [
        250,
        {
          rowsLength: 24,
          paginationMetadata: {
            type: 'offset',
            hasMore: true,
            total: 340,
            filtering: {
              totalItemsOnPage: 50,
              validItems: 24,
              filteredOut: 26
            }
          }
        }
      ],
      [
        300,
        {
          rowsLength: 0,
          paginationMetadata: {
            type: 'offset',
            hasMore: false,
            total: 340,
            filtering: {
              totalItemsOnPage: 40,
              validItems: 0,
              filteredOut: 40
            }
          }
        }
      ]
    ])

    const result = await TestBaseDataGridStore.exposeFetchListParamsRows({
      startRow: 100,
      pageSize: 50,
      fetchPage: async pageStartRow => {
        requests.push(pageStartRow)
        const response = responsesByStartRow.get(pageStartRow)
        if (!response) {
          throw new Error(`Missing mock response for start row ${pageStartRow}`)
        }

        return {
          rows: Array.from({ length: response.rowsLength }, (_, index) => ({
            id: `${pageStartRow}-${index}`
          })),
          paginationMetadata: response.paginationMetadata
        }
      }
    })

    expect(requests).toEqual([100, 150, 200, 250, 300])
    expect(result.rows).toHaveLength(24)
    expect(result.totalRows).toBe(124)
  })
})
