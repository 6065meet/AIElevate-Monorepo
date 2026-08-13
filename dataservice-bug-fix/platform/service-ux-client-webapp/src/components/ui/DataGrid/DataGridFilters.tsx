import { PlusIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useCallback } from 'react'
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
} from '@/src/stores/GridStore/BaseDataGridStore'
import type { FilterUIConfig } from './DataGrid'

interface DataGridFiltersProps<TEntity extends object> {
  /**
   * The store managing filter state and providing filter configurations
   */
  store: BaseDataGridStore<TEntity>
  /**
   * Optional UI customizations for filters by filter key
   */
  filterUIOverrides?: Record<string, FilterUIConfig>
}

export const DataGridFilters = observer(
  <TEntity extends object>({
    store,
    filterUIOverrides
  }: DataGridFiltersProps<TEntity>) => {
    const { t } = useTypedI18n()

    const renderFilter = useCallback(
      (config: DataGridFilterConfig) => {
        const isVisible = store.visibleFilters[config.filterKey] ?? false

        if (!isVisible) {
          return null
        }

        const selectedIds = store.selectedFilters[config.filterKey] ?? []
        const uiConfig = filterUIOverrides?.[config.filterKey]

        const searchOptions = async (searchTerm: string) => {
          // Use static options if provided
          if (config.staticOptions) {
            return config.staticOptions.filter(opt =>
              opt.label.toLowerCase().includes(searchTerm.toLowerCase())
            )
          }

          // Otherwise fetch from server
          if (config.fetchOptions) {
            return config.fetchOptions(searchTerm)
          }

          return []
        }

        const placeholderText =
          typeof config.lang.placeholder === 'string'
            ? config.lang.placeholder
            : config.lang.placeholder({ count: 0 })

        // Transform options to include custom rendering if provided
        const transformedSearchOptions = async (searchTerm: string) => {
          const options = await searchOptions(searchTerm)
          if (!uiConfig?.renderOption) {
            return options
          }
          // When renderOption is provided, replace the label with rendered content
          // BasicPicker will display this as ReactNode in GridListItem
          return options.map(opt => ({
            value: opt.value,
            label: uiConfig.renderOption
              ? uiConfig.renderOption(opt.value, opt.label)
              : opt.label
          }))
        }

        return (
          <BasicPicker
            key={config.filterKey}
            isHighlighted={selectedIds.length > 0}
            size="sm"
            options={transformedSearchOptions}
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
      },
      [store, filterUIOverrides]
    )

    // Return null if filters should not be shown or if there are no filters
    if (!store.showFilters || store.filterConfigs.length === 0) {
      return null
    }
    return (
      <div className="flex flex-wrap gap-2 items-center justify-between print:hidden">
        <div className="flex flex-wrap gap-2 items-center">
          {/* Render all visible filters */}
          {store.filterConfigs.map(renderFilter).filter(Boolean)}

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
              <Popover data-testid="filter-popover">
                <PopoverDialog>
                  <div className="flex flex-col gap-2">
                    {store.filterConfigs.map(config => {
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
                    })}
                  </div>
                </PopoverDialog>
              </Popover>
            </PopoverTrigger>
          </div>
        </div>

        <TextField
          placeholder={store.searchPlaceholder}
          value={store.searchInput}
          onChange={value => store.setSearchInput(value)}
          type="search"
          className="w-[20rem]"
          aria-label={store.searchAriaLabel}
          isDisabled={store.gridLoader.isLoading}
        />
      </div>
    )
  }
)
