import type { RangeValue } from '@react-types/shared'
import { useRef } from 'react'
import {
  Group as AriaGroup,
  type ValidationResult as AriaValidationResult,
  type DateValue,
  Text
} from 'react-aria-components'
import {
  useSmartCalendarLayout,
  useStackedInputs
} from '@/service-design-system/hooks/useMobile'
import {
  DateInput,
  DatePickerContent,
  DateRangePicker,
  FieldError
} from '@/service-design-system/index'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import type { DATE_RANGE_PICKER_SIZES } from './BasicDateRangePicker'
import { CalendarTriggerButton } from './CalendarTriggerButton'
import { ClearButton } from './ClearButton'
import type { IndependentVisibleMonths } from './IndependentRangeCalendar'
import {
  RangeCalendarBody,
  type RangeCalendarVisibleMonths
} from './RangeCalendarBody'
import {
  StyledFieldGroup,
  useEffectiveTriggerTextClasses,
  usePlaceholderTriggerTextClasses
} from './StyledFieldGroup'

interface SimpleDateRangePickerProps {
  range: RangeValue<DateValue> | null
  onChange: (value: RangeValue<DateValue> | null) => void
  onClearRange: () => void
  className?: string
  labelId?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
  separator?: React.ReactNode
  subVariant?: 'primary' | 'secondary' | 'destructive'
  textVariant?: 'primary' | 'secondary' | 'destructive' | 'text'
  triggerTextClassName?: string
  size?: (typeof DATE_RANGE_PICKER_SIZES)[number]
  showClearButton?: boolean
  clearButtonAriaLabel?: string
  clearButtonIcon?: React.ReactNode
  buttonAriaLabel: string
  buttonIcon?: React.ReactNode
  isHighlighted?: boolean
  isInvalid?: boolean
  isDisabled?: boolean
  /** How many month grids the calendar shows. Omit for responsive (2 desktop / 1 mobile). */
  numberOfMonths?: RangeCalendarVisibleMonths
  /** Two-month mode: independent per-calendar navigation (default) vs locked consecutive. */
  independentMonths?: boolean
  /** Initial month for each calendar in independent mode. */
  defaultVisibleMonths?: IndependentVisibleMonths
  [x: string]: any
}

