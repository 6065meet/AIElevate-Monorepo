import { PlusIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback } from 'react'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  BasicPicker,
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger,
  TextField
} from '@/service-design-system'
import { FilterToggleCheckbox } from '@/src/components/routes/ClaimFlowRoute/FilterToggleCheckbox'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BaseDataGridStore,
  DataGridFilterConfig,
  FilterLanguageCallback
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'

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

    // Create search function with stable reference using useCallback pattern
    // This prevents flickering when selecting items from the list
    const searchOptions = useCallback(
      async (searchTerm: string) => {
        // Use static options if provided
        if (config.staticOptions) {
          const filteredOptions = config.staticOptions.filter(opt =>
            opt.label.toLowerCase().includes(searchTerm.toLowerCase())
          )

          // Apply custom rendering if provided
          if (uiConfig?.renderOption) {
            return filteredOptions.map(opt => ({
              value: opt.value,
              label: uiConfig.renderOption
                ? uiConfig.renderOption(opt.value, opt.label)
                : opt.label
            }))
          }

          return filteredOptions
        }

        // Otherwise fetch from server
        if (config.fetchOptions) {
          const options = await config.fetchOptions(searchTerm)

          // Apply custom rendering if provided
          if (uiConfig?.renderOption) {
            return options.map(opt => ({
              value: opt.value,
              label: uiConfig.renderOption
                ? uiConfig.renderOption(opt.value, opt.label)
                : opt.label
            }))
          }

          return options
        }

        return []
      },
      [config.staticOptions, config.fetchOptions, uiConfig?.renderOption]
    )

    if (!isVisible) {
      return null
    }

    const selectedIds = store.selectedFilters[config.filterKey] ?? []

    const placeholderText =
      typeof config.lang.placeholder === 'string'
        ? config.lang.placeholder
        : config.lang.placeholder({ count: 0 })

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
          // When using renderOption, we need to extract the original string value
          // from the transformed options. Get it from the selected ID or the value.
          const firstLabel =
            selectedIds[0] ??
            (typeof selectedItems[0]?.label === 'string'
              ? selectedItems[0].label
              : String(selectedItems[0]?.value ?? ''))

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
            selectedItems.map(item => item.value)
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

    // Return null if filters should not be shown or if there are no filters
    if (!store.showFilters || store.filterConfigs.length === 0) {
      return null
    }
    return (
      <div className="flex flex-wrap gap-2 items-center justify-between print:hidden p-1">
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
                iconBefore={<PlusIcon size={16} />}
                aria-label={t('common.labels.addFilter')}
                isDisabled={store.isLoading}
              />
              <Popover data-testid={ClaimFlowRouteSelectors.filterPopover}>
                <PopoverDialog>
                  <div className="flex flex-col gap-2">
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
                              store.visibleFilters[config.filterKey] ?? false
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
        </div>

        <div className="flex gap-2 items-center">
          <TextField
            placeholder={store.searchPlaceholder}
            value={store.searchInput}
            onChange={value => store.setSearchInput(value)}
            type="search"
            className="w-[20rem]"
            aria-label={store.searchAriaLabel}
            isDisabled={store.gridLoader.isLoading}
          />

          {/* Custom actions slot */}
          {customActions}
        </div>
      </div>
    )
  }
)
