import { observer } from 'mobx-react-lite'
import type {
  BaseDataGridStore,
  DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import { DataGridBasicPickerFilter } from './DataGridBasicPickerFilter'
import { DataGridCurrencyRangeFilter } from './DataGridCurrencyRangeFilter'
import { DataGridDateRangeFilter } from './DataGridDateRangeFilter'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'
import { resolveLang } from './DataGridFilterUtils'
import { DataGridNumericFilter } from './DataGridNumericFilter'
import { DataGridPercentageRangeFilter } from './DataGridPercentageRangeFilter'

/**
 * Thin dispatcher that renders the appropriate filter component based on filterType
 */
export const DataGridFilter = observer(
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
    uiConfig,
    placeholderOverride,
    labelPortalTarget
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
    placeholderOverride?: string
    labelPortalTarget?: HTMLElement | null
  }) => {
    const filterLabelText = resolveLang(config.lang.placeholder)
    const placeholderText = placeholderOverride ?? filterLabelText

    if (config.filterType === 'numeric') {
      return (
        <DataGridNumericFilter
          store={store}
          filterKey={config.filterKey}
          label={filterLabelText}
          placeholder={placeholderText}
          inactiveLabel={placeholderText}
          labelPortalTarget={labelPortalTarget}
          testIdKey={config.testIdKey ?? config.filterKey}
          valueFormatter={uiConfig?.valueFormatter}
        />
      )
    }

    if (config.filterType === 'currencyRange') {
      return (
        <DataGridCurrencyRangeFilter
          store={store}
          filterKey={config.filterKey}
          label={filterLabelText}
          placeholder={placeholderText}
          labelPortalTarget={labelPortalTarget}
          testIdKey={config.testIdKey ?? config.filterKey}
        />
      )
    }

    if (config.filterType === 'dateRange') {
      return (
        <DataGridDateRangeFilter
          store={store}
          filterKey={config.filterKey}
          label={filterLabelText}
          placeholder={placeholderText}
          labelPortalTarget={labelPortalTarget}
          testIdKey={config.testIdKey ?? config.filterKey}
        />
      )
    }

    if (config.filterType === 'percentageRange') {
      return (
        <DataGridPercentageRangeFilter
          store={store}
          filterKey={config.filterKey}
          label={filterLabelText}
          placeholder={placeholderText}
          labelPortalTarget={labelPortalTarget}
          testIdKey={config.testIdKey ?? config.filterKey}
        />
      )
    }

    return (
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={uiConfig}
        placeholderOverride={placeholderOverride}
        labelPortalTarget={labelPortalTarget}
      />
    )
  }
)