export function SimpleDateRangePicker({
  range,
  onChange,
  onClearRange,
  className,
  labelId,
  description,
  errorMessage,
  separator,
  subVariant,
  textVariant,
  triggerTextClassName,
  size,
  showClearButton = true,
  clearButtonAriaLabel,
  clearButtonIcon,
  buttonAriaLabel,
  buttonIcon,
  isHighlighted = false,
  isInvalid = false,
  isDisabled = false,
  numberOfMonths,
  independentMonths,
  defaultVisibleMonths,
  ...props
}: SimpleDateRangePickerProps) {
  const effectiveTriggerTextClasses = useEffectiveTriggerTextClasses(
    size,
    textVariant,
    triggerTextClassName
  )
  const placeholderTriggerTextClasses = usePlaceholderTriggerTextClasses(
    size,
    triggerTextClassName,
    isDisabled
  )
  const dateInputClasses = cn(
    effectiveTriggerTextClasses,
    'px-2 py-0',
    'data-[disabled]:text-control-disabled-text'
  )
  const separatorTextClasses = range
    ? effectiveTriggerTextClasses
    : placeholderTriggerTextClasses
  const triggerRef = useRef<HTMLDivElement>(null)
  const calendarLayout = useSmartCalendarLayout(triggerRef, numberOfMonths)
  // Stack the start/end inputs when the control is too narrow to show them on one
  // row (measured from actual overflow, so a content-sized control never stacks).
  const fieldGroupRef = useRef<HTMLDivElement>(null)
  const isStacked = useStackedInputs(fieldGroupRef)
  return (
    <DateRangePicker
      ref={triggerRef}
      data-testid={DatePickerSelectors.simpleDateRangePicker.dateRangePicker}
      value={range}
      className={cn(
        'flex-1 flex flex-col gap-2 text-control-text data-[disabled]:text-control-disabled-text',
        className
      )}
      onChange={onChange}
      isDisabled={isDisabled}
      {...props}
    >
      <StyledFieldGroup
        data-testid={DatePickerSelectors.simpleDateRangePicker.container}
        labelId={labelId}
        subVariant={subVariant}
        textVariant={textVariant}
        size={size}
        isHighlighted={isHighlighted}
        isInvalid={isInvalid}
        isDisabled={isDisabled}
        stacked={isStacked}
        fieldGroupRef={fieldGroupRef}
      >
        {/* Inputs sit side by side, but stack vertically (a single, taller
            control) once the control is too narrow to fit them in a row (see
            useStackedInputs). */}
        <div
          data-testid={DatePickerSelectors.simpleDateRangePicker.inputWrapper}
          className={cn(
            'flex flex-1',
            isStacked ? 'flex-col justify-center gap-0.5 py-3' : 'items-start'
          )}
        >
          <DateInput
            data-testid={
              DatePickerSelectors.simpleDateRangePicker.dateInputStart
            }
            variant="ghost"
            slot={'start'}
            className={dateInputClasses}
          />
          {/* The separator only reads correctly between inline inputs; when they
              stack it is hidden (each input already labels its own value). */}
          {!isStacked &&
            (separator || (
              <span
                data-testid={
                  DatePickerSelectors.simpleDateRangePicker.separator
                }
                aria-hidden
                className={cn(
                  separatorTextClasses,
                  'data-[disabled]:text-control-disabled-text'
                )}
              >
                -
              </span>
            ))}
          <DateInput
            data-testid={DatePickerSelectors.simpleDateRangePicker.dateInputEnd}
            variant="ghost"
            slot={'end'}
            className={dateInputClasses}
          />
        </div>
        {/* `self-stretch` makes the accessory buttons span the control's full
            height (incl. when the inputs stack and it grows taller); `h-full`
            can't, because the group's height would then be a percentage of the
            content-sized (indefinite) field group. */}
        <AriaGroup className="self-stretch">
          <ClearButton
            onClear={onClearRange}
            subVariant={subVariant}
            textVariant={textVariant}
            triggerTextClassName={triggerTextClassName}
            size={size}
            show={showClearButton}
            clearButtonAriaLabel={clearButtonAriaLabel}
            clearButtonIcon={clearButtonIcon}
            addOn="secondary"
            isDisabled={isDisabled}
            data-testid-key={props.testIdKey}
          />
          <CalendarTriggerButton
            subVariant={subVariant}
            textVariant={textVariant}
            triggerTextClassName={triggerTextClassName}
            size={size}
            buttonAriaLabel={buttonAriaLabel}
            buttonIcon={buttonIcon}
            addOn="right"
            isDisabled={isDisabled}
            testIdKey={props.testIdKey}
          />
        </AriaGroup>
      </StyledFieldGroup>
      {description && (
        <Text
          data-testid={DatePickerSelectors.simpleDateRangePicker.description}
          className="text-sm text-muted-foreground"
          slot="description"
        >
          {description}
        </Text>
      )}
      <FieldError
        data-testid={DatePickerSelectors.simpleDateRangePicker.errorMessage}
      >
        {errorMessage}
      </FieldError>
      <DatePickerContent
        data-testid={DatePickerSelectors.simpleDateRangePicker.pickerContent}
        popoverClassName="overflow-visible"
        placement={calendarLayout.placement}
      >
        <RangeCalendarBody
          data-testid={DatePickerSelectors.simpleDateRangePicker.rangeCalendar}
          numberOfMonths={numberOfMonths ?? calendarLayout.months}
          independentMonths={independentMonths}
          defaultVisibleMonths={defaultVisibleMonths}
        />
      </DatePickerContent>
    </DateRangePicker>
  )
}
