import { observer } from 'mobx-react-lite'
import { useCallback, useState } from 'react'
import { BasicPicker, LoadingAnimation } from '@/service-design-system'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BaseDataGridStore,
  DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'
import {
  applyRenderOption,
  resolveLang,
  toLangCallback
} from './DataGridFilterUtils'

export const DataGridBasicPickerFilter = observer(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string,
    TUrlState extends
      BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
  >({
    config,
    store,
    uiConfig
  }: {
    config: DataGridFilterConfig<TFilterKey>
    store: BaseDataGridStore<
      TEntity,
      TColumnId,
      TSortableColumnId,
      TFilterKey,
      TUrlState
    >
    uiConfig?: DataGridFilterUIConfig
  }) => {
    const { toast } = useToast()
    const { t } = useTypedI18n()

    // Create search function with stable reference using useCallback pattern
    // This prevents flickering when selecting items from the list
    const searchOptions = useCallback(
      async (
        searchTerm: string,
        page?: number
      ): Promise<
        | Array<Record<string, unknown>>
        | {
            items: Array<Record<string, unknown>>
            hasMore: boolean
          }
      > => {
        // Use static options if provided
        if (config.staticOptions) {
          const filteredOptions = config.staticOptions.filter(opt =>
            opt.label.toLowerCase().includes(searchTerm.toLowerCase())
          )

          return applyRenderOption(filteredOptions, uiConfig?.renderOption)
        }

        // Otherwise fetch from server
        if (config.fetchOptions) {
          try {
            const options = await config.fetchOptions(searchTerm, page)

            // Check if result is paginated
            const isPaginated =
              !Array.isArray(options) &&
              typeof options === 'object' &&
              'items' in options &&
              'hasMore' in options

            // Get the items array
            const items = isPaginated ? options.items : options

            // Apply custom rendering if provided
            const renderedOptions = applyRenderOption(
              items,
              uiConfig?.renderOption
            )

            // Return with pagination info if applicable
            if (isPaginated) {
              return {
                items: renderedOptions,
                hasMore: options.hasMore
              }
            }

            return renderedOptions
          } catch (error) {
            store.logger.error('Failed to fetch filter options:', error)
            toast({
              title: t('common.errors.fetchFilterOptions.title'),
              description: t('common.errors.fetchFilterOptions.description'),
              variant: 'destructive'
            })
            return []
          }
        }

        return []
      },
      [
        config.staticOptions,
        config.fetchOptions,
        uiConfig?.renderOption,
        toast,
        t,
        store.logger
      ]
    ) as (
      searchTerm: string,
      page?: number
    ) =>
      | Array<Record<string, unknown>>
      | Promise<Array<Record<string, unknown>>>
      | Promise<{
          items: Array<Record<string, unknown>>
          hasMore: boolean
        }>

    // Track whether async options have been fetched at least once.
    // Start as true when there are async options so we can keep the picker
    // disabled and show a loading indicator in the trigger label during the
    // initial preload, avoiding a flash of raw IDs in the trigger label.
    const [isPreloading, setIsPreloading] = useState(!!config.fetchOptions)

    const wrappedSearchOptions = useCallback(
      (searchTerm: string, page?: number) => {
        const result = searchOptions(searchTerm, page)
        if (result instanceof Promise) {
          return result.finally(() => setIsPreloading(false))
        }
        setIsPreloading(false)
        return result
      },
      [searchOptions]
    )

    const selectedIds = store.selectedFilters[config.filterKey] ?? []
    const placeholderText = resolveLang(config.lang.placeholder)

    return (
      <BasicPicker
        key={config.filterKey}
        isHighlighted={selectedIds.length > 0}
        size="sm"
        options={wrappedSearchOptions}
        optionKey="value"
        optionLabel="label"
        placeholder={placeholderText}
        aria-label={placeholderText}
        // Disable during the initial async preload to prevent interaction
        // and avoid a flash of raw IDs before option names are resolved
        isDisabled={
          store.gridLoader.isLoading ||
          (isPreloading && selectedIds.length === 1)
        }
        // Preload options for async filters so selected items have labels on mount
        preloadOptions={!!config.fetchOptions}
        // Pass the filter cache key to automatically invalidate cached options when data changes
        cacheKey={store.filterCacheKey}
        // Apply custom trigger label max width if provided
        triggerLabelMaxWidth={uiConfig?.triggerLabelMaxWidth}
        // Apply custom popover width if provided
        popoverWidth={uiConfig?.popoverWidth}
        selectedCountLabel={toLangCallback(config.lang.selectedCountLabel)}
        totalCountLabel={toLangCallback(config.lang.totalCountLabel)}
        renderTriggerLabel={({ selectedItems }) => {
          // Get the label from the first selected item
          // Priority: custom renderLabel > selectedItems label
          let firstLabel = ''
          if (selectedIds.length > 0) {
            if (uiConfig?.renderLabel && selectedItems.length > 0) {
              // Use custom label renderer if provided
              const firstItem = selectedItems[0]
              // Use stringLabel if available (set when renderOption is used), otherwise fall back to label
              const originalLabel =
                (firstItem as { stringLabel?: string }).stringLabel ??
                (typeof firstItem?.label === 'string' ? firstItem.label : '')
              firstLabel = uiConfig.renderLabel(selectedIds[0], originalLabel)
            } else if (selectedItems.length > 0) {
              const firstItem = selectedItems[0]
              firstLabel =
                (firstItem as { stringLabel?: string }).stringLabel ??
                (typeof firstItem?.label === 'string' ? firstItem.label : '')
            }
            // If selectedItems is empty (options still loading), firstLabel stays ''
          }

          const count = selectedIds.length
          const activeLabel = resolveLang(config.lang.activeFilterLabel, {
            count,
            firstLabel
          })

          // For count=1 the _one translation is "{{first}}" and requires a
          // resolved name. While preloading, firstLabel is still empty so
          // activeLabel renders blank — show "1 {placeholder}" + spinner instead.
          // count>1 uses _other (e.g. "2 payers") which only needs {{count}},
          // so no name resolution is needed and no special handling is required.
          if (isPreloading && count === 1 && !firstLabel) {
            const countLabel = resolveLang(config.lang.totalCountLabel, {
              count: 1
            })
            return (
              <span className="inline-flex items-center gap-1">
                {countLabel}
                <LoadingAnimation width="16px" />
              </span>
            )
          }

          // If activeLabel is empty but IDs are selected (e.g., fetchOptions
          // failed or the selected ID no longer exists so firstLabel could not
          // be resolved), show totalCountLabel ("1 payer") so the filter still
          // looks active.
          if (!activeLabel && selectedIds.length > 0) {
            return resolveLang(config.lang.totalCountLabel, { count })
          }

          return activeLabel || placeholderText
        }}
        selectedIds={selectedIds}
        onChange={selectedItems => {
          store.setSelectedFilterValues(
            config.filterKey,
            selectedItems.map(item => (item as { value: string }).value)
          )
        }}
        testIdKey={config.filterKey}
      />
    )
  }
)
