import type { RangeValue } from '@react-types/shared'
import { useRef } from 'react'
import {
  Group as AriaGroup,
  SelectValue as AriaSelectValue,
  type ValidationResult as AriaValidationResult,
  type DateValue,
  type Key,
  Text,
  useLocale
} from 'react-aria-components'
import { useSmartCalendarLayout } from '@/service-design-system/hooks/useMobile'
import {
  DatePickerContent,
  DateRangePicker,
  FieldError,
  ListBoxItem,
  Select,
  SelectListBox,
  SelectPopover,
  SelectTrigger
} from '@/service-design-system/index'
import { cn } from '@/service-design-system/lib/utils'
import { DatePickerSelectors } from '@/service-design-system/selectors/components/DatePicker'
import type {
  CustomDatePickerRange,
  DATE_RANGE_PICKER_SIZES
} from './BasicDateRangePicker'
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
  usePlaceholderTriggerTextClasses,
  useTextColorClasses
} from './StyledFieldGroup'

interface CustomRangeSelectorProps<TRangeId extends Key> {
  ranges: CustomDatePickerRange<TRangeId>[]
  selectedRangeItem?: CustomDatePickerRange<TRangeId>
  range: RangeValue<DateValue> | null
  onSelectedRangeChange?: (
    selectedRange: CustomDatePickerRange<TRangeId>
  ) => void
  onSelectionChange: (key: TRangeId | null) => void
  onDateRangeChange: (value: RangeValue<DateValue> | null) => void
  onClearRange: () => void
  ariaLabel?: string
  className?: string
  labelId?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
  dateFormatter?: (date: DateValue | null, locale?: string) => string
  dateRangeFormat?: string
  groupByYear?: boolean
  customRangeLabel?: string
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

export function CustomRangeSelector<TRangeId extends Key>({
  ranges,
  selectedRangeItem,
  range,
  onSelectedRangeChange,
  onSelectionChange,
  onDateRangeChange,
  onClearRange,
  ariaLabel,
  className,
  labelId,
  description,
  errorMessage,
  dateFormatter,
  dateRangeFormat,
  groupByYear,
  customRangeLabel,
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
}: CustomRangeSelectorProps<TRangeId>) {
  const { locale } = useLocale()
  const textColorClasses = useTextColorClasses()
  const triggerRef = useRef<HTMLDivElement>(null)
  const calendarLayout = useSmartCalendarLayout(triggerRef, numberOfMonths)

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
  const shouldStyleTriggerAsPlaceholder = !range && !selectedRangeItem?.range
  const triggerLabelContent = selectedRangeItem?.triggerLabel ? (
    typeof selectedRangeItem.triggerLabel === 'function' ? (
      selectedRangeItem.triggerLabel({
        range: range || null,
        isSelected: true,
        locale,
        dateFormatter,
        dateRangeFormat,
        groupByYear,
        customRangeLabel
      })
    ) : (
      selectedRangeItem.triggerLabel
    )
  ) : (
    <AriaSelectValue className="line-clamp-1 data-[placeholder]:text-muted-foreground" />
  )
  return (
    <StyledFieldGroup
      data-testid={DatePickerSelectors.customRangeSelector.container}
      labelId={labelId}
      subVariant={subVariant}
      textVariant={textVariant}
      size={size}
      isHighlighted={isHighlighted}
      isInvalid={isInvalid}
      isDisabled={isDisabled}
    >
      <Select
        data-testid={DatePickerSelectors.customRangeSelector.select}
        aria-label={ariaLabel || 'Date Range'}
        onSelectionChange={key => onSelectionChange(key as TRangeId | null)}
        selectedKey={selectedRangeItem?.id}
        className={cn('flex-1 flex', textColorClasses, className)}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
      >
        <SelectTrigger
          data-testid={DatePickerSelectors.customRangeSelector.selectTrigger}
          size={size}
          className={cn(
            // Ring AND outline suppression (see RangeSelector): the
            // composite group draws the one focus indicator; the trigger's
            // BasicSelect outline otherwise peeks through the group's
            // overflow clip as a thick line beside the clear button.
            'relative select-trigger border-none bg-transparent pl-2 py-0 rounded-r-none data-[focused]:ring-0 data-[focused]:ring-offset-0 data-[focused]:ring-transparent data-[focus-visible]:ring-0 data-[focus-visible]:ring-offset-0 data-[focus-visible]:ring-transparent',
            'data-[focused]:outline-transparent data-[focus-visible]:outline-transparent',
            'data-[disabled]:text-control-disabled-text',
            {
              'text-primary': subVariant === 'primary',
              'text-secondary': subVariant === 'secondary',
              'text-destructive': subVariant === 'destructive',
              // When showClearButton is true, chevron is hidden (iconAfter=null)
              // Use minimal right padding since calendar button follows
              'pr-1': showClearButton,
              // When showClearButton is false, chevron renders (iconAfter=undefined)
              // Add trailing padding for absolutely positioned chevron: right-1.5 (6px) + w-6 (24px) + 1px buffer = 31px
              'pr-[31px]': !showClearButton
            },
            effectiveTriggerTextClasses
          )}
          iconAfter={showClearButton ? null : undefined}
        >
          {shouldStyleTriggerAsPlaceholder ? (
            <span className={placeholderTriggerTextClasses}>
              {triggerLabelContent}
            </span>
          ) : (
            triggerLabelContent
          )}
        </SelectTrigger>

        <DateRangePicker
          ref={triggerRef}
          data-testid={DatePickerSelectors.customRangeSelector.dateRangePicker}
          id="date-range-picker-field"
          defaultOpen={false}
          aria-label={ariaLabel || 'Date Range'}
          value={range}
          onChange={onDateRangeChange}
          className="group flex justify-center items-center"
          isDisabled={isDisabled}
          {...props}
        >
          {description && (
            <Text
              data-testid={DatePickerSelectors.customRangeSelector.description}
              className="text-sm text-muted-foreground"
              slot="description"
            >
              {description}
            </Text>
          )}
          <FieldError
            data-testid={DatePickerSelectors.customRangeSelector.errorMessage}
          >
            {errorMessage}
          </FieldError>
          <DatePickerContent
            data-testid={DatePickerSelectors.customRangeSelector.pickerContent}
            popoverClassName="overflow-visible"
            placement={calendarLayout.placement}
          >
            <RangeCalendarBody
              data-testid={
                DatePickerSelectors.customRangeSelector.rangeCalendar
              }
              autoFocus={false}
              numberOfMonths={numberOfMonths ?? calendarLayout.months}
              independentMonths={independentMonths}
              defaultVisibleMonths={defaultVisibleMonths}
            />
          </DatePickerContent>
          <AriaGroup className="self-stretch flex">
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
        </DateRangePicker>

        {description && (
          <Text className="text-sm text-muted-foreground" slot="description">
            {description}
          </Text>
        )}
        <FieldError>{errorMessage}</FieldError>
        <SelectPopover
          data-testid={DatePickerSelectors.customRangeSelector.selectPopover}
        >
          <SelectListBox
            data-testid={DatePickerSelectors.customRangeSelector.selectListBox}
          >
            {ranges.map(rangeOption => (
              <ListBoxItem
                key={rangeOption.id}
                id={rangeOption.id}
                className="text-nowrap"
              >
                {typeof rangeOption.label === 'function'
                  ? rangeOption.label({
                      range: range || null,
                      isSelected: rangeOption.id === selectedRangeItem?.id,
                      locale,
                      dateFormatter,
                      dateRangeFormat,
                      groupByYear,
                      customRangeLabel
                    })
                  : rangeOption.label}
              </ListBoxItem>
            ))}
          </SelectListBox>
        </SelectPopover>
      </Select>
    </StyledFieldGroup>
  )
}
