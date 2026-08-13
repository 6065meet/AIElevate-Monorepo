import { observer } from 'mobx-react-lite'
import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  Button,
  FilterToggleCheckbox,
  FilterToggleCheckboxList,
  PopoverTrigger,
  ScrollablePopover,
  TextField,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BaseDataGridStore,
  DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import { StandardIcon } from '../StandardIcon'
import { DataGridFilter } from './DataGridFilter'
import { DataGridFiltersSkeleton } from './DataGridFiltersSkeleton'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'
import { resolveLang } from './DataGridFilterUtils'
import { DataGridRecordsCount } from './DataGridRecordsCount'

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
                  <ScrollablePopover
                    scrollClassName="max-h-[400px]"
                    data-testid={ClaimFlowRouteSelectors.filterPopover}
                  >
                    <FilterToggleCheckboxList>
                      {store.filterConfigs.map(
                        (config: DataGridFilterConfig<TFilterKey>) => {
                          const label = resolveLang(config.lang.placeholder)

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
                    </FilterToggleCheckboxList>
                  </ScrollablePopover>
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
