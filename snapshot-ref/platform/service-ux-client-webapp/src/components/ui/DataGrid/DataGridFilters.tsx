import { observer } from 'mobx-react-lite'
import { useCallback } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  BasicPicker,
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger,
  TextField,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import { FilterToggleCheckbox } from '@/src/components/routes/ClaimFlowRoute/FilterToggleCheckbox'
import { Loader } from '@/src/components/ui/Loader'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BaseDataGridStore,
  DataGridFilterConfig,
  FilterLanguageCallback
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import { StandardIcon } from '../StandardIcon'
import { DataGridCurrencyRangeFilter } from './DataGridCurrencyRangeFilter'
import { DataGridFiltersSkeleton } from './DataGridFiltersSkeleton'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'
import { DataGridNumericFilter } from './DataGridNumericFilter'
import { DataGridPercentageRangeFilter } from './DataGridPercentageRangeFilter'
import { DataGridRecordsCount } from './DataGridRecordsCount'

/**
 * Individual filter component that can safely use hooks
 */
const DataGridFilter = observer(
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
    const isVisible = store.visibleFilters[config.filterKey] ?? false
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

          // Apply custom rendering if provided
          const renderedOptions = uiConfig?.renderOption
            ? filteredOptions.map(opt => ({
                value: opt.value,
                label: uiConfig.renderOption
                  ? uiConfig.renderOption(opt.value, opt.label)
                  : opt.label,
                stringLabel: opt.label // Preserve original string label for renderLabel
              }))
            : filteredOptions

          return renderedOptions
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
            const renderedOptions = uiConfig?.renderOption
              ? items.map(opt => ({
                  value: opt.value,
                  label: uiConfig.renderOption
                    ? uiConfig.renderOption(opt.value, opt.label)
                    : opt.label,
                  stringLabel: opt.label // Preserve original string label for renderLabel
                }))
              : items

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

    if (!isVisible) {
      return null
    }

    const selectedIds = store.selectedFilters[config.filterKey] ?? []

    const placeholderText =
      typeof config.lang.placeholder === 'string'
        ? config.lang.placeholder
        : config.lang.placeholder({ count: 0 })

    // Render numeric filter if filterType is 'numeric'
    if (config.filterType === 'numeric') {
      return (
        <DataGridNumericFilter
          store={store}
          filterKey={config.filterKey}
          label={placeholderText}
          placeholder={placeholderText}
          valueFormatter={uiConfig?.valueFormatter}
        />
      )
    }

    // Render currency range filter if filterType is 'currencyRange'
    if (config.filterType === 'currencyRange') {
      return (
        <DataGridCurrencyRangeFilter
          store={store}
          filterKey={config.filterKey}
          label={placeholderText}
          placeholder={placeholderText}
        />
      )
    }

    // Render percentage range filter if filterType is 'percentageRange'
    if (config.filterType === 'percentageRange') {
      return (
        <DataGridPercentageRangeFilter
          store={store}
          filterKey={config.filterKey}
          label={placeholderText}
          placeholder={placeholderText}
        />
      )
    }

    // Otherwise render multi-select filter (BasicPicker)
    return (
      <BasicPicker
        key={config.filterKey}
        isHighlighted={selectedIds.length > 0}
        size="sm"
        options={searchOptions}
        optionKey="value"
        optionLabel="label"
        placeholder={placeholderText}
        aria-label={placeholderText}
        // Preload options for async filters so selected items have labels on mount
        preloadOptions={!!config.fetchOptions}
        // Pass the filter cache key to automatically invalidate cached options when data changes
        cacheKey={store.filterCacheKey}
        // Apply custom trigger label max width if provided
        triggerLabelMaxWidth={uiConfig?.triggerLabelMaxWidth}
        // Apply custom popover width if provided
        popoverWidth={uiConfig?.popoverWidth}
        selectedCountLabel={
          typeof config.lang.selectedCountLabel === 'string'
            ? config.lang.selectedCountLabel
            : count =>
                (config.lang.selectedCountLabel as FilterLanguageCallback)({
                  count
                })
        }
        totalCountLabel={
          typeof config.lang.totalCountLabel === 'string'
            ? config.lang.totalCountLabel
            : count =>
                (config.lang.totalCountLabel as FilterLanguageCallback)({
                  count
                })
        }
        renderTriggerLabel={({ selectedItems }) => {
          // Get the label from the first selected item
          // Priority: custom renderLabel > selectedItems label > raw value
          let firstLabel = ''
          if (selectedIds.length > 0) {
            if (uiConfig?.renderLabel && selectedItems.length > 0) {
              // Use custom label renderer if provided
              const firstItem = selectedItems[0]
              // Use stringLabel if available (set when renderOption is used), otherwise fall back to label or value
              const originalLabel =
                (firstItem as { stringLabel?: string }).stringLabel ??
                (typeof firstItem?.label === 'string'
                  ? firstItem.label
                  : selectedIds[0])

              firstLabel = uiConfig.renderLabel(selectedIds[0], originalLabel)
            } else if (
              selectedItems.length > 0 &&
              typeof selectedItems[0]?.label === 'string'
            ) {
              // Use the label from the selected item
              firstLabel = selectedItems[0].label
            } else {
              // Fallback to the raw value if label is not available
              firstLabel = selectedIds[0]
            }
          }

          return typeof config.lang.activeFilterLabel === 'string'
            ? config.lang.activeFilterLabel
            : config.lang.activeFilterLabel({
                count: selectedIds.length,
                firstLabel
              })
        }}
        selectedIds={selectedIds}
        onChange={selectedItems => {
          store.setSelectedFilterValues(
            config.filterKey,
            selectedItems.map(item => (item as { value: string }).value)
          )
        }}
        isDisabled={store.gridLoader.isLoading}
      />
    )
  }
)

