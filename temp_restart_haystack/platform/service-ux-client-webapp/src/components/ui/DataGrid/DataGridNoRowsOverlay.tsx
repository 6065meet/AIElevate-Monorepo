import type { INoRowsOverlayParams } from 'ag-grid-community'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import type { EmptyStateMessage } from '@/src/stores/GridStore/types'

interface DataGridNoRowsOverlayParams<TData> extends INoRowsOverlayParams {
  store: TData extends object ? BaseDataGridStore<TData> : never
  translations: {
    noData: string
    tryRemovingFilters: string
  }
  customEmptyMessage?: EmptyStateMessage
}

/**
 * AG Grid overlay component for DataGrid that shows different messages based on filter state.
 *
 * Title is always the "no data" label (or the custom empty message title) so the
 * heading stays consistent whether or not filters are active.
 *
 * - Filters active: title + "Try adjusting your search or filters" hint
 * - No filters + customEmptyMessage: title + optional custom description
 * - No filters, no customEmptyMessage: title only
 *
 * This is a class-based component that AG Grid can instantiate.
 */
// biome-ignore lint/suspicious/noExplicitAny: AG Grid requires any for generic overlay components
export class DataGridNoRowsOverlay<TData = any> {
  private eGui: HTMLElement
  private fadeInTimeoutId: ReturnType<typeof globalThis.setTimeout> | null =
    null

  constructor() {
    // Initialize eGui immediately to ensure it's always defined
    this.eGui = document.createElement('div')
    this.eGui.setAttribute('role', 'status')
  }

  init(params: DataGridNoRowsOverlayParams<TData>) {
    const { store, translations, customEmptyMessage } = params

    if (this.fadeInTimeoutId !== null) {
      globalThis.clearTimeout(this.fadeInTimeoutId)
      this.fadeInTimeoutId = null
    }

    // Clear any previously rendered content to prevent accumulation if init is called more than once
    this.eGui.replaceChildren()
    // Keep the live region hidden from assistive tech until the delayed reveal.
    this.eGui.setAttribute('aria-hidden', 'true')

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
    this.eGui.style.opacity = '0'
    this.eGui.style.transition = 'opacity 180ms ease'

    const container = document.createElement('div')
    container.className = 'text-center space-y-4'

    // Resolve the title: always use the same heading regardless of filter state
    const titleText = customEmptyMessage?.title ?? translations.noData
    this.eGui.setAttribute('aria-label', titleText)

    const title = document.createElement('p')
    title.className =
      'text-lg font-bold leading-[150%] text-[var(--tokens-nav-text-sub)]'
    title.textContent = titleText
    container.appendChild(title)

    if (hasActiveFilters) {
      // When filters are active show the standard "Try adjusting…" hint
      const hint = document.createElement('p')
      hint.className = 'text-sm text-neutral-400 dark:text-neutral-500'
      hint.textContent = translations.tryRemovingFilters
      container.appendChild(hint)
    } else if (customEmptyMessage?.description) {
      // No filters: show the custom description when provided
      const description = document.createElement('p')
      description.className = 'text-sm text-neutral-400 dark:text-neutral-500'
      description.textContent = customEmptyMessage.description
      container.appendChild(description)
    }

    this.eGui.appendChild(container)

    // Intentionally delay and fade in the empty-state overlay so brief AG Grid
    // no-rows transitions during load/filter handoff don't flash the wrong message.
    this.fadeInTimeoutId = globalThis.setTimeout(() => {
      this.eGui.removeAttribute('aria-hidden')
      this.eGui.style.opacity = '1'
      this.fadeInTimeoutId = null
    }, 200)
  }

  getGui() {
    return this.eGui
  }

  destroy() {
    if (this.fadeInTimeoutId !== null) {
      globalThis.clearTimeout(this.fadeInTimeoutId)
      this.fadeInTimeoutId = null
    }

    this.eGui.setAttribute('aria-hidden', 'true')
  }
}
