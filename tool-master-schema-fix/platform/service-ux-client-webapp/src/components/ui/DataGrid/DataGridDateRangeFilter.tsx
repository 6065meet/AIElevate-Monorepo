import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { observer } from 'mobx-react-lite'
import { useCallback, useMemo } from 'react'
import { buildListParamsDateRangeValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  BasicDateRangePicker,
  type CustomDatePickerRange,
  type StandardRangeId
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  getTranslatedRanges,
  parseListParamsDateRangeValues
} from '@/src/libs/helpers/dates'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'

/**
 * Props for the DataGridDateRangeFilter component.
 */
export interface DataGridDateRangeFilterProps<
  TEntity extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
> {
  /**
   * The store managing filter state.
   */
  store: BaseDataGridStore<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >
  /**
   * The filter key this date range filter controls.
   */
  filterKey: TFilterKey
  /**
   * Label for the filter.
   */
  label: string
  /**
   * Placeholder text when no selection exists.
   */
  placeholder?: string
  /**
   * Optional portal target for rendering the filter label in a separate container.
   */
  labelPortalTarget?: HTMLElement | null
  /**
   * Optional test ID key for the rendered picker.
   */
  testIdKey?: string
}

/**
 * Converts a selected calendar date range into operator-based grid filter values.
 */
function toSelectedFilterValues(
  range: RangeValue<CalendarDate> | null
): string[] {
  const values = buildListParamsDateRangeValues({
    startDate: range?.start,
    endDate: range?.end,
    toExclusiveEndDate: value => value.add({ days: 1 })
  })

  return values ? [...values] : []
}

/**
 * Data-grid wrapper around BasicDateRangePicker.
 */
export const DataGridDateRangeFilter = observer(
  <
    TEntity extends object,
    TColumnId extends string = string,
    TSortableColumnId extends TColumnId = TColumnId,
    TFilterKey extends string = string,
    TUrlState extends
      BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
  >({
    store,
    filterKey,
    label,
    placeholder,
    labelPortalTarget,
    testIdKey
  }: DataGridDateRangeFilterProps<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >) => {
    const { i18nHelpers } = useTypedI18n()
    const selectedFilterValues = store.selectedFilters[filterKey] ?? []
    const hasSelectedFilterValues = selectedFilterValues.length > 0

    const selectedRange = useMemo(() => {
      return parseListParamsDateRangeValues(selectedFilterValues)
    }, [selectedFilterValues])

    const selectedRangeId = store.getSelectedDateRangeId(filterKey)

    const handleChange = useCallback(
      (range: RangeValue<CalendarDate> | null) => {
        store.setSelectedFilterValues(filterKey, toSelectedFilterValues(range))
      },
      [store, filterKey]
    )

    const handleSelectedRangeChange = useCallback(
      (selectedRangeItem: CustomDatePickerRange<StandardRangeId>) => {
        store.setSelectedDateRangeId(filterKey, selectedRangeItem.id)
      },
      [store, filterKey]
    )

    return (
      <BasicDateRangePicker<StandardRangeId>
        label={labelPortalTarget ? label : undefined}
        labelPortalTarget={labelPortalTarget}
        buttonAriaLabel={label}
        value={selectedRange}
        defaultRangeId="custom"
        rangeId={selectedRangeId}
        onChange={handleChange}
        onSelectedRangeChange={handleSelectedRangeChange}
        ranges={getTranslatedRanges(i18nHelpers)}
        customRangeLabel={placeholder ?? label}
        showClearButton={hasSelectedFilterValues}
        size="sm"
        groupByYear
        isHighlighted={hasSelectedFilterValues}
        testIdKey={testIdKey}
      />
    )
  }
)

DataGridDateRangeFilter.displayName = 'DataGridDateRangeFilter'