interface DataGridFiltersProps<
  TEntity extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
> {
  /**
   * The store managing filter state and providing filter configurations
   */
  store: BaseDataGridStore<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >
  /**
   * Optional UI customizations for filters by filter key
   */
  filterUIOverrides?: Partial<Record<string, DataGridFilterUIConfig>>
  /**
   * Optional custom actions to render between filters and search
   */
  customActions?: React.ReactNode
}

export const DataGridFilters = observer(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string,
    TUrlState extends
      BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
  >({
    store,
    filterUIOverrides,
    customActions
  }: DataGridFiltersProps<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >) => {
    const { t } = useTypedI18n()

    // Check if any filters are active
    const hasActiveFilters = store.filterConfigs.some(
      config => (store.selectedFilters[config.filterKey]?.length ?? 0) > 0
    )

    // Handler to reset all filters
    const handleResetFilters = () => {
      store.clearAllFilters()
    }

    // Determine what to show
    const shouldShowFilters =
      store.showFilters && store.filterConfigs.length > 0
    const shouldShowSearch = store.showSearch

    return (
      <Loader
        stores={store.filterLoader}
        loadingComponent={<DataGridFiltersSkeleton />}
      >
        <div className="flex flex-wrap gap-2 items-center justify-between print:hidden p-1">
          {/* Left side: Filters and controls */}
          {shouldShowFilters ? (
            <div className="flex flex-wrap gap-2 items-center">
              {/* Render all visible filters */}
              {store.filterConfigs.map(config => (
                <DataGridFilter
                  key={config.filterKey}
                  config={config}
                  store={store}
                  uiConfig={filterUIOverrides?.[config.filterKey]}
                />
              ))}

              {/* Add filter button */}
              <div className="relative">
                <PopoverTrigger>
                  <Button
                    size="sm"
                    variant="outline"
                    className="px-2"
                    iconBefore={<StandardIcon type="create" />}
                    aria-label={t('common.labels.addFilter')}
                    isDisabled={store.isLoading}
                  />
                  <Popover data-testid={ClaimFlowRouteSelectors.filterPopover}>
                    <PopoverDialog>
                      <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto">
                        {store.filterConfigs.map(
                          (config: DataGridFilterConfig<TFilterKey>) => {
                            const label =
                              typeof config.lang.placeholder === 'string'
                                ? config.lang.placeholder
                                : config.lang.placeholder({ count: 0 })

                            return (
                              <FilterToggleCheckbox
                                key={config.filterKey}
                                isSelected={
                                  store.visibleFilters[config.filterKey] ??
                                  false
                                }
                                onChange={isSelected => {
                                  store.setFilterVisibility(
                                    config.filterKey,
                                    isSelected
                                  )
                                }}
                                label={label}
                              />
                            )
                          }
                        )}
                      </div>
                    </PopoverDialog>
                  </Popover>
                </PopoverTrigger>
              </div>

              {/* Reset filters button */}
              {hasActiveFilters && (
                <TooltipTrigger>
                  <Button
                    size="sm"
                    variant="default"
                    iconBefore={<StandardIcon type="close" />}
                    aria-label={t('common.labels.clearAllFilters')}
                    onPress={handleResetFilters}
                    isDisabled={store.isLoading}
                  />
                  <Tooltip>{t('common.labels.clearAllFilters')}</Tooltip>
                </TooltipTrigger>
              )}
            </div>
          ) : (
            <div />
          )}

          {/* Right side: Count, search, and custom actions */}
          <div className="flex gap-4 items-center">
            {/* Total records count with debounced updates */}
            <DataGridRecordsCount store={store} />

            {shouldShowSearch && (
              <TextField
                placeholder={store.searchPlaceholder}
                value={store.searchInput}
                onChange={value => store.setSearchInput(value)}
                type="search"
                className="w-[20rem]"
                aria-label={store.searchAriaLabel}
                isDisabled={store.gridLoader.isLoading}
              />
            )}

            {/* Custom actions slot */}
            {customActions}
          </div>
        </div>
      </Loader>
    )
  }
)
