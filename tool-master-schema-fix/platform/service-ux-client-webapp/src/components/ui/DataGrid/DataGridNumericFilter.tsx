import { observer } from 'mobx-react-lite'
import { useCallback, useMemo } from 'react'
import {
  NumericFilter,
  type NumericOperator,
  type NumericOperatorConfig
} from '@/service-design-system'
import type { BaseDataGridStore } from '@/src/stores/GridStore'
import type { BaseUrlState } from '@/src/stores/GridStore/BaseDataGridStore'

// Record keyed by NumericOperator so the compiler enforces the guard stays
// exhaustive if the design system's operator union ever changes
const NUMERIC_OPERATOR_SET: Record<NumericOperator, true> = {
  eq: true,
  neq: true,
  gt: true,
  gte: true,
  lt: true,
  lte: true
}

/**
 * Type guard narrowing a persisted operator segment to a NumericOperator
 */
function isNumericOperator(value: string): value is NumericOperator {
  return value in NUMERIC_OPERATOR_SET
}

/**
 * Props for DataGridNumericFilter component
 */
export interface DataGridNumericFilterProps<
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
   * The filter key this numeric filter controls
   */
  filterKey: TFilterKey
  /**
   * Label for the filter (shown in trigger button when active)
   */
  label: string
  /**
   * Placeholder for the input
   */
  placeholder?: string
  /**
   * Available comparison operators
   */
  operators?: NumericOperatorConfig[]
  /**
   * Default operator when none is selected
   */
  defaultOperator?: NumericOperator
  /**
   * Optional formatter for the numeric value (e.g., to add currency symbols, decimals)
   */
  valueFormatter?: (value: string) => string
  /**
   * Optional trigger label when no value is selected
   */
  inactiveLabel?: string
  /**
   * Optional portal target for rendering the filter label in a separate container
   */
  labelPortalTarget?: HTMLElement | null
  /**
   * Optional test ID key for the rendered numeric filter.
   */
  testIdKey?: string
}

/**
 * DataGridNumericFilter Component
 *
 * A data grid-specific wrapper around NumericFilter that integrates with BaseDataGridStore.
 * Handles serialization of filter values in "operator:value" format for the grid's filter system.
 *
 * @example
 * ```tsx
 * <DataGridNumericFilter
 *   store={contractChargesStore}
 *   filterKey="contractedRate"
 *   label="Contracted Rate"
 *   placeholder="Enter amount"
 *   valueFormatter={(value) => `$${parseFloat(value).toFixed(2)}`}
 * />
 * ```
 */
export const DataGridNumericFilter = observer(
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
    placeholder = 'Enter value...',
    operators,
    defaultOperator = 'eq',
    valueFormatter,
    inactiveLabel,
    labelPortalTarget,
    testIdKey
  }: DataGridNumericFilterProps<
    TEntity,
    TColumnId,
    TSortableColumnId,
    TFilterKey,
    TUrlState
  >) => {
    // Parse current filter value from store
    // Format: ["operator:value"] or []
    const currentFilterValues = store.selectedFilters[filterKey] ?? []
    const currentFilterString = currentFilterValues[0] || ''

    // Extract operator and value from the filter string
    const { operator, value } = useMemo(() => {
      if (!currentFilterString) {
        return { operator: defaultOperator, value: '' }
      }
      const parts = currentFilterString.split(':')
      const [operatorPart, valuePart] = parts

      // The filter string comes from the URL/persistence boundary, so validate
      // the operator segment instead of trusting it blindly
      if (
        parts.length === 2 &&
        operatorPart &&
        isNumericOperator(operatorPart)
      ) {
        return { operator: operatorPart, value: valuePart }
      }

      return { operator: defaultOperator, value: currentFilterString }
    }, [currentFilterString, defaultOperator])

    // Handle changes from NumericFilter
    const handleChange = useCallback(
      (params: { operator: NumericOperator; value: string } | null) => {
        if (params?.value.trim()) {
          // Store in "operator:value" format
          store.setSelectedFilterValues(filterKey, [
            `${params.operator}:${params.value}`
          ])
        } else {
          // Clear filter
          store.setSelectedFilterValues(filterKey, [])
        }
      },
      [store, filterKey]
    )

    // Format trigger label to show "Label > $value" format when active, or just label when not
    const triggerLabelFormatter = useCallback(
      ({
        operatorLabel,
        value
      }: {
        operatorLabel: string
        value: string
      }): string => {
        // Always return a string - when no value, return the label (placeholder text)
        // This prevents the default muted styling from being applied
        if (!value || !value.trim()) {
          return inactiveLabel ?? label
        }
        const formattedValue = valueFormatter ? valueFormatter(value) : value
        return `${label} ${operatorLabel} ${formattedValue}`
      },
      [inactiveLabel, label, valueFormatter]
    )

    return (
      <NumericFilter
        label={label}
        labelPortalTarget={labelPortalTarget}
        placeholder={placeholder}
        operator={operator}
        value={value}
        onChange={handleChange}
        operators={operators}
        defaultOperator={defaultOperator}
        triggerLabelFormatter={triggerLabelFormatter}
        isHighlighted={!!value && value.trim() !== ''}
        size="sm"
        testIdKey={testIdKey ?? filterKey}
      />
    )
  }
)

DataGridNumericFilter.displayName = 'DataGridNumericFilter'
