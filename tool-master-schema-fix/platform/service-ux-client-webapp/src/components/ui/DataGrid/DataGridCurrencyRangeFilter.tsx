import { observer } from 'mobx-react-lite'
import { useCallback, useMemo } from 'react'
import { BasicSelect, SelectItem } from '@/service-design-system'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'

/**
 * Currency range option definition
 */
interface CurrencyRangeOption {
  label: string
  value: string
  min?: number
  max?: number
}

/**
 * Predefined currency range options
 */
const CURRENCY_RANGE_OPTIONS: CurrencyRangeOption[] = [
  { label: '$0 - $10K', value: '0-10000', min: 0, max: 10000 },
  { label: '$10K - $50K', value: '10000-50000', min: 10000, max: 50000 },
  { label: '$50K - $100K', value: '50000-100000', min: 50000, max: 100000 },
  { label: '$100K - $500K', value: '100000-500000', min: 100000, max: 500000 },
  { label: '$500K+', value: '500000-', min: 500000 }
]

/**
 * Props for DataGridCurrencyRangeFilter component
 */
export interface DataGridCurrencyRangeFilterProps<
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
   * The filter key this currency range filter controls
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
   * Custom currency range options (optional)
   */
  options?: CurrencyRangeOption[]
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
 * DataGridCurrencyRangeFilter Component
 *
 * A data grid-specific filter for selecting predefined currency ranges.
 * Uses BasicSelect component to display range options like "$0 - $10K", "$10K - $50K", etc.
 * When a range is selected, it adds two filters to the search params: one for gte (>=) and one for lte (<=).
 *
 * The filter values are stored in "operator:value" format for compatibility with the grid's filter system.
 * For example, selecting "$10K - $50K" will create:
 * - "gte:10000" for the minimum value
 * - "lte:50000" for the maximum value
 *
 * @example
 * ```tsx
 * <DataGridCurrencyRangeFilter
 *   store={contractChargesStore}
 *   filterKey="contractedRate"
 *   label="Contracted Rate"
 *   placeholder="Select range"
 * />
 * ```
 */
export const DataGridCurrencyRangeFilter = observer(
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
    options = CURRENCY_RANGE_OPTIONS,
    labelPortalTarget,
    testIdKey
  }: DataGridCurrencyRangeFilterProps<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >) => {
    // Parse current filter value from store
    // Format: simple range value like "10000-50000" or "500000-" (stored in URL/preferences)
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
        // Format currency values
        const formatCurrency = (value: number) => {
          if (value >= 1000000) {
            return `$${(value / 1000000).toFixed(value % 1000000 === 0 ? 0 : 1)}M`
          } else if (value >= 1000) {
            return `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}K`
          }
          return `$${value}`
        }

        // Check for single numeric value (no dash)
        const singleMatch = selectedKey.match(/^(\d+)$/)
        if (singleMatch) {
          const value = parseInt(singleMatch[1], 10)

          // Add custom single value option
          optionsList.unshift({
            label: formatCurrency(value),
            value: selectedKey,
            min: value,
            max: value
          })
        } else {
          // Parse the custom range value (e.g., "7500-15000" or "15000-")
          const rangeMatch = selectedKey.match(/^(\d+)-(\d*)$/)
          if (rangeMatch) {
            const min = parseInt(rangeMatch[1], 10)
            const max = rangeMatch[2] ? parseInt(rangeMatch[2], 10) : undefined

            const label = max
              ? `${formatCurrency(min)} - ${formatCurrency(max)}`
              : `${formatCurrency(min)}+`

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

        // Store just the range value (e.g., "10000-50000")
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

      return `${label} = ${selectedOption.label}`
    }, [selectedKey, label, allOptions, placeholder])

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

DataGridCurrencyRangeFilter.displayName = 'DataGridCurrencyRangeFilter'
