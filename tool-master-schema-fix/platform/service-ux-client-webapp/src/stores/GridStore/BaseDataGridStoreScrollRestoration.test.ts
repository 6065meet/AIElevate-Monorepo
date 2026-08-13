import type { RowClassParams } from 'ag-grid-community'
import { reaction } from 'mobx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RootStore } from '@/src/stores/RootStore'
import { createTestContext } from '@/src/test/createTestContext'
import { BaseDataGridStore } from './BaseDataGridStore'
import type { BaseDataGridStoreConfig } from './baseDataGridStoreConfig'

type TestRow = {
  id: string
  payer: string
}

/**
 * Minimal concrete grid store, constructed with `new` so makeObservable has
 * run — every assertion here is about observable/computed behavior.
 */
class ScrollTestStore extends BaseDataGridStore<TestRow, string, string> {
  constructor(rootStore: RootStore) {
    const config: BaseDataGridStoreConfig<TestRow, string> = {
      gridName: 'scrollTestGrid',
      rowModelType: 'serverSide',
      searchPlaceholder: 'Search',
      searchAriaLabel: 'Search',
      filterConfigs: [
        {
          filterKey: 'payer',
          lang: {
            placeholder: 'Payer',
            selectedCountLabel: 'selected',
            totalCountLabel: 'payers',
            activeFilterLabel: 'Payer'
          },
          staticOptions: [
            { label: 'Aetna', value: 'Aetna' },
            { label: 'Cigna', value: 'Cigna' }
          ]
        },
        {
          filterKey: 'status',
          lang: {
            placeholder: 'Status',
            selectedCountLabel: 'selected',
            totalCountLabel: 'statuses',
            activeFilterLabel: 'Status'
          },
          staticOptions: [{ label: 'Denied', value: 'Denied' }]
        }
      ],
      createColumnDefinitions: () => [],
      getRowId: params => params.data.id,
      customEmptyMessage: { title: 'No rows' }
    }

    super(rootStore, config)
  }

  protected async fetchRows(): Promise<{ rows: TestRow[]; totalRows: number }> {
    return { rows: [], totalRows: 0 }
  }

  /** Applies a sort the way AG Grid's datasource does on each fetch. */
  applySortFromGrid(colId: string | undefined): void {
    this.updateSortModel(colId ? { colId, sort: 'asc' } : undefined)
  }
}

function rowClassParams(data: TestRow): RowClassParams<TestRow> {
  return { data } as unknown as RowClassParams<TestRow>
}

