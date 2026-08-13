import { observer } from 'mobx-react-lite'
import type {
  BaseDataGridStore,
  DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'
import { DataGridBasicPickerFilter } from './DataGridBasicPickerFilter'
import { DataGridCurrencyRangeFilter } from './DataGridCurrencyRangeFilter'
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

    if (!isVisible) {
      return null
    }

    const placeholderText = resolveLang(config.lang.placeholder)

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

    return (
      <DataGridBasicPickerFilter
        config={config}
        store={store}
        uiConfig={uiConfig}
      />
    )
  }
)
