// @vitest-environment happy-dom

import { act, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { TestWrapper } from '@/src/test/TestWrapper'
import { DataGridTestStore } from './DataGrid.test-utils'
import { DataGridRecordsCount } from './DataGridRecordsCount'

type TestFilterKey = 'kind'

/**
 * The records-count label wording ("N results" when a filter/search is active,
 * otherwise "N total records") is driven by hasAnyActiveModifiers. On
 * client-side grids a filter/search change can leave the count unchanged, so the
 * wording must still re-commit when the active-modifier state flips.
 */
describe('DataGridRecordsCount wording follows active modifiers', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('flips wording on search/clear even when the count is unchanged', async () => {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore<TestFilterKey>(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide',
      showSearch: true
    })
    // Two rows that both contain "ap" so a search keeps the count at 2.
    store.setClientRows([{ id: 'apple' }, { id: 'apricot' }])

    const { container } = render(
      <DataGridRecordsCount store={store} debounceMs={10} />,
      { wrapper: TestWrapper }
    )
    const text = () => container.textContent ?? ''

    // No modifiers -> "total" wording.
    await waitFor(() => expect(text()).toMatch(/total/i))
    expect(store.totalRowCount).toBe(2)

    // Search that still matches every row: count stays 2, but a modifier is now
    // active, so the wording must switch to "results".
    act(() => store.setSearchInput('ap'))
    expect(store.totalRowCount).toBe(2)
    await waitFor(() => expect(text()).toMatch(/result/i))

    // Clearing the search (count still 2) must switch the wording back.
    act(() => store.setSearchInput(''))
    expect(store.totalRowCount).toBe(2)
    await waitFor(() => expect(text()).toMatch(/total/i))
  })
})
