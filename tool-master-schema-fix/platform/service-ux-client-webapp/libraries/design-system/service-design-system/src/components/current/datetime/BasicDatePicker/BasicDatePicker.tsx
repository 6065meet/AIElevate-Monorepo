import { useEffect, useId, useRef, useState } from 'react'
import {
  type DatePickerProps as AriaDatePickerProps,
  type DateValue as AriaDateValue,
  Group as AriaGroup,
  composeRenderProps,
  Text
} from 'react-aria-components'
import { CalendarTriggerButton } from '@/service-design-system/components/current/datetime/BasicDateRangePicker/CalendarTriggerButton'
import { ClearButton } from '@/service-design-system/components/current/datetime/BasicDateRangePicker/ClearButton'
import { ErrorMessage } from '@/service-design-system/components/current/form'
import { DisplayFormField } from '@/service-design-system/components/current/form/Form/DisplayFormField'
import { useFormContext } from '@/service-design-system/components/current/form/Form/FormContext'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels'
import {
  DatePicker,
  DatePickerContent
} from '@/service-design-system/components/ui/date-picker'
import { DateInput } from '@/service-design-system/components/ui/datefield'
import { FieldGroup } from '@/service-design-system/components/ui/field'
import { useSmartCalendarLayout } from '@/service-design-system/hooks/useMobile'
import type { ComponentSize } from '@/service-design-system/lib/componentSizes'
import { COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES } from '@/service-design-system/lib/compositeControlFocus'
import { getPopoverOpenCompositeControlClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import { CalendarBody, type CalendarVisibleMonths } from './CalendarBody'

interface BasicDatePickerProps<T extends AriaDateValue>
  extends AriaDatePickerProps<T> {
  label?: React.ReactNode
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  description?: React.ReactNode
  errorMessage?: React.ReactNode
  /** Position of the label relative to the date picker control */
  labelPosition?: LabelPosition
  /** Size of the date picker control (affects both the date picker and label sizing) */
  size?: ComponentSize
  /** Whether to highlight the date picker with border-control-highlight-border */
  isHighlighted?: boolean
  /** Invalid state - when true, applies error styling to the control */
  isInvalid?: boolean
  calendarButtonAriaLabel?: string
  /** Icon to display in the calendar button */
  calendarButtonIcon?: React.ReactNode
  /** Whether to show the clear button */
  showClearButton?: boolean
  /** Aria label for the clear button */
  clearButtonAriaLabel?: string
  /** Icon to display in the clear button */
  clearButtonIcon?: React.ReactNode
  /** Whether to show the calendar when the clear button is clicked. Defaults to false. */
  showCalendarOnClear?: boolean
  /** Callback function called when the value is cleared. If it returns false, the default clear behavior will not occur. */
  onClear?: () => boolean | undefined
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
  /**
   * When the field is in read-only mode, formats the date value to a display string.
   * If omitted, falls back to toLocaleDateString().
   */
  readOnlyDisplayValue?: (value: T | null | undefined) => string | undefined
  /** Whether the field is in a loading state. Shows a skeleton instead of the control. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /**
   * How many month grids the calendar shows. Omit for a smart responsive choice
   * (two months when there's room around the trigger, one when cramped). Showing
   * two months lets the user pick a date in the following month without first
   * clicking Next — useful for fields like "Start On" near a month's end.
   */
  numberOfMonths?: CalendarVisibleMonths
}

function BasicDatePicker<T extends AriaDateValue>({
  label: labelProp,
  description,
  errorMessage,
  labelPosition = 'top-left',
  size = 'md',
  isHighlighted = false,
  isInvalid = false,
  isDisabled: isDisabledProp,
  isReadOnly: isReadOnlyProp,
  isLoading: isLoadingProp,
  calendarButtonAriaLabel = 'Calendar',
  calendarButtonIcon,
  showClearButton = true,
  clearButtonAriaLabel = 'Clear',
  clearButtonIcon,
  showCalendarOnClear = false,
  onClear,
  value,
  onChange,
  className,
  testId,
  testIdKey,
  labelId: labelIdProp,
  labelPortalTarget,
  readOnlyDisplayValue,
  numberOfMonths,
  ...props
}: BasicDatePickerProps<T>) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled
  const isReadOnly = isReadOnlyProp ?? context?.isReadOnly
  const isLoading = isLoadingProp ?? context?.isLoading

  // Generate unique IDs for accessibility
  const uniqueId = useId()
  const datePickerId = `date-picker-${uniqueId}`
  const labelId = labelIdProp ?? (label ? `${datePickerId}-label` : undefined)

  const [mustOpenCalendar, setMustOpenCalendar] = useState(false)

  // Choose the popover placement and month count from the actual room around the
  // control (not a media query), so the two-month calendar opens beside the field
  // when there isn't vertical room to stack, and falls back to one month when
  // cramped. Mirrors the range picker's behavior.
  const triggerRef = useRef<HTMLDivElement>(null)
  const calendarLayout = useSmartCalendarLayout(triggerRef, numberOfMonths)

  // Use the label placement hook to determine positioning
  const labelPlacement = useLabelPlacement(labelPosition)

  useEffect(() => {
    if (mustOpenCalendar) {
      setTimeout(() => {
        const container = document.getElementById(datePickerId)
        if (container) {
          const calendarButton = container.querySelector(
            '.calendar-trigger'
          ) as HTMLButtonElement
          calendarButton?.focus()
          calendarButton?.click()
        }
        setMustOpenCalendar(false)
      }, 0)
    }
  }, [mustOpenCalendar, datePickerId])

  // Function to handle label click - focus the date input
  const handleLabelClick = () => {
    const container = document.getElementById(datePickerId)
    if (container) {
      const dateInput = container.querySelector('[role="group"]') as HTMLElement
      if (dateInput) {
        const firstSegment = dateInput.querySelector(
          '[role="spinbutton"]'
        ) as HTMLElement
        if (firstSegment) {
          firstSegment.focus()
        }
      }
    }
  }

  // Function to handle clear button click
  const handleClearClick = () => {
    // Don't allow clearing when disabled
    if (isDisabled) {
      return
    }

    // Call the onClear callback if provided and check if it prevents default behavior
    let preventDefaultBehavior = false
    if (onClear) {
      const result = onClear()
      // If the callback returns false, prevent the default clear behavior
      if (result === false) {
        preventDefaultBehavior = true
      }
    }

    // Execute default clear behavior only if not prevented
    if (!preventDefaultBehavior && onChange) {
      onChange(null)
    }

    // Only open calendar if showCalendarOnClear is true
    if (showCalendarOnClear) {
      setMustOpenCalendar(true)
    }
  }

  // Determine if clear button should be shown
  const shouldShowClearButton =
    showClearButton && value && !isDisabled && !isReadOnly

  // Compute display value for read-only modes
  const computeReadOnlyDisplayVal = () => {
    if (readOnlyDisplayValue) return readOnlyDisplayValue(value) ?? ''
    if (!value) return ''
    return value
      .toDate(Intl.DateTimeFormat().resolvedOptions().timeZone)
      .toLocaleDateString()
  }

  // Read-only: unified short-circuit to DisplayFormField (handles both static and interactive modes)
  if (isReadOnly) {
    return (
      <DisplayFormField
        readOnlyMode={context?.readOnlyMode}
        label={label}
        value={computeReadOnlyDisplayVal()}
        labelPosition={labelPosition}
        size={size}
        testIdKey={testIdKey}
      />
    )
  }

  // Loading: short-circuit to DisplayFormField in loading state
  if (isLoading) {
    return (
      <DisplayFormField
        label={label}
        value={undefined}
        isLoading
        labelPosition={labelPosition}
        size={size}
        testIdKey={testIdKey}
      />
    )
  }

  return (
    <div
      id={datePickerId}
      className={cn(getLabelContainerClasses(labelPosition, 'group'))}
      data-testid={testId || DatePickerSelectors.basicDatePicker.container}
      data-testid-key={testIdKey}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          size={convertButtonSizeToLabelSize(size)}
          labelId={labelId}
          labelPortalTarget={labelPortalTarget}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}

      <DatePicker
        ref={triggerRef}
        className={composeRenderProps(className, className =>
          cn('group flex flex-col gap-2', className)
        )}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
        value={value}
        onChange={onChange}
        {...props}
      >
        <FieldGroup
          data-testid={DatePickerSelectors.basicDatePicker.fieldGroup}
          data-testid-key={testIdKey}
          variant="ghost"
          className={cn(
            'group relative flex items-center overflow-hidden rounded-md border transition-colors',
            COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES,
            getPopoverOpenCompositeControlClasses(),
            'border-control-border bg-control-bg text-control-text',
            'data-[disabled]:opacity-100 data-[disabled]:bg-control-disabled-bg data-[disabled]:text-control-disabled-text data-[disabled]:border-control-disabled-border',
            {
              'h-8 text-xs': size === 'sm',
              'h-9 text-sm': size === 'md',
              'h-11 text-base': size === 'lg',
              'border-control-highlight-border': isHighlighted && !isInvalid,
              'border-control-error-border': isInvalid
            }
          )}
          aria-labelledby={labelId}
        >
          <DateInput
            data-testid={DatePickerSelectors.basicDatePicker.dateInput}
            testIdKey={testIdKey}
            className="flex-1 px-3"
            variant="ghost"
          />

          <AriaGroup className="h-full">
            <ClearButton
              data-testid={DatePickerSelectors.basicDatePicker.clearButton}
              data-testid-key={testIdKey}
              onClear={handleClearClick}
              size={size === 'icon' ? 'md' : size}
              show={!!shouldShowClearButton}
              clearButtonAriaLabel={clearButtonAriaLabel}
              clearButtonIcon={clearButtonIcon}
              addOn="secondary"
              isDisabled={isDisabled}
            />
            <CalendarTriggerButton
              testId={DatePickerSelectors.basicDatePicker.calendarButton}
              testIdKey={testIdKey}
              size={size === 'icon' ? 'md' : size}
              buttonAriaLabel={calendarButtonAriaLabel}
              buttonIcon={calendarButtonIcon}
              addOn="right"
              isDisabled={isDisabled}
            />
          </AriaGroup>
        </FieldGroup>
        <DatePickerContent
          data-testid={DatePickerSelectors.basicDatePicker.pickerContent}
          popoverClassName="overflow-visible"
          placement={calendarLayout.placement}
        >
          <CalendarBody
            data-testid={DatePickerSelectors.basicDatePicker.calendar}
            numberOfMonths={numberOfMonths ?? calendarLayout.months}
          />
        </DatePickerContent>
      </DatePicker>

      {description && (
        <Text
          data-testid={DatePickerSelectors.basicDatePicker.description}
          className="text-sm text-muted-foreground"
          slot="description"
        >
          {description}
        </Text>
      )}

      <ErrorMessage
        data-testid={DatePickerSelectors.basicDatePicker.errorMessage}
        testIdKey={testIdKey}
        isInvalid={isInvalid}
      >
        {errorMessage}
      </ErrorMessage>

      {/* Render label for bottom positions and inline-after */}
      {labelPlacement.shouldRenderAfter && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          size={convertButtonSizeToLabelSize(size)}
          labelId={labelId}
          labelPortalTarget={labelPortalTarget}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}
    </div>
  )
}

export type { BasicDatePickerProps }
export { BasicDatePicker }
