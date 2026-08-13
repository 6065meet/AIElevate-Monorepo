import type { ReactNode } from 'react'
import { useCallback, useId, useMemo, useState } from 'react'
import { Text } from 'react-aria-components'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import {
  ClearButton,
  getClearButtonIcon
} from '@/service-design-system/components/current/buttons/ClearButton'
import { SelectionIcon } from '@/service-design-system/components/current/buttons/SelectionIcon'
import { useFormContext } from '@/service-design-system/components/current/form/Form/FormContext'
import { TextField } from '@/service-design-system/components/current/form/inputs/TextField/TextField'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels/PositionableLabel'
import {
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@/service-design-system/components/current/popovers/Popover/Popover'
import {
  BasicSelect,
  SelectItem,
  SelectTrigger
} from '@/service-design-system/components/current/selectors/BasicSelect/BasicSelect'
import type { ComponentSize } from '@/service-design-system/lib/componentSizes'
import {
  getTrailingIconPadding,
  normalizeSize
} from '@/service-design-system/lib/componentSizes'
import { getPopoverOpenTriggerClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { cn } from '@/service-design-system/lib/utils'

/**
 * Comparison operators for numeric filtering
 */
export type NumericOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'

/**
 * Configuration for a numeric operator
 */
export interface NumericOperatorConfig {
  /** Operator value */
  value: NumericOperator
  /** Display symbol (e.g., '=', '>', '≤') */
  label: string
  /** Full text description (e.g., 'Equals', 'Greater than') */
  description?: string
}

/**
 * Default operators for numeric filters
 */
export const DEFAULT_NUMERIC_OPERATORS: NumericOperatorConfig[] = [
  { value: 'eq', label: '=', description: 'Equals' },
  { value: 'neq', label: '≠', description: 'Not equals' },
  { value: 'gt', label: '>', description: 'Greater than' },
  { value: 'gte', label: '≥', description: 'Greater than or equal' },
  { value: 'lt', label: '<', description: 'Less than' },
  { value: 'lte', label: '≤', description: 'Less than or equal' }
]

/**
 * Props for NumericFilter component
 */
export interface NumericFilterProps {
  /** Label for the filter */
  label?: ReactNode
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Position of the label relative to the control */
  labelPosition?: LabelPosition
  /** Size of the control */
  size?: ComponentSize
  /** Placeholder text for the numeric input */
  placeholder?: string
  /** Available comparison operators */
  operators?: NumericOperatorConfig[]
  /** Default operator when none is selected */
  defaultOperator?: NumericOperator
  /** Current operator value (controlled) */
  operator?: NumericOperator
  /** Current numeric value (controlled) */
  value?: string
  /** Callback when operator or value changes */
  onChange?: (
    params: { operator: NumericOperator; value: string } | null
  ) => void
  /** Custom formatter for the trigger button label */
  triggerLabelFormatter?: (params: {
    operator: NumericOperator
    operatorLabel: string
    value: string
  }) => string
  /** Description text shown below the control */
  description?: ReactNode
  /** Error message to display */
  errorMessage?: ReactNode
  /** Whether to highlight the control with border-control-highlight-border */
  isHighlighted?: boolean
  /** Whether the control is disabled */
  isDisabled?: boolean
  /** Whether the control is in an invalid state */
  isInvalid?: boolean
  /** Whether to show a clear button when there is a value */
  isClearable?: boolean
  /** Whether the clear button should be part of the tab loop */
  isClearButtonFocusable?: boolean
  /** Aria label for the clear button */
  clearButtonAriaLabel?: string
  /** Icon for the clear button */
  clearButtonIcon?: ReactNode
  /** Additional class name for the container */
  className?: string
  /** Class name for the trigger button */
  triggerClassName?: string
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional id for the trigger button used for external label htmlFor linkage. */
  controlId?: string
  /** Optional id for the trigger button used for external label linkage (htmlFor). */
  /** Deprecated alias for controlId. */
  triggerId?: string
  /** Aria label for accessibility (required if no label provided) */
  'aria-label'?: string
  /** Aria labelledby for accessibility */
  'aria-labelledby'?: string
}

/**
 * NumericFilter Component
 *
 * A filter component for numeric values with comparison operators.
 * Provides a button trigger that opens a popover containing an operator selector and numeric input.
 * Follows the same design patterns as BasicSelect and BasicPicker.
 *
 * @example
 * ```tsx
 * <NumericFilter
 *   label="Price"
 *   placeholder="Enter amount"
 *   operator="gte"
 *   value="100"
 *   onChange={({ operator, value }) => console.log(operator, value)}
 *   triggerLabelFormatter={({ operatorLabel, value }) => `${operatorLabel} $${value}`}
 * />
 * ```
 */
export function NumericFilter({
  label: labelProp,
  labelPortalTarget,
  labelPosition = 'top-left',
  size = 'md',
  placeholder = 'Enter value...',
  operators = DEFAULT_NUMERIC_OPERATORS,
  defaultOperator = 'eq',
  operator: controlledOperator,
  value: controlledValue,
  onChange,
  triggerLabelFormatter,
  description,
  errorMessage,
  isHighlighted = false,
  isDisabled: isDisabledProp = false,
  isInvalid = false,
  isClearable = true,
  isClearButtonFocusable = false,
  clearButtonAriaLabel = 'Clear filter',
  clearButtonIcon,
  className,
  triggerClassName,
  testId,
  testIdKey,
  labelId: labelIdProp,
  controlId: controlIdProp,
  triggerId: triggerIdProp,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby
}: NumericFilterProps) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled ?? false
  // Warn if no accessibility label provided
  if (!label && !ariaLabel && !ariaLabelledby) {
    console.warn(
      'NumericFilter: You must provide either a label, aria-label, or aria-labelledby for accessibility'
    )
  }

  // Generate unique IDs
  const uniqueId = useId()
  const triggerId =
    controlIdProp ?? triggerIdProp ?? `numeric-filter-trigger-${uniqueId}`
  const labelId = labelIdProp ?? `numeric-filter-label-${uniqueId}`
  const resolvedAriaLabelledby = ariaLabelledby || (label ? labelId : undefined)

  // Use label placement hook
  const labelPlacement = useLabelPlacement(labelPosition)

  // Set default clearButtonIcon based on size if not provided
  const finalClearButtonIcon =
    clearButtonIcon !== undefined
      ? clearButtonIcon
      : getClearButtonIcon(normalizeSize(size))

  // Local state for uncontrolled mode
  const [internalOperator, setInternalOperator] =
    useState<NumericOperator>(defaultOperator)
  const [internalValue, setInternalValue] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  // Use controlled values if provided, otherwise use internal state
  const currentOperator = controlledOperator ?? internalOperator
  const currentValue = controlledValue ?? internalValue

  // Check if filter is active (has a value)
  const isActive = Boolean(currentValue?.trim())

  // Format operator label for display
  const getOperatorLabel = useCallback(
    (op: NumericOperator) => {
      const opConfig = operators.find(o => o.value === op)
      return opConfig?.label || op
    },
    [operators]
  )

  // Format trigger button label
  const triggerLabel = useMemo(() => {
    if (isActive) {
      if (triggerLabelFormatter) {
        return triggerLabelFormatter({
          operator: currentOperator,
          operatorLabel: getOperatorLabel(currentOperator),
          value: currentValue
        })
      }
      return `${getOperatorLabel(currentOperator)} ${currentValue}`
    }
    // When not active, show label, then placeholder, then empty string
    if (label) {
      const labelText = typeof label === 'string' ? label : 'Filter'
      return labelText
    }
    return placeholder || ''
  }, [
    label,
    placeholder,
    isActive,
    getOperatorLabel,
    currentOperator,
    currentValue,
    triggerLabelFormatter
  ])

  // Handle operator change
  const handleOperatorChange = useCallback(
    (newOperator: string | number | null) => {
      const op = newOperator as NumericOperator
      if (controlledOperator === undefined) {
        setInternalOperator(op)
      }
      if (onChange && currentValue.trim()) {
        onChange({ operator: op, value: currentValue })
      }
    },
    [controlledOperator, onChange, currentValue]
  )

  // Handle value change
  const handleValueChange = useCallback(
    (newValue: string) => {
      // Always update internal value first for immediate UI feedback
      if (controlledValue === undefined) {
        setInternalValue(newValue)
      }

      // Then notify parent
      if (onChange) {
        if (newValue?.trim()) {
          onChange({ operator: currentOperator, value: newValue })
        } else {
          onChange(null)
        }
      }
    },
    [controlledValue, onChange, currentOperator]
  )

  // Handle clear
  const handleClear = useCallback(() => {
    // Clear internal state immediately
    if (controlledValue === undefined) {
      setInternalValue('')
    }
    if (controlledOperator === undefined) {
      setInternalOperator(defaultOperator)
    }

    // Then notify parent
    if (onChange) {
      onChange(null)
    }
  }, [controlledValue, controlledOperator, defaultOperator, onChange])

  // Handle label click
  const handleLabelClick = () => {
    const triggerElement = document.getElementById(triggerId)

    if (!(triggerElement instanceof HTMLElement)) {
      return
    }

    triggerElement.focus()
  }

  // Determine if clear button should be shown
  const showClearButton = isClearable && isActive && !isDisabled

  return (
    <div
      data-testid={testId}
      data-testid-key={testIdKey}
      className={cn(getLabelContainerClasses(labelPosition), className)}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          labelId={labelId}
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          onLabelClick={handleLabelClick}
          size={convertButtonSizeToLabelSize(size)}
          testId={testId ? `${testId}-label` : undefined}
          testIdKey={testIdKey}
        />
      )}

      <div className="relative">
        <PopoverTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
          <SelectTrigger
            id={triggerId}
            size={size}
            isDisabled={isDisabled}
            className={cn(
              'w-full',
              getPopoverOpenTriggerClasses(isOpen),
              // Always apply padding for trailing icon (chevron or clear button)
              getTrailingIconPadding(size),
              triggerClassName
            )}
            isHighlighted={isHighlighted}
            isInvalid={isInvalid}
            aria-label={ariaLabel}
            aria-labelledby={resolvedAriaLabelledby}
            data-testid={testId ? `${testId}-trigger` : undefined}
            data-testid-key={testIdKey}
            iconAfter={
              <SelectionIcon size={size} isInvisible={showClearButton} />
            }
          >
            <span className="truncate">{triggerLabel ?? label}</span>
          </SelectTrigger>
          <Popover>
            <PopoverDialog className="min-w-80 p-4">
              <div className="flex flex-col gap-3">
                {/* Header */}
                {label && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-medium text-foreground">
                      {label}
                    </span>
                  </div>
                )}

                {/* Operator and Value Row */}
                <div className="flex items-start gap-2">
                  {/* Operator Select */}
                  <div className="w-[80px] flex-shrink-0">
                    <BasicSelect
                      selectedKey={currentOperator}
                      onSelectionChange={handleOperatorChange}
                      isDisabled={isDisabled}
                      size={normalizeSize(size)}
                      aria-label="Comparison operator"
                      popoverClassName="w-auto min-w-[200px]"
                      renderTriggerLabel={
                        <span className="font-mono text-lg">
                          {getOperatorLabel(currentOperator)}
                        </span>
                      }
                      items={operators.map(op => ({
                        id: op.value,
                        ...op
                      }))}
                    >
                      {item => (
                        <SelectItem
                          key={item.id}
                          id={item.id}
                          textValue={item.description || item.label}
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-lg w-6 text-center flex-shrink-0">
                              {item.label}
                            </span>
                            {item.description && (
                              <span className="text-xs text-muted-foreground">
                                {item.description}
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      )}
                    </BasicSelect>
                  </div>

                  {/* Value Input */}
                  <div className="flex-1">
                    <TextField
                      type="number"
                      placeholder={placeholder}
                      value={currentValue}
                      onChange={handleValueChange}
                      isDisabled={isDisabled}
                      size={normalizeSize(size)}
                      aria-label="Filter value"
                      className="[&_input::-webkit-outer-spin-button]:appearance-none [&_input::-webkit-inner-spin-button]:appearance-none [&_input[type=number]]:appearance-textfield"
                    />
                  </div>
                </div>

                {/* Clear Button Inside Popover */}
                {isActive && (
                  <Button
                    variant="ghost"
                    size={normalizeSize(size)}
                    onPress={handleClear}
                    isDisabled={isDisabled}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </PopoverDialog>
          </Popover>
        </PopoverTrigger>

        {/* Clear button positioned absolutely, similar to BasicSelect */}
        {showClearButton && (
          <ClearButton
            onClear={handleClear}
            size={normalizeSize(size)}
            icon={finalClearButtonIcon}
            tabIndex={isClearButtonFocusable ? 0 : -1}
            aria-label={clearButtonAriaLabel}
            data-testid={testId ? `${testId}-clear` : undefined}
            data-testid-key={testIdKey}
          />
        )}
      </div>

      {/* Description */}
      {description && (
        <Text
          slot="description"
          className="text-xs text-muted-foreground mt-1"
          data-testid={testId ? `${testId}-description` : undefined}
          data-testid-key={testIdKey}
        >
          {description}
        </Text>
      )}

      {/* Error Message */}
      {isInvalid && errorMessage && (
        <Text
          slot="errorMessage"
          className="text-xs text-destructive mt-1"
          data-testid={testId ? `${testId}-error` : undefined}
          data-testid-key={testIdKey}
        >
          {errorMessage}
        </Text>
      )}

      {/* Render label for bottom positions and inline-after */}
      {labelPlacement.shouldRenderAfter && (
        <PositionableLabel
          labelId={labelId}
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          onLabelClick={handleLabelClick}
          size={convertButtonSizeToLabelSize(size)}
          testId={testId ? `${testId}-label` : undefined}
          testIdKey={testIdKey}
        />
      )}
    </div>
  )
}
