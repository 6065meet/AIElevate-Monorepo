import { type CalendarDate, parseDate } from '@internationalized/date'
import type { Key, RangeValue } from '@react-types/shared'
import type React from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import type { DateValue } from 'react-aria-components'
import { Text } from 'react-aria-components'
import { useFormContext } from '@/service-design-system/components/current/form/Form/FormContext'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels/PositionableLabel'
import type { DateRangePicker } from '@/service-design-system/index'
import {
  getLastQuarter,
  getQuarter,
  getSafeLocale
} from '@/service-design-system/lib/dates'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import { ErrorMessage } from '../../form'
import { DisplayFormField } from '../../form/Form/DisplayFormField'
import { CustomRangeSelector } from './CustomRangeSelector'
import type { IndependentVisibleMonths } from './IndependentRangeCalendar'
import type { RangeCalendarVisibleMonths } from './RangeCalendarBody'
import { RangeSelector } from './RangeSelector'
import { resolveRangeSelectionChange } from './rangeSelectionChange'
import { SimpleDateRangePicker } from './SimpleDateRangePicker'
import {
  type BasicDateRangePickerLabelFormatterProps,
  type CustomDatePickerRange,
  defaultGetCustomRangeLabel
} from './standardRanges'

// Range presets and their types moved to ./standardRanges (kept re-exported
// here so the public design-system API is unchanged).
export * from './standardRanges'

// Utility type for flexible onChange callback that accepts both DateValue and CalendarDate ranges
// This allows consumers to use either signature depending on their needs:
// - (value: RangeValue<DateValue> | null) => void (original signature from DateRangePicker)
// - (value: RangeValue<CalendarDate> | null) => void (more specific signature for date-only components)
type FlexibleRangeChangeCallback =
  | ((value: RangeValue<DateValue> | null) => void)
  | ((value: RangeValue<CalendarDate> | null) => void)

// Define available sizes for the DateRangePicker
export const DATE_RANGE_PICKER_SIZES = [undefined, 'md', 'sm', 'lg'] as const

