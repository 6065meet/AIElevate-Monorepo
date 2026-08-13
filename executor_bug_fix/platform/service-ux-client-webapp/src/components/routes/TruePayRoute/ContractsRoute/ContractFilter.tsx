import type { CalendarDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { observer } from 'mobx-react-lite'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import {
  BasicDateRangePicker,
  BasicPicker,
  type StandardRangeId
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { getTranslatedRanges } from '@/src/libs/helpers/dates'
import type { ContractFilterType } from './types'

interface ContractFilterProps {
  /**
   * Filter type to render
   */
  filterType: ContractFilterType
  showLabel?: boolean
}

/**
 * Reusable filter component for Contracts route
 * Automatically determines which type of filter to render based on filterType
 */
export const ContractFilter = observer(
  ({ filterType, showLabel = false }: ContractFilterProps) => {
    const { t, tPlural, i18nHelpers } = useTypedI18n()
    const { contractsStore } = useStores()

    // Check if this filter should be shown
    if (!contractsStore.shouldShowFilter(filterType, contractsStore.rowData)) {
      return null
    }

    // Render date range picker for date filters
    if (filterType === 'effectiveDate' || filterType === 'endDate') {
      const selectedRange = contractsStore.getSelectedDateRange(filterType)
      const filterKey = contractsStore.getDateFilterKey(filterType)

      return (
        <BasicDateRangePicker<StandardRangeId>
          key={filterKey}
          isHighlighted={!!selectedRange}
          size="sm"
          groupByYear
          buttonAriaLabel={t(
            `routes.truePay.contracts.filters.${filterType}.label`
          )}
          label={
            showLabel
              ? t(`routes.truePay.contracts.filters.${filterType}.label`)
              : undefined
          }
          value={selectedRange}
          defaultRangeId="custom"
          onChange={(range: RangeValue<CalendarDate> | null) => {
            contractsStore.setDateRange(filterType, range)
          }}
          ranges={getTranslatedRanges(i18nHelpers)}
          customRangeLabel={t(
            `routes.truePay.contracts.filters.${filterType}.customRangeLabel`
          )}
          showClearButton={!!selectedRange}
        />
      )
    }

    // Render picker for dropdown filters
    // Get options based on filter type using store method with discriminated union
    const pickerFilterType = filterType
    const result = contractsStore.getFilterOptions(
      pickerFilterType,
      contractsStore.rowData
    )
    const options = result.options

    const selectedIds = contractsStore.getSelectedFilterValues(filterType)

    return (
      <BasicPicker
        isHighlighted={selectedIds.length > 0}
        size="sm"
        options={options}
        optionKey="value"
        optionLabel="label"
        triggerLabelMaxWidth="90px"
        label={
          showLabel
            ? t(`routes.truePay.contracts.filters.${filterType}.placeholder`)
            : undefined
        }
        placeholder={t(
          `routes.truePay.contracts.filters.${filterType}.placeholder`
        )}
        aria-label={t(
          `routes.truePay.contracts.filters.${filterType}.placeholder`
        )}
        selectedCountLabel={count =>
          t(
            `routes.truePay.contracts.filters.${filterType}.selectedCountLabel`,
            {
              count
            }
          )
        }
        totalCountLabel={count =>
          tPlural(
            `routes.truePay.contracts.filters.${filterType}.totalCountLabel`,
            {
              count
            }
          )
        }
        renderTriggerLabel={({ selectedItems, totalSelected }) =>
          tPlural(
            `routes.truePay.contracts.filters.${filterType}.activeFilterLabel`,
            {
              count: totalSelected,
              first: selectedItems[0]?.label
            }
          )
        }
        selectedIds={selectedIds}
        onChange={selectedItems => {
          const values = selectedItems.map(item => item.value)
          if (result.filterType === 'status') {
            contractsStore.setFilterValues({
              type: 'status',
              values: values as ContractDomain.ContractStatusEnum[]
            })
          } else {
            contractsStore.setFilterValues({
              type: result.filterType,
              values
            })
          }
        }}
      />
    )
  }
)
