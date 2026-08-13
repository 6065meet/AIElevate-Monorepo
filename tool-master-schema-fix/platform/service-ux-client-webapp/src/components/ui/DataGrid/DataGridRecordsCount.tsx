import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { LoadingSpinner } from '@/service-design-system'
import type { BaseDataGridStore, BaseUrlState } from '@/src/stores/GridStore'

interface DataGridRecordsCountProps<
  TEntity extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
> {
  /**
   * The store managing grid state
   */
  store: BaseDataGridStore<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >
  /**
   * Debounce delay in milliseconds (default: 200ms)
   */
  debounceMs?: number
}

/**
 * Displays the total records count with debounced updates
 * Shows count in all cases (with or without filters/search/sort)
 * This prevents the count from flickering rapidly during filter changes
 */
export const DataGridRecordsCount = observer(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string,
    TUrlState extends
      BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
  >({
    store,
    debounceMs = 200
  }: DataGridRecordsCountProps<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >) => {
    // Committed display values — only updated once a fetch cycle fully settles.
    // Initialized to 0/"" so nothing shows before the first real load completes.
    const [displayCount, setDisplayCount] = useState(0)
    const [displayLabel, setDisplayLabel] = useState('')
    const [isVisible, setIsVisible] = useState(false)

    // For client-side grids, whether any filter/search is active. Used to
    // re-commit the label wording when modifiers change without changing the
    // count (see the effect deps below). Always false for server-side grids.
    const clientSideHasModifiers =
      store.rowModelType === 'clientSide' && store.hasAnyActiveModifiers

    useEffect(() => {
      // Wait for the first real fetch to complete before showing anything.
      // AG Grid fires modelUpdated with serverSideInitialRowCount (= page size)
      // before data arrives, so gating on isInitialLoadComplete prevents that
      // placeholder value from ever reaching the display.
      if (!store.isInitialLoadComplete) return

      // While a reload is in progress, hide the stale count and cancel any
      // pending update (via cleanup). This ensures the old value is already
      // invisible before the loader mounts, so it can never flash back into
      // view the instant the loader unmounts.
      if (store.isReloadingFromFilterChange) {
        setIsVisible(false)
        return
      }

      // Schedule commit of the settled values. formatTotalRecordsLabel is read
      // inside the callback rather than in the deps so that the label changing
      // alone (e.g. "records" → "results" when the user starts typing, before
      // the reload starts) does not trigger a premature display update.
      let rafId: number
      const timer = setTimeout(() => {
        setDisplayCount(store.totalRowCount)
        setDisplayLabel(store.formatTotalRecordsLabel)
        setIsVisible(false)
        rafId = requestAnimationFrame(() => setIsVisible(true))
      }, debounceMs)

      return () => {
        clearTimeout(timer)
        cancelAnimationFrame(rafId)
      }
    }, [
      store.totalRowCount,
      store.isInitialLoadComplete,
      store.isReloadingFromFilterChange,
      // Re-commit the wording when the active-modifier state flips on a
      // client-side grid (count alone may not change). See definition above.
      clientSideHasModifiers,
      debounceMs
    ])

    // Don't display anything until the first page has loaded
    if (!store.isInitialLoadComplete) {
      return null
    }

    // Show loading animation when actively reloading from filter changes
    if (store.isReloadingFromFilterChange) {
      return <LoadingSpinner width="24px" className="-translate-y-[3px]" />
    }

    // Show committed count if greater than 0
    if (displayCount > 0) {
      return (
        <span
          className={`text-sm text-token-base-text-50 transition-opacity duration-300 ${
            isVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {displayLabel}
        </span>
      )
    }

    return null
  }
)
