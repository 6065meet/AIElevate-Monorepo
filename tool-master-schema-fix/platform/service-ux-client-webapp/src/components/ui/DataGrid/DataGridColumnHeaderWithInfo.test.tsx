// @vitest-environment happy-dom

import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  AllCommunityModule,
  type ColDef,
  ModuleRegistry
} from 'ag-grid-community'
import type { PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TestSelectors } from '@/library-common-resources/testing'
import ContextStores from '@/src/contexts/ContextStores'
import { createTestContext } from '@/src/test/createTestContext'
import { headerWithInfoColumn } from '@/src/utils/agGridHeaderInfoColumn'
import { DataGrid } from './DataGrid'
import { DataGridTestStore } from './DataGrid.test-utils'

// Real AG Grid (NOT mocked) so the test exercises the real header rendering
// and keyboard focus behaviour around the inner header component.
ModuleRegistry.registerModules([AllCommunityModule])

function Passthrough({ children }: PropsWithChildren) {
  return <>{children}</>
}

// Keep dark-mode deterministic so theme setup does not affect the test.
vi.mock('@/service-design-system', async importOriginal => {
  const actual =
    await importOriginal<typeof import('@/service-design-system')>()

  return {
    ...actual,
    useDarkMode: () => false
  }
})

// Keep Loader mocked so the real grid mounts immediately.
vi.mock('@/src/components/ui/Loader', () => ({
  Loader: ({ children }: Record<string, unknown>) => {
    if (typeof children === 'function') {
      return children({ isLoading: false, isError: false, error: null })
    }
    return children ?? null
  }
}))

// Keep locale generation mocked; translations are unrelated to header focus.
vi.mock('@/src/utils/agGridLocale', () => ({
  createAgGridGetLocaleText: () => () => ''
}))

// Keep theme/sidebar setup mocked; visual configuration is out of scope.
vi.mock('@/src/utils/agGridTheme', () => ({
  createAgGridColumnsSidebar: () => undefined,
  createAgGridTheme: () => undefined
}))

// Keep toolbar filters out so only the header content is under test.
vi.mock('./DataGridFilters', () => ({
  DataGridFilters: () => null
}))

// Keep the skeleton mocked to avoid loading markup around the real grid.
vi.mock('./DataGridSkeleton', () => ({
  DataGridSkeleton: () => null
}))

// Keep the no-rows overlay inert; empty-state UI is out of scope.
vi.mock('./DataGridNoRowsOverlay', () => ({
  DataGridNoRowsOverlay: Passthrough
}))

const INFO_TEST_ID_KEY = 'test-column-info'

describe('DataGridColumnHeaderWithInfo inside a real AG Grid header', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const renderGrid = async () => {
    const { rootStore } = testContext.createStores()
    const store = new DataGridTestStore(rootStore, {
      filterConfigs: [],
      rowModelType: 'clientSide'
    })

    const columnDefs: ColDef[] = [
      {
        field: 'id',
        sortable: true,
        headerName: 'Identifier',
        ...headerWithInfoColumn({
          infoContent: <span>Legend body</span>,
          infoTestIdKey: INFO_TEST_ID_KEY
        })
      },
      // Plain second column (header-only; rows carry no value for it) so tests
      // can assert where focus goes when Tab is handed back to AG Grid's
      // header navigation from the info button.
      {
        colId: 'name',
        sortable: true,
        headerName: 'Name'
      }
    ]

    render(
      <ContextStores.Provider value={rootStore}>
        <DataGrid store={store} createColumnDefinitions={() => columnDefs} />
      </ContextStores.Provider>
    )

    await act(async () => {
      store.setClientRows([{ id: 'alpha' }, { id: 'beta' }])
      await new Promise(resolve => setTimeout(resolve, 50))
    })

    const trigger = document.querySelector<HTMLButtonElement>(
      `[data-testid="${TestSelectors.webapp.ContextHelpSelectors.trigger}"][data-testid-key="${INFO_TEST_ID_KEY}"]`
    )

    if (!trigger) {
      throw new Error('Info tooltip trigger not rendered in the grid header')
    }

    return { store, trigger }
  }

  it('renders the info trigger as a tabbable button in the header', async () => {
    const { trigger } = await renderGrid()

    expect(trigger.tagName).toBe('BUTTON')
    // tabIndex 0 keeps the trigger in the natural tab order for keyboard users.
    expect(trigger.tabIndex).toBe(0)
    expect(trigger.closest('.ag-header-cell')).not.toBeNull()
  })

  it('reaches the info trigger when tabbing from the focused header cell', async () => {
    const { trigger } = await renderGrid()
    const user = userEvent.setup()

    const headerCell = trigger.closest<HTMLElement>('.ag-header-cell')

    if (!headerCell) {
      throw new Error('Header cell not found for the info column')
    }

    // AG Grid's roving header focus lands on the header cell first; Tab must
    // then reach the info button instead of being hijacked by the grid's
    // header navigation (suppressed via suppressHeaderKeyboardEvent for Tab).
    await act(async () => {
      headerCell.focus()
    })
    await user.keyboard('{Tab}')

    expect(document.activeElement).toBe(trigger)
  })

  it('hands Tab back to AG Grid when pressed on the info trigger', async () => {
    const { trigger } = await renderGrid()
    const user = userEvent.setup()

    await act(async () => {
      trigger.focus()
    })
    await user.keyboard('{Tab}')

    // Tab off the button must stay grid-managed (suppression is scoped to the
    // header cell wrapper only) so AG Grid's navigation — which can scroll
    // virtualized columns into view — moves focus to the next header cell
    // instead of the browser's tab order escaping the header row.
    const nameHeaderCell = document.querySelector<HTMLElement>(
      '.ag-header-cell[col-id="name"]'
    )

    if (!nameHeaderCell) {
      throw new Error('Header cell not found for the second column')
    }

    expect(document.activeElement).toBe(nameHeaderCell)
  })

  it('opens the tooltip on keyboard focus of the trigger', async () => {
    const { trigger } = await renderGrid()

    await act(async () => {
      trigger.focus()
    })

    expect(
      screen.getByTestId(TestSelectors.webapp.ContextHelpSelectors.tooltip)
    ).toBeTruthy()
  })

  it('does not toggle the column sort when the info trigger is clicked', async () => {
    const { trigger } = await renderGrid()
    const user = userEvent.setup()

    const headerCell = trigger.closest('.ag-header-cell')
    const sortBefore = headerCell?.getAttribute('aria-sort')

    await user.click(trigger)

    expect(headerCell?.getAttribute('aria-sort')).toBe(sortBefore)
    // The click still opens the tooltip.
    expect(
      screen.getByTestId(TestSelectors.webapp.ContextHelpSelectors.tooltip)
    ).toBeTruthy()
  })
})