export interface BasicDateRangePickerProps<TRangeId extends Key>
  extends Omit<
    React.ComponentPropsWithoutRef<typeof DateRangePicker>,
    'onChange'
  > {
  ariaLabel?: string
  label?: React.ReactNode
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Position of the label relative to the picker control */
  labelPosition?: LabelPosition
  description?: React.ReactNode
  errorMessage?: React.ReactNode
  /** Default value. Also used to determine the date range to show initially when switching to custom range */
  defaultValue?: RangeValue<DateValue> | null
  buttonAriaLabel: string
  buttonIcon?: React.ReactNode
  clearButtonAriaLabel?: string
  clearButtonIcon?: React.ReactNode
  /** Whether to show the clear button. component itself doesn't have any other show/hide logic for it, so you may want to tie this to the value */
  showClearButton?: boolean
  /** Whether to show the calendar when the clear button is clicked. Defaults to false. */
  showCalendarOnClear?: boolean
  /** Whether to show the range select list when the clear button is clicked and ranges are available. Defaults to false. */
  showRangeSelectListOnClear?: boolean
  /** Whether to automatically open the calendar after switching from a non-custom-range to a custom range. Defaults to true. */
  showCalendarOnCustomRangeSelect?: boolean
  /** Callback function called when the value is cleared. If it returns false, the default clear behavior will not occur. */
  onClear?: () => boolean | undefined
  separator?: React.ReactNode
  ranges?: CustomDatePickerRange<TRangeId>[]
  defaultRangeId?: TRangeId
  /** Whether to reset the selected range to defaultRangeId when clearing. Defaults to true. */
  resetRangeOnClear?: boolean
  /** Controlled prop to specify which range is currently selected. When provided, the component becomes controlled for range selection. */
  rangeId?: TRangeId
  wrapperProps?: any
  dateFormatter?: (date: DateValue | null) => string
  dateRangeFormat?: string
  groupByYear?: boolean
  customRangeLabel?: string
  subVariant?: 'primary' | 'secondary' | 'destructive'
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  triggerTextClassName?: string
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number]
  onSelectedRangeChange?: (
    selectedRange: CustomDatePickerRange<TRangeId>
  ) => void
  /**
   * Callback that is called when the value changes.
   * Accepts both DateValue and CalendarDate range signatures for flexibility.
   * Since BasicDateRangePicker doesn't include time components, the DateValue
   * will always be CalendarDate instances in practice.
   */
  onChange?: FlexibleRangeChangeCallback
  /** Whether to highlight the control with border-control-highlight-border */
  isHighlighted?: boolean
  /** Whether the date range picker is in an invalid state */
  isInvalid?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
  /**
   * When the field is in read-only mode, formats the date range value to a display string.
   * If omitted, falls back to the default date range label format.
   */
  readOnlyDisplayValue?: (
    value: RangeValue<DateValue> | null | undefined
  ) => string | undefined
  /** Whether the field is in a loading state. Shows a skeleton instead of the control. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /**
   * How many month grids the calendar popover shows side by side. When omitted,
   * the count is responsive: two months on desktop and one on mobile (below
   * 768px). Two months lets the user pick early-next-month (or late-previous-
   * month) dates without paging. Set to `1` to always show a single month.
   */
  numberOfMonths?: RangeCalendarVisibleMonths
  /**
   * When two months are shown, whether each calendar is navigated independently
   * (default — each with its own Prev/Next and month/year dropdowns, kept so the
   * left month stays before the right) or locked to consecutive months with a
   * single shared Prev/Next.
   */
  independentMonths?: boolean
  /**
   * Initial month shown by each calendar. In independent mode each side is
   * configurable; in locked mode only `start` applies (the right is the month
   * after). When a side is omitted it is derived from the current range value,
   * else today (left) and the following month (right).
   */
  defaultVisibleMonths?: IndependentVisibleMonths
}
export function BasicDateRangePicker<TRangeId extends Key>({
  wrapperProps,
  className,
  buttonAriaLabel,
  buttonIcon,
  label: labelProp,
  labelPosition = 'top-left',
  description,
  errorMessage,
  value,
  defaultValue,
  separator,
  ranges,
  defaultRangeId,
  resetRangeOnClear = true,
  rangeId,
  showClearButton = true,
  showCalendarOnClear = false,
  showRangeSelectListOnClear = false,
  showCalendarOnCustomRangeSelect = true,
  onClear,
  dateFormatter,
  onSelectedRangeChange,
  dateRangeFormat,
  groupByYear,
  customRangeLabel,
  subVariant,
  textVariant,
  triggerTextClassName,
  size,
  isHighlighted = false,
  isInvalid = false,
  labelId: labelIdProp,
  labelPortalTarget,
  isDisabled: isDisabledProp = false,
  isReadOnly: isReadOnlyProp,
  isLoading: isLoadingProp,
  testId,
  testIdKey,
  readOnlyDisplayValue,
  numberOfMonths,
  independentMonths,
  defaultVisibleMonths,
  ...props
}: BasicDateRangePickerProps<TRangeId>) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled ?? false
  const isReadOnly = isReadOnlyProp ?? context?.isReadOnly
  const isLoading = isLoadingProp ?? context?.isLoading

  const [range, setRange] = useState(value || defaultValue)
  const [mustOpenCalendar, setMustOpenCalendar] = useState(false)
  const [mustOpenRangeSelector, setMustOpenRangeSelector] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Helper functions to determine if component is controlled
  const isValueControlled = value !== undefined
  const isRangeIdControlled = rangeId !== undefined

  useEffect(() => {
    if (value) {
      setRange(value)
    } else if (defaultValue) {
      setRange(defaultValue)
    } else {
      setRange(null)
    }
  }, [value, defaultValue])
  useEffect(() => {
    if (mustOpenCalendar) {
      setTimeout(() => {
        if (wrapperRef.current) {
          const calendarTrigger = wrapperRef.current.querySelector(
            '.calendar-trigger'
          ) as HTMLButtonElement
          //console.log('calendarTrigger', calendarTrigger)
          calendarTrigger?.focus()
          calendarTrigger?.click()
        }
        setMustOpenCalendar(false)
      }, 0)
    }
  }, [mustOpenCalendar])

  useEffect(() => {
    if (mustOpenRangeSelector) {
      setTimeout(() => {
        if (wrapperRef.current) {
          const selectTrigger = wrapperRef.current.querySelector(
            '.select-trigger'
          ) as HTMLButtonElement
          selectTrigger?.focus()
          selectTrigger?.click()
        }
        setMustOpenRangeSelector(false)
      }, 0)
    }
  }, [mustOpenRangeSelector])

  // Helper function to find range by ID
  const findRangeById = (id?: TRangeId) => {
    if (!id || !ranges?.length) return undefined
    return ranges.find(item => item.id === id)
  }

  // Initialize selected range item based on controlled rangeId or default
  const getInitialSelectedRange = () => {
    if (!ranges?.length) return undefined

    // If controlled via rangeId prop, use that
    if (isRangeIdControlled) {
      return findRangeById(rangeId)
    }

    // Otherwise use defaultRangeId or first range
    return defaultRangeId ? findRangeById(defaultRangeId) : ranges[0]
  }

  const [selectedRangeItem, setSelectedRangeItem] = useState(
    getInitialSelectedRange()
  )

  // Handle controlled rangeId changes
  useEffect(() => {
    if (isRangeIdControlled && ranges?.length) {
      const controlledRange = findRangeById(rangeId)
      if (controlledRange && controlledRange.id !== selectedRangeItem?.id) {
        setSelectedRangeItem(controlledRange)
        setIsSelectedRangeCustom(!controlledRange.range)
      }
    }
  }, [rangeId, ranges, isRangeIdControlled])

  // Handle defaultRangeId changes when not controlled by rangeId
  useEffect(() => {
    if (!isRangeIdControlled && defaultRangeId && ranges?.length) {
      const defaultRange = findRangeById(defaultRangeId)
      if (defaultRange && !value) {
        // Only auto-select the default range if there's no current value
        // This prevents unwanted range changes when user has made selections
        setSelectedRangeItem(defaultRange)
        setIsSelectedRangeCustom(!defaultRange.range)
      }
    }
  }, [defaultRangeId, ranges, isRangeIdControlled, value])

  const [isSelectedRangeCustom, setIsSelectedRangeCustom] = useState(
    selectedRangeItem ? !selectedRangeItem.range : false
  )

  const hasRanges = ranges && ranges.length > 0
  const uniqueId0 = useId()
  const labelId = labelIdProp ?? (label ? uniqueId0 : undefined)

  const queOnChange = (newValue: RangeValue<DateValue> | null) => {
    if (props.onChange) {
      // Cast to the flexible type to handle both DateValue and CalendarDate signatures
      ;(props.onChange as (value: RangeValue<DateValue> | null) => void)(
        newValue
      )
    }
  }
  const onChange = (newValue: RangeValue<DateValue> | null) => {
    setRangeAndQueOnChange(newValue)
  }
  const setRangeAndQueOnChange = (newRange: RangeValue<DateValue> | null) => {
    // Only update internal state if not controlled by value prop
    if (!isValueControlled) {
      setRange(newRange)
    }

    if (newRange === null) {
      // If the range is cleared, and we have predefined ranges, we need to change the selected range to the first custom range (assuming we have one).
      // A "custom range" is any that has no range defined.
      if (ranges && ranges.length > 0) {
        const customRange = ranges.find(item => !item.range)
        if (customRange) {
          // Only update internal state if not controlled by rangeId prop
          if (!isRangeIdControlled) {
            setSelectedRangeItem(customRange)
            setIsSelectedRangeCustom(true)
          }
          // Always call onSelectedRangeChange if controlled by rangeId
          if (isRangeIdControlled && onSelectedRangeChange) {
            onSelectedRangeChange(customRange)
          }
        }
      }
    }
    queOnChange(newRange)
  }
  const handleSelectionChange = (key: TRangeId | null) => {
    // Don't allow selection changes when disabled
    if (isDisabled) {
      return
    }

    const selectedRange = ranges?.find(range => range.id === key)
    if (!selectedRange) throw new Error('Selected range not found')
    if (selectedRangeItem?.id === selectedRange?.id) return

    const previouslyCustom = isSelectedRangeCustom

    // Only update internal state if not controlled by rangeId prop
    if (!isRangeIdControlled) {
      setSelectedRangeItem(selectedRange)
      setIsSelectedRangeCustom(!selectedRange?.range)
    }

    const currentRangeValue = isValueControlled
      ? (value ?? null)
      : range || null
    const { nextRangeValue, shouldEmitChange } = resolveRangeSelectionChange({
      selectedRange,
      currentRange: currentRangeValue,
      defaultValue
    })

    // Switching from a preset to custom should keep the current range in place
    // until the user actually chooses new dates.
    if (shouldEmitChange) {
      onChange(nextRangeValue)
    }

    if (
      selectedRange &&
      !selectedRange.range &&
      !previouslyCustom &&
      showCalendarOnCustomRangeSelect
    ) {
      // if switching from non-custom range to custom range, and showCalendarOnCustomRangeSelect is true,
      // automatically open the calendar
      setMustOpenCalendar(true)
    }
    if (onSelectedRangeChange) {
      onSelectedRangeChange(selectedRange)
    }
  }

  const handleClearRange = () => {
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
    if (!preventDefaultBehavior) {
      setRangeAndQueOnChange(null)

      // Reset range selection to default if resetRangeOnClear is true
      if (resetRangeOnClear && ranges?.length) {
        const defaultRange = defaultRangeId
          ? findRangeById(defaultRangeId)
          : ranges.find(item => !item.range) // fallback to first custom range

        if (defaultRange) {
          // Only update internal state if not controlled by rangeId prop
          if (!isRangeIdControlled) {
            setSelectedRangeItem(defaultRange)
            setIsSelectedRangeCustom(!defaultRange.range)
          }

          // Always call onSelectedRangeChange regardless of controlled state
          if (onSelectedRangeChange) {
            onSelectedRangeChange(defaultRange)
          }
        }
      }

      // Only open calendar if showCalendarOnClear is true
      if (showCalendarOnClear) {
        setMustOpenCalendar(true)
      }
    }

    // Always open range selector if showRangeSelectListOnClear is true and ranges are available
    // This happens regardless of whether onClear returned false
    if (showRangeSelectListOnClear && hasRanges) {
      setMustOpenRangeSelector(true)
    }
  }

  // Use the label placement hook to determine positioning
  const labelPlacement = useLabelPlacement(labelPosition)

  // With an inline label the control sits in a flex ROW beside the label, so its
  // wrapper must be allowed to shrink (min-w-0) — otherwise the control keeps its
  // natural width and overflows the container instead of collapsing into its
  // stacked layout when space runs out.
  const isInlineLabel =
    labelPosition === 'inline-before' || labelPosition === 'inline-after'
  // Beside an inline label the control fills the remaining row width (`flex-1`).
  // Filling — rather than sizing to content — is what lets it tell it has room:
  // with space it stays a single row, and it collapses to its stacked layout only
  // when the row is genuinely too narrow. Its `min-w` is the stacked control's
  // width, so once it can shrink no further the whole thing wraps (label onto its
  // own line) rather than the control clipping.
  const inlineControlClasses = isInlineLabel
    ? 'flex-1 min-w-[10.75rem]'
    : undefined

  // Function to handle label click
  const handleLabelClick = () => {
    // Focus the first input when the label is focused
    const firstTrigger = wrapperRef.current?.querySelector(
      '.calendar-trigger, .select-trigger'
    ) as HTMLInputElement | HTMLButtonElement
    firstTrigger?.focus()
  }

  // Render the main content (without label)
  const renderContent = () => (
    <>
      {hasRanges && !isSelectedRangeCustom && (
        <div
          data-testid={DatePickerSelectors.basicDateRangePicker.rangeSelector}
        >
          <RangeSelector<TRangeId>
            ranges={ranges}
            selectedRangeItem={selectedRangeItem}
            range={range || null}
            onSelectedRangeChange={onSelectedRangeChange}
            onSelectionChange={handleSelectionChange}
            onClearRange={handleClearRange}
            ariaLabel={props.ariaLabel}
            className={typeof className === 'string' ? className : undefined}
            labelId={labelId}
            dateFormatter={dateFormatter}
            dateRangeFormat={dateRangeFormat}
            groupByYear={groupByYear}
            customRangeLabel={customRangeLabel}
            subVariant={subVariant}
            textVariant={textVariant}
            triggerTextClassName={triggerTextClassName}
            size={size}
            showClearButton={showClearButton && !isDisabled}
            clearButtonAriaLabel={props.clearButtonAriaLabel}
            clearButtonIcon={props.clearButtonIcon}
            isHighlighted={isHighlighted}
            isInvalid={isInvalid}
            isDisabled={isDisabled}
            testIdKey={testIdKey}
          />
        </div>
      )}

      {hasRanges && isSelectedRangeCustom && (
        <div
          data-testid={
            DatePickerSelectors.basicDateRangePicker.customRangeSelector
          }
        >
          <CustomRangeSelector
            ranges={ranges}
            selectedRangeItem={selectedRangeItem}
            range={range || null}
            onSelectedRangeChange={onSelectedRangeChange}
            onSelectionChange={handleSelectionChange}
            onDateRangeChange={onChange}
            onClearRange={handleClearRange}
            ariaLabel={props.ariaLabel}
            className={typeof className === 'string' ? className : undefined}
            labelId={labelId}
            dateFormatter={dateFormatter}
            dateRangeFormat={dateRangeFormat}
            groupByYear={groupByYear}
            customRangeLabel={customRangeLabel}
            subVariant={subVariant}
            textVariant={textVariant}
            triggerTextClassName={triggerTextClassName}
            size={size}
            showClearButton={showClearButton && !isDisabled}
            clearButtonAriaLabel={props.clearButtonAriaLabel}
            clearButtonIcon={props.clearButtonIcon}
            buttonAriaLabel={buttonAriaLabel}
            buttonIcon={buttonIcon}
            isHighlighted={isHighlighted}
            isInvalid={isInvalid}
            isDisabled={isDisabled}
            testIdKey={testIdKey}
            numberOfMonths={numberOfMonths}
            independentMonths={independentMonths}
            defaultVisibleMonths={defaultVisibleMonths}
            {...props}
          />
        </div>
      )}

      {!hasRanges && (
        <div
          data-testid={
            DatePickerSelectors.basicDateRangePicker.simpleDateRangePicker
          }
          className={inlineControlClasses}
        >
          <SimpleDateRangePicker
            range={range || null}
            onChange={onChange as any}
            onClearRange={handleClearRange}
            className={typeof className === 'string' ? className : undefined}
            labelId={labelId}
            separator={separator}
            subVariant={subVariant}
            textVariant={textVariant}
            triggerTextClassName={triggerTextClassName}
            size={size}
            showClearButton={showClearButton && !isDisabled}
            clearButtonAriaLabel={props.clearButtonAriaLabel}
            clearButtonIcon={props.clearButtonIcon}
            buttonAriaLabel={buttonAriaLabel}
            buttonIcon={buttonIcon}
            isHighlighted={isHighlighted}
            isInvalid={isInvalid}
            isDisabled={isDisabled}
            testIdKey={testIdKey}
            numberOfMonths={numberOfMonths}
            independentMonths={independentMonths}
            defaultVisibleMonths={defaultVisibleMonths}
            {...props}
          />
        </div>
      )}
    </>
  )

  // Compute display value for read-only modes
  const computeReadOnlyDisplay = () => {
    if (readOnlyDisplayValue) return readOnlyDisplayValue(value ?? null) ?? ''
    return String(
      defaultGetCustomRangeLabel({
        range: value ?? null,
        isSelected: !!value,
        groupByYear,
        customRangeLabel
      })
    )
  }

  // Read-only: unified short-circuit to DisplayFormField (handles both static and interactive modes)
  if (isReadOnly) {
    return (
      <DisplayFormField
        readOnlyMode={context?.readOnlyMode}
        label={label}
        value={computeReadOnlyDisplay()}
        labelPosition={labelPosition}
        size={size ?? 'md'}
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
        size={size ?? 'md'}
      />
    )
  }

  return (
    <div
      data-testid={testId || DatePickerSelectors.basicDateRangePicker.container}
      ref={wrapperRef}
      className={cn(
        getLabelContainerClasses(labelPosition, 'group'),
        wrapperProps?.className
      )}
      {...wrapperProps}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(size)}
          labelId={labelId}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}

      {renderContent()}

      {description && (
        <Text
          data-testid={DatePickerSelectors.basicDateRangePicker.description}
          className="text-sm text-muted-foreground"
          slot="description"
        >
          {description}
        </Text>
      )}
      <ErrorMessage
        data-testid={DatePickerSelectors.basicDateRangePicker.errorMessage}
        isInvalid={isInvalid}
      >
        {errorMessage}
      </ErrorMessage>

      {/* Render label for bottom positions and inline-after */}
      {labelPlacement.shouldRenderAfter && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(size)}
          labelId={labelId}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}
    </div>
  )
}
