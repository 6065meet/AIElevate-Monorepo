import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { LoadingAnimation } from '@/service-design-system'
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
    // Track the debounced count separately from the store's immediate count
    const [debouncedCount, setDebouncedCount] = useState(store.totalRowCount)
    const [debouncedLabel, setDebouncedLabel] = useState(
      store.formatTotalRecordsLabel
    )
    const [isVisible, setIsVisible] = useState(false)

    // Debounce updates to the displayed count
    useEffect(() => {
      const timer = setTimeout(() => {
        setDebouncedCount(store.totalRowCount)
        setDebouncedLabel(store.formatTotalRecordsLabel)
      }, debounceMs)

      return () => clearTimeout(timer)
    }, [store.totalRowCount, store.formatTotalRecordsLabel, debounceMs])

    // Trigger fade-in when transitioning from loading to showing count
    useEffect(() => {
      if (!store.isReloadingFromFilterChange && debouncedCount > 0) {
        // Start invisible
        setIsVisible(false)
        // Fade in after a frame
        requestAnimationFrame(() => {
          setIsVisible(true)
        })
      } else {
        // Reset visibility when loading starts
        setIsVisible(false)
      }
    }, [store.isReloadingFromFilterChange, debouncedCount])

    // Show loading animation when actively reloading from filter changes
    if (store.isReloadingFromFilterChange) {
      return <LoadingAnimation width="24px" className="-translate-y-[3px]" />
    }

    // Show debounced count if greater than 0
    if (debouncedCount > 0) {
      return (
        <span
          className={`text-sm text-muted-foreground transition-opacity duration-300 ${
            isVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {debouncedLabel}
        </span>
      )
    }

    return null
  }
)
