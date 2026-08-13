// @vitest-environment happy-dom

import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { DataGridFilterConfig } from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'
import { createTestContext } from '@/src/test/createTestContext'
import { DataGridTestStore } from './DataGrid.test-utils'
import { DataGridBasicPickerFilter } from './DataGridBasicPickerFilter'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'

const basicPickerSpy = vi.fn()

// Keep BasicPicker mocked so this unit test can inspect the options callback
// identity without depending on the full picker overlay implementation.
vi.mock('@/service-design-system', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/service-design-system')>()

  return {
    ...actual,
    BasicPicker: (props: Record<string, unknown>) => {
      basicPickerSpy(props)
      return null
    },
    LoadingSpinner: () => null
  }
})

describe('DataGridBasicPickerFilter', () => {
  const testContext = createTestContext()
  let rootStore: RootStore<TestEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    basicPickerSpy.mockClear()
  })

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

  it('keeps the dynamic options callback stable when renderOption identity changes', () => {
    const fetchOptions = vi
      .fn()
      .mockResolvedValue([{ label: 'Aetna', value: 'Aetna' }])

    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Payer'
      },
      fetchOptions
    }

    const store = createStore(config)

    const firstUiConfig: DataGridFilterUIConfig = {
      renderOption: value => value
    }

    const { rerender } = renderFilter(
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={firstUiConfig}
      />
    )

    const firstOptionsProp = basicPickerSpy.mock.lastCall?.[0]?.options

    const secondUiConfig: DataGridFilterUIConfig = {
      renderOption: value => value
    }

    rerender(
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={secondUiConfig}
      />
    )

    const secondOptionsProp = basicPickerSpy.mock.lastCall?.[0]?.options

    expect(firstOptionsProp).toBeTypeOf('function')
    expect(secondOptionsProp).toBe(firstOptionsProp)
  })

  it('does not rerender the picker when grid loading changes', async () => {
    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Payer'
      },
      staticOptions: [{ label: 'Aetna', value: 'Aetna' }]
    }

    const store = createStore(config)

    renderFilter(<DataGridBasicPickerFilter config={config} store={store} />)

    expect(basicPickerSpy).toHaveBeenCalledTimes(1)

    await act(async () => {
      store.setGridLoading(true)
      await Promise.resolve()
    })

    expect(basicPickerSpy).toHaveBeenCalledTimes(1)
  })

  it('forwards a custom BasicPicker className from the filter UI config', () => {
    const config: DataGridFilterConfig<string> = {
      filterKey: 'appealStatus',
      lang: {
        placeholder: 'Appeal Status',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Appeal Status'
      },
      staticOptions: [{ label: 'Approved', value: 'approved' }]
    }

    const store = createStore(config)

    renderFilter(
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={{ className: 'w-full' }}
      />
    )

    expect(basicPickerSpy.mock.lastCall?.[0]?.className).toBe('w-full')
  })

  it('seeds the picker with a resolved option for a selected value missing from the preloaded options', async () => {
    const fetchOptions = vi.fn().mockImplementation((searchTerm: string) => {
      if (searchTerm === '') {
        return Promise.resolve([{ label: 'Aetna', value: 'Aetna' }])
      }

      if (searchTerm === 'Cigna') {
        return Promise.resolve([{ label: 'Cigna', value: 'Cigna' }])
      }

      return Promise.resolve([])
    })

    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Payer'
      },
      fetchOptions
    }

    const store = createStore(config)
    store.setSelectedFilterValues('payerName', ['Cigna'])

    await act(async () => {
      renderFilter(<DataGridBasicPickerFilter config={config} store={store} />)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(fetchOptions).toHaveBeenCalledWith('Cigna')
    expect(basicPickerSpy.mock.lastCall?.[0]?.seedOptions).toEqual([
      { label: 'Cigna', value: 'Cigna' }
    ])
  })

  it('seeds a case-insensitive match using the canonical label, keyed by the selected (URL) casing', async () => {
    const fetchOptions = vi.fn().mockImplementation((searchTerm: string) => {
      if (searchTerm === '') return Promise.resolve([])

      if (searchTerm === 'AETNA') {
        return Promise.resolve([{ label: 'Aetna', value: 'Aetna' }])
      }

      return Promise.resolve([])
    })

    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Payer'
      },
      fetchOptions
    }

    const store = createStore(config)
    store.setSelectedFilterValues('payerName', ['AETNA'])

    await act(async () => {
      renderFilter(<DataGridBasicPickerFilter config={config} store={store} />)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(basicPickerSpy.mock.lastCall?.[0]?.seedOptions).toEqual([
      { label: 'Aetna', value: 'AETNA' }
    ])
  })

  it('falls back to the raw selected value as the label when no matching option is found', async () => {
    const fetchOptions = vi.fn().mockResolvedValue([])

    const config: DataGridFilterConfig<string> = {
      filterKey: 'payerName',
      lang: {
        placeholder: 'Payer',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Payer'
      },
      fetchOptions
    }

    const store = createStore(config)
    store.setSelectedFilterValues('payerName', ['No Such Payer'])

    await act(async () => {
      renderFilter(<DataGridBasicPickerFilter config={config} store={store} />)
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(basicPickerSpy.mock.lastCall?.[0]?.seedOptions).toEqual([
      { label: 'No Such Payer', value: 'No Such Payer' }
    ])
  })

  it('forwards a custom selected-tag variant resolver from the filter UI config', () => {
    const config: DataGridFilterConfig<string> = {
      filterKey: 'appealStatus',
      lang: {
        placeholder: 'Appeal Status',
        selectedCountLabel: 'selected',
        totalCountLabel: 'total',
        activeFilterLabel: 'Appeal Status'
      },
      staticOptions: [{ label: 'Approved', value: 'approved' }]
    }

    const store = createStore(config)

    const getTagVariant: NonNullable<
      DataGridFilterUIConfig['getTagVariant']
    > = () => 'success'

    renderFilter(
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={{ getTagVariant, triggerLabelMode: 'tags', tagShape: 'pill' }}
      />
    )

    expect(basicPickerSpy.mock.lastCall?.[0]?.getTagVariant).toBe(getTagVariant)
    expect(basicPickerSpy.mock.lastCall?.[0]?.triggerLabelMode).toBe('tags')
    expect(basicPickerSpy.mock.lastCall?.[0]?.tagShape).toBe('pill')
  })
})