describe('BaseDataGridStore scroll restoration', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  /**
   * Builds a store against a fresh RootStore. Called per test so no state
   * leaks between them.
   */
  function createStore(): ScrollTestStore {
    const { rootStore } = testContext.createStores()

    return new ScrollTestStore(rootStore)
  }

  describe('viewSignature', () => {
    it('is stable across reads when nothing changed', () => {
      const store = createStore()
      expect(store.viewSignature).toBe(store.viewSignature)
    })

    it('changes when a filter is applied', () => {
      const store = createStore()
      const before = store.viewSignature

      store.setSelectedFilterValues('payer', ['Aetna'])

      expect(store.viewSignature).not.toBe(before)
    })

    it('changes when the search term changes', () => {
      const store = createStore()
      const before = store.viewSignature

      store.setSearchInput('aetna')

      expect(store.viewSignature).not.toBe(before)
    })

    it('changes when the sort changes', () => {
      const store = createStore()
      const before = store.viewSignature

      store.applySortFromGrid('payer')

      expect(store.viewSignature).not.toBe(before)
    })

    it('returns to the earlier value when a change is undone', () => {
      const store = createStore()
      const before = store.viewSignature

      store.setSelectedFilterValues('payer', ['Aetna'])
      store.setSelectedFilterValues('payer', [])

      expect(store.viewSignature).toBe(before)
    })

    // Guards the key-sorting in the signature: the same two filters applied in
    // a different order are the same view and must not look like a new one.
    it('does not depend on the order filters were applied in', () => {
      const store = createStore()
      store.setSelectedFilterValues('payer', ['Aetna'])
      store.setSelectedFilterValues('status', ['Denied'])
      const payerFirst = store.viewSignature

      const { rootStore } = testContext.createStores()
      const other = new ScrollTestStore(rootStore)
      other.setSelectedFilterValues('status', ['Denied'])
      other.setSelectedFilterValues('payer', ['Aetna'])

      expect(other.viewSignature).toBe(payerFirst)
    })
  })

  describe('remembering a position', () => {
    it('remembers the row against the view it was captured in', () => {
      const store = createStore()
      store.rememberScrollPosition(40)

      expect(store.rememberedScrollRowIndex).toBe(40)
    })

    it('keeps the position across the clearing DataGrid does on mount', () => {
      const store = createStore()
      store.rememberScrollPosition(40)

      store.clearPageCache()
      store.clearSearchInput()

      expect(store.rememberedScrollRowIndex).toBe(40)
    })

    // No explicit invalidation hooks are needed anywhere: a changed view
    // simply looks up a different key and finds nothing.
    it('finds nothing under a different view', () => {
      const store = createStore()
      store.rememberScrollPosition(40)

      store.setSelectedFilterValues('payer', ['Aetna'])

      expect(store.rememberedScrollRowIndex).toBeNull()
    })

    // The reason positions are keyed per view rather than kept in one slot.
    // A grid arriving on a URL with no filter params briefly reports the
    // unfiltered view (applyUrlState, AI-14339) and captures row 0 against
    // it; with a single slot that wiped the filtered position for good.
    it('survives another view capturing over the top of it', () => {
      const store = createStore()
      store.setSelectedFilterValues('payer', ['Aetna'])
      store.rememberScrollPosition(40)

      // The grid briefly reverts to the unfiltered view and captures there.
      store.setSelectedFilterValues('payer', [])
      store.rememberScrollPosition(0)

      // Back to the filtered view: the original position is still there.
      store.setSelectedFilterValues('payer', ['Aetna'])
      expect(store.rememberedScrollRowIndex).toBe(40)
    })

    it('keeps a position per view, so moving between filters and back works', () => {
      const store = createStore()
      store.setSelectedFilterValues('payer', ['Aetna'])
      store.rememberScrollPosition(40)

      store.setSelectedFilterValues('payer', ['Cigna'])
      store.rememberScrollPosition(120)

      store.setSelectedFilterValues('payer', ['Aetna'])
      expect(store.rememberedScrollRowIndex).toBe(40)

      store.setSelectedFilterValues('payer', ['Cigna'])
      expect(store.rememberedScrollRowIndex).toBe(120)
    })

    it('caps how many views it remembers, evicting least-recently-used', () => {
      const store = createStore()
      // Six distinct views, one more than the cap.
      const searches = ['a', 'b', 'c', 'd', 'e', 'f']
      for (const [index, search] of searches.entries()) {
        store.setSearchInput(search)
        store.rememberScrollPosition(index + 1)
      }

      // The oldest ('a') has been evicted; the rest survive.
      store.setSearchInput('a')
      expect(store.rememberedScrollRowIndex).toBeNull()

      store.setSearchInput('b')
      expect(store.rememberedScrollRowIndex).toBe(2)

      store.setSearchInput('f')
      expect(store.rememberedScrollRowIndex).toBe(6)
    })

    it('treats re-capturing a view as recent use', () => {
      const store = createStore()
      const searches = ['a', 'b', 'c', 'd', 'e']
      for (const [index, search] of searches.entries()) {
        store.setSearchInput(search)
        store.rememberScrollPosition(index + 1)
      }

      // Touch the oldest so it is no longer the eviction candidate.
      store.setSearchInput('a')
      store.rememberScrollPosition(99)

      // Overflow by one: 'b' should go instead of 'a'.
      store.setSearchInput('f')
      store.rememberScrollPosition(6)

      store.setSearchInput('a')
      expect(store.rememberedScrollRowIndex).toBe(99)

      store.setSearchInput('b')
      expect(store.rememberedScrollRowIndex).toBeNull()
    })

    it('can be cleared explicitly', () => {
      const store = createStore()
      store.rememberScrollPosition(40)

      store.clearRememberedScrollPositions()

      expect(store.rememberedScrollRowIndex).toBeNull()
    })

    // Written on every scroll frame, so it must not wake observers.
    it('does not notify observers, since nothing renders from it', () => {
      const store = createStore()
      const onChange = vi.fn()
      const dispose = reaction(() => store.rememberedScrollRowIndex, onChange)

      store.rememberScrollPosition(40)

      expect(onChange).not.toHaveBeenCalled()
      dispose()
    })
  })

  describe('last-clicked row highlight', () => {
    const rowA: TestRow = { id: 'row-a', payer: 'Aetna' }
    const rowB: TestRow = { id: 'row-b', payer: 'Cigna' }

    it('matches only the clicked row', () => {
      const store = createStore()
      store.setLastClickedRow(rowA)

      expect(store.lastClickedRowId).toBe('row-a')
      expect(store.isLastClickedRow(rowClassParams(rowA))).toBe(true)
      expect(store.isLastClickedRow(rowClassParams(rowB))).toBe(false)
    })

    it('matches nothing before a row is clicked', () => {
      const store = createStore()
      expect(store.isLastClickedRow(rowClassParams(rowA))).toBe(false)
    })

    it('ignores a row with no usable id rather than matching every id-less row', () => {
      const store = createStore()
      store.setLastClickedRow({ id: '   ', payer: 'Aetna' })

      expect(store.lastClickedRowId).toBeNull()
      expect(
        store.isLastClickedRow(rowClassParams({ id: '', payer: 'x' }))
      ).toBe(false)
    })

    // Regression guard: isLastClickedRow must read the observable at compute
    // time. Read it only inside the returned closure and the computed never
    // invalidates, so AG Grid never re-evaluates the class on a live grid.
    it('notifies observers when the highlight moves', () => {
      const store = createStore()
      const onChange = vi.fn()
      const dispose = reaction(() => store.isLastClickedRow, onChange)

      store.setLastClickedRow(rowA)
      expect(onChange).toHaveBeenCalledTimes(1)

      store.setLastClickedRow(rowB)
      expect(onChange).toHaveBeenCalledTimes(2)

      store.clearLastClickedRow()
      expect(onChange).toHaveBeenCalledTimes(3)

      dispose()
    })
  })
})
