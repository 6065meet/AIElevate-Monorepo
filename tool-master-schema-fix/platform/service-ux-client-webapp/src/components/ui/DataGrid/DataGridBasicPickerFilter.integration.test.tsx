// @vitest-environment happy-dom

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { runInAction } from 'mobx'
import type { ReactElement } from 'react'
import { act, useRef, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BasicPicker } from '@/service-design-system'
import { PickerSelectors } from '@/service-design-system/selectors/components'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { DataGridFilterConfig } from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGridTestStore } from './DataGrid.test-utils'
import { DataGridBasicPickerFilter } from './DataGridBasicPickerFilter'

class MockResizeObserver {
  observe() {}

  unobserve() {}

  disconnect() {}
}

class MockIntersectionObserver {
  observe() {}

  unobserve() {}

  disconnect() {}

  takeRecords(): IntersectionObserverEntry[] {
    return []
  }

  root = null
  rootMargin = '0px'
  scrollMargin = '0px'
  thresholds = []
}

const mockRequestAnimationFrame: typeof requestAnimationFrame = callback => {
  callback(0)
  return 0
}

const mockCancelAnimationFrame: typeof cancelAnimationFrame = () => {}

describe('DataGridBasicPickerFilter integration', () => {
  const testContext = createTestContext()
  let rootStore: RootStore<TestEnvironment>

  let originalResizeObserver: typeof globalThis.ResizeObserver
  let originalIntersectionObserver: typeof globalThis.IntersectionObserver
  let originalRequestAnimationFrame: typeof globalThis.requestAnimationFrame
  let originalCancelAnimationFrame: typeof globalThis.cancelAnimationFrame

  function createStore(
    config: DataGridFilterConfig<string>
  ): DataGridTestStore<string> {
    rootStore = testContext.createStores().rootStore
    const store = new DataGridTestStore(rootStore, {
      filterConfigs: [config],
      rowModelType: 'clientSide'
    })

    store.setFiltersLoaded()
    store.setGridLoading(false)

    return store
  }

  function renderFilter(ui: ReactElement) {
    return render(ui, {
      wrapper: ({ children }) => (
        <ContextStores.Provider value={rootStore}>
          {children}
        </ContextStores.Provider>
      )
    })
  }

  beforeEach(() => {
    testContext.restoreAll()

    originalResizeObserver = globalThis.ResizeObserver
    originalIntersectionObserver = globalThis.IntersectionObserver
    originalRequestAnimationFrame = globalThis.requestAnimationFrame
    originalCancelAnimationFrame = globalThis.cancelAnimationFrame

    globalThis.ResizeObserver = MockResizeObserver
    globalThis.IntersectionObserver = MockIntersectionObserver
    globalThis.requestAnimationFrame = mockRequestAnimationFrame
    globalThis.cancelAnimationFrame = mockCancelAnimationFrame
  })

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver
    globalThis.IntersectionObserver = originalIntersectionObserver
    globalThis.requestAnimationFrame = originalRequestAnimationFrame
    globalThis.cancelAnimationFrame = originalCancelAnimationFrame
  })

  it('loads the next page when the user scrolls the open picker list', async () => {
    const fetchOptions = vi.fn(async (_searchTerm: string, page?: number) => {
      if ((page ?? 0) === 0) {
        return {
          items: [{ label: 'Aetna', value: 'Aetna' }],
          hasMore: true,
          totalCount: 2
        }
      }

      return {
        items: [{ label: 'Blue Shield', value: 'Blue Shield' }],
        hasMore: false,
        totalCount: 2
      }
    })

    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: ({ count }) => `${count} payers`,
        activeFilterLabel: 'Payer'
      },
      fetchOptions
    }

    const store = createStore(config)

    renderFilter(<DataGridBasicPickerFilter config={config} store={store} />)

    await waitFor(() => {
      expect(
        fetchOptions.mock.calls.some(
          ([searchTerm, page]) => searchTerm === '' && page === 0
        )
      ).toBe(true)
    })

    await act(async () => {
      fireEvent.click(screen.getByTestId(PickerSelectors.button))
      await Promise.resolve()
    })

    await screen.findByTestId(PickerSelectors.dialog)
    await screen.findByText('Aetna')
    await screen.findByText('1/2 payers')
    await screen.findByTestId(PickerSelectors.loadingMore)

    const optionsContainer = screen.getByTestId(PickerSelectors.options)

    await act(async () => {
      fireEvent.scroll(optionsContainer)
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(
        fetchOptions.mock.calls.some(
          ([searchTerm, page]) => searchTerm === '' && page === 1
        )
      ).toBe(true)
    })

    await screen.findByText('Blue Shield')
    await screen.findByText('2 payers')
  })

  it('debounces immediate filter application so rapid clicks collapse into one update', async () => {
    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: ({ count }) => `${count} payers`,
        activeFilterLabel: 'Payer'
      },
      staticOptions: [
        { value: 'Aetna', label: 'Aetna' },
        { value: 'Blue Shield', label: 'Blue Shield' }
      ]
    }

    const store = createStore(config)
    const setSelectedFilterValues = vi.spyOn(store, 'setSelectedFilterValues')

    renderFilter(
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={{ immediateChangeDebounceMs: 100 }}
      />
    )

    const trigger = screen.getByTestId(PickerSelectors.button)

    await act(async () => {
      fireEvent.click(trigger)
      await Promise.resolve()
    })

    const aetnaOption = await screen.findByText('Aetna')
    const blueShieldOption = await screen.findByText('Blue Shield')

    vi.useRealTimers()
    vi.useFakeTimers()

    try {
      await act(async () => {
        fireEvent.click(aetnaOption)
        await Promise.resolve()
      })

      await act(async () => {
        fireEvent.click(blueShieldOption)
        await Promise.resolve()
      })

      expect(setSelectedFilterValues).not.toHaveBeenCalled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(99)
      })

      expect(setSelectedFilterValues).not.toHaveBeenCalled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1)
      })

      expect(setSelectedFilterValues).toHaveBeenCalledTimes(1)
      expect(setSelectedFilterValues).toHaveBeenCalledWith('payerName', [
        'Aetna',
        'Blue Shield'
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the open picker selection when a stale controlled value arrives from the previous debounced change', async () => {
    function ControlledBasicPickerHarness() {
      const [selectedIds, setSelectedIds] = useState<string[]>([])
      const timeoutsRef = useRef<Array<ReturnType<typeof setTimeout>>>([])

      const scheduleSelectedIdsUpdate = (nextSelectedIds: string[]) => {
        const timeout = setTimeout(() => {
          setSelectedIds(nextSelectedIds)
          timeoutsRef.current = timeoutsRef.current.filter(
            currentTimeout => currentTimeout !== timeout
          )
        }, 50)

        timeoutsRef.current.push(timeout)
      }

      return (
        <BasicPicker
          options={[
            { value: 'Aetna', label: 'Aetna' },
            { value: 'Blue Shield', label: 'Blue Shield' }
          ]}
          optionKey="value"
          optionLabel="label"
          selectedIds={selectedIds}
          selectedCountLabel="selected"
          totalCountLabel="payers"
          immediateChangeDebounceMs={100}
          onChange={selectedItems => {
            scheduleSelectedIdsUpdate(
              selectedItems.flatMap(item => {
                const value = item.value

                return typeof value === 'string' ? [value] : []
              })
            )
          }}
        />
      )
    }

    render(<ControlledBasicPickerHarness />)

    const trigger = screen.getByTestId(PickerSelectors.button)

    await act(async () => {
      fireEvent.click(trigger)
      await Promise.resolve()
    })

    const aetnaOption = await screen.findByText('Aetna')
    const blueShieldOption = await screen.findByText('Blue Shield')

    vi.useRealTimers()
    vi.useFakeTimers()

    try {
      await act(async () => {
        fireEvent.click(aetnaOption)
        await Promise.resolve()
      })

      await act(async () => {
        await vi.advanceTimersByTimeAsync(100)
      })

      await act(async () => {
        fireEvent.click(blueShieldOption)
        await Promise.resolve()
      })

      expect(screen.getByText('2 selected')).toBeTruthy()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(50)
      })

      expect(screen.getByText('2 selected')).toBeTruthy()
      expect(screen.getByText('Blue Shield')).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the open filter selection authoritative when store-backed ids change before the next debounced apply', async () => {
    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: ({ count }) => `${count} payers`,
        activeFilterLabel: 'Payer'
      },
      staticOptions: [
        { value: 'Aetna', label: 'Aetna' },
        { value: 'Blue Shield', label: 'Blue Shield' }
      ]
    }

    const store = createStore(config)

    store.setSelectedFilterValues('payerName', ['Aetna'])

    const setSelectedFilterValues = vi.spyOn(store, 'setSelectedFilterValues')
    setSelectedFilterValues.mockClear()

    renderFilter(
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={{
          immediateChangeDebounceMs: 100,
          renderTriggerLabel: ({ selectedIds, placeholderText }) => {
            return selectedIds.length > 0
              ? selectedIds.join(', ')
              : placeholderText
          }
        }}
      />
    )

    const trigger = screen.getByTestId(PickerSelectors.button)

    await act(async () => {
      fireEvent.click(trigger)
      await Promise.resolve()
    })

    expect(trigger.textContent).toContain('Aetna')

    await act(async () => {
      runInAction(() => {
        store.selectedFilters.payerName = []
      })

      await Promise.resolve()
    })

    expect(trigger.textContent).toContain('Aetna')

    const blueShieldOption = await screen.findByText('Blue Shield')

    vi.useRealTimers()
    vi.useFakeTimers()

    try {
      await act(async () => {
        fireEvent.click(blueShieldOption)
        await Promise.resolve()
      })

      expect(trigger.textContent).toContain('Aetna, Blue Shield')
      expect(setSelectedFilterValues).not.toHaveBeenCalled()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(100)
      })

      expect(setSelectedFilterValues).toHaveBeenCalledTimes(1)
      expect(setSelectedFilterValues).toHaveBeenCalledWith('payerName', [
        'Aetna',
        'Blue Shield'
      ])
    } finally {
      vi.useRealTimers()
    }
  })
})
