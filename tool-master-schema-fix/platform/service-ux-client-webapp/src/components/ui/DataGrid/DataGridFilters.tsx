import { observer } from 'mobx-react-lite'
import { useMemo, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { FilterPopover, TextField } from '@/service-design-system'
import { Loader } from '@/src/components/ui/Loader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  BaseDataGridStore,
  DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import { DataGridFilter } from './DataGridFilter'
import { DataGridFiltersSkeleton } from './DataGridFiltersSkeleton'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'
import { DataGridRecordsCount } from './DataGridRecordsCount'

const EMPTY_FILTER_UI_CONFIG: DataGridFilterUIConfig = {}

function resolveFilterUIConfig(
  override: DataGridFilterUIConfig | undefined
): DataGridFilterUIConfig {
  if (
    override?.renderTriggerLabel !== undefined ||
    override?.triggerTextMode !== undefined ||
    override?.triggerLabelMode !== undefined
  ) {
    return override ?? EMPTY_FILTER_UI_CONFIG
  }

  return {
    ...override,
    triggerLabelMode: 'tags',
    tagShape: override?.tagShape ?? 'pill'
  }
}

function resolveFilterUIConfigs<TFilterKey extends string>(
  filterConfigs: Array<DataGridFilterConfig<TFilterKey>>,
  filterUIOverrides: Partial<Record<string, DataGridFilterUIConfig>> | undefined
): Partial<Record<TFilterKey, DataGridFilterUIConfig>> {
  const configs: Partial<Record<TFilterKey, DataGridFilterUIConfig>> = {}

  for (const config of filterConfigs) {
    configs[config.filterKey] = resolveFilterUIConfig(
      filterUIOverrides?.[config.filterKey]
    )
  }

  return configs
}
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
    const popoverFilterPlaceholder = t('common.labels.all')
    const [labelPortalTargets, setLabelPortalTargets] = useState<
      Record<string, HTMLDivElement | null>
    >({})
    const labelPortalTargetRefs = useRef<
      Record<string, (node: HTMLDivElement | null) => void>
    >({})

    const getLabelPortalTargetRef = (filterKey: string) => {
      const existingRef = labelPortalTargetRefs.current[filterKey]
      if (existingRef) {
        return existingRef
      }

      const nextRef = (node: HTMLDivElement | null) => {
        setLabelPortalTargets(previous => {
          if (previous[filterKey] === node) {
            return previous
          }

          return {
            ...previous,
            [filterKey]: node
          }
        })
      }

      labelPortalTargetRefs.current[filterKey] = nextRef
      return nextRef
    }

    const activeFilterCount = store.filterConfigs.reduce((count, config) => {
      const selectedCount = store.selectedFilters[config.filterKey]?.length ?? 0

      if (selectedCount === 0) {
        return count
      }

      return count + 1
    }, 0)

    // Check if any filters are active
    const hasActiveFilters = activeFilterCount > 0

    // Handler to reset all filters
    const handleResetFilters = () => {
      store.clearAllFilters()
    }

    // Determine what to show
    const shouldShowFilters =
      store.showFilters && store.filterConfigs.length > 0
    const shouldShowSearch = store.showSearch

    const resolvedFilterUIConfigs = useMemo(
      () => resolveFilterUIConfigs(store.filterConfigs, filterUIOverrides),
      [filterUIOverrides, store.filterConfigs]
    )

    // Capped at the design's default search width (matches the legacy v1
    // ClaimFlow search box) but still a flex-1 min-w-48 flex item so it
    // shrinks instead of overflowing the toolbar row on narrower viewports —
    // a fixed width here previously let the box push a `customActions` button
    // (e.g. Create Organization) half off-screen once the sidebar nav's own
    // breakpoint ate into the row's available width.
    const searchField = shouldShowSearch ? (
      <TextField
        placeholder={t('components.textField.searchPlaceholder')}
        value={store.searchInput}
        onChange={value => store.setSearchInput(value)}
        type="search"
        className="w-full min-w-48 max-w-[20rem] flex-1"
        aria-label={store.searchAriaLabel}
        // Drives the "what can I search by" tooltip on the auto-rendered
        // info button inside the control.
        tooltip={store.searchPlaceholder}
        tooltipButtonAriaLabel={t('components.dataGrid.searchTooltipAriaLabel')}
        testIdKey={TestSelectors.webapp.DataGridSelectors.searchInputTooltipKey}
        tooltipTestIdKey={
          TestSelectors.webapp.DataGridSelectors.searchTooltipKey
        }
        // Prevents the browser from showing its native autofill/history
        // suggestions dropdown, which would overlap this search field's own
        // results and the info tooltip.
        controlProps={{ autoComplete: 'off' }}
      />
    ) : null

    const popoverRows = store.filterConfigs.map(
      (config: DataGridFilterConfig<TFilterKey>) => {
        return {
          key: config.filterKey,
          label: null,
          controlSize: 'sm' as const,
          labelPortalTargetRef: getLabelPortalTargetRef(config.filterKey),
          control: (
            <DataGridFilter
              config={config}
              store={store}
              uiConfig={resolvedFilterUIConfigs[config.filterKey]}
              placeholderOverride={popoverFilterPlaceholder}
              labelPortalTarget={labelPortalTargets[config.filterKey] ?? null}
            />
          )
        }
      }
    )

    const recordsCount = <DataGridRecordsCount store={store} />

    return (
      <Loader
        stores={store.filterLoader}
        forceLoading={!store.isFilterUiReady}
        loadingComponent={
          <DataGridFiltersSkeleton
            showFilters={shouldShowFilters}
            showSearch={shouldShowSearch}
            showCustomActions={Boolean(customActions)}
          />
        }
      >
        <div className="flex w-full flex-col gap-3 print:hidden sm:flex-row sm:items-start sm:justify-between">
          {/* items-start on the row (not center): with one line everything
                is the same 36px tall so it renders identically, but when the
                left group wraps (records count dropping to a second line) the
                custom actions stay aligned with the search/filter line
                instead of floating at the taller group's vertical center */}
          {/* flex-1 min-w-0 gives the flexible search real room to grow
                and shrink within the row the actions share */}
          <div className="flex flex-1 min-w-0 flex-wrap items-center gap-4">
            {searchField}

            {shouldShowFilters && (
              <FilterPopover
                rows={popoverRows}
                activeFilterCount={activeFilterCount}
                onClearAllFilters={handleResetFilters}
                popoverPlacement="bottom start"
                isClearAllDisabled={!hasActiveFilters}
              />
            )}

            {recordsCount}
          </div>

          {customActions && (
            <div className="flex justify-end sm:flex-none">{customActions}</div>
          )}
        </div>
      </Loader>
    )
  }
)
