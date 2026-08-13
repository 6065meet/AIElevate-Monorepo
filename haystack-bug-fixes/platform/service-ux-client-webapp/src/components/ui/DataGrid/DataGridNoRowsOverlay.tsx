import type { INoRowsOverlayParams } from 'ag-grid-community'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import type { EmptyStateMessage } from '@/src/stores/GridStore/types'

interface DataGridNoRowsOverlayParams<TData> extends INoRowsOverlayParams {
  store: TData extends object ? BaseDataGridStore<TData> : never
  translations: {
    noData: string
    noResultsFound: string
    tryRemovingFilters: string
  }
  customEmptyMessage?: EmptyStateMessage
}

/**
 * AG Grid overlay component for DataGrid that shows different messages based on filter state
 * - If filters are active: suggests removing filters
 * - If no filters are active and customEmptyMessage provided: shows custom message
 * - If no filters are active and no custom message: shows generic no data message
 *
 * This is a class-based component that AG Grid can instantiate
 */
// biome-ignore lint/suspicious/noExplicitAny: AG Grid requires any for generic overlay components
export class DataGridNoRowsOverlay<TData = any> {
  private eGui: HTMLElement

  constructor() {
    // Initialize eGui immediately to ensure it's always defined
    this.eGui = document.createElement('div')
    this.eGui.setAttribute('role', 'status')
  }

  init(params: DataGridNoRowsOverlayParams<TData>) {
    const { store, translations, customEmptyMessage } = params

    // Clear any previously rendered content to prevent accumulation if init is called more than once
    this.eGui.replaceChildren()

    // Check if any filters are active
    const hasSearchInput = store.searchInput.trim().length > 0
    let hasSelectedFilters = false
    for (const key in store.selectedFilters) {
      const filterValue = store.selectedFilters[key]
      if (filterValue && filterValue.length > 0) {
        hasSelectedFilters = true
        break
      }
    }
    const hasActiveFilters = hasSearchInput || hasSelectedFilters

    this.eGui.className =
      'flex items-center justify-center h-full text-neutral-500 dark:text-neutral-400'

    const container = document.createElement('div')
    container.className = 'text-center space-y-2'

    // Use custom message when no filters are active and a custom message is provided
    if (!hasActiveFilters && customEmptyMessage) {
      this.eGui.setAttribute('aria-label', customEmptyMessage.title)

      const title = document.createElement('p')
      title.className = 'text-base font-medium'
      title.textContent = customEmptyMessage.title
      container.appendChild(title)

      if (customEmptyMessage.description) {
        const description = document.createElement('p')
        description.className = 'text-sm text-neutral-400 dark:text-neutral-500'
        description.textContent = customEmptyMessage.description
        container.appendChild(description)
      }
    } else {
      // Use default messages
      this.eGui.setAttribute(
        'aria-label',
        hasActiveFilters ? translations.noResultsFound : translations.noData
      )

      const title = document.createElement('p')
      title.className = 'text-base font-medium'
      title.textContent = hasActiveFilters
        ? translations.noResultsFound
        : translations.noData
      container.appendChild(title)

      if (hasActiveFilters) {
        const hint = document.createElement('p')
        hint.className = 'text-sm text-neutral-400 dark:text-neutral-500'
        hint.textContent = translations.tryRemovingFilters
        container.appendChild(hint)
      }
    }

    this.eGui.appendChild(container)
  }

  getGui() {
    return this.eGui
  }

  destroy() {
    // No cleanup needed for plain DOM elements
  }
}
