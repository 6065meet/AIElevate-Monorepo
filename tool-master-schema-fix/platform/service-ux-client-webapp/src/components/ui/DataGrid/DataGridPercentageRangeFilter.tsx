import { observer } from 'mobx-react-lite'
import { useCallback, useMemo } from 'react'
import { BasicSelect, SelectItem } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'

/**
 * Percentage range option definition
 */
interface PercentageRangeOption {
  label: string
  value: string
  min?: number
  max?: number
}

/**
 * Predefined percentage range options
 */
const PERCENTAGE_RANGE_OPTIONS: PercentageRangeOption[] = [
  { label: '0% - 20%', value: '0-20', min: 0, max: 20 },
  { label: '20% - 40%', value: '20-40', min: 20, max: 40 },
  { label: '40% - 60%', value: '40-60', min: 40, max: 60 },
  { label: '60% - 80%', value: '60-80', min: 60, max: 80 },
  { label: '80% - 100%', value: '80-100', min: 80, max: 100 },
  { label: '> 100%', value: '100-', min: 100 }
]

/**
 * Props for DataGridPercentageRangeFilter component
 */
export interface DataGridPercentageRangeFilterProps<
  TEntity extends object,
  TColumnId extends string = string,
  TSortableColumnId extends TColumnId = TColumnId,
  TFilterKey extends string = string,
  TUrlState extends
    BaseUrlState<TSortableColumnId> = BaseUrlState<TSortableColumnId>
> {
  /**
   * The store managing filter state
   */
  store: BaseDataGridStore<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >
  /**
   * The filter key this percentage range filter controls
   */
  filterKey: TFilterKey
  /**
   * Label for the filter (shown in trigger button)
   */
  label: string
  /**
   * Placeholder text when no selection
   */
  placeholder?: string
  /**
   * Custom percentage range options (optional)
   */
  options?: PercentageRangeOption[]
  /**
   * Optional portal target for rendering the filter label in a separate container
   */
  labelPortalTarget?: HTMLElement | null
  /**
   * Optional test ID key for the rendered select.
   */
  testIdKey?: string
}

/**
 * DataGridPercentageRangeFilter Component
 *
 * A data grid-specific filter for selecting predefined percentage ranges.
 * Uses BasicSelect component to display range options like "0% - 10%", "10% - 20%", etc.
 * When a range is selected, it adds filters to the search params:
 * - Closed ranges (e.g., "10-20"): Creates gte (>=) and lte (<=) operators
 * - Open-ended ranges (e.g., "100-"): Creates gt (>) operator only
 *
 * The filter values are stored as simple range strings (e.g., "10-20") for URL/preferences,
 * and converted to operator format when building the API query.
 *
 * @example
 * ```tsx
 * <DataGridPercentageRangeFilter
 *   store={contractChargesStore}
 *   filterKey="standardChargePercentage"
 *   label="Standard Charge %"
 *   placeholder="Select range"
 * />
 * ```
 */
export const DataGridPercentageRangeFilter = observer(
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
    placeholder = 'Select range',
    options = PERCENTAGE_RANGE_OPTIONS,
    labelPortalTarget,
    testIdKey
  }: DataGridPercentageRangeFilterProps<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >) => {
    const { t } = useTypedI18n()

    // Parse current filter value from store
    // Format: simple range value like "10-20" or "100-" (stored in URL/preferences)
    const currentFilterValues = store.selectedFilters[filterKey] ?? []

    // Extract the selected range value
    const selectedKey = useMemo(() => {
      if (currentFilterValues.length === 0) {
        return null
      }
      // The filter value is stored as a single range value string
      return currentFilterValues[0] || null
    }, [currentFilterValues])

    // Create dynamic options list that includes custom ranges from URL
    const allOptions = useMemo(() => {
      // Start with predefined options
      const optionsList = [...options]

      // If there's a selected key that doesn't exist in options, add it
      if (selectedKey && !options.find(opt => opt.value === selectedKey)) {
        // Check for single numeric value (no dash)
        const singleMatch = selectedKey.match(/^(\d+)$/)
        if (singleMatch) {
          const value = parseInt(singleMatch[1], 10)

          // Add custom single value option
          optionsList.unshift({
            label: `${value}%`,
            value: selectedKey,
            min: value,
            max: value
          })
        } else {
          // Parse the custom range value (e.g., "15-35" or "35-")
          const rangeMatch = selectedKey.match(/^(\d+)-(\d*)$/)
          if (rangeMatch) {
            const min = parseInt(rangeMatch[1], 10)
            const max = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : undefined

            const label = max ? `${min}% - ${max}%` : `> ${min}%`

            // Add custom range option at the beginning
            optionsList.unshift({
              label,
              value: selectedKey,
              min,
              max
            })
          }
        }
      }

      return optionsList
    }, [options, selectedKey])

    // Handle selection change
    const handleSelectionChange = useCallback(
      (key: React.Key | null) => {
        if (!key) {
          // Clear filter
          store.setSelectedFilterValues(filterKey, [])
          return
        }

        // Store just the range value (e.g., "10-20")
        // This will be converted to gte/lte operators when building the API query
        store.setSelectedFilterValues(filterKey, [String(key)])
      },
      [store, filterKey]
    )

    // Compute the trigger label
    const renderTriggerLabel = useMemo(() => {
      if (!selectedKey) {
        return placeholder
      }

      const selectedOption = allOptions.find(opt => opt.value === selectedKey)
      if (!selectedOption) {
        return label
      }

      return t('components.dataGrid.filterLabelWithSelection', {
        selection: selectedOption.label
      })
    }, [selectedKey, label, allOptions, placeholder, t])

    return (
      <BasicSelect
        label={labelPortalTarget ? label : undefined}
        labelPortalTarget={labelPortalTarget}
        selectedKey={selectedKey}
        onSelectionChange={handleSelectionChange}
        renderTriggerLabel={renderTriggerLabel}
        aria-label={labelPortalTarget ? undefined : label}
        placeholder={placeholder}
        isHighlighted={selectedKey !== null}
        isClearable={true}
        isClearButtonFocusable={false}
        size="sm"
        testIdKey={testIdKey ?? filterKey}
      >
        {allOptions.map(option => (
          <SelectItem key={option.value} id={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </BasicSelect>
    )
  }
)

DataGridPercentageRangeFilter.displayName = 'DataGridPercentageRangeFilter'
